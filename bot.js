import {
  Client,
  GatewayIntentBits,
  REST,
  Routes,
  SlashCommandBuilder,
  PermissionFlagsBits,
  EmbedBuilder,
  Colors,
  Events,
} from "discord.js";

const BOT_TOKEN = process.env.BOT_TOKEN2;
const ADMIN_ID = "1321788014409814051";

if (!BOT_TOKEN) {
  console.error("FEHLER: BOT_TOKEN2 ist nicht gesetzt!");
  process.exit(1);
}

const warnMap = new Map();
const spamMap = new Map();
const SPAM_LIMIT = 5;
const SPAM_INTERVAL_MS = 5000;

const commands = [
  new SlashCommandBuilder()
    .setName("mute")
    .setDescription("Stummt einen Nutzer (Timeout)")
    .setDefaultMemberPermissions(PermissionFlagsBits.ModerateMembers)
    .addUserOption(opt => opt.setName("nutzer").setDescription("Welchen Nutzer stummschalten?").setRequired(true))
    .addIntegerOption(opt => opt.setName("minuten").setDescription("Wie lange in Minuten? (Standard: 10)").setRequired(false)),

  new SlashCommandBuilder()
    .setName("unmute")
    .setDescription("Hebt den Timeout eines Nutzers auf")
    .setDefaultMemberPermissions(PermissionFlagsBits.ModerateMembers)
    .addUserOption(opt => opt.setName("nutzer").setDescription("Welchen Nutzer entstummen?").setRequired(true)),

  new SlashCommandBuilder()
    .setName("kick")
    .setDescription("Kickt einen Nutzer vom Server")
    .setDefaultMemberPermissions(PermissionFlagsBits.KickMembers)
    .addUserOption(opt => opt.setName("nutzer").setDescription("Welchen Nutzer kicken?").setRequired(true))
    .addStringOption(opt => opt.setName("grund").setDescription("Grund für den Kick").setRequired(false)),

  new SlashCommandBuilder()
    .setName("warn")
    .setDescription("Verwarnt einen Nutzer")
    .setDefaultMemberPermissions(PermissionFlagsBits.ModerateMembers)
    .addUserOption(opt => opt.setName("nutzer").setDescription("Welchen Nutzer verwarnen?").setRequired(true))
    .addStringOption(opt => opt.setName("grund").setDescription("Grund für die Verwarnung").setRequired(true)),

  new SlashCommandBuilder()
    .setName("warnings")
    .setDescription("Zeigt die Verwarnungen eines Nutzers")
    .setDefaultMemberPermissions(PermissionFlagsBits.ModerateMembers)
    .addUserOption(opt => opt.setName("nutzer").setDescription("Welcher Nutzer?").setRequired(true)),

  new SlashCommandBuilder()
    .setName("clearwarnings")
    .setDescription("Löscht alle Verwarnungen eines Nutzers")
    .setDefaultMemberPermissions(PermissionFlagsBits.ModerateMembers)
    .addUserOption(opt => opt.setName("nutzer").setDescription("Welcher Nutzer?").setRequired(true)),

  new SlashCommandBuilder()
    .setName("timeout")
    .setDescription("Gibt einem Nutzer einen Timeout")
    .setDefaultMemberPermissions(PermissionFlagsBits.ModerateMembers)
    .addUserOption(opt => opt.setName("nutzer").setDescription("Welchen Nutzer?").setRequired(true))
    .addIntegerOption(opt => opt.setName("minuten").setDescription("Wie lange in Minuten?").setRequired(true))
    .addStringOption(opt => opt.setName("grund").setDescription("Grund").setRequired(false)),
].map(cmd => cmd.toJSON());

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.GuildMembers,
    GatewayIntentBits.MessageContent,
  ],
});

client.once("clientReady", async () => {
  console.log(`✅ Moderation Bot online: ${client.user.tag}`);
  const rest = new REST({ version: "10" }).setToken(BOT_TOKEN);
  try {
    for (const guild of client.guilds.cache.values()) {
      await rest.put(Routes.applicationGuildCommands(client.user.id, guild.id), { body: [] });
    }
    console.log("🧹 Alte Guild-Commands gelöscht");
    await rest.put(Routes.applicationCommands(client.user.id), { body: commands });
    console.log("✅ Slash-Commands registriert");
  } catch (err) {
    console.error("❌ Fehler beim Registrieren:", err);
  }
});

client.on(Events.GuildMemberAdd, async member => {
  try {
    const channel = member.guild.systemChannel || member.guild.channels.cache.find(c => c.name.includes("welcome") || c.name.includes("willkommen") || c.name.includes("general") || c.name.includes("allgemein"));
    if (!channel) return;

    const embed = new EmbedBuilder()
      .setTitle("Welcome to AUX! 🎮")
      .setDescription(`Hey ${member}, willkommen auf dem **AUX** Server!\n\nCheck the **Rules** Server for the Server Rules.\n\nViel Spaß hier! 🚀`)
      .setColor(Colors.Blue)
      .setThumbnail(member.user.displayAvatarURL({ dynamic: true, size: 256 }))
      .setImage("https://i.imgur.com/AfFp7pu.png")
      .setFooter({ text: `AUX Server • Mitglied #${member.guild.memberCount}` })
      .setTimestamp();

    await channel.send({ embeds: [embed] });
    console.log(`[WELCOME] ${member.user.tag} ist dem Server beigetreten`);
  } catch (err) {
    console.error("Fehler bei Welcome-Message:", err);
  }
});

client.on(Events.MessageCreate, async message => {
  if (message.author.bot || !message.guild) return;

  const userId = message.author.id;
  const now = Date.now();

  if (!spamMap.has(userId)) {
    spamMap.set(userId, { count: 1, firstMessage: now });
  } else {
    const data = spamMap.get(userId);
    if (now - data.firstMessage < SPAM_INTERVAL_MS) {
      data.count++;
      if (data.count >= SPAM_LIMIT) {
        try {
          const member = message.guild.members.cache.get(userId);
          if (member && member.moderatable) {
            await member.timeout(5 * 60 * 1000, "Automatisch: Spam erkannt");
            await message.channel.send({
              embeds: [
                new EmbedBuilder()
                  .setTitle("🚫 Spam erkannt")
                  .setDescription(`${message.author} wurde wegen **Spam** für 5 Minuten stummgeschaltet.`)
                  .setColor(Colors.Red)
                  .setTimestamp(),
              ],
            });
            console.log(`[SPAM] ${message.author.tag} wurde automatisch stummgeschaltet`);
          }
          spamMap.delete(userId);
        } catch (err) {
          console.error("Fehler beim Auto-Mute:", err);
        }
      }
    } else {
      spamMap.set(userId, { count: 1, firstMessage: now });
    }
  }
});

client.on(Events.InteractionCreate, async interaction => {
  if (!interaction.isChatInputCommand()) return;

  const { commandName, options, guild } = interaction;
  const targetUser = options.getUser("nutzer");

  if (commandName === "mute") {
    const minuten = options.getInteger("minuten") ?? 10;
    const member = guild.members.cache.get(targetUser.id);
    if (!member) return interaction.reply({ content: "❌ Nutzer nicht gefunden.", ephemeral: true });
    if (!member.moderatable) return interaction.reply({ content: "❌ Ich kann diesen Nutzer nicht stummschalten.", ephemeral: true });

    await member.timeout(minuten * 60 * 1000, `Stummgeschaltet von ${interaction.user.tag}`);
    await interaction.reply({
      embeds: [
        new EmbedBuilder()
          .setTitle("🔇 Nutzer stummgeschaltet")
          .setDescription(`${targetUser} wurde für **${minuten} Minuten** stummgeschaltet.`)
          .setColor(Colors.Orange)
          .setTimestamp(),
      ],
    });
  }

  if (commandName === "unmute") {
    const member = guild.members.cache.get(targetUser.id);
    if (!member) return interaction.reply({ content: "❌ Nutzer nicht gefunden.", ephemeral: true });

    await member.timeout(null);
    await interaction.reply({
      embeds: [
        new EmbedBuilder()
          .setTitle("🔊 Timeout aufgehoben")
          .setDescription(`${targetUser} wurde entstummt.`)
          .setColor(Colors.Green)
          .setTimestamp(),
      ],
    });
  }

  if (commandName === "kick") {
    const grund = options.getString("grund") ?? "Kein Grund angegeben";
    const member = guild.members.cache.get(targetUser.id);
    if (!member) return interaction.reply({ content: "❌ Nutzer nicht gefunden.", ephemeral: true });
    if (!member.kickable) return interaction.reply({ content: "❌ Ich kann diesen Nutzer nicht kicken.", ephemeral: true });

    await member.kick(grund);
    await interaction.reply({
      embeds: [
        new EmbedBuilder()
          .setTitle("👢 Nutzer gekickt")
          .setDescription(`${targetUser} wurde vom Server gekickt.\n**Grund:** ${grund}`)
          .setColor(Colors.Red)
          .setTimestamp(),
      ],
    });
  }

  if (commandName === "warn") {
    const grund = options.getString("grund", true);
    const warns = warnMap.get(targetUser.id) ?? [];
    warns.push({ grund, by: interaction.user.tag, time: new Date().toISOString() });
    warnMap.set(targetUser.id, warns);

    await interaction.reply({
      embeds: [
        new EmbedBuilder()
          .setTitle("⚠️ Verwarnung ausgesprochen")
          .setDescription(`${targetUser} hat eine Verwarnung erhalten.\n**Grund:** ${grund}\n**Verwarnungen gesamt:** ${warns.length}`)
          .setColor(Colors.Yellow)
          .setTimestamp(),
      ],
    });

    if (warns.length >= 3) {
      const member = guild.members.cache.get(targetUser.id);
      if (member && member.moderatable) {
        await member.timeout(10 * 60 * 1000, "Automatisch: 3 Verwarnungen erreicht");
        await interaction.followUp({
          embeds: [
            new EmbedBuilder()
              .setTitle("🔇 Automatischer Timeout")
              .setDescription(`${targetUser} hat **3 Verwarnungen** erreicht und wurde für 10 Minuten stummgeschaltet.`)
              .setColor(Colors.Red)
              .setTimestamp(),
          ],
        });
      }
    }
  }

  if (commandName === "warnings") {
    const warns = warnMap.get(targetUser.id) ?? [];
    if (warns.length === 0) {
      return interaction.reply({ content: `${targetUser} hat keine Verwarnungen.`, ephemeral: true });
    }
    const list = warns.map((w, i) => `**${i + 1}.** ${w.grund} _(von ${w.by})_`).join("\n");
    await interaction.reply({
      embeds: [
        new EmbedBuilder()
          .setTitle(`⚠️ Verwarnungen von ${targetUser.tag}`)
          .setDescription(list)
          .setColor(Colors.Yellow)
          .setTimestamp(),
      ],
      ephemeral: true,
    });
  }

  if (commandName === "clearwarnings") {
    warnMap.delete(targetUser.id);
    await interaction.reply({
      content: `✅ Alle Verwarnungen von ${targetUser} wurden gelöscht.`,
      ephemeral: true,
    });
  }

  if (commandName === "timeout") {
    const minuten = options.getInteger("minuten", true);
    const grund = options.getString("grund") ?? "Kein Grund angegeben";
    const member = guild.members.cache.get(targetUser.id);
    if (!member) return interaction.reply({ content: "❌ Nutzer nicht gefunden.", ephemeral: true });
    if (!member.moderatable) return interaction.reply({ content: "❌ Ich kann diesen Nutzer nicht timeouten.", ephemeral: true });

    await member.timeout(minuten * 60 * 1000, grund);
    await interaction.reply({
      embeds: [
        new EmbedBuilder()
          .setTitle("⏱️ Timeout")
          .setDescription(`${targetUser} hat einen Timeout von **${minuten} Minuten** erhalten.\n**Grund:** ${grund}`)
          .setColor(Colors.Orange)
          .setTimestamp(),
      ],
    });
  }
});

client.on("error", err => console.error("Discord Client Fehler:", err));
client.login(BOT_TOKEN);
