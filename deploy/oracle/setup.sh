#!/usr/bin/env bash
# Sets up the Willowmere pipeline on a fresh Oracle Cloud "Always Free" VM:
# Ubuntu 24.04 on Ampere (ARM64), 4 OCPUs, 24 GB. CPU only: voices run on
# the CPU and frames are rendered in software. Safe to run again.
#
#   ssh ubuntu@<server-ip>
#   curl -fsSL <raw url of this file> -o setup.sh   (or copy it over with scp)
#   bash setup.sh <git url of the project>
#
# Afterwards: put your keys in ~/willowmere/pipeline/.env, then
#   cd ~/willowmere && npm run pipeline:bench
set -euo pipefail

REPO="${1:?usage: bash setup.sh <git url of the project>}"
DIR="$HOME/willowmere"
NODE_VERSION="24.13.0"

echo "== system packages"
sudo apt-get update -y
sudo apt-get install -y git curl build-essential software-properties-common ca-certificates \
  libnss3 libatk1.0-0t64 libatk-bridge2.0-0t64 libcups2t64 libdrm2 libxkbcommon0 libxcomposite1 \
  libxdamage1 libxfixes3 libxrandr2 libgbm1 libasound2t64 libpango-1.0-0 libcairo2 \
  libsndfile1 espeak-ng

echo "== Python 3.14 (deadsnakes)"
if ! command -v python3.14 >/dev/null; then
  sudo add-apt-repository -y ppa:deadsnakes/ppa
  sudo apt-get update -y
  sudo apt-get install -y python3.14 python3.14-venv python3.14-dev
fi

echo "== Node $NODE_VERSION (nvm)"
export NVM_DIR="$HOME/.nvm"
if [ ! -s "$NVM_DIR/nvm.sh" ]; then
  curl -fsSL https://raw.githubusercontent.com/nvm-sh/nvm/v0.40.3/install.sh | bash
fi
# shellcheck disable=SC1091
. "$NVM_DIR/nvm.sh"
nvm install "$NODE_VERSION"
nvm alias default "$NODE_VERSION"

echo "== the project"
if [ ! -d "$DIR/.git" ]; then git clone "$REPO" "$DIR"; else git -C "$DIR" pull --ff-only; fi
cd "$DIR"
npm ci

echo "== voice tools (CPU build of torch) and pinned models"
WILLOWMERE_CPU=1 npm run setup
npx remotion browser ensure

echo "== server settings"
# Software rendering (no GPU), one browser tab per two cores, voices on the CPU.
grep -q REMOTION_GL "$HOME/.profile" || cat >> "$HOME/.profile" <<'EOF'
export REMOTION_GL=swangle
export REMOTION_CONCURRENCY=2
export WILLOWMERE_DEVICE=cpu
EOF
[ -f pipeline/.env ] || cp pipeline/.env.example pipeline/.env

echo "== the dashboard, always on (only on this machine: Tailscale carries it to your phone)"
sudo tee /etc/systemd/system/willowmere-dashboard.service >/dev/null <<UNIT
[Unit]
Description=Willowmere dashboard
After=network-online.target

[Service]
User=$USER
WorkingDirectory=$DIR
ExecStart=/bin/bash -lc 'source $NVM_DIR/nvm.sh && npm run dashboard'
Restart=always
RestartSec=5

[Install]
WantedBy=multi-user.target
UNIT
sudo systemctl daemon-reload
sudo systemctl enable --now willowmere-dashboard

echo "== Tailscale (private network to your phone and PC)"
if ! command -v tailscale >/dev/null; then curl -fsSL https://tailscale.com/install.sh | sh; fi

echo "== music and sound (generated from code, not kept in git; byte-identical every time)"
npm run audio

echo "== checks"
npm run assets:verify
echo
echo "Done. Next:"
echo "  1. nano $DIR/pipeline/.env    (your LLM endpoint and key)"
echo "  2. source ~/.profile && cd $DIR && npm run pipeline:bench"
echo "  3. sudo tailscale up            (log in with the same account as your phone)"
echo "     sudo tailscale serve --bg 4173"
echo "     then open https://<this-machine>.<your-tailnet>.ts.net on your phone"
