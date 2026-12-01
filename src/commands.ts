import { SlashCommandBuilder } from "discord.js";

export const slashCommands = [
  new SlashCommandBuilder()
    .setName("join")
    .setDescription("ドアを開ける。許可がなければ、または時間を指定すると join をリクエストする")
    .addStringOption((option) =>
      option.setName("duration").setDescription("リクエストする時間 (例: 30m, 1h, 2d)"),
    )
    .toJSON(),
  new SlashCommandBuilder().setName("leave").setDescription("ドアの鍵を閉める").toJSON(),
  new SlashCommandBuilder().setName("status").setDescription("家の状態を見る").toJSON(),
  new SlashCommandBuilder().setName("permissions").setDescription("join できる人と期限を見る").toJSON(),
  new SlashCommandBuilder()
    .setName("invite")
    .setDescription("リクエストなしで join を許可する (家主のみ)")
    .addUserOption((option) => option.setName("user").setDescription("許可する人").setRequired(true))
    .addStringOption((option) =>
      option.setName("duration").setDescription("許可する時間 (例: 30m, 1h, 2d)").setRequired(true),
    )
    .toJSON(),
  new SlashCommandBuilder()
    .setName("revoke")
    .setDescription("join の許可を取り消す (家主のみ)")
    .addUserOption((option) => option.setName("user").setDescription("取り消す人").setRequired(true))
    .toJSON(),
];
