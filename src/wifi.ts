import { AttachmentBuilder, type ChatInputCommandInteraction, EmbedBuilder, MessageFlags } from "discord.js";
import type { createGuestRadius } from "./guest-radius.js";
import { unix } from "./timestamp.js";
import { toWifiProfile } from "./wifi-profile.js";
import { type createWifiProfiles, toProfilePath } from "./wifi-profiles.js";
import { toQrPng, toWifiUri } from "./wifi-qr.js";

// Discord cuts a message off at 2000 characters.
const listedAtMost = 30;

// An account is kept under the ID a guest types to join the Wi-Fi: the Discord username of whoever asks with
// /wifi, or an ID an owner makes up. Its note is the Discord user ID of the person who asked for it.
// `ssid` is the name of the Wi-Fi, and `domain` the name on its certificate, which an Android phone asks for.
// An iPhone downloads its profile from under `publicUrl`, signed by `sign` if there is a certificate to sign with.
export const createWifi = (
  guestRadius: ReturnType<typeof createGuestRadius>,
  profiles: ReturnType<typeof createWifiProfiles>,
  {
    ssid,
    domain,
    publicUrl,
    sign = async (profile) => profile,
  }: { ssid: string; domain: string; publicUrl: string; sign?: (profile: string) => Promise<string | Buffer> },
) => ({
  show: async (interaction: ChatInputCommandInteraction, id: string) => {
    await interaction.deferReply({ flags: MessageFlags.Ephemeral });
    const { account, issued } = await guestRadius.issue(id, interaction.user.id).catch(async (error: unknown) => {
      await interaction.editReply("アカウントを取得できませんでした。");
      throw error;
    });
    const { password } = account.pending;

    // An Android phone reads the Wi-Fi itself from its QR code. An iPhone cannot, and reads where its profile is.
    const profile = await sign(toWifiProfile({ ssid, domain, id, password })).catch(async (error: unknown) => {
      await interaction.editReply("iPhone 用のプロファイルを作れませんでした。");
      throw error;
    });
    const { token, expiresAt } = profiles.offer(profile);
    const profileUrl = new URL(toProfilePath(token), publicUrl).href;
    const [android, iphone] = await Promise.all([toQrPng(toWifiUri({ ssid, id, password })), toQrPng(profileUrl)]);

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
              `この iPhone で繋ぐなら [プロファイル](${profileUrl}) を Safari で開いてください。`,
              `QR コードとリンクは <t:${unix(expiresAt)}:R> に使えなくなります。`,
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
        `<@${note}> \`${username}\`: ${devices.length} 台${pending === undefined ? "" : "、未使用のパスワードあり"}`,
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
});
