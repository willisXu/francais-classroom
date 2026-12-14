#!/bin/bash
# Mac 上檢查 iOS App 外殼（F-A2）：建置網頁 → Xcode 編譯模擬器版（不簽章）→ 在 iPhone 和 iPad 模擬器重新安裝 App、
# 跑自我測試（ios/tools/selftest.js）並截圖。不簽章、不上傳、不送審；repo 裡只會更新 dist/（建置結果，不進 git）。
# 用法（在 repo 根目錄）：bash ios/tools/mac-check.sh [證據資料夾]
# 結束碼對齊總舖師：0 通過、1 失敗、78 驗不了（沒有 Xcode 或模擬器），並印 INCONCLUSIVE 開頭的行。
set -u
ROOT="$(cd "$(dirname "${0}")/../.." && pwd)"
STAMP="$(date +%Y%m%d-%H%M%S)"
OUT="${1:-${ROOT}/.fra-evidence/ios-${STAMP}}"
BID="io.github.willisxu.francais"
TAB="$(printf '\t')"
PLISTBUDDY="${PLISTBUDDY:-/usr/libexec/PlistBuddy}" # 測試可以換成假的（tests/ios-shell.test.ts）
mkdir -p "${OUT}" || exit 1
OUT="$(cd "${OUT}" && pwd)"
FAILED=0
UNSURE=0

unsure() { echo "INCONCLUSIVE ${1}"; exit 78; }
die() { echo "FAIL ${1}"; exit 1; }

echo "== 檢查 Xcode"
command -v xcodebuild >/dev/null 2>&1 || unsure "找不到 xcodebuild：這台 Mac 要先裝 Xcode"
xcodebuild -version >"${OUT}/xcode-version.txt" 2>&1 || unsure "xcodebuild 不能用（可能只有 Command Line Tools：sudo xcode-select -s /Applications/Xcode.app）"
head -n 1 "${OUT}/xcode-version.txt"
xcodebuild -showsdks 2>/dev/null | grep -q iphonesimulator || unsure "沒有 iOS 模擬器的 SDK：Xcode → Settings → Components 下載 iOS"
xcrun simctl list devices available -j >"${OUT}/devices.json" 2>/dev/null || unsure "xcrun simctl 不能用，列不出模擬器"
command -v node >/dev/null 2>&1 || die "找不到 node"

cd "${ROOT}" || die "進不了 ${ROOT}"
# 先挑模擬器：一台都沒有就不用編譯（沒有模擬器時編譯也可能失敗，那是環境問題，不該算成程式失敗）
node ios/tools/mac-check.mjs pick "${OUT}/devices.json" >"${OUT}/simulators.txt" || die "挑不了模擬器"
cut -f 2 "${OUT}/simulators.txt" | grep -q . || unsure "找不到 iPhone 或 iPad 的模擬器：Xcode → Settings → Components 下載 iOS 模擬器"

if [ ! -d node_modules ]; then
  echo "== npm ci"
  npm ci --no-audit --no-fund >"${OUT}/npm-ci.log" 2>&1 || { tail -n 20 "${OUT}/npm-ci.log"; die "npm ci 失敗"; }
fi
echo "== 建置網頁（npm run build）"
npm run build >"${OUT}/web-build.log" 2>&1 || { tail -n 20 "${OUT}/web-build.log"; die "網頁建置失敗"; }

echo "== Xcode 編譯（模擬器、Debug、不簽章）"
BUILD="${OUT}/build"
xcodebuild -project ios/Francais.xcodeproj -target Francais -configuration Debug -sdk iphonesimulator -arch "$(uname -m)" \
  SYMROOT="${BUILD}/products" OBJROOT="${BUILD}/obj" CODE_SIGNING_ALLOWED=NO build >"${OUT}/xcodebuild.log" 2>&1 \
  || { grep -E "error:|BUILD FAILED" "${OUT}/xcodebuild.log" | head -n 20; die "Xcode 編譯失敗，完整紀錄在 ${OUT}/xcodebuild.log"; }
APP="${BUILD}/products/Debug-iphonesimulator/Francais.app"
[ -f "${APP}/dist/index.html" ] || die "編好的 App 裡沒有 dist/index.html：${APP}"
[ -f "${APP}/PrivacyInfo.xcprivacy" ] || die "編好的 App 裡沒有 PrivacyInfo.xcprivacy"
GOT="$("${PLISTBUDDY}" -c 'Print :CFBundleIdentifier' "${APP}/Info.plist" 2>/dev/null)"
[ "${GOT}" = "${BID}" ] || die "bundle id 是 ${GOT}，應該是 ${BID}"
echo "PASS 編譯：${APP}"

# 自我測試要打開功能地圖的每一頁：把 docs/features/routes.json 放在 selftest.js 前面
{ printf 'const ROUTES = '; cat docs/features/routes.json; printf ';\n'; cat ios/tools/selftest.js; } >"${OUT}/selftest-run.js"

# 挑到的模擬器可能是你（或別的工作）正在用的：不改它的外觀和狀態列。
# 這裡開的（開機前還關著的），測完就關掉；裝不了 App、中途按 Ctrl+C、關掉終端機視窗也一樣（整個程序群組都收到，眼前這一步跟著停）。
# 不攔 kill（SIGTERM）：它通常只送給這支腳本，攔了要等眼前這一步做完才停，卡住時就停不下來；被 kill 時這裡開的模擬器不會關
OPENED=""
close_opened() {
  if [ -n "${OPENED}" ]; then
    xcrun simctl shutdown "${OPENED}" >/dev/null 2>&1
    OPENED=""
  fi
}
trap 'close_opened; exit 130' INT
trap 'close_opened; exit 129' HUP

# 開好的模擬器上：重新安裝 App、跑自我測試、判斷結果
run_device() {
  # 從乾淨的狀態開始：上一次留下的學習紀錄不影響結果
  xcrun simctl uninstall "${UDID}" "${BID}" >/dev/null 2>&1
  if ! xcrun simctl install "${UDID}" "${APP}" >"${OUT}/${1}-install.log" 2>&1; then
    cat "${OUT}/${1}-install.log"
    echo "FAIL ${NAME} 裝不了 App"
    FAILED=1
    return
  fi
  bash ios/tools/run-selftest.sh "${UDID}" "${BID}" "${OUT}/selftest-run.js" "${OUT}/${1}.png" >"${OUT}/${1}-selftest.json"
  if node ios/tools/mac-check.mjs judge "${OUT}/${1}-selftest.json"; then
    echo "PASS ${NAME}：截圖 ${OUT}/${1}.png"
  else
    echo "FAIL ${NAME}：結果在 ${OUT}/${1}-selftest.json"
    FAILED=1
  fi
}

check_device() {
  LINE="$(grep "^${1}${TAB}" "${OUT}/simulators.txt")"
  UDID="$(printf '%s' "${LINE}" | cut -f 2)"
  STATE="$(printf '%s' "${LINE}" | cut -f 3)"
  NAME="$(printf '%s' "${LINE}" | cut -f 4)"
  if [ -z "${UDID}" ]; then
    echo "INCONCLUSIVE 找不到 ${1} 的模擬器：Xcode → Settings → Components 下載 iOS 模擬器"
    UNSURE=1
    return
  fi
  echo "== ${NAME}"
  # 挑模擬器到現在隔了建置和編譯的幾分鐘，別人可能已經開了它：開機前再看一次，開著的就不算這裡開的（測完不關）
  if xcrun simctl list devices 2>/dev/null | grep -F "(${UDID})" | grep -q "(Booted)"; then STATE="Booted"; fi
  if [ "${STATE}" != "Booted" ]; then
    OPENED="${UDID}"
    xcrun simctl boot "${UDID}" >/dev/null 2>&1
  fi
  if xcrun simctl bootstatus "${UDID}" -b >/dev/null 2>&1; then
    run_device "${1}"
  else
    echo "FAIL ${NAME} 開不起來"
    FAILED=1
  fi
  close_opened
}

check_device iphone
check_device ipad

echo "證據：${OUT}"
if [ "${FAILED}" -ne 0 ]; then echo "FAIL iOS 外殼檢查"; exit 1; fi
if [ "${UNSURE}" -ne 0 ]; then echo "INCONCLUSIVE iOS 外殼檢查：有模擬器沒測到"; exit 78; fi
echo "PASS iOS 外殼檢查"
