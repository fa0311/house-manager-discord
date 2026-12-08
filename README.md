# house-manager-discord

House manager bot for one Discord server. It lets friends ask to come in, and opens the door once an owner approves.

## Commands

```text
/join 1h   Ask for one hour of access. Owners answer with the Approve or Change Request button.
/join      Unlock the door. Owners and anyone inside an approved window get in at once.
           For anyone else it asks an owner, and Approve opens the door that one time.
/leave     Lock the door. Works for everyone on the server, and leaves approved windows as they are.
/status    Show the house: the floor plan with the state of each device, drawn by madori-snap.
/permissions          Show who may open the door and until when.
/wifi      Issue a guest Wi-Fi voucher: one device, three days from the first connection.

/admin door invite @user 3h   Give access without waiting for a request.
/admin door revoke @user      Take access back.
/admin wifi list              Show every voucher, who issued it and how long it lasts.
/admin wifi issue 7d 2        Issue a voucher with a time and a number of devices of your choice.
/admin wifi revoke 1234567890 Remove a voucher. A device using it is disconnected.
```

Everything under `/admin` is for owners only.

Nothing tracks who is actually inside, since people also come and go without the bot.
`/permissions` shows who is allowed in, which is what the bot does know.

Durations are `<number>` followed by `m`, `h` or `d`. Approved windows are kept in memory, so
they are gone after a restart. A request has no deadline: its buttons keep working.
Change Request turns the request down without granting anything, and the person can ask again.

A voucher is shown only to the person who asked for it, and carries their Discord name as its note in UniFi.
One that nobody enters within ten minutes is removed, and so is one whose time is up. The bot keeps no list
of its own: it removes them when the ten minutes are over and before it issues or lists vouchers.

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

The token can do whatever its user can do. The bot only uses it to lock and unlock `HA_LOCK_ENTITY`.

### 5. Set up the guest Wi-Fi

In UniFi Network, create a guest Wi-Fi whose hotspot portal asks for a voucher. Its name is `UNIFI_GUEST_SSID`.

Then create an API key in the **Integrations** section of UniFi Network. It is shown once. This is `UNIFI_API_KEY`.

The bot talks to the gateway itself at `UNIFI_URL` and does not check its certificate, which the gateway signed itself.

### 6. Configure and run

| Variable           | Meaning                                                          |
| ------------------ | ---------------------------------------------------------------- |
| `DISCORD_TOKEN`    | Bot token                                                        |
| `GUILD_ID`         | The one Discord server this bot serves                           |
| `OWNER_IDS`        | Comma separated Discord user IDs of the owners                   |
| `HA_URL`           | Home Assistant base URL                                          |
| `HA_TOKEN`         | Home Assistant long-lived access token                           |
| `HA_LOCK_ENTITY`   | Lock entity of the door, such as `lock.front_door`               |
| `MADORI_SNAP_URL`  | Base URL of [madori-snap](https://github.com/fa0311/madori-snap) |
| `UNIFI_URL`        | Base URL of the UniFi gateway, such as `https://192.168.1.1`     |
| `UNIFI_API_KEY`    | UniFi Network API key                                            |
| `UNIFI_GUEST_SSID` | Name of the guest Wi-Fi, shown next to each voucher              |

`/status` posts `/floorplan.png` of madori-snap. Which devices it shows, and where, is set in the layout of madori-snap.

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
