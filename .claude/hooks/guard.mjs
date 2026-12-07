#!/usr/bin/env node
// 法文教室的審批線（Claude Code 的 PreToolUse hook）：不可逆或對外的動作擋下或要你核准。
// 這是 repo 自己的一層；Mac 的全域護欄、總舖師工作 bot 的守門照樣有效。規則有測試（tests/guard.test.ts）。
//   deny：推送（含 git subtree／lfs push、合併 GitHub 上的 PR）、強制重設、git clean -f、rm -rf、sudo、發佈與部署、讀金鑰檔（.env、*.env）
//   ask ：合併、rebase、pull、切到 main、刪檔（rm、git rm、find -delete）、改已知問題清單（audit-baseline）、改 .claude 設定與 CI、
//         把看不到內容的文字或腳本交給 shell 執行
// Bash 指令先照 ; && || | & 換行、$( ) 與反引號切成一段一段，每段看「真正執行的指令」：略過 VAR=值、xargs、env、timeout、nohup、
// setsid、nice、stdbuf、caffeinate、watch、parallel 這類外殼，/bin/rm 當成 rm，bash -lc、npx／npm exec／pnpm dlx／bunx 裡的指令也看。
// 引號裡的文字（例如 commit 訊息）和一般的 heredoc 內容是資料，不當成指令；交給 shell 的 heredoc、here-string 才當成指令。
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';

const WHY = {
  push: '推送要你核准（第一次推送在 R-01，由總舖師提待核准）',
  prMerge: '合併 GitHub 上的 PR 等於推送到 main，要你核准',
  ghWrite: '在 GitHub 上建立或修改東西要你核准',
  resetHard: 'git reset --hard 會丟掉修改',
  clean: 'git clean -f 會刪掉檔案',
  rmrf: 'rm -rf 不可逆',
  sudo: '不用 sudo',
  publish: '發佈與部署要你核准',
  env: '不讀金鑰檔（.env）',
  envWrite: '改金鑰檔（.env）要你核准',
  merge: '合併、rebase、pull 要你核准',
  main: '切到 main 要你核准',
  rm: '刪檔要你核准',
  protected: '改已知問題清單、.claude 設定、CI 要你核准',
  opaque: '把看不到內容的文字或腳本交給 shell 執行，要你核准',
};

const ASK_PATHS = [
  [/(^|\/)docs\/features\/audit-baseline\.json$/, '已知問題清單只有 Willis 能加或延長'],
  [/(^|\/)\.claude\//, '改 .claude 的設定、hook、agent 要你核准'],
  [/(^|\/)\.github\/workflows\//, '改 CI 要你核准'],
];
/** 金鑰檔：.env、.env.local、prod.env、secrets.env（.envrc、env 不算） */
const ENV_FILE = /(^|\/)\.env(\.[^/]*)?$|(^|\/)[\w-]+\.env$/;
const isEnvPath = (w) => /^[\w.\/~@+-]+$/.test(w) && ENV_FILE.test(w);
/** 程式碼字串裡讀金鑰檔（node -e "…readFileSync('.env')"、python3 -c "open('prod.env')"） */
const ENV_IN_CODE = [/(^|[\s'"=:(\/<>,`])\.env(\.[\w.-]+)?(?=$|[\s'")\/;&|<>,`])/, /(['"`])(?:[^'"`\s]*\/)?[\w-]+\.env\1/];
const codeTouchesEnv = (code) => ENV_IN_CODE.some((re) => re.test(code));
/** 受保護的檔或資料夾（字詞或程式碼裡提到） */
const PROTECTED_TOKEN = /(^|\/)\.claude(\/|$)|(^|\/)\.github\/workflows(\/|$)|(^|\/)docs\/features\/audit-baseline\.json$/;
const PROTECTED_IN_TEXT = /docs\/features\/audit-baseline\.json|(^|[\s'"=:(\/<>,`])\.claude(\/|$|[\s'"])|\.github\/workflows(\/|$|[\s'"])/;
const PROTECTED_DIR = /(^|\/)(\.claude|\.github\/workflows|docs\/features)(\/|$)/;

const RANK = { allow: 0, ask: 1, deny: 2 };
const allow = { decision: 'allow' };
const ask = (reason) => ({ decision: 'ask', reason });
const deny = (reason) => ({ decision: 'deny', reason });
const stricter = (a, b) => (RANK[b.decision] > RANK[a.decision] ? b : a);
const strictest = (list) => list.reduce(stricter, allow);

/** 把一行指令切成一段一段，每段是字詞陣列（引號拿掉、內容保留；< << <<< > >> 自成一個字詞） */
export function segments(cmd) {
  const segs = [[]];
  let tok = null;
  const push = () => {
    if (tok !== null) segs[segs.length - 1].push(tok);
    tok = null;
  };
  const cut = () => {
    push();
    if (segs[segs.length - 1].length) segs.push([]);
  };
  for (let i = 0; i < cmd.length; i++) {
    const c = cmd[i];
    if (c === "'") {
      const j = cmd.indexOf("'", i + 1);
      const end = j < 0 ? cmd.length : j;
      tok = (tok ?? '') + cmd.slice(i + 1, end);
      i = end;
    } else if (c === '"') {
      let j = i + 1;
      let s = '';
      while (j < cmd.length && cmd[j] !== '"') {
        if (cmd[j] === '\\' && j + 1 < cmd.length) {
          s += cmd[j + 1];
          j += 2;
        } else s += cmd[j++];
      }
      tok = (tok ?? '') + s;
      i = j;
    } else if (c === '\\' && i + 1 < cmd.length) {
      tok = (tok ?? '') + cmd[++i];
    } else if (c === '$' && cmd[i + 1] === '(') {
      cut();
      i++;
    } else if (';&|\n()`'.includes(c)) {
      cut();
    } else if (c === '>' || c === '<') {
      push();
      let op = c;
      while (cmd[i + 1] === c && op.length < 3) op += cmd[++i];
      segs[segs.length - 1].push(op);
    } else if (/\s/.test(c)) {
      push();
    } else {
      tok = (tok ?? '') + c;
    }
  }
  push();
  return segs.filter((s) => s.length);
}

/** $( ) 和反引號裡的指令（雙引號裡的也算：echo "$(git push)" 會真的推送；單引號裡的不算） */
function substitutions(cmd) {
  const unquoted = cmd.replace(/'[^']*'/g, "''");
  return [...unquoted.matchAll(/\$\(([^()]*)\)|`([^`]*)`/g)].map((m) => m[1] ?? m[2]);
}

/** heredoc：把內容從指令裡拿出來（內容是資料；交給 shell 或直譯器的另外看） */
function splitHeredocs(cmd) {
  const lines = cmd.split('\n');
  const keep = [];
  const docs = [];
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    keep.push(line);
    const m = /<<(?!<)(-?)\s*(['"]?)([A-Za-z_][\w-]*)\2/.exec(line);
    if (!m) continue;
    const body = [];
    let j = i + 1;
    for (; j < lines.length; j++) {
      const t = m[1] ? lines[j].replace(/^\t+/, '') : lines[j];
      if (t === m[3]) break;
      body.push(lines[j]);
    }
    docs.push({ head: line, body: body.join('\n') });
    i = j;
  }
  return { text: keep.join('\n'), docs };
}

const base = (w) => w.replace(/^.*\//, '');
const SHELLS = new Set(['sh', 'bash', 'zsh', 'dash', 'ksh', 'fish', 'csh', 'tcsh']);
const INTERPRETERS = /^(python[0-9.]*|node|ruby|perl|php|deno|bun|osascript|lua)$/;
/** 指令前面的 shell 關鍵字：if git push; then … 的 git push 照樣要看 */
const SHELL_WORDS = new Set(['{', '}', '!', 'if', 'then', 'else', 'elif', 'fi', 'do', 'done', 'while', 'until']);
/** 外殼指令和它們要帶值的選項（略過這些，看後面真正執行的指令） */
const WRAPPERS = {
  command: [], builtin: [], exec: ['-a'], nohup: [], time: [], setsid: [], stdbuf: ['-i', '-o', '-e'], nice: ['-n', '--adjustment'],
  ionice: ['-c', '-n', '-p', '-t'], caffeinate: ['-t', '-w'], chrt: ['-p'], taskset: ['-p', '-c'], flock: ['-w', '-E'],
  watch: ['-n', '--interval', '-d'], parallel: ['-j', '--jobs', '-S', '--sshlogin', '-X'],
  xargs: ['-I', '-n', '-P', '-L', '-s', '-d', '-E', '-a', '--max-args', '--max-procs', '--replace', '--delimiter', '--arg-file'],
};

/** 略過 VAR=值 和外殼指令，找出真正執行的指令（回傳從那個指令開始的字詞） */
function unwrap(words) {
  let w = words;
  for (let guard = 0; guard < 20 && w.length; guard++) {
    const head = base(w[0]);
    if (/^[A-Za-z_][A-Za-z0-9_]*=/.test(w[0]) || SHELL_WORDS.has(w[0])) w = w.slice(1);
    else if (head === 'env') {
      w = w.slice(1);
      while (w.length && (w[0].startsWith('-') || /^[A-Za-z_][A-Za-z0-9_]*=/.test(w[0]))) w = w.slice(['-u', '-C', '-S', '--unset', '--chdir'].includes(w[0]) ? 2 : 1);
    } else if (head === 'timeout' || head === 'gtimeout') {
      w = w.slice(1);
      while (w.length && w[0].startsWith('-')) w = w.slice(['-s', '-k', '--signal', '--kill-after'].includes(w[0]) ? 2 : 1);
      w = w.slice(1); // 時間長度
    } else if (Object.hasOwn(WRAPPERS, head)) {
      const valued = WRAPPERS[head];
      w = w.slice(1);
      while (w.length && w[0].startsWith('-')) w = w.slice(valued.includes(w[0]) ? 2 : 1);
    } else break;
  }
  return w;
}

/** git 的子指令和它後面的參數（略過 -C 路徑、-c 設定這類全域選項） */
function gitArgs(words) {
  let i = 1;
  while (i < words.length && words[i].startsWith('-')) i += ['-C', '-c', '--git-dir', '--work-tree', '--namespace'].includes(words[i]) ? 2 : 1;
  return { sub: words[i] ?? '', args: words.slice(i + 1) };
}

const YARN_BUILTIN = new Set(
  ('add audit bin build cache config constraints create dedupe dlx exec explain global import info init install link list login logout node npm ' +
    'outdated owner pack patch plugin policies publish rebuild remove run search set stage tag team test unlink unplug up upgrade version why workspace workspaces').split(' '),
);
/** npx／npm exec／pnpm dlx／bunx／yarn <工具> 實際要執行的指令（不是這類就回傳 null） */
function runnerTarget(cmd, args) {
  let rest = null;
  if (['npx', 'bunx', 'pnpx'].includes(cmd)) rest = args;
  else if (cmd === 'npm' && ['exec', 'x'].includes(args[0])) rest = args.slice(1);
  else if ((cmd === 'pnpm' || cmd === 'yarn') && ['dlx', 'exec'].includes(args[0])) rest = args.slice(1);
  else if (cmd === 'bun' && args[0] === 'x') rest = args.slice(1);
  else if (cmd === 'yarn' && args[0] && !args[0].startsWith('-') && !YARN_BUILTIN.has(args[0])) rest = args;
  if (!rest) return null;
  const call = rest.findIndex((a) => a === '-c' || a === '--call');
  if (call >= 0) return { code: rest[call + 1] ?? '' };
  let i = 0;
  while (i < rest.length && rest[i].startsWith('-')) {
    if (rest[i] === '--') {
      i++;
      break;
    }
    i += ['-p', '--package'].includes(rest[i]) ? 2 : 1;
  }
  return { words: rest.slice(i) };
}

const hasFlag = (args, short, long) => args.some((a) => a === long || (/^-[A-Za-z]+$/.test(a) && a.includes(short)));
const mentionsProtected = (words) => words.some((w) => ASK_PATHS.some(([re]) => re.test(w)) || PROTECTED_TOKEN.test(w) || PROTECTED_IN_TEXT.test(w));
const READ_ONLY = new Set(['cat', 'less', 'more', 'head', 'tail', 'grep', 'egrep', 'rg', 'ls', 'wc', 'stat', 'file', 'diff', 'cmp', 'shasum', 'sha256sum', 'md5', 'jq', 'bat', 'sed', 'awk', 'cd', 'test', '[', 'pwd', 'echo']);
/** sed -i、sed -i.bak、sed -Ei、--in-place：直接改檔 */
const inPlace = (args) => args.some((a) => /^-[A-Za-z]*i/.test(a) || a.startsWith('--in-place'));
const GIT_WRITES_FILES = new Set(['checkout', 'restore', 'mv', 'apply', 'stash', 'cherry-pick', 'revert', 'am']);
/** 會把 .env 的內容讀出來或放進 commit 的 git 子指令（git rm --cached .env、check-ignore 不算） */
const GIT_READS_ENV = new Set(['add', 'diff', 'show', 'blame', 'grep', 'log', 'stash', 'commit']);

/** 這一段有沒有碰到金鑰檔：讀（參數、< 轉向、直接執行的程式碼）擋下；寫（> 轉向）要核准 */
function envDecision(raw, words) {
  const cmd = base(words[0] ?? '');
  const reads = [];
  const writes = [];
  const args = [];
  const start = raw.length - words.length; // 外殼指令之後才是真正的參數
  for (let i = start + 1; i < raw.length; i++) {
    if (raw[i] === '<') reads.push(raw[++i] ?? '');
    else if (raw[i] === '>' || raw[i] === '>>') writes.push(raw[++i] ?? '');
    else if (raw[i] === '<<' || raw[i] === '<<<') i++;
    else args.push(raw[i]);
  }
  if (reads.some(isEnvPath)) return deny(WHY.env);
  // --env-file=.env 這種「選項=路徑」也看值
  let files = args.flatMap((a) => (a.startsWith('-') && a.includes('=') ? [a.slice(a.indexOf('=') + 1)] : [a]));
  if (cmd === 'echo' || cmd === 'printf') files = [];
  else if (['grep', 'egrep', 'fgrep', 'rg'].includes(cmd) && !args.some((a) => a === '-e' || a === '-f')) {
    const pattern = files.findIndex((a) => !a.startsWith('-'));
    files = files.filter((_, i) => i !== pattern);
  } else if (cmd === 'git' && !GIT_READS_ENV.has(gitArgs(words).sub)) files = [];
  if (files.some(isEnvPath)) return deny(WHY.env);
  if (INTERPRETERS.test(cmd)) {
    const flags = { node: ['-e', '--eval', '-p', '--print'], deno: ['eval'], bun: ['-e', '--eval'] }[cmd] ?? ['-c', '-e', '-E'];
    if (words.some((w, i) => i > 0 && flags.includes(w) && codeTouchesEnv(words[i + 1] ?? ''))) return deny(WHY.env);
  }
  if (writes.some(isEnvPath)) return ask(WHY.envWrite);
  return allow;
}

/** 判斷一段指令；ctx.protectedDir：前面 cd 到受保護的資料夾 */
function decideSegment(raw, ctx = {}) {
  const words = unwrap(raw);
  if (!words.length) return allow;
  // 外殼後面直接是一整串指令文字（watch "git push"、parallel 'git push {}' ::: a）
  if (/\s/.test(words[0])) return decideBash(words[0]);
  const env = envDecision(raw, words);
  if (env.decision === 'deny') return env;
  const cmd = base(words[0]);
  const args = words.slice(1);
  let out = env;
  if (cmd === 'sudo' || cmd === 'doas') return deny(WHY.sudo);
  if (SHELLS.has(cmd)) {
    // bash -c、bash -lc、sh -xc：-c 後面第一個不是選項的字詞是指令
    const flag = args.findIndex((a) => /^-[A-Za-z]*c[A-Za-z]*$/.test(a));
    if (flag >= 0) return stricter(out, decideBash(args.slice(flag + 1).find((a) => !a.startsWith('-')) ?? ''));
    const here = raw.indexOf('<<<');
    if (here >= 0) return stricter(out, decideBash(raw[here + 1] ?? ''));
    if (raw.includes('<<')) return out; // heredoc 的內容在 decideBash 另外看
    if (args.includes('-n')) return out; // 只檢查語法
    return stricter(out, ask(WHY.opaque));
  }
  if (cmd === 'eval') return stricter(out, decideBash(args.join(' ')));
  const runner = runnerTarget(cmd, args);
  if (runner) out = stricter(out, runner.code !== undefined ? decideBash(runner.code) : decideSegment(runner.words));
  if (cmd === 'git') {
    const { sub, args: ga } = gitArgs(words);
    const pushLike = ga.includes('push') && !['commit', 'tag', 'notes', 'log', 'grep', 'show', 'branch', 'checkout', 'switch'].includes(sub);
    if (sub === 'push' || pushLike) return deny(WHY.push);
    if (sub === 'reset' && ga.includes('--hard')) return deny(WHY.resetHard);
    if (sub === 'clean' && hasFlag(ga, 'f', '--force')) return deny(WHY.clean);
    if (['merge', 'rebase', 'pull'].includes(sub)) return stricter(out, ask(WHY.merge));
    if (['checkout', 'switch'].includes(sub) && ga.some((a) => a === 'main' || a === 'master')) return stricter(out, ask(WHY.main));
    if (sub === 'rm') return stricter(out, ask(WHY.rm));
    if (GIT_WRITES_FILES.has(sub) && (mentionsProtected(ga) || ctx.protectedDir)) return stricter(out, ask(WHY.protected));
    return out;
  }
  if (cmd === 'gh') {
    const [a, b] = args;
    if (a === 'pr' && b === 'merge') return deny(WHY.prMerge);
    if (args.includes('--push')) return deny(WHY.push);
    if (a === 'release' || (a === 'repo' && ['delete', 'sync', 'archive', 'rename', 'edit'].includes(b))) return deny(WHY.publish);
    if ((a === 'pr' && ['create', 'edit', 'close', 'reopen', 'comment', 'review'].includes(b)) || (a === 'repo' && b === 'create') || a === 'workflow')
      out = stricter(out, ask(WHY.ghWrite));
  }
  if (['npm', 'pnpm', 'yarn', 'bun'].includes(cmd) && (args[0] === 'publish' || (args[0] === 'npm' && args[1] === 'publish'))) return deny(WHY.publish);
  if (cmd === 'wrangler' && ['deploy', 'publish', 'pages', 'versions'].includes(args[0])) return deny(WHY.publish);
  if (['vercel', 'netlify', 'firebase', 'flyctl', 'fly'].includes(cmd) && /^(deploy|--prod|publish)$/.test(args[0] ?? '')) return deny(WHY.publish);
  if (['rm', 'unlink', 'rmdir', 'trash', 'shred'].includes(cmd)) {
    const recursive = hasFlag(args, 'r', '--recursive') || hasFlag(args, 'R', '--recursive');
    const force = hasFlag(args, 'f', '--force');
    if (cmd === 'rm' && recursive && force) return deny(WHY.rmrf);
    return stricter(out, ask(WHY.rm));
  }
  if (cmd === 'find') {
    if (args.includes('-delete')) out = stricter(out, ask(WHY.rm));
    // find … -exec 指令 {} \; ：-exec 後面那個指令也要看
    args.forEach((a, i) => {
      if (a === '-exec' || a === '-execdir' || a === '-ok') {
        const end = args.findIndex((x, j) => j > i && (x === ';' || x === '+'));
        out = stricter(out, decideSegment(args.slice(i + 1, end < 0 ? undefined : end)));
      }
    });
  }
  // 改受保護的檔：寫入（> >> tee sed -i cp mv node -e…）要你核准；只是讀（cat、grep、ls、sed -n…）照常。
  // 前面 cd 到受保護的資料夾時，這一段的寫入也算
  const redirects = raw.includes('>') || raw.includes('>>');
  if (mentionsProtected(args) || ctx.protectedDir) {
    const writes = redirects || !READ_ONLY.has(cmd) || ((cmd === 'sed' || cmd === 'awk') && inPlace(args));
    if (writes) out = stricter(out, ask(WHY.protected));
  }
  return out;
}

/** 判斷整行 Bash 指令：每一段（含 $( ) 裡的、交給 shell 的 heredoc）取最嚴格的結果 */
function decideBash(cmd) {
  const { text, docs } = splitHeredocs(cmd);
  const results = [];
  let protectedDir = false;
  for (const seg of segments(text)) {
    const words = unwrap(seg);
    if (base(words[0] ?? '') === 'cd') protectedDir = PROTECTED_DIR.test(words[1] ?? '');
    results.push(decideSegment(seg, { protectedDir }));
  }
  for (const inner of substitutions(text)) results.push(decideBash(inner));
  // 文字用管線交給 shell（echo "git push" | bash）：引號裡的每一串都當成指令看，至少要核准
  if (/\|\s*(?:sudo\s+)?(?:\S*\/)?(?:ba|z|da|k|c|tc)?sh\b|\|\s*fish\b/.test(text)) {
    results.push(ask(WHY.opaque));
    for (const seg of segments(text)) for (const t of seg) if (/\s/.test(t)) results.push(decideBash(t));
  }
  for (const { head, body } of docs) {
    const seg = segments(head).find((s) => s.includes('<<')) ?? [];
    const cmdName = base(unwrap(seg)[0] ?? '');
    if (SHELLS.has(cmdName) || cmdName === 'eval') results.push(decideBash(body));
    else if (INTERPRETERS.test(cmdName)) {
      if (codeTouchesEnv(body)) results.push(deny(WHY.env));
      else if (PROTECTED_IN_TEXT.test(body)) results.push(ask(WHY.protected));
    }
  }
  return strictest(results);
}

/** 決定這次工具呼叫：allow、ask 或 deny */
export function decide(input) {
  const tool = input?.tool_name ?? '';
  const ti = input?.tool_input ?? {};
  if (tool === 'Bash') return decideBash(String(ti.command ?? ''));
  const path = String(ti.file_path ?? ti.path ?? ti.notebook_path ?? '');
  if (['Read', 'Grep', 'Glob'].includes(tool)) {
    if (ENV_FILE.test(path)) return deny(WHY.env);
    return allow;
  }
  if (['Edit', 'Write', 'MultiEdit', 'NotebookEdit'].includes(tool)) {
    if (ENV_FILE.test(path)) return deny(WHY.env);
    for (const [re, why] of ASK_PATHS) if (re.test(path)) return ask(why);
  }
  return allow;
}

function main() {
  let input = {};
  try {
    input = JSON.parse(readFileSync(0, 'utf8') || '{}');
  } catch {
    // 讀不懂就不擋（其他層的守門照樣有效）
    return 0;
  }
  const { decision, reason } = decide(input);
  if (decision === 'allow') return 0;
  process.stdout.write(
    JSON.stringify({
      hookSpecificOutput: { hookEventName: 'PreToolUse', permissionDecision: decision, permissionDecisionReason: `法文教室審批線：${reason}` },
    }),
  );
  return 0;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) process.exitCode = main();
