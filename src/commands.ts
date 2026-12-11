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
  new SlashCommandBuilder().setName("wifi").setDescription("ゲスト Wi-Fi の ID とパスワードを見る。新しい端末のパスワードも出す").toJSON(),
  new SlashCommandBuilder()
    .setName("admin")
    .setDescription("家主のみ")
    .addSubcommandGroup((group) =>
      group
        .setName("door")
        .setDescription("join の許可")
        .addSubcommand((subcommand) =>
          subcommand
            .setName("invite")
            .setDescription("リクエストなしで join を許可する")
            .addUserOption((option) => option.setName("user").setDescription("許可する人").setRequired(true))
            .addStringOption((option) =>
              option.setName("duration").setDescription("許可する時間 (例: 30m, 1h, 2d)").setRequired(true),
            ),
        )
        .addSubcommand((subcommand) =>
          subcommand
            .setName("revoke")
            .setDescription("join の許可を取り消す")
            .addUserOption((option) => option.setName("user").setDescription("取り消す人").setRequired(true)),
        ),
    )
    .addSubcommandGroup((group) =>
      group
        .setName("wifi")
        .setDescription("ゲスト Wi-Fi のアカウント")
        .addSubcommand((subcommand) => subcommand.setName("list").setDescription("アカウントの一覧を見る"))
        .addSubcommand((subcommand) =>
          subcommand
            .setName("issue")
            .setDescription("好きな ID でアカウントを作る")
            .addStringOption((option) => option.setName("id").setDescription("アカウントの ID").setRequired(true)),
        )
        .addSubcommand((subcommand) =>
          subcommand
            .setName("revoke")
            .setDescription("アカウントを取り消す。接続中の端末は繋ぎ直すまで使える")
            .addStringOption((option) => option.setName("id").setDescription("アカウントの ID").setRequired(true)),
        ),
    )
    .toJSON(),
];
