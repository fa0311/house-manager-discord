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
/wifi      Show your guest Wi-Fi ID and the password for your next device, with QR codes to join by.

/admin door invite @user 3h   Give access without waiting for a request.
/admin door revoke @user      Take access back.
/admin wifi list              Show every account, who asked for it and how many devices use it.
/admin wifi issue front-desk  Make an account under an ID of your choice.
/admin wifi revoke front-desk Remove an account. A device using it stays until it reconnects.
```

Everything under `/admin` is for owners only.

Nothing tracks who is actually inside, since people also come and go without the bot.
`/permissions` shows who is allowed in, which is what the bot does know.

Durations are `<number>` followed by `m`, `h` or `d`. Approved windows are kept in memory, so
they are gone after a restart. A request has no deadline: its buttons keep working.
Change Request turns the request down without granting anything, and the person can ask again.

A guest Wi-Fi account lasts until an owner revokes it. Its ID is the Discord username of the person, or an ID an owner chose, and each device has a password of its own: `/wifi` shows the one for the next device.
Everyone sees who issued a password or revoked an account, but the passwords are shown only to their owner.
The accounts are kept by [guest-radius](https://github.com/fa0311/guest-radius), and so is the history of who was connected when. The bot keeps no list of its own. The note of an account is the Discord user ID of whoever asked for the password of its next device and the channel they asked in, as `user:channel`.

When a device joins an account for the first time, the bot says so in that channel and mentions that person. It hears of it from the [events](https://github.com/fa0311/guest-radius#history) of guest-radius, and when the connection is lost it asks for what happened in between. It tells of no device that joined while the bot itself was not running.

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

Run [guest-radius](https://github.com/fa0311/guest-radius) and set the guest Wi-Fi to WPA3-Enterprise with it, as its README describes. `GUEST_RADIUS_URL` is where the bot reaches its API.

`/wifi` shows two QR codes with the ID and the password, which are the [invitation](https://github.com/fa0311/guest-radius#invitations) of guest-radius, so set it up to make them. One holds the Wi-Fi itself, for an Android phone that reads such a QR code. An iPhone does not, so the other holds a link to a configuration profile, which guest-radius serves.

`GUEST_WIFI_DOMAIN` is the domain of the certificate guest-radius is given. The bot shows it with each account, because an Android phone asks for it.

### 6. Configure and run

| Variable            | Meaning                                                            |
| ------------------- | ------------------------------------------------------------------ |
| `DISCORD_TOKEN`     | Bot token                                                          |
| `GUILD_ID`          | The one Discord server this bot serves                             |
| `OWNER_IDS`         | Comma separated Discord user IDs of the owners                     |
| `HA_URL`            | Home Assistant base URL                                            |
| `HA_TOKEN`          | Home Assistant long-lived access token                             |
| `HA_LOCK_ENTITY`    | Lock entity of the door, such as `lock.front_door`                 |
| `MADORI_SNAP_URL`   | Base URL of [madori-snap](https://github.com/fa0311/madori-snap)   |
| `GUEST_RADIUS_URL`  | Base URL of [guest-radius](https://github.com/fa0311/guest-radius) |
| `GUEST_WIFI_DOMAIN` | Domain of the certificate of the guest Wi-Fi                       |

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
