import { setTimeout as wait } from "node:timers/promises";
import {
  AttachmentBuilder,
  type ChatInputCommandInteraction,
  type Client,
  EmbedBuilder,
  MessageFlags,
} from "discord.js";
import type { createGuestRadius } from "./guest-radius.js";
import { unix } from "./timestamp.js";
import { toArrival } from "./wifi-arrival.js";
import { fromNote, toNote } from "./wifi-note.js";
import { toQrPng } from "./wifi-qr.js";

// Discord cuts a message off at 2000 characters.
const listedAtMost = 30;

// How long to leave guest-radius alone before listening to it again, once the connection is lost.
const listenAgainAfter = 5_000;

// An account is kept under the ID a guest types to join the Wi-Fi: the Discord username of whoever asks with
// /wifi, or an ID an owner makes up. Its note is who asked for the password of its next device, and where.
// `domain` is the name on the certificate of the Wi-Fi, which an Android phone asks for.
export const createWifi = (guestRadius: ReturnType<typeof createGuestRadius>, domain: string) => ({
  show: async (interaction: ChatInputCommandInteraction, id: string) => {
    await interaction.deferReply({ flags: MessageFlags.Ephemeral });
    const { account, issued } = await guestRadius
      .issue(id, toNote({ userId: interaction.user.id, channelId: interaction.channelId }))
      .catch(async (error: unknown) => {
        await interaction.editReply("アカウントを取得できませんでした。");
        throw error;
      });
    const { password } = account.pending;

    // An Android phone reads the Wi-Fi itself from its QR code. An iPhone cannot, and reads where its profile is.
    const { wifi, profile } = await guestRadius.invite(id).catch(async (error: unknown) => {
      await interaction.editReply("QR コードを作れませんでした。");
      throw error;
    });
    const [android, iphone] = await Promise.all([toQrPng(wifi), toQrPng(profile.url)]);

    // The QR codes hold the password, and like the password only the person who asked sees them.
    await interaction.editReply({
      content: [`ID: \`${id}\``, `パスワード: \`${password}\``].join("\n"),
      embeds: [
        new EmbedBuilder()
          .setTitle("Android")
          .setDescription(
            `QR コードを読み取ってください。読み取れない端末では、CA 証明書を「システム証明書を使用」にして、ドメインに \`${domain}\` を入れてください。`,
          )
          .setImage("attachment://android.png"),
        new EmbedBuilder()
          .setTitle("iPhone")
          .setDescription(
            [
              "カメラで QR コードを読み取ってプロファイルをダウンロードし、「設定」からインストールしてください。",
              `この iPhone で繋ぐなら [プロファイル](${profile.url}) を Safari で開いてください。`,
              `QR コードとリンクは <t:${unix(profile.expiresAt)}:R> に使えなくなります。`,
            ].join("\n"),
          )
          .setImage("attachment://iphone.png"),
      ],
      files: [
        new AttachmentBuilder(android, { name: "android.png" }),
        new AttachmentBuilder(iphone, { name: "iphone.png" }),
      ],
    });
    // Everyone sees that a password was issued, and only the person who asked sees it.
    if (issued) {
      await interaction.followUp(`${interaction.user} がゲスト Wi-Fi のパスワードを発行しました。`);
    }
  },

  list: async (interaction: ChatInputCommandInteraction) => {
    await interaction.deferReply({ flags: MessageFlags.Ephemeral });
    const accounts = await guestRadius.list().catch(async (error: unknown) => {
      await interaction.editReply("アカウントを取得できませんでした。");
      throw error;
    });
    if (accounts.length === 0) {
      await interaction.editReply("アカウントはありません。");
      return;
    }

    const lines = accounts.map(
      ([username, { note, pending, devices }]) =>
        `<@${fromNote(note).userId}> \`${username}\`: ${devices.length} 台${pending === undefined ? "" : "、未使用のパスワードあり"}`,
    );
    await interaction.editReply(
      [
        ...lines.slice(0, listedAtMost),
        ...(lines.length > listedAtMost ? [`ほか ${lines.length - listedAtMost} 件`] : []),
      ].join("\n"),
    );
  },

  revoke: async (interaction: ChatInputCommandInteraction) => {
    const id = interaction.options.getString("id", true);
    await interaction.deferReply();
    const revoked = await guestRadius.revoke(id).catch(async (error: unknown) => {
      await interaction.editReply("アカウントを取り消せませんでした。");
      throw error;
    });
    await interaction.editReply(
      revoked
        ? `${interaction.user} がゲスト Wi-Fi のアカウント \`${id}\` を取り消しました。`
        : `\`${id}\` というアカウントはありません。`,
    );
  },

  // Tells of each device that joins an account for the first time from now on: in the channel its password
  // was asked for in, where everyone sees it, to the person who asked. Goes on until the process ends.
  announceArrivals: async (client: Client<true>) => {
    const announce = async ({ username, note, nth }: NonNullable<ReturnType<typeof toArrival>>) => {
      const { userId, channelId } = fromNote(note);
      const channel = channelId === undefined ? null : await client.channels.fetch(channelId).catch(() => null);
      if (channel === null || !channel.isSendable()) {
        console.log(`A new device joined the guest Wi-Fi as ${username}, and there is no channel to say so in`);
        return;
      }
      await channel.send({
        content: `<@${userId}> ゲスト Wi-Fi に新しい端末が繋がりました。(ID: \`${username}\`、${nth} 台目)`,
        allowedMentions: { users: [userId] },
      });
    };

    // guest-radius keeps what happened, so after a lost connection it is asked for everything since the
    // last event that was heard: at first, since now.
    let lastEventId: string | undefined = Temporal.Now.instant().toString();
    let lost = false;
    for (;;) {
      try {
        const events = await guestRadius.listen(lastEventId);
        lost = false;
        for await (const { id, event } of events) {
          lastEventId = id ?? lastEventId;
          const arrival = toArrival(event, event.first === true ? await guestRadius.list() : []);
          if (arrival !== undefined) {
            await announce(arrival).catch((error: unknown) => {
              console.error(error);
            });
          }
        }
      } catch (error) {
        // guest-radius may be away for a while. Once is enough to say so.
        if (!lost) {
          console.error(error);
        }
        lost = true;
      }
      await wait(listenAgainAfter);
    }
  },
});
