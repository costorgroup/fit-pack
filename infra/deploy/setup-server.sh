#!/usr/bin/env bash
# One-time preparation of a fresh Ubuntu 24.04 server (run as root):
# Docker, a firewall that allows only SSH, HTTP and HTTPS, 4 GB swap for builds, automatic
# security updates and the /opt/fitpack folder.
set -euo pipefail

apt-get update
apt-get install -y ca-certificates curl ufw unattended-upgrades rsync
install -m 0755 -d /etc/apt/keyrings
curl -fsSL https://download.docker.com/linux/ubuntu/gpg -o /etc/apt/keyrings/docker.asc
echo "deb [arch=$(dpkg --print-architecture) signed-by=/etc/apt/keyrings/docker.asc] \
https://download.docker.com/linux/ubuntu $(. /etc/os-release && echo "$VERSION_CODENAME") stable" \
  > /etc/apt/sources.list.d/docker.list
apt-get update
apt-get install -y docker-ce docker-ce-cli containerd.io docker-buildx-plugin docker-compose-plugin

ufw allow OpenSSH
ufw allow 80/tcp
ufw allow 443/tcp
ufw allow 443/udp
ufw --force enable

if [ ! -f /swapfile ]; then
  fallocate -l 4G /swapfile && chmod 600 /swapfile && mkswap /swapfile && swapon /swapfile
  echo '/swapfile none swap sw 0 0' >> /etc/fstab
fi

dpkg-reconfigure -f noninteractive unattended-upgrades
mkdir -p /opt/fitpack
echo "✓ Server ready. Next: copy the code to /opt/fitpack (infra/deploy/push.sh) and fill in .env."
