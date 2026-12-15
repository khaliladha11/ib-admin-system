#!/usr/bin/env bash
# Tes konfigurasi Caddy pos IB (deploy/Caddyfile) dengan Caddy sungguhan di Docker.
# Memeriksa:
#   - http /sertifikat  = 200, Content-Type application/x-x509-ca-cert (HP mengunduh lewat http);
#   - http /apa-saja    = 301 ke https;
#   - https /           = 200 lewat sertifikat yang baru diunduh (tanpa -k).
# Pemakaian: bash scripts/test-caddy.sh   (butuh Docker dan curl)
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
CADDY_IMAGE="${CADDY_IMAGE:-caddy:2.10-alpine}"
HTTP_PORT="${HTTP_PORT:-8080}"
HTTPS_PORT="${HTTPS_PORT:-8443}"
NAME="ib-caddy-test-$$"
NET="$NAME-net"
TMP="$(mktemp -d)"
FAILED=0

cleanup() {
  docker rm -f "$NAME" "$NAME-upstream" >/dev/null 2>&1 || true
  docker network rm "$NET" >/dev/null 2>&1 || true
  rm -rf "$TMP"
}
trap cleanup EXIT

pass() { echo "✓ $1"; }
fail() {
  echo "✗ $1"
  FAILED=1
}

docker network create "$NET" >/dev/null
# Aplikasi tiruan di belakang Caddy.
docker run -d --name "$NAME-upstream" --network "$NET" "$CADDY_IMAGE" \
  caddy respond --listen :3000 "ok" >/dev/null
docker run -d --name "$NAME" --network "$NET" \
  -e POS_HOST=127.0.0.1 -e APP_UPSTREAM="$NAME-upstream:3000" \
  -p "127.0.0.1:$HTTP_PORT:80" -p "127.0.0.1:$HTTPS_PORT:443" \
  -v "$ROOT/deploy/Caddyfile:/etc/caddy/Caddyfile:ro" \
  "$CADDY_IMAGE" >/dev/null

# Tunggu Caddy siap (CA lokal dibuat saat mulai).
ready=0
for _ in $(seq 1 30); do
  if curl -s -o /dev/null "http://127.0.0.1:$HTTP_PORT/sertifikat"; then
    ready=1
    break
  fi
  sleep 1
done
if [ "$ready" -ne 1 ]; then
  fail "Caddy tidak menjawab di port $HTTP_PORT"
  docker logs "$NAME" 2>&1 | tail -40
  exit 1
fi
# Beri waktu sertifikat situs https selesai dibuat.
for _ in $(seq 1 15); do
  docker exec "$NAME" test -f /data/caddy/pki/authorities/local/root.crt && break
  sleep 1
done

# 1. http /sertifikat
read -r code ctype < <(curl -s -o "$TMP/root.crt" -w '%{http_code} %{content_type}\n' \
  "http://127.0.0.1:$HTTP_PORT/sertifikat")
if [ "$code" = "200" ] && [ "$ctype" = "application/x-x509-ca-cert" ] &&
  grep -q 'BEGIN CERTIFICATE' "$TMP/root.crt"; then
  pass "http /sertifikat = 200 application/x-x509-ca-cert"
else
  fail "http /sertifikat = $code '$ctype' (harus 200 application/x-x509-ca-cert berisi sertifikat)"
fi

# 2. http alamat lain → 301 ke https
read -r code location < <(curl -s -o /dev/null -w '%{http_code} %{redirect_url}\n' \
  "http://127.0.0.1:$HTTP_PORT/apa-saja")
if [ "$code" = "301" ] && [[ "$location" == https://*/apa-saja ]]; then
  pass "http /apa-saja = 301 → $location"
else
  fail "http /apa-saja = $code → '$location' (harus 301 ke https://…/apa-saja)"
fi

# 3. https / dengan sertifikat yang diunduh
body="$(curl -s --cacert "$TMP/root.crt" -o - -w '\n%{http_code}' \
  "https://127.0.0.1:$HTTPS_PORT/" || true)"
code="${body##*$'\n'}"
content="${body%$'\n'*}"
if [ "$code" = "200" ] && [ "$content" = "ok" ]; then
  pass "https / = 200 (dipercaya dengan sertifikat dari /sertifikat)"
else
  fail "https / = '$code' isi '$content' (harus 200 'ok')"
fi

if [ "$FAILED" -ne 0 ]; then
  echo "--- log Caddy ---"
  docker logs "$NAME" 2>&1 | tail -40
  exit 1
fi
echo "Semua pemeriksaan Caddy lulus."
