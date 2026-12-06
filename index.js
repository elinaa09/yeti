// Run with:  node --env-file=yeti.env index.js

const { App, ExpressReceiver } = require("@slack/bolt");
const express = require("express");

const CHANNEL_ID = process.env.CHANNEL_ID; // only joins to THIS channel get a welcome DM
const TOKEN = process.env.SLACK_BOT_TOKEN;

const receiver = new ExpressReceiver({
  signingSecret: process.env.SLACK_SIGNING_SECRET,
});
const app = new App({ token: TOKEN, receiver: receiver });

// Send a private DM to a Slack user ID
async function dm(userId, text) {
  await app.client.chat.postMessage({ token: TOKEN, channel: userId, text: text });
}

// Find someone by the email they use on Slack, then DM them
async function dmByEmail(email, text) {
  const found = await app.client.users.lookupByEmail({ token: TOKEN, email: email });
  await dm(found.user.id, text);
}

// ---------- 1. Someone joins the channel -> welcome DM ----------
app.event("member_joined_channel", async ({ event }) => {
  console.log("Join event: user", event.user, "channel", event.channel);

  if (event.channel !== CHANNEL_ID) {
    console.log("Ignored: this is not the Hackmalayas channel");
    return;
  }

  try {
    await dm(event.user, `Hi <@${event.user}>! Welcome to the Hackmalayas channel!`);
    console.log("Welcome DM sent to", event.user);
  } catch (err) {
    console.log("Could not send welcome DM:", err.data?.error || err.message);
  }
});

// ---------- Let the website talk to the bot ----------
receiver.router.use((req, res, next) => {
  res.set("Access-Control-Allow-Origin", "*");
  res.set("Access-Control-Allow-Headers", "Content-Type");
  if (req.method === "OPTIONS") return res.sendStatus(200);
  next();
});

// ---------- 2. Someone RSVPs on the website -> DM ----------
// Website sends:  { "name": "Elina", "email": "the-email-they-use-on-slack" }
receiver.router.post("/rsvp", express.json(), async (req, res) => {
  const { name, email } = req.body;
  if (!name || !email) return res.status(400).send("Missing name or email");

  try {
    await dmByEmail(email, `Hi ${name}! You're RSVP'd to Hackmalayas. See you in the Himalayas!`);
    res.send("ok");
  } catch (err) {
    const code = err.data?.error || err.message;
    console.log("RSVP DM failed for", email, "-", code);
    res.status(code === "users_not_found" ? 404 : 500).send(code);
  }
});

// ---------- 3. Someone ships a project -> DM ----------
// Website sends:  { "name": "Elina", "email": "...", "project": "My Game" }
receiver.router.post("/ship", express.json(), async (req, res) => {
  const { name, email, project } = req.body;
  if (!name || !email || !project) return res.status(400).send("Missing name, email or project");

  try {
    await dmByEmail(email, `Nice work ${name}! Your project "${project}" was shipped to Hackmalayas.`);
    res.send("ok");
  } catch (err) {
    const code = err.data?.error || err.message;
    console.log("Ship DM failed for", email, "-", code);
    res.status(code === "users_not_found" ? 404 : 500).send(code);
  }
});

// ---------- Start the bot ----------
(async () => {
  await app.start(process.env.PORT || 3000);
  console.log("Yeti is running!");
})();