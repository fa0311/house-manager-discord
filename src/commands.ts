import { SlashCommandBuilder } from "discord.js";

export const slashCommands = [
  new SlashCommandBuilder()
    .setName("join")
    .setDescription("ドアを開ける。時間を指定すると join をリクエストする")
    .addStringOption((option) =>
      option.setName("duration").setDescription("リクエストする時間 (例: 30m, 1h, 2d)"),
    )
    .toJSON(),
  new SlashCommandBuilder().setName("leave").setDescription("ドアの鍵を閉める").toJSON(),
];
