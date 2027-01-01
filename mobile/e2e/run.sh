#!/usr/bin/env bash
# Runs on an emulator that is already up; the site listens on this computer.
set -euo pipefail
# A slow start of the launcher must not cover the app with its own notice.
adb shell settings put global hide_error_dialogs 1
adb shell am force-stop com.google.android.apps.nexuslauncher
adb install app-release.apk
adb reverse tcp:3000 tcp:3000
adb reverse tcp:54321 tcp:54321
# A photo for the phone's gallery.
adb push public/icons/icon-512.png /sdcard/Pictures/photo.png
adb shell content call --uri content://media --method scan_volume --arg external_primary
mkdir -p screens
status=0
for flow in client master; do
  # Clearing an app that is still open takes its next start down with it.
  adb shell am force-stop il.co.mesto.app
  adb shell pm clear il.co.mesto.app
  sleep 5
  (cd screens && maestro test --debug-output debug "../mobile/e2e/$flow.yaml") || status=$?
done
# A short quick move goes back too: its speed counts. Maestro's own swipes end
# without any speed, so this one is made by Android itself.
size=$(adb shell wm size | grep -oE '[0-9]+x[0-9]+' | tail -1)
width=${size%x*}
height=${size#*x}
(cd screens && maestro test --debug-output debug ../mobile/e2e/quick-open.yaml) &&
  adb shell input swipe $((width * 45 / 100)) $((height * 60 / 100)) $((width * 80 / 100)) $((height * 60 / 100)) 150 &&
  (cd screens && maestro test --debug-output debug ../mobile/e2e/quick-back.yaml) || status=$?
adb exec-out screencap -p > screens/last.png || true
adb logcat -d > phone.log || true
exit "$status"
