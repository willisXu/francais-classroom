#!/bin/bash
# 產生 App Store 截圖：iPhone 6.9 吋、6.3 吋、iPad 13 吋各 5 張（docs/app-store.md「截圖」），存成 JPEG（沒有透明色版）。
# 每種尺寸臨時建一台新的模擬器、拍完刪掉：不碰你正在用的模擬器。不簽章、不上傳；repo 裡只會更新 dist/（不進 git）。
# 用法（在 repo 根目錄）：bash ios/tools/store-shots.sh [輸出資料夾]（預設 ~/Desktop/AppStore截圖-法文教室）
# 結束碼：0 三種都拍好、1 有失敗、78 驗不了（沒有 Xcode、機型或系統）。
set -u
ROOT="$(cd "$(dirname "${0}")/../.." && pwd)"
DEST="${1:-${HOME}/Desktop/AppStore截圖-法文教室}"
BID="io.github.willisxu.francais"
WORK="$(mktemp -d "${TMPDIR:-/tmp}/fra-shots.XXXXXX")" || exit 1
UDID=""
STATUS=0

remove_device() {
  if [ -n "${UDID}" ]; then
    xcrun simctl shutdown "${UDID}" >/dev/null 2>&1
    xcrun simctl delete "${UDID}" >/dev/null 2>&1
    UDID=""
  fi
}
finish() { remove_device; rm -rf "${WORK:?}"; }
trap finish EXIT
trap 'exit 130' INT
trap 'exit 129' HUP
trap 'exit 143' TERM

unsure() { echo "INCONCLUSIVE ${1}"; exit 78; }
die() { echo "FAIL ${1}"; exit 1; }

command -v xcodebuild >/dev/null 2>&1 || unsure "找不到 xcodebuild：這台 Mac 要先裝 Xcode"
xcodebuild -version >/dev/null 2>&1 || unsure "xcodebuild 不能用（可能只有 Command Line Tools）"
xcrun simctl list devicetypes -j >"${WORK}/types.json" 2>/dev/null || unsure "xcrun simctl 不能用"
xcrun simctl list runtimes -j >"${WORK}/runtimes.json" 2>/dev/null || unsure "xcrun simctl 不能用"
cd "${ROOT}" || die "進不了 ${ROOT}"
mkdir -p "${DEST}" || die "建不了 ${DEST}"
node ios/tools/store-shots.mjs plan "${WORK}/types.json" "${WORK}/runtimes.json" >"${WORK}/plan.txt" || die "挑不了機型"

if [ ! -d node_modules ]; then
  echo "== npm ci"
  npm ci --no-audit --no-fund >"${WORK}/npm.log" 2>&1 || { tail -n 20 "${WORK}/npm.log"; die "npm ci 失敗"; }
fi
echo "== 建置網頁與 App（模擬器版、不簽章）"
npm run build >"${WORK}/web.log" 2>&1 || { tail -n 20 "${WORK}/web.log"; die "網頁建置失敗"; }
xcodebuild -project ios/Francais.xcodeproj -target Francais -configuration Debug -sdk iphonesimulator -arch "$(uname -m)" \
  SYMROOT="${WORK}/products" OBJROOT="${WORK}/obj" CODE_SIGNING_ALLOWED=NO build >"${WORK}/xcode.log" 2>&1 \
  || { grep -E "error:|BUILD FAILED" "${WORK}/xcode.log" | head -n 20; die "Xcode 編譯失敗"; }
APP="${WORK}/products/Debug-iphonesimulator/Francais.app"
[ -f "${APP}/dist/index.html" ] || die "編好的 App 裡沒有 dist/index.html"
for SHOT in seed 1-today 2-lesson 3-sounds 4-dictation 5-articles; do
  node ios/tools/store-shots.mjs js "${SHOT}" >"${WORK}/${SHOT}.js" || die "做不出 ${SHOT} 的操作"
done

# 開好的模擬器上（UDID）：裝 App、放學習紀錄、逐張拍到 DIR
shoot() {
  xcrun simctl ui "${UDID}" appearance light >/dev/null 2>&1
  xcrun simctl status_bar "${UDID}" override --time 9:41 --batteryState charged --batteryLevel 100 --wifiBars 3 --cellularBars 4 >/dev/null 2>&1
  xcrun simctl install "${UDID}" "${APP}" || { echo "FAIL ${DIR} 裝不了 App"; STATUS=1; return; }
  bash ios/tools/run-selftest.sh "${UDID}" "${BID}" "${WORK}/seed.js" "${WORK}/seed.png" >"${WORK}/seed.json"
  node ios/tools/store-shots.mjs check "${WORK}/seed.json" || { echo "FAIL ${DIR} 放不了學習紀錄"; STATUS=1; return; }
  mkdir -p "${DEST}/${DIR}"
  for SHOT in 1-today 2-lesson 3-sounds 4-dictation 5-articles; do
    rm -f "${DEST:?}/${DIR:?}/${SHOT:?}.jpg" # 上次拍的：這次失敗時不混到舊圖
    bash ios/tools/run-selftest.sh "${UDID}" "${BID}" "${WORK}/${SHOT}.js" "${WORK}/${SHOT}.png" >"${WORK}/${SHOT}.json"
    if node ios/tools/store-shots.mjs check "${WORK}/${SHOT}.json" "${WORK}/${SHOT}.png" "${SIZES}" \
      && sips -s format jpeg -s formatOptions 100 "${WORK}/${SHOT}.png" --out "${DEST}/${DIR}/${SHOT}.jpg" >/dev/null 2>&1; then
      echo "PASS ${DIR}/${SHOT}.jpg"
    else
      echo "FAIL ${DIR}/${SHOT}"
      STATUS=1
    fi
  done
}

while IFS= read -r LINE <&3; do
  DIR="$(printf '%s' "${LINE}" | cut -f 1)"
  TYPE="$(printf '%s' "${LINE}" | cut -f 2)"
  RUNTIME="$(printf '%s' "${LINE}" | cut -f 3)"
  NAME="$(printf '%s' "${LINE}" | cut -f 4)"
  SIZES="$(printf '%s' "${LINE}" | cut -f 5)"
  if [ -z "${TYPE}" ]; then
    echo "INCONCLUSIVE 沒有 ${DIR} 的機型：Xcode → Settings → Components 更新 iOS 模擬器"
    if [ "${STATUS}" -eq 0 ]; then STATUS=78; fi
    continue
  fi
  echo "== ${DIR}：${NAME}（第一次開機要一兩分鐘）"
  UDID="$(xcrun simctl create "法文教室截圖" "${TYPE}" "${RUNTIME}" 2>/dev/null)"
  if [ -n "${UDID}" ] && xcrun simctl boot "${UDID}" >/dev/null 2>&1 && xcrun simctl bootstatus "${UDID}" -b >/dev/null 2>&1; then
    shoot
  else
    echo "FAIL ${DIR} 的模擬器開不起來"
    STATUS=1
  fi
  remove_device
done 3<"${WORK}/plan.txt"

echo "截圖在：${DEST}"
if [ "${STATUS}" -eq 0 ]; then echo "PASS 商店截圖"; fi
exit "${STATUS}"
