# `/telegram-send` command — design

## Purpose

A personal Claude Code slash command, `/telegram-send <mensaje>`, that posts a
text message to a Telegram chat via the Telegram Bot API's `sendMessage`
endpoint. Used for ad-hoc notifications (e.g. "avísame cuando termine X") from
inside a Claude Code session.

Scope: this user only, this project only. Not shared with other collaborators
on this repo, not committed as a working feature of the Arcade Vault app —
it's local tooling, unrelated to the `specs/NN-slug.md` game/feature specs
tracked elsewhere in this repo.

## Architecture

Three pieces, three different visibility levels:

1. **`~/.claude/commands/telegram-send.md`** (global, personal, outside any
   repo). Registers the `/telegram-send` slash command for this user across
   all projects. Frontmatter: `description`, `argument-hint: <mensaje>`,
   `allowed-tools` scoped to running the project's script. Body: calls
   `.claude/scripts/telegram-send.sh "$ARGUMENTS"` relative to the current
   working directory. Since it's registered globally but depends on a
   project-local script + config, it will only actually work when run from
   inside arcade-vault (or any other project that later adopts the same
   `.claude/scripts/telegram-send.sh` + `.claude/telegram.local.json` shape).

2. **`.claude/scripts/telegram-send.sh`** (tracked in this repo, no secrets).
   Does the real work:
   - Locates `.claude/telegram.local.json` relative to the script's own
     directory (so it works regardless of caller's cwd).
   - If missing, prints `telegram-send: no configurado en este proyecto
     (falta .claude/telegram.local.json)` to stderr and exits non-zero.
   - Reads `bot_token` and `chat_id` from that JSON via `jq` (falls back to a
     `python3 -c` one-liner if `jq` isn't installed, since `jq` isn't a
     guaranteed dependency of this repo).
   - Requires a non-empty message argument; if empty, prints usage and exits
     non-zero.
   - POSTs to `https://api.telegram.org/bot<TOKEN>/sendMessage` with
     `chat_id` and `text` via `curl -sS --data-urlencode`, capturing the HTTP
     status.
   - On non-200 or a curl failure, prints Telegram's error body (if any) and
     exits non-zero. On success, prints a short confirmation.

3. **`.claude/telegram.local.json`** (this repo, gitignored). Shape:
   ```json
   { "bot_token": "<telegram bot token>", "chat_id": "<telegram chat id>" }
   ```
   Created once by hand (or via a one-off command) with the real token/chat
   ID the user supplies directly in conversation — never typed into a
   tracked file.

## Data flow

```
/telegram-send "build terminó"
  -> ~/.claude/commands/telegram-send.md invokes
     .claude/scripts/telegram-send.sh "build terminó"
       -> reads .claude/telegram.local.json (bot_token, chat_id)
       -> curl POST https://api.telegram.org/bot<TOKEN>/sendMessage
       -> prints success/failure back to the Claude Code session
```

## Error handling

- No config file in current project → explicit "not configured here" message,
  no crash.
- Empty/missing message argument → usage message.
- Telegram API error (bad token, bad chat id, network failure) → surfaces
  Telegram's own error text plus a non-zero exit so Claude can relay it
  rather than silently claiming success.

## Out of scope

- No support for other Telegram API methods (photos, files, formatting modes)
  — plain text only.
- No retry/backoff logic — a single attempt per invocation.
- No attempt to make this work for other users of the repo; the whole point
  is it's personal to this user's machine.

## Git changes

- New (gitignored, not committed): `.claude/telegram.local.json`
- New (committed): `.claude/scripts/telegram-send.sh`
- New (outside repo, not committed): `~/.claude/commands/telegram-send.md`
- Modified: `.gitignore` — add `.claude/telegram.local.json`
