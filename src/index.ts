import {
  ActionRowBuilder,
  ButtonBuilder,
  type ButtonInteraction,
  ButtonStyle,
  type ChatInputCommandInteraction,
  Client,
  Events,
  GatewayIntentBits,
  MessageFlags,
} from "discord.js";
import { slashCommands } from "./commands.js";
import { DurationInputSchema } from "./duration-input.js";
import { env } from "./env.js";
import { createGrants } from "./grants.js";
import { createLock } from "./lock.js";
import { fromCustomId, toCustomId } from "./review.js";

const grants = createGrants();
const door = createLock({ url: env.HA_URL, token: env.HA_TOKEN, entity: env.HA_LOCK_ENTITY });

const requestJoin = async (interaction: ChatInputCommandInteraction, input: string) => {
  const duration = DurationInputSchema.safeParse(input);
  if (!duration.success) {
    await interaction.reply({
      content: "時間は `30m` `1h` `2d` のように指定してください。",
      flags: MessageFlags.Ephemeral,
    });
    return;
  }

  const request = { userId: interaction.user.id, duration: duration.data };
  const approve = new ButtonBuilder()
    .setCustomId(toCustomId({ verdict: "approve", ...request }))
    .setLabel("Approve")
    .setStyle(ButtonStyle.Success);
  const changeRequest = new ButtonBuilder()
    .setCustomId(toCustomId({ verdict: "changeRequest", ...request }))
    .setLabel("Change Request")
    .setStyle(ButtonStyle.Danger);

  await interaction.reply({
    content: `${interaction.user} が **${input}** の join をリクエストしました。`,
    components: [new ActionRowBuilder<ButtonBuilder>().addComponents(approve, changeRequest)],
  });
};

const openDoor = async (interaction: ChatInputCommandInteraction) => {
  if (!env.OWNER_IDS.includes(interaction.user.id) && !grants.isGranted(interaction.user.id)) {
    await interaction.reply({
      content: "join する権限がありません。`/join 1h` のようにリクエストしてください。",
      flags: MessageFlags.Ephemeral,
    });
    return;
  }

  await interaction.deferReply();
  try {
    await door.unlock();
  } catch (error) {
    await interaction.editReply("ドアを開けられませんでした。");
    throw error;
  }
  await interaction.editReply(`${interaction.user} が join しました。ドアを開けました。`);
};

const closeDoor = async (interaction: ChatInputCommandInteraction) => {
  await interaction.deferReply();
  try {
    await door.lock();
  } catch (error) {
    await interaction.editReply("ドアの鍵を閉められませんでした。");
    throw error;
  }
  await interaction.editReply(`${interaction.user} が leave しました。ドアの鍵を閉めました。`);
};

const review = async (interaction: ButtonInteraction) => {
  if (!env.OWNER_IDS.includes(interaction.user.id)) {
    await interaction.reply({
      content: "レビューできるのは家主だけです。",
      flags: MessageFlags.Ephemeral,
    });
    return;
  }

  const { verdict, userId, duration } = fromCustomId(interaction.customId);
  switch (verdict) {
    case "approve": {
      const expiresAt = grants.grant(userId, duration);
      await interaction.update({
        content: `<@${userId}> の join を ${interaction.user} が Approve しました。<t:${Math.floor(expiresAt.epochMilliseconds / 1000)}:t> まで \`/join\` でドアを開けられます。`,
        components: [],
      });
      return;
    }
    case "changeRequest":
      await interaction.update({
        content: `<@${userId}> の join に ${interaction.user} が Change Request しました。内容を変えてリクエストし直してください。`,
        components: [],
      });
      return;
  }
};

const client = new Client({
  intents: [GatewayIntentBits.Guilds],
});

// The client captures rejections, so whatever a listener below throws arrives here.
client.on(Events.Error, (error) => {
  console.error(error);
});

client.once(Events.ClientReady, async (readyClient) => {
  await readyClient.application.commands.set(slashCommands, env.GUILD_ID);
  console.log(`Discord app ready: ${readyClient.user.tag}`);
});

client.on(Events.InteractionCreate, async (interaction) => {
  if (interaction.guildId !== env.GUILD_ID) {
    return;
  }

  if (interaction.isChatInputCommand() && interaction.commandName === "join") {
    const input = interaction.options.getString("duration");
    if (input === null) {
      await openDoor(interaction);
    } else {
      await requestJoin(interaction, input);
    }
  } else if (interaction.isChatInputCommand() && interaction.commandName === "leave") {
    await closeDoor(interaction);
  } else if (interaction.isButton()) {
    await review(interaction);
  }
});

await client.login(env.DISCORD_TOKEN);
