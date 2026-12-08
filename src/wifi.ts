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

      await interaction.deferReply({ flags: MessageFlags.Ephemeral });
      await sweep().catch(console.error);
      const voucher = await unifi
        .createVoucher({ name: interaction.user.username, timeLimit: timeLimit.data, guestLimit })
        .catch(async (error: unknown) => {
          await interaction.editReply("発行できませんでした。");
          throw error;
        });
      // A few seconds late, so the voucher is past its lifetime by the gateway's clock too.
      void sleep(unusedLifetime.total("milliseconds") + 5_000)
        .then(sweep)
        .catch(console.error);

      await interaction.editReply(
        `\`${voucher.code}\` <t:${unix(voucher.createdAt.add(unusedLifetime))}:t> までに入力`,
      );
    },

    list: async (interaction: ChatInputCommandInteraction) => {
      await interaction.deferReply({ flags: MessageFlags.Ephemeral });
      await sweep().catch(console.error);
      const vouchers = await unifi.listVouchers().catch(async (error: unknown) => {
        await interaction.editReply("取得できませんでした。");
        throw error;
      });
      if (vouchers.length === 0) {
        await interaction.editReply("なし");
        return;
      }

      const lines = vouchers.map(
        ({ code, name, expiresAt }) =>
          `\`${code}\` ${name} ${expiresAt === undefined ? "未使用" : `<t:${unix(expiresAt)}:R> まで`}`,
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
        await interaction.editReply("取り消せませんでした。");
        throw error;
      });
      await interaction.editReply(removed === 0 ? "見つかりません。" : "取り消しました。");
    },
  };
};
