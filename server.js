
import express from "express";
import cors from "cors";
import rateLimit from "express-rate-limit";

const app = express();
app.use(cors());
app.use(express.json({ limit: "12mb" }));
app.use(rateLimit({ windowMs: 60000, limit: 12 }));

const API_KEY = process.env.OPENAI_API_KEY;
const MODEL = process.env.OPENAI_MODEL || "gpt-4.1-mini";

app.get("/health", (req, res) => {
  res.json({ ok: true, service: "CandleCraft AI" });
});

app.post("/analyze", async (req, res) => {
  try {
    if (!API_KEY) {
      return res.status(500).json({ error: "API key not configured" });
    }

    const {
      image_base64,
      mime_type = "image/jpeg"
    } = req.body || {};

    if (!image_base64 || image_base64.length > 10000000) {
      return res.status(400).json({ error: "Invalid image" });
    }

    if (!["image/jpeg", "image/png", "image/webp"].includes(mime_type)) {
      return res.status(400).json({ error: "Unsupported image type" });
    }

    const prompt = `Analyze this trading chart image.
Return JSON with keys:
signal (CALL, PUT, or NO TRADE),
trend, visible_indicators, candle_observation,
support_resistance, summary, missing_information,
risk_warning.

Do not invent information.
If unclear, choose NO TRADE.
Binary options are high risk.
Never guarantee profits.`;

    const response = await fetch(
      "https://api.openai.com/v1/chat/completions",
      {
        method: "POST",
        headers: {
          "Authorization": `Bearer ${API_KEY}`,
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          model: MODEL,
          temperature: 0.2,
          response_format: { type: "json_object" },
          messages: [{
            role: "user",
            content: [
              { type: "text", text: prompt },
              {
                type: "image_url",
                image_url: {
                  url: `data:${mime_type};base64,${image_base64}`,
                  detail: "high"
                }
              }
            ]
          }]
        })
      }
    );

    const data = await response.json();

    if (!response.ok) {
      console.error(data);
      return res.status(502).json({ error: "AI request failed" });
    }

    const result = data.choices?.[0]?.message?.content;
    if (!result) {
      return res.status(502).json({ error: "No AI response" });
    }

    res.json(JSON.parse(result));

  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Backend error" });
  }
});

const port = process.env.PORT || 8080;
app.listen(port, () => {
  console.log("CandleCraft backend running on " + port);
});
