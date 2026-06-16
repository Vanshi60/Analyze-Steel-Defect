const express = require("express");
const cors = require("cors");
const multer = require("multer");
require("dotenv").config();

const app = express();
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 10 * 1024 * 1024 } });

const GITHUB_TOKEN = process.env.GITHUB_TOKEN;
const MODEL = "gpt-4o";
const ENDPOINT = "https://models.github.ai/inference/chat/completions";

app.use(cors());
app.use(express.json());

const DEFECT_PROMPT = `You are a steel surface defect analysis expert for Tata Steel.

FIRST, check whether the image actually shows a steel/metal surface at all (e.g. sheet metal, rolled steel, pipe, plate, coil). If the image shows something else entirely — a person, an animal, a random object, text, a landscape, etc. — do NOT analyse it for defects.

Classify the primary result into exactly one of these categories:
- Scratches: linear surface marks from mechanical contact or abrasion
- Patches: irregular discoloured or rough surface areas
- Slivers: thin metallic flakes partially detached from the surface
- Pits: small cavities or depressions on the surface
- Rolled-in scale: oxide scale pressed into surface during rolling
- Crazing: network of fine surface cracks
- No defect: this IS a steel surface, and it looks clean/defect-free
- Not a steel surface: the image does not show a steel/metal surface at all

Respond ONLY with valid JSON, no markdown, no extra text, no backticks:
{
  "defect_name": "<category name>",
  "confidence": <integer 0-100>,
  "severity": "<Low|Medium|High|None>",
  "location": "<brief description of where on the image, e.g. centre-left, across full surface; use N/A if not a steel surface>",
  "description": "<2-3 sentences describing exactly what you observe>",
  "recommendation": "<1 sentence on what action to take; if not a steel surface, ask the user to upload a valid steel surface image>"
}`;

app.post("/api/analyze", upload.single("image"), async (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ error: "No image uploaded." });
    if (!GITHUB_TOKEN) return res.status(500).json({ error: "Server missing GITHUB_TOKEN. Check your .env file." });

    const base64 = req.file.buffer.toString("base64");
    const mimeType = req.file.mimetype || "image/jpeg";
    const dataUrl = `data:${mimeType};base64,${base64}`;

    const body = {
      model: MODEL,
      messages: [
        {
          role: "user",
          content: [
            { type: "text", text: DEFECT_PROMPT },
            { type: "image_url", image_url: { url: dataUrl } },
          ],
        },
      ],
      max_tokens: 500,
      temperature: 0.2,
    };

    const response = await fetch(ENDPOINT, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${GITHUB_TOKEN}`,
      },
      body: JSON.stringify(body),
    });

    const data = await response.json();

    if (!response.ok) {
      console.error("GitHub Models API error:", data);
      const message = data?.error?.message || "GitHub Models request failed.";
      return res.status(response.status).json({ error: message });
    }

    const raw = data?.choices?.[0]?.message?.content;
    if (!raw) {
      console.error("Unexpected response:", JSON.stringify(data));
      return res.status(500).json({ error: "No analysis text returned." });
    }

    const cleaned = raw.replace(/```json|```/g, "").trim();
    const jsonMatch = cleaned.match(/\{[\s\S]*\}/);
    const result = JSON.parse(jsonMatch ? jsonMatch[0] : cleaned);

    res.json({ success: true, result });
  } catch (err) {
    console.error("Analysis error:", err);
    res.status(500).json({ error: err.message || "Analysis failed. Please try again." });
  }
});

app.get("/api/health", (_, res) => res.json({ status: "ok" }));

const PORT = process.env.PORT || 4000;
app.listen(PORT, () => console.log(`Backend running on http://localhost:${PORT}`));