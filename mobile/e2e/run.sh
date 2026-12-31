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
adb exec-out screencap -p > screens/last.png || true
adb logcat -d > phone.log || true
exit "$status"
