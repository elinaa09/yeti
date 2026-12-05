const { App, ExpressReceiver } = require("@slack/bolt");
const express = require("express");

// The channel the bot posts in (the ID of #hackmalayas)
const CHANNEL_ID = process.env.CHANNEL_ID;
const TOKEN = process.env.SLACK_BOT_TOKEN;

// Slack needs a "receiver" so we can add our own website routes too
const receiver = new ExpressReceiver({
  signingSecret: process.env.SLACK_SIGNING_SECRET,
});

const app = new App({ token: TOKEN, receiver: receiver });

// Helper: send a private DM using someone's email (the one they used on Slack)
async function dmByEmail(email, text) {
  if (!email) return;
  try {
    const found = await app.client.users.lookupByEmail({ token: TOKEN, email: email });
    await app.client.chat.postMessage({ token: TOKEN, channel: found.user.id, text: text });
  } catch (err) {
    console.log("Could not DM", email, "-", err.data?.error || err.message);
  }
}

// welcome
app.event("member_joined_channel", async ({ event, client }) => {
  if (event.channel !== CHANNEL_ID) return; // ignore other channels

  // Public welcome in the channel
  await client.chat.postMessage({
    channel: CHANNEL_ID,
    text: `Welcome to #hackmalayas, <@${event.user}>! Glad you're here!`,
  });

  // Private DM to the person
  await client.chat.postMessage({
    channel: event.user,
    text: `Hi <@${event.user}>! You joined #hackmalayas. Welcome to Hackmalayas!`,
  });
});

// Let the website talk to the bot 
receiver.router.use((req, res, next) => {
  res.set("Access-Control-Allow-Origin", "*");
  res.set("Access-Control-Allow-Headers", "Content-Type");
  if (req.method === "OPTIONS") return res.sendStatus(200);
  next();
});

// Someone RSVPs on the website 
// Website sends:  { "name": "Elina", "email": "elina@example.com" }
receiver.router.post("/rsvp", express.json(), async (req, res) => {
  const { name, email } = req.body;
  if (!name) return res.status(400).send("Missing name");

  // Public message in the channel
  await app.client.chat.postMessage({
    token: TOKEN,
    channel: CHANNEL_ID,
    text: ` ${name} just RSVP'd to Hackmalayas!`,
  });

  // Private DM to the person
  await dmByEmail(email, ` Hi ${name}! You're RSVP'd to Hackmalayas. See you in the Himalayas!`);

  res.send("ok");
});

// Someone ships a project
// Website sends:  { "name": "Elina", "email": "...", "project": "My Game", "link": "https://..." }
receiver.router.post("/ship", express.json(), async (req, res) => {
  const { name, email, project, link } = req.body;
  if (!name || !project) return res.status(400).send("Missing name or project");

  await app.client.chat.postMessage({
    token: TOKEN,
    channel: CHANNEL_ID,
    text: `🚀 ${name} just shipped "${project}"! ${link || ""}`,
  });

  await dmByEmail(email, ` Nice work ${name}! Your project "${project}" was shipped to Hackmalayas.`);

  res.send("ok");
});

// Start the bot 
(async () => {
  await app.start(process.env.PORT || 3000);
  console.log("Yeti is running!");
})();