# /telegram-send Command Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add a personal `/telegram-send <mensaje>` Claude Code slash command that posts a plain-text message to a Telegram chat via the Bot API, working only in this project and only for this user.

**Architecture:** A tracked shell script (`.claude/scripts/telegram-send.sh`) does the real work — reads bot token/chat ID from a gitignored project-local JSON file and POSTs to Telegram's `sendMessage` endpoint via `curl`. A global, personal command file (`~/.claude/commands/telegram-send.md`, outside this repo) registers `/telegram-send` for this user and simply shells out to that script with the typed message.

**Tech Stack:** Bash, `curl`, `jq` (with a `python3` fallback since `jq` isn't a guaranteed dependency of this repo), Claude Code custom slash commands.

## Global Constraints

- Personal to this user only — the command file lives in `~/.claude/commands/`, never in this repo.
- Functionally scoped to this project only — secrets live in `.claude/telegram.local.json` inside arcade-vault; the command does nothing useful elsewhere.
- `.claude/telegram.local.json` must never be committed — add a specific `.gitignore` entry for it (not a blanket `.claude/` ignore, since `.claude/agents` and `.claude/skills` are tracked).
- Plain text only — no photos, files, or Markdown/HTML parse modes.
- No retry/backoff — a single attempt per invocation.
- Errors must be explicit and actionable (missing config, missing message, Telegram API failure) — never a silent success or a raw stack trace.

---

### Task 1: Core script — `telegram-send.sh`

**Files:**
- Create: `.claude/scripts/telegram-send.sh`
- Modify: `.gitignore` (add `.claude/telegram.local.json`)

**Interfaces:**
- Consumes: nothing from other tasks (this is the foundation).
- Produces: an executable `.claude/scripts/telegram-send.sh <mensaje>` that:
  - exits `1` with a usage message on stderr if no message argument is given
  - exits `1` with `telegram-send: no configurado en este proyecto (falta .claude/telegram.local.json)` on stderr if the config file is missing
  - reads `bot_token` / `chat_id` from `.claude/telegram.local.json` (path resolved relative to the script's own location, overridable via `TELEGRAM_CONFIG_FILE` env var for testing)
  - on success prints `telegram-send: mensaje enviado` and exits `0`
  - on a non-200 Telegram response or a `curl` failure, prints the failure detail to stderr and exits `1`

- [ ] **Step 1: Create the script directory and file**

```bash
mkdir -p .claude/scripts
```

Write `.claude/scripts/telegram-send.sh`:

```bash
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
```

Make it executable:

```bash
chmod +x .claude/scripts/telegram-send.sh
```

- [ ] **Step 2: Add the gitignore entry**

Add this line to `.gitignore` (e.g. near the bottom, own section):

```
# telegram-send (personal, local secrets)
.claude/telegram.local.json
```

- [ ] **Step 3: Verify the usage-error path**

Run: `.claude/scripts/telegram-send.sh`
Expected: prints `uso: telegram-send.sh <mensaje>` to stderr, exits `1`.

- [ ] **Step 4: Verify the missing-config-error path**

Run (from repo root, with no `.claude/telegram.local.json` present yet):
`.claude/scripts/telegram-send.sh "hola"`
Expected: prints `telegram-send: no configurado en este proyecto (falta .claude/telegram.local.json)` to stderr, exits `1`.

- [ ] **Step 5: Verify the Telegram-failure path with fake credentials**

```bash
cat > /tmp/telegram-fixture.json <<'EOF'
{"bot_token": "000000:FAKE-TOKEN-FOR-TESTING", "chat_id": "12345"}
EOF
TELEGRAM_CONFIG_FILE=/tmp/telegram-fixture.json .claude/scripts/telegram-send.sh "prueba"
rm /tmp/telegram-fixture.json
```

Expected: real call to Telegram's API rejects the fake token — script prints `telegram-send: fallo el envio (HTTP 401): ...` (or similar 4xx) to stderr and exits `1`. This confirms the non-200 handling works without needing real secrets or sending an actual message.

- [ ] **Step 6: Verify `.gitignore` actually ignores the config path**

```bash
touch .claude/telegram.local.json
git status --short .claude/telegram.local.json
rm .claude/telegram.local.json
```

Expected: no output from `git status` (file is ignored, not untracked).

- [ ] **Step 7: Commit**

```bash
git add .claude/scripts/telegram-send.sh .gitignore
git commit -m "feat: add telegram-send.sh script for personal notifications"
```

---

### Task 2: Global slash command wrapper

**Files:**
- Create: `~/.claude/commands/telegram-send.md` (outside this repo, in the user's home directory)

**Interfaces:**
- Consumes: `.claude/scripts/telegram-send.sh <mensaje>` from Task 1 (invoked with cwd = whatever project the user is in when they run `/telegram-send`).
- Produces: the `/telegram-send <mensaje>` slash command, usable in any Claude Code session for this user; only functional in a directory that has `.claude/scripts/telegram-send.sh` + `.claude/telegram.local.json` (currently just arcade-vault).

- [ ] **Step 1: Create the commands directory if needed**

```bash
mkdir -p ~/.claude/commands
```

- [ ] **Step 2: Write the command file**

Write `~/.claude/commands/telegram-send.md`:

```markdown
---
description: Envía un mensaje a Telegram usando el bot configurado en el proyecto actual (personal, solo funciona donde exista .claude/scripts/telegram-send.sh + .claude/telegram.local.json).
argument-hint: <mensaje>
allowed-tools: Bash(.claude/scripts/telegram-send.sh *)
---

!`.claude/scripts/telegram-send.sh "$ARGUMENTS"`
```

- [ ] **Step 3: Verify the file is valid and wired to the same script**

```bash
cat ~/.claude/commands/telegram-send.md
```

Expected: frontmatter has `description`, `argument-hint`, `allowed-tools`; body's `!` line matches Task 1's script path exactly (`.claude/scripts/telegram-send.sh "$ARGUMENTS"`).

- [ ] **Step 4: Sanity-check the underlying call directly (still no real secrets needed)**

From the arcade-vault repo root:

```bash
cat > /tmp/telegram-fixture.json <<'EOF'
{"bot_token": "000000:FAKE-TOKEN-FOR-TESTING", "chat_id": "12345"}
EOF
TELEGRAM_CONFIG_FILE=/tmp/telegram-fixture.json .claude/scripts/telegram-send.sh "prueba desde el wrapper"
rm /tmp/telegram-fixture.json
```

Expected: same HTTP 4xx failure behavior as Task 1 Step 5 — confirms the exact invocation the command file performs works end-to-end up to the Telegram API call.

- [ ] **Step 5: Manual verification note (not scriptable)**

This step can't be automated by a worker in this session: in a **new** Claude Code session (global commands are picked up at session start), run `/telegram-send "prueba"` inside the arcade-vault project and confirm the command is recognized and produces the same output as Step 4. Flag this explicitly to the user rather than claiming it's verified.

No commit for this task — the file lives outside the repo.

---

### Task 3: Provision real credentials and end-to-end smoke test

**Files:**
- Create: `.claude/telegram.local.json` (gitignored by Task 1 — never committed)

**Interfaces:**
- Consumes: `bot_token` / `chat_id` values, obtained directly from the user in conversation (not derivable from code) — do not proceed with placeholder values.
- Produces: a working, real `.claude/telegram.local.json` that Task 1's script reads.

- [ ] **Step 1: Get real credentials from the user**

If not already provided, ask the user directly (in chat, not via any tracked file) for their Telegram bot token and chat ID.

- [ ] **Step 2: Write the config file**

```bash
cat > .claude/telegram.local.json <<EOF
{"bot_token": "<real bot token>", "chat_id": "<real chat id>"}
EOF
```

Do not echo the file's contents back verbatim in any commit message, log, or confirmation text — confirm success without re-printing the token.

- [ ] **Step 3: Run a real end-to-end smoke test**

```bash
.claude/scripts/telegram-send.sh "Arcade Vault: telegram-send configurado correctamente"
```

Expected: prints `telegram-send: mensaje enviado`, exits `0`.

- [ ] **Step 4: Confirm with the user**

Ask the user to confirm the message actually arrived in the target Telegram chat. If it didn't arrive despite exit `0`, double check the `chat_id` (a common failure mode is an unstarted chat with the bot — the user must have messaged the bot at least once, or added it to the target group, before `sendMessage` will succeed).

- [ ] **Step 5: Confirm nothing sensitive is staged**

```bash
git status --short
```

Expected: `.claude/telegram.local.json` does not appear (ignored). No commit needed for this task.

---

## Self-Review Notes

- **Spec coverage:** all three design-doc components (global command, tracked script, gitignored config) map to Task 2, Task 1, and Task 3 respectively; error handling (missing config, missing arg, API failure) is implemented and exercised in Task 1 Steps 3–5; the `.gitignore`-specific-line requirement is Task 1 Step 2, verified in Step 6.
- **Type/interface consistency:** the script's argument contract (`telegram-send.sh <mensaje>` reading `$1`) is defined once in Task 1 and reused verbatim by Task 2's command body and Task 3's smoke test — no renaming drift.
- **No real secrets in the plan:** Task 3 explicitly defers to live user input rather than inventing placeholder credentials.
