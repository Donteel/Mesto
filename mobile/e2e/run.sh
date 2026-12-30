#!/usr/bin/env bash
# Runs on an emulator that is already up; the site listens on this computer.
set -euo pipefail
adb install app-release.apk
adb reverse tcp:3000 tcp:3000
adb reverse tcp:54321 tcp:54321
mkdir -p screens
status=0
(cd screens && maestro test --debug-output debug ../mobile/e2e/client.yaml) || status=$?
adb exec-out screencap -p > screens/last.png || true
adb logcat -d > phone.log || true
exit "$status"
