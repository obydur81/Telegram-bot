import "dotenv/config";
import express from "express";
import cors from "cors";
import { Telegraf } from "telegraf";
import { createClient } from "@supabase/supabase-js";

const app = express();
app.use(cors());
app.use(express.json());

const {
  BOT_TOKEN,
  ADMIN_ID,
  WEBAPP_URL,
  SUPABASE_URL,
  SUPABASE_KEY,
  PORT = 3000,
} = process.env;

const supabase = createClient(SUPABASE_URL, SUPABASE_KEY);
const bot = new Telegraf(BOT_TOKEN);

bot.on("video", async (ctx) => {
  if (String(ctx.from.id) !== String(ADMIN_ID)) {
    return ctx.reply("শুধুমাত্র অ্যাডমিন ভিডিও আপলোড করতে পারবেন।");
  }
  const video = ctx.message.video;
  const title = ctx.message.caption || "Untitled Video";

  const { error } = await supabase.from("videos").insert({
    title,
    file_id: video.file_id,
    ad_seconds: 10,
  });

  if (error) return ctx.reply("DB সেভ করতে সমস্যা হয়েছে: " + error.message);
  return ctx.reply(`ভিডিও যুক্ত হয়েছে: ${title}`);
});

bot.command("start", (ctx) => {
  ctx.reply("মিনি অ্যাপ খুলতে নিচের বাটনে চাপুন:", {
    reply_markup: {
      inline_keyboard: [[{ text: "Open Mini App", web_app: { url: WEBAPP_URL } }]],
    },
  });
});

app.get("/api/videos", async (_req, res) => {
  const { data, error } = await supabase
    .from("videos")
    .select("id, title, file_id, ad_seconds, created_at")
    .order("created_at", { ascending: false });

  if (error) return res.status(500).json({ error: error.message });
  res.json(data || []);
});

app.get("/api/stream/:fileId", async (req, res) => {
  try {
    const fileLink = await bot.telegram.getFileLink(req.params.fileId);
    const upstream = await fetch(fileLink.href);
    res.setHeader("Content-Type", upstream.headers.get("content-type") || "video/mp4");
    const arrayBuffer = await upstream.arrayBuffer();
    res.send(Buffer.from(arrayBuffer));
  } catch (e) {
    res.status(500).json({ error: "Stream failed" });
  }
});

app.listen(PORT, () => console.log(`Server running on ${PORT}`));
bot.launch();