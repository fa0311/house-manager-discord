import { setTimeout as sleep } from "node:timers/promises";
import { type ChatInputCommandInteraction, MessageFlags } from "discord.js";
import { DurationInputSchema, durationHint } from "./duration-input.js";
import { unix } from "./timestamp.js";
import type { createUnifi } from "./unifi.js";
import { staleVouchers, voucherWithCode } from "./voucher-filter.js";

// A voucher nobody has entered this long after it was issued is removed.
const unusedLifetime = Temporal.Duration.from({ minutes: 10 });
// Discord cuts a message off at 2000 characters.
const listedAtMost = 40;

export const createWifi = (unifi: ReturnType<typeof createUnifi>) => {
  // Runs before the commands below and once a voucher's unused lifetime is over, so nothing is scheduled or stored.
  const sweep = async () => {
    await unifi.removeVouchers(staleVouchers(Temporal.Now.instant().subtract(unusedLifetime)));
  };

  return {
    issue: async (interaction: ChatInputCommandInteraction, input: string, guestLimit: number) => {
      const timeLimit = DurationInputSchema.safeParse(input);
      if (!timeLimit.success) {
        await interaction.reply({ content: durationHint, flags: MessageFlags.Ephemeral });
        return;
      }

      // Everyone sees who issued a voucher, and only that person sees its code.
      await interaction.deferReply();
      await sweep().catch(console.error);
      const voucher = await unifi
        .createVoucher({ name: interaction.user.username, timeLimit: timeLimit.data, guestLimit })
        .catch(async (error: unknown) => {
          await interaction.editReply("バウチャーを発行できませんでした。");
          throw error;
        });
      // A few seconds late, so the voucher is past its lifetime by the gateway's clock too.
      void sleep(unusedLifetime.total("milliseconds") + 5_000)
        .then(sweep)
        .catch(console.error);

      await interaction.editReply(
        `${interaction.user} がゲスト Wi-Fi のバウチャーを発行しました。${guestLimit} 台まで、最初に接続してから **${input}** 使えます。`,
      );
      await interaction.followUp({
        content: `コード: \`${voucher.code}\`\n<t:${unix(voucher.createdAt.add(unusedLifetime))}:t> までに入力してください。`,
        flags: MessageFlags.Ephemeral,
      });
    },

    list: async (interaction: ChatInputCommandInteraction) => {
      await interaction.deferReply({ flags: MessageFlags.Ephemeral });
      await sweep().catch(console.error);
      const vouchers = await unifi.listVouchers().catch(async (error: unknown) => {
        await interaction.editReply("バウチャーを取得できませんでした。");
        throw error;
      });
      if (vouchers.length === 0) {
        await interaction.editReply("バウチャーはありません。");
        return;
      }

      const lines = vouchers.map(
        ({ code, name, expiresAt }) =>
          `\`${code}\` ${name}: ${expiresAt === undefined ? "未使用" : `使用中、<t:${unix(expiresAt)}:R> に失効`}`,
      );
      await interaction.editReply(
        [
          ...lines.slice(0, listedAtMost),
          ...(lines.length > listedAtMost ? [`ほか ${lines.length - listedAtMost} 件`] : []),
        ].join("\n"),
      );
    },

    revoke: async (interaction: ChatInputCommandInteraction) => {
      // The portal shows a code as 12345-67890, the API keeps it without the hyphen.
      const code = interaction.options.getString("code", true).replaceAll(/[\s-]/g, "");
      await interaction.deferReply({ flags: MessageFlags.Ephemeral });
      const removed = await unifi.removeVouchers(voucherWithCode(code)).catch(async (error: unknown) => {
        await interaction.editReply("バウチャーを取り消せませんでした。");
        throw error;
      });
      if (removed === 0) {
        await interaction.editReply(`コード \`${code}\` のバウチャーはありません。`);
        return;
      }
      await interaction.editReply(`コード \`${code}\` のバウチャーを取り消しました。`);
      await interaction.followUp(`${interaction.user} がゲスト Wi-Fi のバウチャーを取り消しました。`);
    },
  };
};
