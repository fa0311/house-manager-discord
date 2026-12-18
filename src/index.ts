import {
  ActionRowBuilder,
  AttachmentBuilder,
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
import { DurationInputSchema, durationHint } from "./duration-input.js";
import { env } from "./env.js";
import { createGrants } from "./grants.js";
import { createHomeAssistant } from "./home-assistant.js";
import { fetchFloorplan } from "./madori-snap.js";
import { createGuestRadius } from "./guest-radius.js";
import { fromCustomId, type Review, toCustomId } from "./review.js";
import { unix } from "./timestamp.js";
import { createWifi } from "./wifi.js";
import { createProfileSigner } from "./wifi-profile-signature.js";
import { createWifiProfileServer, createWifiProfiles } from "./wifi-profiles.js";

const grants = createGrants();
const homeAssistant = createHomeAssistant({ url: env.HA_URL, token: env.HA_TOKEN });
const wifiProfiles = createWifiProfiles();
const wifi = createWifi(createGuestRadius(env.GUEST_RADIUS_URL), wifiProfiles, {
  ssid: env.GUEST_WIFI_SSID,
  domain: env.GUEST_WIFI_DOMAIN,
  publicUrl: env.PUBLIC_URL,
  sign:
    env.WIFI_PROFILE_CERTIFICATE === undefined
      ? undefined
      : createProfileSigner({ certificate: env.WIFI_PROFILE_CERTIFICATE, key: env.WIFI_PROFILE_KEY }),
});
createWifiProfileServer(wifiProfiles).listen(env.PORT);

const ownersOnly = "これを使えるのは家主だけです。";
// A request waits for an owner, who would not notice it without being mentioned.
const ownerMentions = env.OWNER_IDS.map((userId) => `<@${userId}>`).join(" ");

const reviewButtons = (request: Omit<Review, "verdict">) =>
  new ActionRowBuilder<ButtonBuilder>().addComponents(
    new ButtonBuilder()
      .setCustomId(toCustomId({ verdict: "approve", ...request }))
      .setLabel("Approve")
      .setStyle(ButtonStyle.Success),
    new ButtonBuilder()
      .setCustomId(toCustomId({ verdict: "changeRequest", ...request }))
      .setLabel("Change Request")
      .setStyle(ButtonStyle.Danger),
  );

const requestJoin = async (interaction: ChatInputCommandInteraction, input: string) => {
  const duration = DurationInputSchema.safeParse(input);
  if (!duration.success) {
    await interaction.reply({
      content: durationHint,
      flags: MessageFlags.Ephemeral,
    });
    return;
  }

  await interaction.reply({
    content: `${interaction.user} が **${input}** の join をリクエストしました。${ownerMentions}`,
    components: [reviewButtons({ userId: interaction.user.id, duration: duration.data })],
  });
};

const openDoor = async (interaction: ChatInputCommandInteraction) => {
  if (!env.OWNER_IDS.includes(interaction.user.id) && !grants.isGranted(interaction.user.id)) {
    await interaction.reply({
      content: `${interaction.user} が join をリクエストしました。${ownerMentions}`,
      components: [reviewButtons({ userId: interaction.user.id })],
    });
    return;
  }

  await interaction.deferReply();
  try {
    await homeAssistant.unlock(env.HA_LOCK_ENTITY);
  } catch (error) {
    await interaction.editReply("ドアを開けられませんでした。");
    throw error;
  }
  await interaction.editReply(`${interaction.user} が join しました。ドアを開けました。`);
};

const closeDoor = async (interaction: ChatInputCommandInteraction) => {
  await interaction.deferReply();
  try {
    await homeAssistant.lock(env.HA_LOCK_ENTITY);
  } catch (error) {
    await interaction.editReply("ドアの鍵を閉められませんでした。");
    throw error;
  }
  await interaction.editReply(`${interaction.user} が leave しました。ドアの鍵を閉めました。`);
};

const showStatus = async (interaction: ChatInputCommandInteraction) => {
  await interaction.deferReply();
  const floorplan = await fetchFloorplan(env.MADORI_SNAP_URL).catch(async (error: unknown) => {
    await interaction.editReply("家の状態を取得できませんでした。");
    throw error;
  });
  await interaction.editReply({ files: [new AttachmentBuilder(floorplan, { name: "floorplan.png" })] });
};

const showPermissions = async (interaction: ChatInputCommandInteraction) => {
  const lines = [
    ...env.OWNER_IDS.map((userId) => `<@${userId}> 家主`),
    ...grants.active().map(({ userId, expiresAt }) => `<@${userId}> <t:${unix(expiresAt)}:t> まで (<t:${unix(expiresAt)}:R>)`),
  ];
  await interaction.reply({ content: lines.join("\n"), allowedMentions: { parse: [] } });
};

const invite = async (interaction: ChatInputCommandInteraction) => {
  const duration = DurationInputSchema.safeParse(interaction.options.getString("duration", true));
  if (!duration.success) {
    await interaction.reply({ content: durationHint, flags: MessageFlags.Ephemeral });
    return;
  }

  const user = interaction.options.getUser("user", true);
  const expiresAt = grants.grant(user.id, duration.data);
  await interaction.reply(
    `${interaction.user} が ${user} を invite しました。<t:${unix(expiresAt)}:t> まで \`/join\` でドアを開けられます。`,
  );
};

const revoke = async (interaction: ChatInputCommandInteraction) => {
  const user = interaction.options.getUser("user", true);
  grants.revoke(user.id);
  await interaction.reply(`${interaction.user} が ${user} の join の許可を取り消しました。`);
};

const review = async (interaction: ButtonInteraction) => {
  if (!env.OWNER_IDS.includes(interaction.user.id)) {
    await interaction.reply({
      content: ownersOnly,
      flags: MessageFlags.Ephemeral,
    });
    return;
  }

  const { verdict, userId, duration } = fromCustomId(interaction.customId);
  switch (verdict) {
    case "approve": {
      if (duration === undefined) {
        await interaction.deferUpdate();
        try {
          await homeAssistant.unlock(env.HA_LOCK_ENTITY);
        } catch (error) {
          await interaction.followUp({ content: "ドアを開けられませんでした。", flags: MessageFlags.Ephemeral });
          throw error;
        }
        await interaction.editReply({
          content: `<@${userId}> の join を ${interaction.user} が Approve しました。ドアを開けました。`,
          components: [],
        });
        return;
      }
      const expiresAt = grants.grant(userId, duration);
      await interaction.update({
        content: `<@${userId}> の join を ${interaction.user} が Approve しました。<t:${unix(expiresAt)}:t> まで \`/join\` でドアを開けられます。`,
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

  if (interaction.isButton()) {
    await review(interaction);
    return;
  }
  if (!interaction.isChatInputCommand()) {
    return;
  }

  switch (interaction.commandName) {
    case "join": {
      const input = interaction.options.getString("duration");
      await (input === null ? openDoor(interaction) : requestJoin(interaction, input));
      return;
    }
    case "leave":
      await closeDoor(interaction);
      return;
    case "status":
      await showStatus(interaction);
      return;
    case "permissions":
      await showPermissions(interaction);
      return;
    case "wifi":
      await wifi.show(interaction, interaction.user.username);
      return;
    case "admin": {
      if (!env.OWNER_IDS.includes(interaction.user.id)) {
        await interaction.reply({ content: ownersOnly, flags: MessageFlags.Ephemeral });
        return;
      }

      switch (`${interaction.options.getSubcommandGroup(true)} ${interaction.options.getSubcommand(true)}`) {
        case "door invite":
          await invite(interaction);
          return;
        case "door revoke":
          await revoke(interaction);
          return;
        case "wifi list":
          await wifi.list(interaction);
          return;
        case "wifi issue":
          await wifi.show(interaction, interaction.options.getString("id", true));
          return;
        case "wifi revoke":
          await wifi.revoke(interaction);
          return;
      }
    }
  }
});

await client.login(env.DISCORD_TOKEN);
