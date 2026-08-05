#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
CONFIG_FILE="${TELEGRAM_CONFIG_FILE:-$SCRIPT_DIR/../telegram.local.json}"

if [ -z "${1:-}" ]; then
  echo "uso: telegram-send.sh <mensaje>" >&2
  exit 1
fi

MESSAGE="$1"

if [ ! -f "$CONFIG_FILE" ]; then
  echo "telegram-send: no configurado en este proyecto (falta .claude/telegram.local.json)" >&2
  exit 1
fi

if command -v jq >/dev/null 2>&1; then
  BOT_TOKEN="$(jq -r '.bot_token' "$CONFIG_FILE")"
  CHAT_ID="$(jq -r '.chat_id' "$CONFIG_FILE")"
else
  BOT_TOKEN="$(python3 -c 'import json,sys; print(json.load(open(sys.argv[1]))["bot_token"])' "$CONFIG_FILE")"
  CHAT_ID="$(python3 -c 'import json,sys; print(json.load(open(sys.argv[1]))["chat_id"])' "$CONFIG_FILE")"
fi

if [ -z "$BOT_TOKEN" ] || [ "$BOT_TOKEN" = "null" ] || [ -z "$CHAT_ID" ] || [ "$CHAT_ID" = "null" ]; then
  echo "telegram-send: .claude/telegram.local.json debe tener bot_token y chat_id" >&2
  exit 1
fi

if ! RESPONSE="$(curl -sS -w '\n%{http_code}' -X POST \
  "https://api.telegram.org/bot${BOT_TOKEN}/sendMessage" \
  --data-urlencode "chat_id=${CHAT_ID}" \
  --data-urlencode "text=${MESSAGE}")"; then
  echo "telegram-send: no se pudo contactar a Telegram (fallo de red)" >&2
  exit 1
fi

HTTP_CODE="$(echo "$RESPONSE" | tail -n1)"
BODY="$(echo "$RESPONSE" | sed '$d')"

if [ "$HTTP_CODE" != "200" ]; then
  echo "telegram-send: fallo el envio (HTTP $HTTP_CODE): $BODY" >&2
  exit 1
fi

echo "telegram-send: mensaje enviado"
