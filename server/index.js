import express from 'express';
import cors from 'cors';
import OpenAI from 'openai';

const app = express();
const port = 3001;

app.use(cors());
app.use(express.json());

// System Health & Diagnostics Endpoint
// Local-dev reality: this tree has no DB layer (no prisma client import,
// no User/UserSettings wiring). Report proxy health truthfully instead of
// a perpetual 503 via an undeclared `prisma` reference.
app.get('/api/health', async (req, res) => {
  res.status(200).json({
    status: 'healthy',
    uptime: Math.round(process.uptime()),
    database: 'none (local-dev chat proxy)',
    memoryUsage: process.memoryUsage(),
    timestamp: new Date().toISOString()
  });
});

app.post("/api/chat", async (req, res) => {
  const { userMessages, characterSystemPrompt, apiKey } = req.body;

  // Validate chat payload before spending an upstream call.
  // Accepts plain string content and OpenAI-style array content
  // (text + image_url parts for vision) per message.
  if (!Array.isArray(userMessages) || userMessages.length === 0) {
    return res.status(400).json({ error: "userMessages must be a non-empty array." });
  }
  for (const m of userMessages) {
    if (!m || typeof m !== 'object' || typeof m.role !== 'string') {
      return res.status(400).json({ error: "Each message must be an object with a string role." });
    }
    const c = m.content;
    const ok = typeof c === 'string' || Array.isArray(c);
    if (!ok) {
      return res.status(400).json({ error: "Each message content must be a string or an array of content parts." });
    }
  }
  if (characterSystemPrompt !== undefined && typeof characterSystemPrompt !== 'string') {
    return res.status(400).json({ error: "characterSystemPrompt must be a string when provided." });
  }

  try {
    // Determine API Key
    const resolvedApiKey = apiKey || process.env.OPENROUTER_API_KEY || "dummy_key";

    // Setup OpenAI Client pointing to OpenRouter
    const openai = new OpenAI({
      baseURL: "https://openrouter.ai/api/v1",
      apiKey: resolvedApiKey,
    });

    // Default models are env-overridable; the hardcoded vision fallback below is
    // a known-dead ID on OpenRouter (404, no provider) kept until Robert names
    // a replacement — set OPENROUTER_VISION_MODEL to route around it.
    const textModel = process.env.OPENROUTER_CHAT_MODEL || "meta-llama/llama-3.2-11b-vision-instruct";
    const visionModel = process.env.OPENROUTER_VISION_MODEL || "meta-llama/llama-3.2-11b-vision-instruct";
    const wantsVision = userMessages.some((m) => Array.isArray(m.content));
    const model = wantsVision ? visionModel : textModel;

    const response = await openai.chat.completions.create({
      model,
      messages: [
        { role: "system", content: characterSystemPrompt },
        ...userMessages
      ],
      temperature: 0.9,
      stream: true,
    });

    res.setHeader('Content-Type', 'text/plain');

    for await (const chunk of response) {
      res.write(chunk.choices[0]?.delta?.content || "");
    }
    res.end();
  } catch (error) {
    console.error("Error from OpenRouter API:", error);
    res.status(500).json({ error: error.message || "Error communicating with AI API." });
  }
});

// Export for supertest (`server/test.js` imports { app, server }).
// Only auto-listen when run directly, so imports don't bind the port.
export { app };
export let server = null;
// Entry-point check: argv[1] is the launched file (Windows backslashes
// normalized); import.meta.url always ends with this file's path.
if (process.argv[1]?.replace(/\\/g, '/').endsWith('server/index.js')) {
  server = app.listen(port, () => {
    console.log(`Server listening on port ${port}`);
  });
}
