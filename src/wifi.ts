import { type ChatInputCommandInteraction, MessageFlags } from "discord.js";
import type { createGuestRadius } from "./guest-radius.js";

// Discord cuts a message off at 2000 characters.
const listedAtMost = 30;

// `domain` is the name on the certificate of the Wi-Fi, which an Android phone asks for.
export const createWifi = (guestRadius: ReturnType<typeof createGuestRadius>, domain: string) => ({
  issue: async (interaction: ChatInputCommandInteraction, deviceLimit: number) => {
    // Everyone sees that an account was issued, by the name Discord puts above the reply, and only that person sees it.
    await interaction.deferReply();
    const account = await guestRadius
      .issue({ note: interaction.user.username, deviceLimit })
      .catch(async (error: unknown) => {
        await interaction.editReply("アカウントを発行できませんでした。");
        throw error;
      });

    await interaction.editReply(`ゲスト Wi-Fi のアカウントを発行しました。${deviceLimit} 台まで使えます。`);
    await interaction.followUp({
      content: [
        `ID: \`${account.username}\``,
        `パスワード: \`${account.password}\``,
        `Android は CA 証明書を「システム証明書を使用」にして、ドメインに \`${domain}\` を入れてください。`,
        "iPhone は表示された証明書を信頼してください。",
      ].join("\n"),
      flags: MessageFlags.Ephemeral,
    });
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
      ({ username, note, deviceLimit, devices }) => `\`${username}\` ${note}: ${devices.length}/${deviceLimit} 台`,
    );
    await interaction.editReply(
      [
        ...lines.slice(0, listedAtMost),
        ...(lines.length > listedAtMost ? [`ほか ${lines.length - listedAtMost} 件`] : []),
      ].join("\n"),
    );
  },

  revoke: async (interaction: ChatInputCommandInteraction) => {
    await interaction.deferReply();
    const revoked = await guestRadius
      .revoke(interaction.options.getString("id", true).trim())
      .catch(async (error: unknown) => {
        await interaction.editReply("アカウントを取り消せませんでした。");
        throw error;
      });
    await interaction.editReply(
      revoked ? "ゲスト Wi-Fi のアカウントを取り消しました。" : "その ID のアカウントはありません。",
    );
  },
});
