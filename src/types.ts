export type LanguageCode = 'en' | 'hi';

export type AppView = 'chat' | 'compare' | 'studio' | 'memory';

export type ProviderKey = 'gemini' | 'openai' | 'anthropic' | 'groq' | 'mistral';

export interface AIModelInfo {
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
  available: boolean;
  supportsImages: boolean;
}

export interface ProviderSummary {
  key: ProviderKey;
  name: string;
  requiredEnvVar: string;
  freeTierAvailable: boolean;
  configured: boolean;
  note: string;
  noteHi: string;
}

export interface MemoryItem {
  id: string;
  text: string;
  category: 'preference' | 'personal' | 'work' | 'language' | 'other';
  createdAt: number;
  pinned?: boolean;
}

export interface ChatAttachment {
  mimeType: string;
  data: string; // base64 without data URL prefix
  previewUrl: string;
  name: string;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: number;
  modelId?: string;
  modelName?: string;
  latencyMs?: number;
  attachment?: {
    previewUrl: string;
    name: string;
    mimeType: string;
  };
}

export interface ChatSession {
  id: string;
  title: string;
  updatedAt: number;
  modelId: string;
  messages: ChatMessage[];
}

export interface ComparisonEntry {
  modelId: string;
  modelName: string;
  provider: string;
  text: string;
  latencyMs: number;
  wordCount: number;
  error?: string;
}

export interface ComparisonRun {
  id: string;
  prompt: string;
  timestamp: number;
  results: ComparisonEntry[];
  synthesis?: string;
  preferredModelId?: string;
}

export interface PointerSpot {
  x: number; // 0..100 percentage
  y: number; // 0..100 percentage
}

export interface VisualEditLayer {
  id: string;
  xPercent: number;
  yPercent: number;
  radiusPercent: number;
  hueRotate: number; // -180 to 180
  saturate: number; // 0 to 250 (%)
  brightness: number; // 50 to 180 (%)
  contrast: number; // 50 to 180 (%)
  sepia: number; // 0 to 100 (%)
  tintColor: string; // hex e.g. #2563eb
  tintOpacity: number; // 0 to 0.7
  blur: number; // 0 to 12 px
  targetDescription: string;
  summary: string;
  createdAt: number;
}
