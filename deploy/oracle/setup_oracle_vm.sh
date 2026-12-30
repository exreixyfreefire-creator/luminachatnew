#!/usr/bin/env bash
# One-Click Setup Script for Oracle Cloud Always Free Ubuntu (ARM64 / AMD64)
set -e

echo "=== 1. Updating Ubuntu & Installing Docker ==="
sudo apt-get update -y
sudo apt-get install -y ca-certificates curl gnupg ufw
if ! command -v docker >/dev/null 2>&1; then
  curl -fsSL https://get.docker.com | sudo sh
  sudo usermod -aG docker "$USER"
fi

echo "=== 2. Preparing Persistent 200 GB Media Directory (/data/media) ==="
sudo mkdir -p /data/media
sudo chmod 775 /data/media

echo "=== 3. Opening Ports 80 & 443 in Oracle Ubuntu Firewall ==="
sudo iptables -I INPUT 6 -m state --state NEW -p tcp --dport 80 -j ACCEPT || true
sudo iptables -I INPUT 6 -m state --state NEW -p tcp --dport 443 -j ACCEPT || true
sudo netfilter-persistent save 2>/dev/null || true

echo "=== 4. Done! Next steps: ==="
echo "  1) Edit deploy/oracle/Caddyfile with your domain (or free DuckDNS domain)."
echo "  2) Create deploy/oracle/.env with PUBLIC_MEDIA_BASE_URL, FIREBASE_DATABASE_URL, FIREBASE_SERVICE_ACCOUNT_JSON, GEMINI_API_KEY, BREVO_SMTP_USER, BREVO_SMTP_PASS."
echo "  3) Run: cd deploy/oracle && sudo docker compose -f docker-compose.oracle.yml up -d --build"
