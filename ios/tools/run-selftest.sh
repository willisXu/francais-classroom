#!/bin/bash
# 用法：run-selftest.sh <模擬器> <bundle id> <js 檔> <截圖.png>
# App 啟動後執行 js 檔（Debug 版才有，見 Francais/WebContainer.swift 的 SELFTEST_JS），印出 App 的 tmp/selftest.json，並存一張截圖。
set -u
D="${1}"; B="${2}"; JS="${3}"; SHOT="${4}"
xcrun simctl terminate "${D}" "${B}" 2>/dev/null
C="$(xcrun simctl get_app_container "${D}" "${B}" data 2>/dev/null)"
if [ -z "${C}" ]; then echo "找不到 App：先用 xcrun simctl install 裝到這台模擬器"; exit 1; fi
mkdir -p "${C}/tmp"; rm -f "${C}/tmp/selftest.json"
SIMCTL_CHILD_SELFTEST_JS="${JS}" xcrun simctl launch "${D}" "${B}" >/dev/null
for _ in $(seq 1 120); do [ -f "${C}/tmp/selftest.json" ] && break; sleep 1; done
cat "${C}/tmp/selftest.json" 2>/dev/null || echo "沒有結果（逾時）"
xcrun simctl io "${D}" screenshot "${SHOT}" >/dev/null 2>&1
