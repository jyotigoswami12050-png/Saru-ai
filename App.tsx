/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useState } from 'react';
import {
  Brain,
  Columns2,
  Languages,
  MessageSquare,
  Moon,
  Sparkles,
  Sun,
} from 'lucide-react';
import {
  AIModelInfo,
  AppView,
  ChatSession,
  ComparisonRun,
  LanguageCode,
  MemoryItem,
  ProviderSummary,
} from './types';
import { UI_COPY } from './i18n';
import { ChatView } from './components/ChatView';
import { CompareView } from './components/CompareView';
import { LiveStudioView } from './components/LiveStudioView';
import { MemoryView } from './components/MemoryView';

const STORAGE_KEYS = {
  lang: 'saru_ai_lang_v1',
  theme: 'saru_ai_theme_v1',
  memories: 'saru_ai_memories_v1',
  sessions: 'saru_ai_sessions_v1',
  activeSession: 'saru_ai_active_session_v1',
  comparisons: 'saru_ai_comparisons_v1',
};

function loadJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function createEmptySession(lang: LanguageCode, modelId = 'gemini-4-hydrogen'): ChatSession {
  return {
    id: `chat_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    title: lang === 'hi' ? 'नई बातचीत' : 'New conversation',
    updatedAt: Date.now(),
    modelId,
    messages: [],
  };
}

export default function App() {
  const [language, setLanguage] = useState<LanguageCode>(() => {
    const saved = localStorage.getItem(STORAGE_KEYS.lang);
    return saved === 'hi' ? 'hi' : 'en';
  });

  const [darkMode, setDarkMode] = useState<boolean>(() => {
    return localStorage.getItem(STORAGE_KEYS.theme) === 'dark';
  });

  const [activeView, setActiveView] = useState<AppView>('chat');
  const [models, setModels] = useState<AIModelInfo[]>([
    {
      id: 'gemini-4-hydrogen',
      name: 'Gemini 4 Hydrogen',
      nameHi: 'जेमिनी 4 हाइड्रोजन',
      providerKey: 'gemini',
      provider: 'Google Gemini',
      description: 'Balanced free-tier flagship for Hindi & English chat and vision.',
      descriptionHi: 'हिंदी और अंग्रेज़ी चैट और विज़न के लिए संतुलित फ़्री-टियर मॉडल।',
      tier: 'Free Tier',
      freeTierAvailable: true,
      requiredEnvVar: 'GEMINI_API_KEY',
      keyGuide: 'Configured via GEMINI_API_KEY (Free Tier).',
      keyGuideHi: 'GEMINI_API_KEY (फ़्री टियर) द्वारा सक्रिय।',
      available: true,
      supportsImages: true,
    },
  ]);
  const [providers, setProviders] = useState<ProviderSummary[]>([]);

  const [memories, setMemories] = useState<MemoryItem[]>(() =>
    loadJson<MemoryItem[]>(STORAGE_KEYS.memories, [])
  );

  const [sessions, setSessions] = useState<ChatSession[]>(() => {
    const loaded = loadJson<ChatSession[]>(STORAGE_KEYS.sessions, []);
    return loaded.length > 0 ? loaded : [createEmptySession('en')];
  });

  const [activeSessionId, setActiveSessionId] = useState<string>(() => {
    return localStorage.getItem(STORAGE_KEYS.activeSession) || '';
  });

  const [comparisons, setComparisons] = useState<ComparisonRun[]>(() =>
    loadJson<ComparisonRun[]>(STORAGE_KEYS.comparisons, [])
  );

  useEffect(() => {
    document.documentElement.classList.toggle('dark', darkMode);
    localStorage.setItem(STORAGE_KEYS.theme, darkMode ? 'dark' : 'light');
  }, [darkMode]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.lang, language);
  }, [language]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.memories, JSON.stringify(memories));
  }, [memories]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.sessions, JSON.stringify(sessions));
  }, [sessions]);

  useEffect(() => {
    if (activeSessionId) {
      localStorage.setItem(STORAGE_KEYS.activeSession, activeSessionId);
    }
  }, [activeSessionId]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.comparisons, JSON.stringify(comparisons));
  }, [comparisons]);

  useEffect(() => {
    fetch('/api/models')
      .then((res) => res.json())
      .then((data: { models?: AIModelInfo[]; providers?: ProviderSummary[] }) => {
        if (Array.isArray(data.models) && data.models.length > 0) {
          setModels(data.models);
        }
        if (Array.isArray(data.providers)) {
          setProviders(data.providers);
        }
      })
      .catch(() => {
        // Keep fallback default model metadata
      });
  }, []);

  const activeSession =
    sessions.find((s) => s.id === activeSessionId) ?? sessions[0];

  const t = UI_COPY[language];

  const handleNewSession = () => {
    const fresh = createEmptySession(language, activeSession?.modelId || 'gemini-4-hydrogen');
    setSessions((prev) => [fresh, ...prev]);
    setActiveSessionId(fresh.id);
    setActiveView('chat');
  };

  const handleDeleteSession = (id: string) => {
    setSessions((prev) => {
      const remaining = prev.filter((s) => s.id !== id);
      if (remaining.length === 0) {
        const fresh = createEmptySession(language);
        setActiveSessionId(fresh.id);
        return [fresh];
      }
      if (id === activeSession.id) {
        setActiveSessionId(remaining[0].id);
      }
      return remaining;
    });
  };

  const handleUpdateSession = (updated: ChatSession) => {
    setSessions((prev) =>
      prev.map((s) => (s.id === updated.id ? updated : s))
    );
  };

  const handleAddMemory = (text: string, category: MemoryItem['category']) => {
    const item: MemoryItem = {
      id: `mem_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      text,
      category,
      createdAt: Date.now(),
    };
    setMemories((prev) => [item, ...prev]);
  };

  const handleAutoLearnMemories = (
    items: Array<{ text: string; category: MemoryItem['category'] }>
  ): MemoryItem[] => {
    const validCategories = new Set(['preference', 'personal', 'work', 'language', 'other']);
    const created: MemoryItem[] = [];

    setMemories((prev) => {
      const existingLower = new Set(prev.map((m) => m.text.toLowerCase()));
      const additions: MemoryItem[] = [];
      for (const item of items) {
        const clean = item.text?.trim();
        if (!clean || existingLower.has(clean.toLowerCase())) continue;
        const cat = validCategories.has(item.category) ? item.category : 'other';
        const mem: MemoryItem = {
          id: `mem_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          text: clean,
          category: cat,
          createdAt: Date.now(),
        };
        additions.push(mem);
        created.push(mem);
      }
      return [...additions, ...prev];
    });
    return created;
  };

  const navItems: Array<{ id: AppView; label: string; icon: React.ComponentType<{ className?: string }> }> = [
    { id: 'chat', label: t.navChat, icon: MessageSquare },
    { id: 'compare', label: t.navCompare, icon: Columns2 },
    { id: 'studio', label: t.navStudio, icon: Sparkles },
    { id: 'memory', label: t.navMemory, icon: Brain },
  ];

  return (
    <div className="min-h-dvh bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      {/* Top Navigation Bar (Strict 3-Zone Contract) */}
      <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-8 border-b border-slate-200 bg-white/90 px-4 backdrop-blur-md dark:border-slate-800 dark:bg-slate-950/90 md:h-16 md:px-6">
        {/* Zone 1: Brand Wordmark */}
        <button
          type="button"
          onClick={() => setActiveView('chat')}
          className="font-display text-lg font-bold tracking-tight text-slate-900 dark:text-slate-100 whitespace-nowrap shrink-0"
        >
          {t.brand}
        </button>

        {/* Zone 2: Desktop Single-Line Navigation */}
        <nav className="hidden items-center gap-6 md:flex">
          {navItems.map((item) => {
            const active = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveView(item.id)}
                className={`relative py-1 text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? 'text-blue-600 dark:text-blue-400'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
                }`}
              >
                {item.label}
                {active && (
                  <span className="absolute inset-x-0 -bottom-[19px] h-0.5 bg-blue-600 dark:bg-blue-400" />
                )}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Language & Theme Controls */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setDarkMode((prev) => !prev)}
            aria-label={darkMode ? 'Switch to light mode' : 'Switch to dark mode'}
            className="flex min-h-[40px] min-w-[40px] items-center justify-center rounded-xl border border-slate-200 text-slate-600 transition-colors hover:bg-slate-100 dark:border-slate-800 dark:text-slate-300 dark:hover:bg-slate-900"
          >
            {darkMode ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>
          <button
            type="button"
            onClick={() => setLanguage((prev) => (prev === 'en' ? 'hi' : 'en'))}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-slate-900 px-3.5 py-2 text-xs font-medium text-white transition-colors hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-900 dark:hover:bg-slate-200 whitespace-nowrap shrink-0"
          >
            <Languages className="h-3.5 w-3.5" />
            <span>{t.languageToggleLabel}</span>
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main>
        {activeView === 'chat' && activeSession && (
          <ChatView
            language={language}
            models={models}
            sessions={sessions}
            activeSession={activeSession}
            memories={memories}
            onSelectSession={setActiveSessionId}
            onNewSession={handleNewSession}
            onDeleteSession={handleDeleteSession}
            onUpdateSession={handleUpdateSession}
            onAutoLearnMemories={handleAutoLearnMemories}
            onUndoMemory={(id) =>
              setMemories((prev) => prev.filter((m) => m.id !== id))
            }
          />
        )}

        {activeView === 'compare' && (
          <CompareView
            language={language}
            models={models}
            memories={memories}
            history={comparisons}
            onSaveRun={(run) => setComparisons((prev) => [run, ...prev.slice(0, 14)])}
            onUpdateRun={(updated) =>
              setComparisons((prev) =>
                prev.map((r) => (r.id === updated.id ? updated : r))
              )
            }
          />
        )}

        {activeView === 'studio' && <LiveStudioView language={language} />}

        {activeView === 'memory' && (
          <MemoryView
            language={language}
            memories={memories}
            models={models}
            providers={providers}
            onAddMemory={handleAddMemory}
            onDeleteMemory={(id) =>
              setMemories((prev) => prev.filter((m) => m.id !== id))
            }
            onTogglePin={(id) =>
              setMemories((prev) =>
                prev.map((m) => (m.id === id ? { ...m, pinned: !m.pinned } : m))
              )
            }
            onClearMemories={() => setMemories([])}
          />
        )}
      </main>

      {/* Mobile Fixed Bottom Tab Bar */}
      <nav
        aria-label="Mobile Navigation"
        className="fixed inset-x-0 bottom-0 z-40 grid h-16 grid-cols-4 border-t border-slate-200 bg-white/95 pb-safe backdrop-blur-md dark:border-slate-800 dark:bg-slate-950/95 md:hidden"
      >
        {navItems.map((item) => {
          const Icon = item.icon;
          const active = activeView === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveView(item.id)}
              className={`flex min-h-[44px] flex-col items-center justify-center gap-0.5 text-[11px] font-medium transition-colors ${
                active
                  ? 'text-blue-600 dark:text-blue-400'
                  : 'text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
              }`}
            >
              <Icon className="h-5 w-5" />
              <span className="truncate max-w-[76px]">{item.label}</span>
            </button>
          );
        })}
      </nav>
    </div>
  );
}
