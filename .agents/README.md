# Antigravity Telegram Session Notifications

This folder configures an Antigravity `Stop` lifecycle hook ([`hooks.json`](./hooks.json) + [`notify-telegram.sh`](./notify-telegram.sh) + [`telegram_formatter.py`](./telegram_formatter.py)) that pings you on Telegram whenever an agent session finishes and becomes idle.

All credentials are stored in **macOS Keychain** so no secrets ever live inside the git repository.

---

## What Each Notification Includes

- **Session Title & Summary (≤50 words):** Uses Antigravity's conversation title (via `ConversationService/GetConversation`, with a prompt fallback) and a concise deterministic summary extracted from the final assistant response.
- **Context Window Usage & Remaining:** Exact current context tokens (`input_tokens + cache_read_tokens + output_tokens` from the latest model step) vs. the active model's context window, with remaining capacity and a progress bar.
- **Token Distribution & Approximate Pricing:** Proportions of context consumed by `Files` (including an indented per-file breakdown with exact paths, `%` of context, and est. cost), `System prompt` (measured directly from the initial model call), `Shell tools`, `Other tools`, `Assistant`, and `User`, scaled to sum to 100% of the exact reported context tokens — alongside an approximate USD cost per category and for the full session based on each turn's actual model (`input`, `cache_read`, and `output` rates, with output token costs attributed to `Assistant`).
- **Cumulative Session Totals:** Total uncached input, cache-read (with cache hit %), and output tokens across all turns in the session.
- **Direct Remote Link:** Deep link to the exact conversation when `agy-remote-url` is configured.

---

## Keychain Keys

| Keychain Service Name (`-s`) | Required | Value |
| :--- | :--- | :--- |
| `agy-telegram-bot-token` | **Yes** | Bot API token from `@BotFather` (e.g. `123456789:AA...`). |
| `agy-telegram-chat-id` | Recommended *(auto-cached if omitted)* | Your numeric Telegram chat ID (for a 1-on-1 bot DM, this is your personal Telegram User ID, e.g. `482910384`; for a group, `-100...`). |
| `agy-remote-url` | Optional | Your Antigravity Remote Control URL (`https://antigravity.google.com/r/<instance-id>`) or bare `<instance-id>` so notifications link directly to the exact conversation. Falls back to `https://antigravity.google.com` if unset. |

---

## Setup

Run these commands in your local Terminal. Using `-w` at the end prompts interactively with hidden input so secrets are never written to `~/.zsh_history`. Using `-U` updates an existing entry in place.

### 1. Save the Telegram Bot Token (required)
Create a bot with **`@BotFather`** (`/newbot` or `/revoke` to rotate an existing token), then store it:

```bash
security add-generic-password -U -a "$USER" -s "agy-telegram-bot-token" -w
```

### 2. Save Your Telegram Chat ID
1. Open your bot in Telegram and send it at least one message (e.g. `/start` or `hi`) so Telegram allows the bot to message you. *(The bot will not reply to `/start` — that is expected because no server is running.)*
2. Find your numeric Telegram User ID by messaging **`@userinfobot`** in Telegram, then save it:

```bash
security add-generic-password -U -a "$USER" -s "agy-telegram-chat-id" -w
```

> **Auto-discovery fallback:** If `agy-telegram-chat-id` is not set yet, `notify-telegram.sh` will automatically look up the latest chat from Telegram's `getUpdates` queue on its first run and save it into Keychain under `agy-telegram-chat-id`.

### 3. Save Your Antigravity Remote Control Link (optional)
To make the link in Telegram jump straight to the exact conversation on mobile/web:

1. In Antigravity, open **Settings → Environments → Remote Control** and toggle **Enable Remote Control** on.
2. Copy your instance link (`https://antigravity.google.com/r/<instance-id>`).
3. Store it in Keychain:

```bash
security add-generic-password -U -a "$USER" -s "agy-remote-url" -w
```

---

## Managing Keychain Entries

Check whether an entry exists (without printing the secret):

```bash
security find-generic-password -a "$USER" -s "agy-telegram-bot-token" >/dev/null && echo "Found" || echo "Missing"
```

Delete an entry:

```bash
security delete-generic-password -a "$USER" -s "agy-telegram-bot-token"
security delete-generic-password -a "$USER" -s "agy-telegram-chat-id"
security delete-generic-password -a "$USER" -s "agy-remote-url"
```

---

## Testing & Toggling

### Manual test from Terminal
```bash
echo '{"conversationId":"test-session","cwd":"'"$PWD"'","lastUserInput":"Manual hook test","terminationReason":"NO_TOOL_CALL","fullyIdle":true}' \
  | .agents/notify-telegram.sh
```
Expected stdout is `{"decision":"stop"}`, and a test notification should arrive in Telegram.

### Temporarily disable notifications
Set `"enabled": false` in [`.agents/hooks.json`](./hooks.json).

### Optional hardening
To prevent the AI agent from querying Keychain via terminal commands while still allowing this host-executed `Stop` hook to read it, add `security` (or `security find-generic-password`) to **Settings → Command Denylist** in Antigravity.
