#!/usr/bin/env bash
# Puts the mail forwarder online. See README.md. It never prints a secret.
set -euo pipefail
cd "$(dirname "$0")"
env_file="${ENV_FILE:-../../.env}"
set -a && . "$env_file" && set +a
: "${RESEND_API_KEY:?is missing in .env}" "${FORWARD_TO:?is missing in .env}"
wrangler() { pnpm dlx wrangler@4.175.0 "$@"; }
endpoint="https://mail.beyondtheheavens.org/"

wrangler deploy

# The key goes to curl through a file handle, so that it is not in the list of running programs.
resend() { curl -fsS -H @<(echo "Authorization: Bearer $RESEND_API_KEY") "https://api.resend.com$1" "${@:2}"; }
read_json() { node -e 'const d = JSON.parse(require("fs").readFileSync(0, "utf8")); process.stdout.write(String(eval(process.argv[1]) ?? ""))' "$1"; }

id=$(resend /webhooks | read_json "d.data.find((w) => w.endpoint === '$endpoint')?.id")
if [ -z "$id" ]; then
  id=$(resend /webhooks --json "{\"endpoint\":\"$endpoint\",\"events\":[\"email.received\"]}" | read_json d.id)
  echo "Added the webhook in Resend"
fi
WEBHOOK_SECRET=$(resend "/webhooks/$id" | read_json d.signing_secret)
: "${WEBHOOK_SECRET:?was not given by Resend}"
export WEBHOOK_SECRET

node -e 'const { RESEND_API_KEY, WEBHOOK_SECRET, FORWARD_TO } = process.env; console.log(JSON.stringify({ RESEND_API_KEY, WEBHOOK_SECRET, FORWARD_TO }))' |
  wrangler secret bulk
echo "Done. Write to hello@beyondtheheavens.org to try it."
