import { type ChatInputCommandInteraction, MessageFlags } from "discord.js";
import type { createGuestRadius } from "./guest-radius.js";
import { unix } from "./timestamp.js";

// Discord cuts a message off at 2000 characters.
const listedAtMost = 30;

// An account is kept under the Discord username, which is what a guest types as the ID of the Wi-Fi.
// Its note is the Discord user ID, which stays the same when the person changes that username.
// `domain` is the name on the certificate of the Wi-Fi, which an Android phone asks for.
export const createWifi = (guestRadius: ReturnType<typeof createGuestRadius>, domain: string) => ({
  show: async (interaction: ChatInputCommandInteraction) => {
    await interaction.deferReply({ flags: MessageFlags.Ephemeral });
    const { account, issued } = await guestRadius
      .issue(interaction.user.username, interaction.user.id)
      .catch(async (error: unknown) => {
        await interaction.editReply("アカウントを取得できませんでした。");
        throw error;
      });

    await interaction.editReply(
      [
        `ID: \`${interaction.user.username}\``,
        `パスワード: \`${account.pending.password}\``,
        `- **Android**: CA 証明書を「システム証明書を使用」にして、ドメインに \`${domain}\` を入れてください。`,
        "- **iPhone**: 表示された証明書を信頼してください。",
        "- **2 台目以降**: 端末ごとにパスワードが要ります。もう一度 `/wifi` で出してください。",
        ...(account.devices.length === 0 ? [] : ["", "接続済みの端末のパスワード"]),
        ...account.devices.map(({ password, joinedAt }) => `- <t:${unix(joinedAt)}:f> に接続: \`${password}\``),
      ].join("\n"),
    );
    // Everyone sees that a password was issued, and only its owner sees it.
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
    const user = interaction.options.getUser("user", true);
    await interaction.deferReply();
    const revoked = await guestRadius.revoke(user.username).catch(async (error: unknown) => {
      await interaction.editReply("アカウントを取り消せませんでした。");
      throw error;
    });
    await interaction.editReply(
      revoked
        ? `${interaction.user} が ${user} のゲスト Wi-Fi のアカウントを取り消しました。`
        : `${user} のアカウントはありません。`,
    );
  },
});
