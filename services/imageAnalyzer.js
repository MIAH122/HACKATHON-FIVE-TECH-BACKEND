const axios = require("axios");

class ImageAnalyzer {
  constructor() {
    this.openAiKey = process.env.OPENAI_API_KEY || null;
  }

  // =============================
  // 🔹 ANALYSE LOCALE (FALLBACK)
  // =============================
  localAnalysis(buffer, mode = "local-image") {
    const sizeKb = Math.round(buffer.length / 1024);

    return {
      success: true,
      analysis: {
        score: 50,
        level: "À vérifier",
        color: "yellow",
        emoji: "🟡",
        reasons: [
          "Analyse locale sans IA avancée.",
          `Taille approximative du fichier : ${sizeKb} Ko.`,
          "Aucun OCR ou modèle de vision actif."
        ],
        tips: [
          "Utilisez une recherche d'image inversée (Google Images, TinEye).",
          "Vérifiez la source et le contexte de diffusion.",
          "Comparez avec des sites ou institutions reconnues."
        ],
        entities: [],
        topics: ["Image", "Fiabilité visuelle", "Éducation (non confirmé)"]
      },
      timestamp: new Date().toISOString(),
      mode
    };
  }

  // =============================
  // 🔹 ANALYSE PRINCIPALE
  // =============================
  async analyze(buffer) {
    if (!buffer || !buffer.length) {
      throw new Error("L'image ne peut pas être vide");
    }

    // 🔸 Pas de clé → analyse locale
    if (!this.openAiKey) {
      return this.localAnalysis(buffer);
    }

    const base64Image = buffer.toString("base64");

    const prompt = `
Tu es un assistant pédagogique spécialisé en éducation aux médias.
Analyse uniquement l'image fournie.

Réponds en JSON STRICT :
{
  "score": 0-100,
  "level": "Crédible" | "À vérifier" | "Douteux",
  "reasons": [],
  "tips": [],
  "topics": [],
  "entities": []
}
`;

    try {
      const response = await axios.post(
        "https://api.openai.com/v1/chat/completions",
        {
          model: "gpt-4.1-mini",
          messages: [
            {
              role: "system",
              content: "Tu es un assistant d'éducation aux médias."
            },
            {
              role: "user",
              content: [
                { type: "text", text: prompt },
                {
                  type: "image_url",
                  image_url: {
                    url: `data:image/jpeg;base64,${base64Image}`
                  }
                }
              ]
            }
          ],
          temperature: 0.4
        },
        {
          headers: {
            Authorization: `Bearer ${this.openAiKey}`,
            "Content-Type": "application/json"
          },
          timeout: 20000
        }
      );

      let parsed = {};
      try {
        parsed = JSON.parse(response.data.choices[0].message.content);
      } catch {
        parsed = {};
      }

      let score = Number(parsed.score);
      if (isNaN(score)) score = 50;
      score = Math.max(0, Math.min(100, score));

      let level = parsed.level;
      if (!["Crédible", "À vérifier", "Douteux"].includes(level)) {
        if (score >= 70) level = "Crédible";
        else if (score >= 40) level = "À vérifier";
        else level = "Douteux";
      }

      const color =
        level === "Crédible" ? "green" :
        level === "Douteux" ? "red" : "yellow";

      const emoji =
        level === "Crédible" ? "🟢" :
        level === "Douteux" ? "🔴" : "🟡";

      return {
        success: true,
        analysis: {
          score,
          level,
          color,
          emoji,
          reasons: parsed.reasons || [
            "L'analyse IA n'est pas totalement concluante."
          ],
          tips: parsed.tips || [
            "Vérifiez la source de l'image.",
            "Utilisez une recherche inversée."
          ],
          topics: parsed.topics || ["Image", "Fiabilité visuelle"],
          entities: parsed.entities || []
        },
        timestamp: new Date().toISOString(),
        mode: "openai-vision"
      };

    } catch (error) {
      console.error("Erreur OpenAI Vision :", error.message);
      return this.localAnalysis(buffer, "image-fallback");
    }
  }
}

module.exports = ImageAnalyzer;
