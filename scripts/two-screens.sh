#!/usr/bin/env bash
# Runs a command on Linux with two virtual monitors, called DUMMY0 and DUMMY1.
# Needs xserver-xorg-video-dummy 0.4 or newer, x11-xserver-utils, and sudo. Made for CI.
set -euo pipefail

export DISPLAY=:77
config=$(mktemp)
log=$(mktemp)
cat >"$config" <<'CONF'
Section "Device"
  Identifier "card"
  Driver "dummy"
  VideoRam 256000
EndSection
Section "Monitor"
  Identifier "monitor"
  HorizSync 5.0-1000.0
  VertRefresh 5.0-200.0
EndSection
Section "Screen"
  Identifier "screen"
  Device "card"
  Monitor "monitor"
  DefaultDepth 24
  SubSection "Display"
    Depth 24
    Modes "1920x1080" "1280x720"
    Virtual 4096 2160
  EndSubSection
EndSection
CONF
chmod a+r "$config"

sudo Xorg "$DISPLAY" -config "$config" -noreset -ac -logfile "$log" >/dev/null 2>&1 &
trap 'sudo pkill -f "Xorg $DISPLAY" || true' EXIT
for _ in $(seq 1 40); do
  xrandr >/dev/null 2>&1 && break
  sleep 0.25
done
xrandr || { sudo tail -50 "$log"; exit 1; }
for output in DUMMY0 DUMMY1; do
  for mode in 1920x1080 1280x720; do xrandr --addmode "$output" "$mode" 2>/dev/null || true; done
done
xrandr --output DUMMY0 --mode 1920x1080 --pos 0x0 --primary
xrandr --output DUMMY1 --mode 1280x720 --right-of DUMMY0
xrandr --listmonitors
BTH_TWO_SCREENS=1 "$@"
