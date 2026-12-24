#!/bin/bash
# 封存 App Store 用的版本（Release），完成後打開 Xcode 的 Organizer；上傳由 Willis 在 Organizer 按。不上傳、不送審、不改 repo。
# 用法（在 repo 根目錄）：bash ios/tools/archive.sh
# 需要 Xcode 已登入 Apple ID（Settings → Accounts，團隊 AH6JQ2CLG9）。Xcode 可能會在開發者帳號自動建立簽署憑證、
# 描述檔與 App ID（-allowProvisioningUpdates）。結束碼：0 封存完成、1 失敗。
set -u
ROOT="$(cd "$(dirname "${0}")/../.." && pwd)"
PLISTBUDDY="${PLISTBUDDY:-/usr/libexec/PlistBuddy}" # 測試可以換成假的
die() { echo "FAIL ${1}"; exit 1; }
cd "${ROOT}" || exit 1

CHANGES="$(git status --porcelain)" || die "git status 失敗，先不封存"
[ -z "${CHANGES}" ] || die "有還沒 commit 的修改，先不封存（送審的版本要對得到 commit）"
[ "$(git rev-parse --abbrev-ref HEAD)" = "main" ] || die "現在不在 main，先不封存"
command -v xcodebuild >/dev/null 2>&1 || die "找不到 xcodebuild：這台 Mac 要先裝 Xcode"

BUILD_NO="$(date '+%Y%m%d%H%M')"
DIR="${HOME}/Library/Developer/Xcode/Archives/$(date '+%Y-%m-%d')"
ARCHIVE="${DIR}/Francais ${BUILD_NO}.xcarchive"
LOG="${TMPDIR:-/tmp}/francais-archive-${BUILD_NO}.log"
mkdir -p "${DIR}" || exit 1

echo "== 裝依賴、建置網頁（App 打包的是 dist/）"
npm ci --no-audit --no-fund >"${LOG}" 2>&1 || { tail -n 20 "${LOG}"; die "npm ci 失敗"; }
npm run build >"${LOG}" 2>&1 || { tail -n 20 "${LOG}"; die "網頁建置失敗"; }
echo "== 封存（建置 ${BUILD_NO}，commit $(git rev-parse --short HEAD)）"
if ! xcodebuild -project ios/Francais.xcodeproj -scheme Francais -configuration Release \
    -destination 'generic/platform=iOS' -archivePath "${ARCHIVE}" -allowProvisioningUpdates \
    CURRENT_PROJECT_VERSION="${BUILD_NO}" archive >"${LOG}" 2>&1; then
  grep -E "error:|No Account|No profiles|Signing for" "${LOG}" | sort -u | head -n 15
  die "封存失敗，紀錄：${LOG}"
fi
APP="${ARCHIVE}/Products/Applications/Francais.app"
[ -f "${APP}/dist/index.html" ] || die "封存的 App 裡沒有 dist/index.html"
[ -f "${APP}/PrivacyInfo.xcprivacy" ] || die "封存的 App 裡沒有 PrivacyInfo.xcprivacy"
echo "版本 $("${PLISTBUDDY}" -c 'Print :CFBundleShortVersionString' "${APP}/Info.plist")（$("${PLISTBUDDY}" -c 'Print :CFBundleVersion' "${APP}/Info.plist")）"
echo "PASS 封存完成：${ARCHIVE}"
echo "接著在 Xcode 的 Organizer 選這一筆 → Distribute App → App Store Connect → Distribute。"
open "${ARCHIVE}" || echo "Organizer 沒有自動打開：Xcode → Window → Organizer。"
exit 0
