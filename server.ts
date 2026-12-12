import "dotenv/config";
import express from "express";
import http from "http";
import path from "path";
import { fileURLToPath } from "url";
import { WebSocketServer, WebSocket } from "ws";
import { createServer as createViteServer } from "vite";
import {
  Behavior,
  FunctionDeclaration,
  GoogleGenAI,
  LiveServerMessage,
  Modality,
  ThinkingLevel,
  Type,
} from "@google/genai";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;

// Shared server-side Gemini clients (API keys remain strictly on the server)
const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: {
    headers: {
      "User-Agent": "aistudio-build",
    },
  },
});

const liveAi = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  apiVersion: "v1beta",
  httpOptions: {
    headers: {
      "User-Agent": "aistudio-build",
    },
  },
});

const ttsAi = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  apiVersion: "v1beta",
  httpOptions: {
    headers: {
      "User-Agent": "aistudio-build",
    },
  },
});

type ProviderKey = "gemini" | "openai" | "anthropic" | "groq" | "mistral";

interface ModelSpec {
  id: string;
  name: string;
  nameHi: string;
  providerKey: ProviderKey;
  provider: string;
  description: string;
  descriptionHi: string;
  tier: string;
  freeTierAvailable: boolean;
  requiredEnvVar: string;
  keyGuide: string;
  keyGuideHi: string;
  supportsImages: boolean;
  isAvailable: () => boolean;
  geminiModel?: string;
  thinkingLevel?: ThinkingLevel;
  externalProvider?: "openai" | "anthropic" | "mistral" | "groq";
  externalModel?: string;
}

const PROVIDER_META: Array<{
  key: ProviderKey;
  name: string;
  requiredEnvVar: string;
  freeTierAvailable: boolean;
  isConfigured: () => boolean;
  note: string;
  noteHi: string;
}> = [
  {
    key: "gemini",
    name: "Google Gemini",
    requiredEnvVar: "GEMINI_API_KEY",
    freeTierAvailable: true,
    isConfigured: () => Boolean(process.env.GEMINI_API_KEY),
    note: "Free tier ready via GEMINI_API_KEY — no paid billing required.",
    noteHi: "GEMINI_API_KEY के ज़रिए फ़्री-टियर तैयार — पेड बिलिंग की आवश्यकता नहीं।",
  },
  {
    key: "groq",
    name: "Groq",
    requiredEnvVar: "GROQ_API_KEY",
    freeTierAvailable: true,
    isConfigured: () => Boolean(process.env.GROQ_API_KEY),
    note: "Free tier available. Add GROQ_API_KEY in Settings > Secrets.",
    noteHi: "फ़्री-टियर उपलब्ध है। Settings > Secrets में GROQ_API_KEY जोड़ें।",
  },
  {
    key: "mistral",
    name: "Mistral",
    requiredEnvVar: "MISTRAL_API_KEY",
    freeTierAvailable: true,
    isConfigured: () => Boolean(process.env.MISTRAL_API_KEY),
    note: "Free Experiment tier available. Add MISTRAL_API_KEY in Settings > Secrets.",
    noteHi: "फ़्री एक्सपेरिमेंट टियर उपलब्ध है। Settings > Secrets में MISTRAL_API_KEY जोड़ें।",
  },
  {
    key: "openai",
    name: "OpenAI",
    requiredEnvVar: "OPENAI_API_KEY",
    freeTierAvailable: false,
    isConfigured: () => Boolean(process.env.OPENAI_API_KEY),
    note: "Requires an OpenAI API key (OPENAI_API_KEY in Settings > Secrets).",
    noteHi: "OpenAI API कुंजी आवश्यक है (Settings > Secrets में OPENAI_API_KEY जोड़ें)।",
  },
  {
    key: "anthropic",
    name: "Anthropic Claude",
    requiredEnvVar: "ANTHROPIC_API_KEY",
    freeTierAvailable: false,
    isConfigured: () => Boolean(process.env.ANTHROPIC_API_KEY),
    note: "Requires an Anthropic API key (ANTHROPIC_API_KEY in Settings > Secrets).",
    noteHi: "Anthropic API कुंजी आवश्यक है (Settings > Secrets में ANTHROPIC_API_KEY जोड़ें)।",
  },
];

const MODEL_REGISTRY: ModelSpec[] = [
  {
    id: "gemini-4-hydrogen",
    name: "Gemini 4 Hydrogen",
    nameHi: "जेमिनी 4 हाइड्रोजन",
    providerKey: "gemini",
    provider: "Google Gemini",
    description: "Balanced free-tier flagship for Hindi & English chat, vision, and everyday tasks.",
    descriptionHi: "हिंदी और अंग्रेज़ी चैट, विज़न और रोज़मर्रा के कामों के लिए संतुलित फ़्री-टियर मॉडल।",
    tier: "Free Tier",
    freeTierAvailable: true,
    requiredEnvVar: "GEMINI_API_KEY",
    keyGuide: "Configured via GEMINI_API_KEY (Free Tier).",
    keyGuideHi: "GEMINI_API_KEY (फ़्री टियर) द्वारा सक्रिय।",
    supportsImages: true,
    isAvailable: () => Boolean(process.env.GEMINI_API_KEY),
    geminiModel: "gemini-4-hydrogen",
    thinkingLevel: ThinkingLevel.MEDIUM,
  },
  {
    id: "gemini-4-hydrogen-fast",
    name: "Gemini 4 Hydrogen Fast",
    nameHi: "जेमिनी 4 हाइड्रोजन फ़ास्ट",
    providerKey: "gemini",
    provider: "Google Gemini",
    description: "Low-latency Hydrogen mode tuned for crisp, conversational replies.",
    descriptionHi: "तेज़ और संक्षिप्त बातचीत के लिए कम लेटेंसी वाला हाइड्रोजन मोड।",
    tier: "Free Tier",
    freeTierAvailable: true,
    requiredEnvVar: "GEMINI_API_KEY",
    keyGuide: "Configured via GEMINI_API_KEY (Free Tier).",
    keyGuideHi: "GEMINI_API_KEY (फ़्री टियर) द्वारा सक्रिय।",
    supportsImages: true,
    isAvailable: () => Boolean(process.env.GEMINI_API_KEY),
    geminiModel: "gemini-4-hydrogen",
    thinkingLevel: ThinkingLevel.LOW,
  },
  {
    id: "gemini-4-hydrogen-deep",
    name: "Gemini 4 Hydrogen Deep",
    nameHi: "जेमिनी 4 हाइड्रोजन डीप",
    providerKey: "gemini",
    provider: "Google Gemini",
    description: "Extended reasoning depth on Hydrogen for analysis, planning, and coding.",
    descriptionHi: "गहन विश्लेषण, योजना और कोडिंग के लिए हाइड्रोजन का उच्च तर्क मोड।",
    tier: "Free Tier",
    freeTierAvailable: true,
    requiredEnvVar: "GEMINI_API_KEY",
    keyGuide: "Configured via GEMINI_API_KEY (Free Tier).",
    keyGuideHi: "GEMINI_API_KEY (फ़्री टियर) द्वारा सक्रिय।",
    supportsImages: true,
    isAvailable: () => Boolean(process.env.GEMINI_API_KEY),
    geminiModel: "gemini-4-hydrogen",
    thinkingLevel: ThinkingLevel.HIGH,
  },
  {
    id: "gemini-3.5-flash-lite",
    name: "Gemini 3.5 Flash Lite",
    nameHi: "जेमिनी 3.5 फ़्लैश लाइट",
    providerKey: "gemini",
    provider: "Google Gemini",
    description: "Ultra-lightweight free-tier model for instant answers and quick summaries.",
    descriptionHi: "तुरंत उत्तर और त्वरित सारांश के लिए बेहद हल्का फ़्री-टियर मॉडल।",
    tier: "Free Tier",
    freeTierAvailable: true,
    requiredEnvVar: "GEMINI_API_KEY",
    keyGuide: "Configured via GEMINI_API_KEY (Free Tier).",
    keyGuideHi: "GEMINI_API_KEY (फ़्री टियर) द्वारा सक्रिय।",
    supportsImages: true,
    isAvailable: () => Boolean(process.env.GEMINI_API_KEY),
    geminiModel: "gemini-3.5-flash-lite",
    thinkingLevel: ThinkingLevel.MINIMAL,
  },
  {
    id: "groq-llama-3.3",
    name: "Llama 3.3 70B (Groq)",
    nameHi: "लामा 3.3 70B (Groq)",
    providerKey: "groq",
    provider: "Groq",
    description: "High-speed open-weight reasoning via Groq's official free-tier API.",
    descriptionHi: "Groq के आधिकारिक फ़्री-टियर API के ज़रिए तेज़ ओपन-वेट मॉडल।",
    tier: "Free Tier",
    freeTierAvailable: true,
    requiredEnvVar: "GROQ_API_KEY",
    keyGuide: "Free tier available — add GROQ_API_KEY in Settings > Secrets.",
    keyGuideHi: "फ़्री-टियर उपलब्ध — Settings > Secrets में GROQ_API_KEY जोड़ें।",
    supportsImages: false,
    isAvailable: () => Boolean(process.env.GROQ_API_KEY),
    externalProvider: "groq",
    externalModel: "llama-3.3-70b-versatile",
  },
  {
    id: "groq-llama-3.1-8b",
    name: "Llama 3.1 8B Instant (Groq)",
    nameHi: "लामा 3.1 8B इंस्टेंट (Groq)",
    providerKey: "groq",
    provider: "Groq",
    description: "Instant lightweight model on Groq's free tier for rapid replies.",
    descriptionHi: "तुरंत जवाब के लिए Groq फ़्री-टियर का तेज़ और हल्का मॉडल।",
    tier: "Free Tier",
    freeTierAvailable: true,
    requiredEnvVar: "GROQ_API_KEY",
    keyGuide: "Free tier available — add GROQ_API_KEY in Settings > Secrets.",
    keyGuideHi: "फ़्री-टियर उपलब्ध — Settings > Secrets में GROQ_API_KEY जोड़ें।",
    supportsImages: false,
    isAvailable: () => Boolean(process.env.GROQ_API_KEY),
    externalProvider: "groq",
    externalModel: "llama-3.1-8b-instant",
  },
  {
    id: "mistral-small",
    name: "Mistral Small",
    nameHi: "मिस्ट्रल स्मॉल",
    providerKey: "mistral",
    provider: "Mistral",
    description: "Multilingual European model via Mistral's free Experiment tier.",
    descriptionHi: "Mistral के फ़्री एक्सपेरिमेंट टियर पर बहुभाषी मॉडल।",
    tier: "Free Tier",
    freeTierAvailable: true,
    requiredEnvVar: "MISTRAL_API_KEY",
    keyGuide: "Free Experiment tier available — add MISTRAL_API_KEY in Settings > Secrets.",
    keyGuideHi: "फ़्री एक्सपेरिमेंट टियर उपलब्ध — Settings > Secrets में MISTRAL_API_KEY जोड़ें।",
    supportsImages: false,
    isAvailable: () => Boolean(process.env.MISTRAL_API_KEY),
    externalProvider: "mistral",
    externalModel: "mistral-small-latest",
  },
  {
    id: "mistral-nemo",
    name: "Mistral Nemo",
    nameHi: "मिस्ट्रल नीमो",
    providerKey: "mistral",
    provider: "Mistral",
    description: "Compact open model on Mistral's official free Experiment tier.",
    descriptionHi: "Mistral के आधिकारिक फ़्री टियर पर कॉम्पैक्ट ओपन मॉडल।",
    tier: "Free Tier",
    freeTierAvailable: true,
    requiredEnvVar: "MISTRAL_API_KEY",
    keyGuide: "Free Experiment tier available — add MISTRAL_API_KEY in Settings > Secrets.",
    keyGuideHi: "फ़्री एक्सपेरिमेंट टियर उपलब्ध — Settings > Secrets में MISTRAL_API_KEY जोड़ें।",
    supportsImages: false,
    isAvailable: () => Boolean(process.env.MISTRAL_API_KEY),
    externalProvider: "mistral",
    externalModel: "open-mistral-nemo",
  },
  {
    id: "openai-gpt-4o-mini",
    name: "GPT-4o mini",
    nameHi: "GPT-4o मिनी",
    providerKey: "openai",
    provider: "OpenAI",
    description: "Fast multimodal OpenAI model (requires OpenAI API key on server).",
    descriptionHi: "तेज़ मल्टीमॉडल OpenAI मॉडल (सर्वर पर OpenAI API कुंजी आवश्यक)।",
    tier: "API Key",
    freeTierAvailable: false,
    requiredEnvVar: "OPENAI_API_KEY",
    keyGuide: "Requires an OpenAI API key — add OPENAI_API_KEY in Settings > Secrets.",
    keyGuideHi: "OpenAI API कुंजी आवश्यक है — Settings > Secrets में OPENAI_API_KEY जोड़ें।",
    supportsImages: true,
    isAvailable: () => Boolean(process.env.OPENAI_API_KEY),
    externalProvider: "openai",
    externalModel: "gpt-4o-mini",
  },
  {
    id: "openai-gpt-4.1-mini",
    name: "GPT-4.1 mini",
    nameHi: "GPT-4.1 मिनी",
    providerKey: "openai",
    provider: "OpenAI",
    description: "Instruction-following OpenAI mini model (requires OpenAI API key).",
    descriptionHi: "सटीक निर्देशों के लिए OpenAI मिनी मॉडल (OpenAI API कुंजी आवश्यक)।",
    tier: "API Key",
    freeTierAvailable: false,
    requiredEnvVar: "OPENAI_API_KEY",
    keyGuide: "Requires an OpenAI API key — add OPENAI_API_KEY in Settings > Secrets.",
    keyGuideHi: "OpenAI API कुंजी आवश्यक है — Settings > Secrets में OPENAI_API_KEY जोड़ें।",
    supportsImages: true,
    isAvailable: () => Boolean(process.env.OPENAI_API_KEY),
    externalProvider: "openai",
    externalModel: "gpt-4.1-mini",
  },
  {
    id: "anthropic-claude-haiku",
    name: "Claude 3.5 Haiku",
    nameHi: "क्लॉड 3.5 हाइकु",
    providerKey: "anthropic",
    provider: "Anthropic Claude",
    description: "Fast, concise Anthropic Claude model (requires Anthropic API key).",
    descriptionHi: "तेज़ और संक्षिप्त Anthropic Claude मॉडल (Anthropic API कुंजी आवश्यक)।",
    tier: "API Key",
    freeTierAvailable: false,
    requiredEnvVar: "ANTHROPIC_API_KEY",
    keyGuide: "Requires an Anthropic API key — add ANTHROPIC_API_KEY in Settings > Secrets.",
    keyGuideHi: "Anthropic API कुंजी आवश्यक है — Settings > Secrets में ANTHROPIC_API_KEY जोड़ें।",
    supportsImages: true,
    isAvailable: () => Boolean(process.env.ANTHROPIC_API_KEY),
    externalProvider: "anthropic",
    externalModel: "claude-3-5-haiku-latest",
  },
  {
    id: "anthropic-claude-sonnet",
    name: "Claude Sonnet 4",
    nameHi: "क्लॉड सॉनेट 4",
    providerKey: "anthropic",
    provider: "Anthropic Claude",
    description: "Balanced Anthropic reasoning & writing model (requires Anthropic API key).",
    descriptionHi: "लेखन और तर्क के लिए संतुलित Claude मॉडल (Anthropic API कुंजी आवश्यक)।",
    tier: "API Key",
    freeTierAvailable: false,
    requiredEnvVar: "ANTHROPIC_API_KEY",
    keyGuide: "Requires an Anthropic API key — add ANTHROPIC_API_KEY in Settings > Secrets.",
    keyGuideHi: "Anthropic API कुंजी आवश्यक है — Settings > Secrets में ANTHROPIC_API_KEY जोड़ें।",
    supportsImages: true,
    isAvailable: () => Boolean(process.env.ANTHROPIC_API_KEY),
    externalProvider: "anthropic",
    externalModel: "claude-sonnet-4-20250514",
  },
];

function buildSystemInstruction(language: string, memories: Array<{ text: string; category?: string }>) {
  const langRule =
    language === "hi"
      ? "Respond primarily in natural, clear Hindi (Devanagari script). Use simple everyday Hindi words while keeping technical terms clear when helpful."
      : "Respond in clear, natural English. If the user writes in Hindi or Hinglish, seamlessly match or assist bilingually as helpful.";

  const memoryBlock =
    memories && memories.length > 0
      ? `\n\nSaved User Memories (apply naturally without announcing you read a list unless asked):\n${memories
          .slice(0, 30)
          .map((m, idx) => `${idx + 1}. [${m.category || "note"}] ${String(m.text).slice(0, 240)}`)
          .join("\n")}`
      : "";

  return `You are SARU AI, a warm, intelligent, concise bilingual (Hindi & English) personal AI assistant.
${langRule}
Be accurate, practical, and easy to read on mobile screens (use short paragraphs or clean bullet lists when helpful).${memoryBlock}`;
}

function formatModelError(err: unknown): string {
  const msg = err instanceof Error ? err.message : String(err);
  if (msg.includes("PERMISSION_DENIED") || msg.includes("API_KEY_INVALID")) {
    return "API key issue detected. Please verify GEMINI_API_KEY in Settings > Secrets.";
  }
  if (msg.includes("RESOURCE_EXHAUSTED")) {
    return "Rate limit reached momentarily. Please wait a few seconds and try again.";
  }
  return msg || "Model request failed.";
}

async function generateWithModel(params: {
  spec: ModelSpec;
  messages: Array<{ role: "user" | "assistant"; content: string }>;
  systemInstruction: string;
  image?: { data: string; mimeType: string };
}): Promise<string> {
  const { spec, messages, systemInstruction, image } = params;

  if (!spec.isAvailable()) {
    throw new Error(`${spec.name} requires ${spec.requiredEnvVar} to be configured in Settings > Secrets.`);
  }

  if (spec.geminiModel) {
    const contents = messages.map((m, idx) => {
      const isLastUser = idx === messages.length - 1 && m.role === "user";
      const parts: Array<{ text: string } | { inlineData: { data: string; mimeType: string } }> = [];
      if (isLastUser && image?.data && image?.mimeType) {
        parts.push({
          inlineData: {
            data: image.data,
            mimeType: image.mimeType,
          },
        });
      }
      parts.push({ text: m.content });
      return {
        role: m.role === "assistant" ? "model" : "user",
        parts,
      };
    });

    const response = await ai.models.generateContent({
      model: spec.geminiModel,
      contents,
      config: {
        systemInstruction,
        ...(spec.thinkingLevel ? { thinkingConfig: { thinkingLevel: spec.thinkingLevel } } : {}),
      },
    });
    return response.text ?? "";
  }

  // Official external API calls (strictly server-side using process.env)
  if (spec.externalProvider === "openai" || spec.externalProvider === "mistral" || spec.externalProvider === "groq") {
    const endpointMap = {
      openai: "https://api.openai.com/v1/chat/completions",
      mistral: "https://api.mistral.ai/v1/chat/completions",
      groq: "https://api.groq.com/openai/v1/chat/completions",
    };
    const keyMap = {
      openai: process.env.OPENAI_API_KEY,
      mistral: process.env.MISTRAL_API_KEY,
      groq: process.env.GROQ_API_KEY,
    };

    const formattedMessages = messages.map((m, idx) => {
      const isLastUser = idx === messages.length - 1 && m.role === "user";
      if (isLastUser && spec.supportsImages && image?.data && image?.mimeType) {
        return {
          role: "user",
          content: [
            { type: "text", text: m.content },
            {
              type: "image_url",
              image_url: { url: `data:${image.mimeType};base64,${image.data}` },
            },
          ],
        };
      }
      return {
        role: m.role === "assistant" ? "assistant" : "user",
        content: m.content,
      };
    });

    const res = await fetch(endpointMap[spec.externalProvider], {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${keyMap[spec.externalProvider]}`,
      },
      body: JSON.stringify({
        model: spec.externalModel,
        messages: [
          { role: "system", content: systemInstruction },
          ...formattedMessages,
        ],
      }),
    });

    if (!res.ok) {
      const errText = await res.text();
      throw new Error(`${spec.provider} error (${res.status}): ${errText.slice(0, 180)}`);
    }
    const data = (await res.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    return data.choices?.[0]?.message?.content ?? "";
  }

  if (spec.externalProvider === "anthropic") {
    const formattedMessages = messages.map((m, idx) => {
      const isLastUser = idx === messages.length - 1 && m.role === "user";
      if (isLastUser && spec.supportsImages && image?.data && image?.mimeType) {
        return {
          role: "user",
          content: [
            {
              type: "image",
              source: {
                type: "base64",
                media_type: image.mimeType,
                data: image.data,
              },
            },
            { type: "text", text: m.content },
          ],
        };
      }
      return {
        role: m.role === "assistant" ? "assistant" : "user",
        content: m.content,
      };
    });

    const res = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-api-key": process.env.ANTHROPIC_API_KEY || "",
        "anthropic-version": "2023-06-01",
      },
      body: JSON.stringify({
        model: spec.externalModel,
        max_tokens: 1536,
        system: systemInstruction,
        messages: formattedMessages,
      }),
    });

    if (!res.ok) {
      const errText = await res.text();
      throw new Error(`Anthropic API error (${res.status}): ${errText.slice(0, 180)}`);
    }
    const data = (await res.json()) as {
      content?: Array<{ type?: string; text?: string }>;
    };
    return data.content?.map((c) => c.text || "").join("") ?? "";
  }

  throw new Error("Unsupported model configuration.");
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: "15mb" }));

  // 1. Model registry endpoint (never exposes secrets)
  app.get("/api/models", (_req, res) => {
    const models = MODEL_REGISTRY.map((m) => ({
      id: m.id,
      name: m.name,
      nameHi: m.nameHi,
      providerKey: m.providerKey,
      provider: m.provider,
      description: m.description,
      descriptionHi: m.descriptionHi,
      tier: m.tier,
      freeTierAvailable: m.freeTierAvailable,
      requiredEnvVar: m.requiredEnvVar,
      keyGuide: m.keyGuide,
      keyGuideHi: m.keyGuideHi,
      supportsImages: m.supportsImages,
      available: m.isAvailable(),
    }));
    const providers = PROVIDER_META.map((p) => ({
      key: p.key,
      name: p.name,
      requiredEnvVar: p.requiredEnvVar,
      freeTierAvailable: p.freeTierAvailable,
      configured: p.isConfigured(),
      note: p.note,
      noteHi: p.noteHi,
    }));
    res.json({ models, providers });
  });

  // 2. Streaming or standard Chat endpoint
  app.post("/api/chat", async (req, res) => {
    try {
      const {
        modelId = "gemini-4-hydrogen",
        messages = [],
        memories = [],
        language = "en",
        image,
      } = req.body ?? {};

      if (!Array.isArray(messages) || messages.length === 0) {
        return res.status(400).json({ error: "Messages array is required." });
      }

      const spec = MODEL_REGISTRY.find((m) => m.id === modelId) ?? MODEL_REGISTRY[0];
      if (!spec.isAvailable()) {
        return res.status(400).json({
          error: `${spec.name} (${spec.provider}) requires ${spec.requiredEnvVar} to be set in Settings > Secrets.`,
        });
      }

      const systemInstruction = buildSystemInstruction(language, memories);
      const startedAt = Date.now();

      // Use SSE streaming for Gemini models
      if (spec.geminiModel) {
        res.setHeader("Content-Type", "text/event-stream");
        res.setHeader("Cache-Control", "no-cache");
        res.setHeader("Connection", "keep-alive");

        const contents = messages.map(
          (m: { role: "user" | "assistant"; content: string }, idx: number) => {
            const isLastUser = idx === messages.length - 1 && m.role === "user";
            const parts: Array<
              { text: string } | { inlineData: { data: string; mimeType: string } }
            > = [];
            if (isLastUser && image?.data && image?.mimeType) {
              parts.push({
                inlineData: {
                  data: String(image.data),
                  mimeType: String(image.mimeType),
                },
              });
            }
            parts.push({ text: String(m.content || "") });
            return {
              role: m.role === "assistant" ? "model" : "user",
              parts,
            };
          }
        );

        const stream = await ai.models.generateContentStream({
          model: spec.geminiModel,
          contents,
          config: {
            systemInstruction,
            ...(spec.thinkingLevel ? { thinkingConfig: { thinkingLevel: spec.thinkingLevel } } : {}),
          },
        });

        for await (const chunk of stream) {
          if (chunk.text) {
            res.write(`data: ${JSON.stringify({ chunk: chunk.text })}\n\n`);
          }
        }
        res.write(
          `data: ${JSON.stringify({
            done: true,
            latencyMs: Date.now() - startedAt,
            modelName: spec.name,
          })}\n\n`
        );
        return res.end();
      }

      // External non-streaming fallback over SSE
      res.setHeader("Content-Type", "text/event-stream");
      res.setHeader("Cache-Control", "no-cache");
      res.setHeader("Connection", "keep-alive");

      const fullText = await generateWithModel({
        spec,
        messages,
        systemInstruction,
        image,
      });
      res.write(`data: ${JSON.stringify({ chunk: fullText })}\n\n`);
      res.write(
        `data: ${JSON.stringify({
          done: true,
          latencyMs: Date.now() - startedAt,
          modelName: spec.name,
        })}\n\n`
      );
      return res.end();
    } catch (err) {
      const message = formatModelError(err);
      if (res.headersSent) {
        res.write(`data: ${JSON.stringify({ error: message })}\n\n`);
        return res.end();
      }
      return res.status(500).json({ error: message });
    }
  });

  // 3. Multi-model parallel comparison endpoint
  app.post("/api/compare", async (req, res) => {
    try {
      const { prompt, modelIds = [], memories = [], language = "en", image } = req.body ?? {};
      if (!prompt || typeof prompt !== "string") {
        return res.status(400).json({ error: "Prompt is required." });
      }
      const selectedSpecs = (Array.isArray(modelIds) ? modelIds : [])
        .map((id) => MODEL_REGISTRY.find((m) => m.id === id))
        .filter((m): m is ModelSpec => Boolean(m && m.isAvailable()))
        .slice(0, 4);

      if (selectedSpecs.length < 2) {
        return res.status(400).json({ error: "Select at least 2 available models to compare." });
      }

      const systemInstruction = buildSystemInstruction(language, memories);

      const results = await Promise.all(
        selectedSpecs.map(async (spec) => {
          const startedAt = Date.now();
          try {
            const text = await generateWithModel({
              spec,
              messages: [{ role: "user", content: prompt }],
              systemInstruction,
              image: spec.supportsImages ? image : undefined,
            });
            const latencyMs = Date.now() - startedAt;
            const wordCount = text.trim() ? text.trim().split(/\s+/).length : 0;
            return {
              modelId: spec.id,
              modelName: spec.name,
              provider: spec.provider,
              text,
              latencyMs,
              wordCount,
            };
          } catch (err) {
            return {
              modelId: spec.id,
              modelName: spec.name,
              provider: spec.provider,
              text: "",
              latencyMs: Date.now() - startedAt,
              wordCount: 0,
              error: formatModelError(err),
            };
          }
        })
      );

      res.json({ results });
    } catch (err) {
      res.status(500).json({ error: formatModelError(err) });
    }
  });

  // 4. Synthesize best combined answer from comparison
  app.post("/api/synthesize", async (req, res) => {
    try {
      const { prompt, results = [], language = "en" } = req.body ?? {};
      if (!prompt || !Array.isArray(results) || results.length === 0) {
        return res.status(400).json({ error: "Comparison results are required." });
      }

      const langPrompt =
        language === "hi"
          ? "Write the synthesis in clear, natural Hindi (Devanagari script)."
          : "Write the synthesis in clear, concise English.";

      const formatted = results
        .filter((r: { text?: string }) => r.text)
        .map(
          (r: { modelName: string; text: string }) =>
            `### ${r.modelName}\n${String(r.text).slice(0, 2500)}`
        )
        .join("\n\n");

      const response = await ai.models.generateContent({
        model: "gemini-4-hydrogen",
        contents: `User question: ${prompt}\n\nModel answers:\n${formatted}\n\nCompare these answers briefly (noting strengths or differences) and provide one clear best combined answer. ${langPrompt}`,
        config: {
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        },
      });

      res.json({ synthesis: response.text ?? "" });
    } catch (err) {
      res.status(500).json({ error: formatModelError(err) });
    }
  });

  // 5. Automatic Memory Extraction via free-tier gemini-3.5-flash-lite
  app.post("/api/memories/extract", async (req, res) => {
    try {
      const { userMessage, existingMemories = [] } = req.body ?? {};
      if (!userMessage || typeof userMessage !== "string" || userMessage.trim().length < 8) {
        return res.json({ extracted: [] });
      }

      const existingText = Array.isArray(existingMemories)
        ? existingMemories.map((m: { text: string }) => `- ${m.text}`).join("\n")
        : "";

      const response = await ai.models.generateContent({
        model: "gemini-3.5-flash-lite",
        contents: `Extract 0 to 2 durable, useful facts or preferences about the user from this message (such as name, profession, city, preferred language style, hobbies, ongoing projects, dietary preferences).
Do NOT extract transient questions, greetings, or facts already listed in Existing Memories.
If nothing durable is worth saving, return an empty array.

Existing Memories:
${existingText || "(none)"}

User Message:
"${userMessage.slice(0, 1200)}"`,
        config: {
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                text: {
                  type: Type.STRING,
                  description: "Concise third-person memory statement (max 120 chars).",
                },
                category: {
                  type: Type.STRING,
                  description: "One of: preference, personal, work, language, other",
                },
              },
              required: ["text", "category"],
            },
          },
        },
      });

      const raw = (response.text ?? "[]").trim();
      const parsed = JSON.parse(raw) as Array<{ text: string; category: string }>;
      res.json({ extracted: Array.isArray(parsed) ? parsed.slice(0, 2) : [] });
    } catch {
      res.json({ extracted: [] });
    }
  });

  // 6. Read-aloud TTS using free-tier gemini-3.8-flash-lite-tts
  app.post("/api/tts", async (req, res) => {
    try {
      const { text, language = "en" } = req.body ?? {};
      if (!text || typeof text !== "string") {
        return res.status(400).json({ error: "Text is required." });
      }

      const cleanText = text.slice(0, 1000);
      const response = await ttsAi.models.generateContent({
        model: "gemini-3.8-flash-lite-tts",
        contents: [
          {
            role: "user",
            parts: [
              {
                text: cleanText,
                speechMetadata: {
                  style:
                    language === "hi"
                      ? "Warm, clear bilingual Hindi and English assistant"
                      : "Warm, friendly, articulate assistant",
                },
              },
            ],
          },
        ],
        config: {
          responseModalities: ["AUDIO"],
          speechConfig: {
            voiceConfig: {
              prebuiltVoiceConfig: { voiceName: "Zephyr" },
            },
          },
        },
      });

      const base64Audio =
        response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
      if (!base64Audio) {
        return res.status(500).json({ error: "No audio returned from TTS." });
      }
      res.json({ audioUrl: `data:audio/wav;base64,${base64Audio}` });
    } catch (err) {
      res.status(500).json({ error: formatModelError(err) });
    }
  });

  // 7. Visual Studio Point & Edit Plan (free-tier gemini-4-hydrogen localized canvas adjustments)
  app.post("/api/studio/edit-plan", async (req, res) => {
    try {
      const { imageData, mimeType = "image/jpeg", pointer, instruction, language = "en" } =
        req.body ?? {};
      if (!imageData || !instruction) {
        return res.status(400).json({ error: "Image and edit instruction are required." });
      }

      const x = Number(pointer?.x ?? 50);
      const y = Number(pointer?.y ?? 50);
      const langRule =
        language === "hi"
          ? "Write summary and targetDescription in natural Hindi (Devanagari)."
          : "Write summary and targetDescription in concise English.";

      const response = await ai.models.generateContent({
        model: "gemini-4-hydrogen",
        contents: {
          parts: [
            {
              inlineData: {
                data: String(imageData),
                mimeType: String(mimeType),
              },
            },
            {
              text: `The user pointed at coordinates x=${x.toFixed(1)}%, y=${y.toFixed(
                1
              )}% (from top-left 0%,0% to bottom-right 100%,100%) on this image and asked:
"${String(instruction).slice(0, 500)}"

Identify what object/area is at that pointed coordinate and produce a localized non-destructive canvas adjustment layer centered near (${x.toFixed(
                1
              )}%, ${y.toFixed(1)}%) to approximate the requested color/lighting/mood/blur change visually on the canvas.
${langRule}`,
            },
          ],
        },
        config: {
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              targetDescription: {
                type: Type.STRING,
                description: "What is visible at the pointed coordinates",
              },
              summary: {
                type: Type.STRING,
                description: "Short explanation of the visual edit applied at that spot",
              },
              radiusPercent: {
                type: Type.NUMBER,
                description: "Radius of the localized circular blend region (10 to 55)",
              },
              hueRotate: {
                type: Type.NUMBER,
                description: "Hue shift in degrees (-180 to 180, 0 for none)",
              },
              saturate: {
                type: Type.NUMBER,
                description: "Saturation percentage (0 to 220, 100 for neutral)",
              },
              brightness: {
                type: Type.NUMBER,
                description: "Brightness percentage (60 to 160, 100 for neutral)",
              },
              contrast: {
                type: Type.NUMBER,
                description: "Contrast percentage (60 to 160, 100 for neutral)",
              },
              sepia: {
                type: Type.NUMBER,
                description: "Warmth/sepia percentage (0 to 90, 0 for none)",
              },
              tintColor: {
                type: Type.STRING,
                description: "Hex color tint to blend softly (e.g. #2563eb or #f59e0b)",
              },
              tintOpacity: {
                type: Type.NUMBER,
                description: "Tint blend opacity (0 to 0.65)",
              },
              blur: {
                type: Type.NUMBER,
                description: "Soft blur radius in px (0 to 10, 0 for sharp)",
              },
            },
            required: [
              "targetDescription",
              "summary",
              "radiusPercent",
              "hueRotate",
              "saturate",
              "brightness",
              "contrast",
              "sepia",
              "tintColor",
              "tintOpacity",
              "blur",
            ],
          },
        },
      });

      const parsed = JSON.parse((response.text ?? "{}").trim());
      res.json({
        layer: {
          id: `layer_${Date.now()}`,
          xPercent: x,
          yPercent: y,
          radiusPercent: Math.min(60, Math.max(8, Number(parsed.radiusPercent) || 26)),
          hueRotate: Math.min(180, Math.max(-180, Number(parsed.hueRotate) || 0)),
          saturate: Math.min(240, Math.max(0, Number(parsed.saturate) ?? 100)),
          brightness: Math.min(180, Math.max(50, Number(parsed.brightness) ?? 100)),
          contrast: Math.min(180, Math.max(50, Number(parsed.contrast) ?? 100)),
          sepia: Math.min(100, Math.max(0, Number(parsed.sepia) || 0)),
          tintColor: /^#[0-9a-fA-F]{6}$/.test(String(parsed.tintColor))
            ? String(parsed.tintColor)
            : "#2563eb",
          tintOpacity: Math.min(0.65, Math.max(0, Number(parsed.tintOpacity) || 0)),
          blur: Math.min(12, Math.max(0, Number(parsed.blur) || 0)),
          targetDescription: String(parsed.targetDescription || ""),
          summary: String(parsed.summary || ""),
          createdAt: Date.now(),
        },
      });
    } catch (err) {
      res.status(500).json({ error: formatModelError(err) });
    }
  });

  // Vite or Static Frontend
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, "dist");
    app.use(express.static(distPath));
    app.get("/{*splat}", (_req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  const server = http.createServer(app);

  // Live API WebSocket Bridge (/api/live) using gemini-4-live (Free Tier)
  const wss = new WebSocketServer({ server, path: "/api/live" });

  wss.on("connection", async (clientWs: WebSocket, req) => {
    const url = new URL(req.url || "/api/live", `http://${req.headers.host || "localhost"}`);
    const language = url.searchParams.get("lang") === "hi" ? "hi" : "en";
    const voiceName = url.searchParams.get("voice") || "Zephyr";

    if (!process.env.GEMINI_API_KEY) {
      clientWs.send(
        JSON.stringify({
          type: "error",
          error: "GEMINI_API_KEY is not configured in server secrets.",
        })
      );
      clientWs.close();
      return;
    }

    const applyVisualAdjustmentTool: FunctionDeclaration = {
      name: "apply_local_visual_edit",
      description:
        "Applies a localized color, lighting, tone, tint, or blur adjustment at the pointed x%, y% coordinates on the user's picture.",
      behavior: Behavior.NON_BLOCKING,
      parameters: {
        type: Type.OBJECT,
        properties: {
          targetDescription: {
            type: Type.STRING,
            description: "What object or region is at the pointed spot",
          },
          summary: {
            type: Type.STRING,
            description: "Brief confirmation of the visual adjustment applied",
          },
          xPercent: { type: Type.NUMBER, description: "Horizontal position 0 to 100" },
          yPercent: { type: Type.NUMBER, description: "Vertical position 0 to 100" },
          radiusPercent: { type: Type.NUMBER, description: "Affected radius 10 to 55" },
          hueRotate: { type: Type.NUMBER, description: "Hue rotation -180 to 180 deg" },
          saturate: { type: Type.NUMBER, description: "Saturation % (100 = neutral)" },
          brightness: { type: Type.NUMBER, description: "Brightness % (100 = neutral)" },
          contrast: { type: Type.NUMBER, description: "Contrast % (100 = neutral)" },
          sepia: { type: Type.NUMBER, description: "Warmth/sepia % (0 = none)" },
          tintColor: { type: Type.STRING, description: "Hex tint color like #2563eb" },
          tintOpacity: { type: Type.NUMBER, description: "Tint strength 0 to 0.65" },
          blur: { type: Type.NUMBER, description: "Blur px 0 to 10" },
        },
        required: [
          "targetDescription",
          "summary",
          "xPercent",
          "yPercent",
          "radiusPercent",
          "hueRotate",
          "saturate",
          "brightness",
          "contrast",
          "sepia",
          "tintColor",
          "tintOpacity",
          "blur",
        ],
      },
    };

    let session: Awaited<ReturnType<typeof liveAi.live.connect>> | null = null;
    let closed = false;

    try {
      session = await liveAi.live.connect({
        model: "gemini-4-live",
        config: {
          responseModalities: [Modality.AUDIO],
          thinkingConfig: {
            thinkingLevel: ThinkingLevel.LOW,
          },
          inputAudioTranscription: {},
          outputAudioTranscription: {},
          speechConfig: {
            voiceConfig: {
              prebuiltVoiceConfig: { voiceName },
            },
          },
          tools: [{ functionDeclarations: [applyVisualAdjustmentTool] }],
          systemInstruction: `You are SARU AI's live bilingual visual studio assistant. You speak both Hindi and English fluently.
${
  language === "hi"
    ? "The user prefers Hindi—reply in warm, natural Hindi unless they speak English."
    : "Reply in warm, clear English unless the user speaks Hindi."
}
You can see the user's current picture frame and pointer coordinates (x%, y%). When the user points at a spot on the picture and asks to change its look (brightness, warmth, color tint, saturation, contrast, soft blur, spotlight), immediately call the apply_local_visual_edit tool at the pointed coordinates and briefly describe what you adjusted.`,
        },
        callbacks: {
          onopen: () => {
            if (!closed && clientWs.readyState === WebSocket.OPEN) {
              clientWs.send(JSON.stringify({ type: "ready" }));
            }
          },
          onmessage: (message: LiveServerMessage) => {
            if (closed || clientWs.readyState !== WebSocket.OPEN) return;

            const content = message.serverContent;
            if (content?.inputTranscription?.text) {
              clientWs.send(
                JSON.stringify({
                  type: "inputTranscript",
                  text: content.inputTranscription.text,
                })
              );
            }
            if (content?.outputTranscription?.text) {
              clientWs.send(
                JSON.stringify({
                  type: "outputTranscript",
                  text: content.outputTranscription.text,
                })
              );
            }
            if (content?.interrupted) {
              clientWs.send(JSON.stringify({ type: "interrupted" }));
            }
            for (const part of content?.modelTurn?.parts ?? []) {
              if (part.inlineData?.data) {
                clientWs.send(
                  JSON.stringify({
                    type: "audio",
                    data: part.inlineData.data,
                  })
                );
              }
            }
            for (const call of message.toolCall?.functionCalls ?? []) {
              if (call.name === "apply_local_visual_edit" && call.args) {
                const args = call.args as Record<string, unknown>;
                const layer = {
                  id: `live_layer_${Date.now()}`,
                  xPercent: Math.min(100, Math.max(0, Number(args.xPercent) || 50)),
                  yPercent: Math.min(100, Math.max(0, Number(args.yPercent) || 50)),
                  radiusPercent: Math.min(60, Math.max(8, Number(args.radiusPercent) || 26)),
                  hueRotate: Math.min(180, Math.max(-180, Number(args.hueRotate) || 0)),
                  saturate: Math.min(240, Math.max(0, Number(args.saturate) ?? 100)),
                  brightness: Math.min(180, Math.max(50, Number(args.brightness) ?? 100)),
                  contrast: Math.min(180, Math.max(50, Number(args.contrast) ?? 100)),
                  sepia: Math.min(100, Math.max(0, Number(args.sepia) || 0)),
                  tintColor: /^#[0-9a-fA-F]{6}$/.test(String(args.tintColor))
                    ? String(args.tintColor)
                    : "#2563eb",
                  tintOpacity: Math.min(0.65, Math.max(0, Number(args.tintOpacity) || 0)),
                  blur: Math.min(12, Math.max(0, Number(args.blur) || 0)),
                  targetDescription: String(args.targetDescription || ""),
                  summary: String(args.summary || ""),
                  createdAt: Date.now(),
                };
                clientWs.send(JSON.stringify({ type: "visual_edit", layer }));
                session?.sendToolResponse({
                  functionResponses: [
                    {
                      id: call.id,
                      name: call.name,
                      response: { applied: true, summary: layer.summary },
                    },
                  ],
                });
              }
            }
          },
          onerror: (err: unknown) => {
            if (!closed && clientWs.readyState === WebSocket.OPEN) {
              clientWs.send(
                JSON.stringify({
                  type: "error",
                  error: formatModelError(err),
                })
              );
            }
          },
          onclose: () => {
            if (!closed && clientWs.readyState === WebSocket.OPEN) {
              clientWs.send(JSON.stringify({ type: "closed" }));
            }
          },
        },
      });
    } catch (err) {
      if (clientWs.readyState === WebSocket.OPEN) {
        clientWs.send(JSON.stringify({ type: "error", error: formatModelError(err) }));
        clientWs.close();
      }
      return;
    }

    clientWs.on("message", (raw) => {
      if (!session || closed) return;
      try {
        const msg = JSON.parse(raw.toString()) as {
          type: string;
          data?: string;
          x?: number;
          y?: number;
          text?: string;
        };
        if (msg.type === "audio" && msg.data) {
          session.sendRealtimeInput({
            audio: { data: msg.data, mimeType: "audio/pcm;rate=16000" },
          });
        } else if (msg.type === "video" && msg.data) {
          session.sendRealtimeInput({
            video: { data: msg.data, mimeType: "image/jpeg" },
          });
        } else if (msg.type === "pointer" && typeof msg.x === "number" && typeof msg.y === "number") {
          session.sendRealtimeInput({
            text: `[Pointer Update] The user just pointed at x=${msg.x.toFixed(
              1
            )}%, y=${msg.y.toFixed(1)}% on the picture.`,
          });
        } else if (msg.type === "text" && msg.text) {
          session.sendRealtimeInput({ text: msg.text });
        }
      } catch {
        // Ignore malformed frames
      }
    });

    clientWs.on("close", () => {
      closed = true;
      try {
        session?.close();
      } catch {
        // ignore close error
      }
    });
  });

  server.listen(PORT, "0.0.0.0", () => {
    console.log(`SARU AI server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
