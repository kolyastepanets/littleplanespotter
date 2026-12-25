#!/bin/bash
set -euo pipefail
[ "$(id -u)" = 0 ] || { echo "Run with sudo"; exit 1; }

echo "== packages"
export DEBIAN_FRONTEND=noninteractive
apt-get update -qq
apt-get install -y -qq build-essential pkg-config librtlsdr-dev libusb-1.0-0-dev libncurses-dev rtl-sdr python3 rsync usbutils curl

echo "== DVB-T driver"
echo 'blacklist dvb_usb_rtl28xxu' > /etc/modprobe.d/blacklist-rtlsdr.conf
if lsmod | grep -q '^dvb_usb_rtl28xxu'; then
  modprobe -r dvb_usb_rtl28xxu && echo "unloaded dvb_usb_rtl28xxu" || echo "!! dvb_usb_rtl28xxu is busy: reboot the Pi and run this script again"
else
  echo "dvb_usb_rtl28xxu not loaded"
fi

echo "== udev rule"
echo 'SUBSYSTEM=="usb", ATTRS{idVendor}=="0bda", ATTRS{idProduct}=="2838", GROUP="plugdev", MODE="0660"' > /etc/udev/rules.d/61-rtlsdr-flightradar.rules
udevadm control --reload-rules
udevadm trigger --subsystem-match=usb --attr-match=idVendor=0bda
ls -l /dev/bus/usb/*/* | grep plugdev || echo "no device with group plugdev yet"

echo "== user flightradar"
id flightradar >/dev/null 2>&1 || useradd -m -U -s /bin/bash -G plugdev flightradar
usermod -aG plugdev flightradar
chmod 700 /home/flightradar
id flightradar

echo "== receiver"
lsusb | grep -iE '0bda:28|realtek' || echo "!! no RTL-SDR on USB"
pgrep -a dump1090 && echo "!! another dump1090 is already running and may hold the receiver" || true
timeout 15 sudo -u flightradar rtl_test -t 2>&1 | head -15 || true
echo "== done"
