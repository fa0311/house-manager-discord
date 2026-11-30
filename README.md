# house-manager-discord

House manager bot for one Discord server. It lets friends ask to come in, and opens the door once an owner says LGTM.

## Commands

```text
/join 1h   Ask for one hour of access. The message gets an LGTM button only owners can press.
/join      Unlock the door. Works for owners, and for anyone inside an approved window.
```

Durations are `<number>` followed by `m`, `h` or `d`. Approved windows are kept in memory, so
they are gone after a restart. A request has no deadline: its LGTM button keeps working.

## Setup

```bash
pnpm install
cp .env.example .env
pnpm dev
```

| Variable         | Meaning                                              |
| ---------------- | ---------------------------------------------------- |
| `DISCORD_TOKEN`  | Bot token                                            |
| `GUILD_ID`       | The one Discord server this bot serves               |
| `OWNER_IDS`      | Comma separated Discord user IDs that may press LGTM |
| `HA_URL`         | Home Assistant base URL                              |
| `HA_TOKEN`       | Home Assistant long-lived access token               |
| `HA_LOCK_ENTITY` | Lock entity to unlock, such as `lock.front_door`     |
