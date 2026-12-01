# house-manager-discord

House manager bot for one Discord server. It lets friends ask to come in, and opens the door once an owner approves.

## Commands

```text
/join 1h   Ask for one hour of access. Owners answer with the Approve or Change Request button.
/join      Unlock the door. Owners and anyone inside an approved window get in at once.
           For anyone else it asks an owner, and Approve opens the door that one time.
/leave     Lock the door. Works for everyone on the server, and leaves approved windows as they are.
/status    Show the house: the entities listed in HA_STATUS_ENTITIES, grouped by device.
/permissions          Show who may open the door and until when.
/invite @user 3h      Owners only. Give access without waiting for a request.
/revoke @user         Owners only. Take access back.
```

Nothing tracks who is actually inside, since people also come and go without the bot.
`/permissions` shows who is allowed in, which is what the bot does know.

Durations are `<number>` followed by `m`, `h` or `d`. Approved windows are kept in memory, so
they are gone after a restart. A request has no deadline: its buttons keep working.
Change Request turns the request down without granting anything, and the person can ask again.

## Setup

### 1. Create the Discord bot

1. Open the [Discord Developer Portal](https://discord.com/developers/applications) and press **New Application**. The name you give it is the name people see.
2. Under **Bot**, press **Reset Token** and copy the token. It is shown once. This is `DISCORD_TOKEN`.
3. Leave every **Privileged Gateway Intent** off. The bot needs none.

### 2. Invite it to the server

Copy the **Application ID** from **General Information** into this link and open it:

```text
https://discord.com/oauth2/authorize?client_id=APPLICATION_ID&scope=bot+applications.commands&permissions=0
```

Both scopes are required and no permission is. The same link comes out of **OAuth2 → OAuth2 URL Generator** with `bot` and `applications.commands` ticked. Inviting needs the **Manage Server** permission on that server.

If the bot joined without `applications.commands`, it logs `DiscordAPIError[50001]: Missing Access` on start and `/join` never shows up. Open the link again for the same server, then restart the bot. There is no need to kick it first.

### 3. Collect the IDs

Turn on **User Settings → Advanced → Developer Mode** in Discord. Then:

- `GUILD_ID`: right-click the server icon → **Copy Server ID**
- `OWNER_IDS`: right-click each person who may review requests → **Copy User ID**

### 4. Create the Home Assistant token

In Home Assistant, click your user name at the bottom left, open the **Security** tab, and press **Create token** under **Long-lived access tokens**. It is shown once. This is `HA_TOKEN`.

The token can do whatever its user can do, and its user must be an administrator: `/status` renders a template, which Home Assistant only allows for administrators.

### 5. Configure and run

| Variable             | Meaning                                            |
| -------------------- | -------------------------------------------------- |
| `DISCORD_TOKEN`      | Bot token                                          |
| `GUILD_ID`           | The one Discord server this bot serves             |
| `OWNER_IDS`          | Comma separated Discord user IDs of the owners     |
| `HA_URL`             | Home Assistant base URL                            |
| `HA_TOKEN`           | Home Assistant long-lived access token             |
| `HA_LOCK_ENTITY`     | Lock entity of the door, such as `lock.front_door` |
| `HA_STATUS_ENTITIES` | Comma separated entities that `/status` shows      |

`/status` shows one card per device, and under it each listed entity of that device with its state, translated
by Home Assistant into its own language. Entities without a value are left out, and every entity must belong
to a device. To change a label, rename the entity or its device in Home Assistant.

With Docker:

```yaml
services:
  house-manager-discord:
    image: ghcr.io/fa0311/house-manager-discord:latest
    restart: unless-stopped
    env_file:
      - .env
```

From source:

```bash
pnpm install
cp .env.example .env
pnpm dev
```

Slash commands are registered once at start, so restart the bot after changing the invite. It logs `Discord app ready: <name>` when it is up.
