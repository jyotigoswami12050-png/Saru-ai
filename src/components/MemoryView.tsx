import React, { useMemo, useState } from 'react';
import { Brain, Check, KeyRound, Pin, Plus, Search, Server, Trash2 } from 'lucide-react';
import { AIModelInfo, LanguageCode, MemoryItem, ProviderSummary } from '../types';
import { UI_COPY } from '../i18n';

interface MemoryViewProps {
  language: LanguageCode;
  memories: MemoryItem[];
  models: AIModelInfo[];
  providers?: ProviderSummary[];
  onAddMemory: (text: string, category: MemoryItem['category']) => void;
  onDeleteMemory: (id: string) => void;
  onTogglePin: (id: string) => void;
  onClearMemories: () => void;
}

export const MemoryView: React.FC<MemoryViewProps> = ({
  language,
  memories,
  models,
  providers = [],
  onAddMemory,
  onDeleteMemory,
  onTogglePin,
  onClearMemories,
}) => {
  const t = UI_COPY[language];
  const [newText, setNewText] = useState('');
  const [newCategory, setNewCategory] = useState<MemoryItem['category']>('preference');
  const [searchQuery, setSearchQuery] = useState('');
  const [confirmClear, setConfirmClear] = useState(false);

  const filteredMemories = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const sorted = [...memories].sort((a, b) => {
      if (Boolean(a.pinned) !== Boolean(b.pinned)) return a.pinned ? -1 : 1;
      return b.createdAt - a.createdAt;
    });
    if (!q) return sorted;
    return sorted.filter(
      (m) =>
        m.text.toLowerCase().includes(q) ||
        t.categoryLabels[m.category].toLowerCase().includes(q)
    );
  }, [memories, searchQuery, t.categoryLabels]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newText.trim();
    if (!trimmed) return;
    onAddMemory(trimmed, newCategory);
    setNewText('');
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-6 pb-24 md:px-6 md:pb-10">
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
        {/* Left column: Memory manager */}
        <section className="lg:col-span-7 space-y-6">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-100">
              {t.memoryTitle}
            </h1>
            <p className="mt-1.5 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
              {t.memorySubtitle}
            </p>
          </div>

          <form
            onSubmit={handleSubmit}
            className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900"
          >
            <div className="flex flex-col gap-3 sm:flex-row">
              <input
                type="text"
                value={newText}
                onChange={(e) => setNewText(e.target.value)}
                placeholder={t.addMemoryPlaceholder}
                maxLength={220}
                className="min-h-[44px] flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
              <select
                value={newCategory}
                onChange={(e) => setNewCategory(e.target.value as MemoryItem['category'])}
                aria-label="Category"
                className="min-h-[44px] rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-800 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
              >
                {(['preference', 'personal', 'work', 'language', 'other'] as const).map((cat) => (
                  <option key={cat} value={cat}>
                    {t.categoryLabels[cat]}
                  </option>
                ))}
              </select>
              <button
                type="submit"
                disabled={!newText.trim()}
                className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-40 whitespace-nowrap shrink-0"
              >
                <Plus className="h-4 w-4" />
                <span>{t.addMemoryBtn}</span>
              </button>
            </div>
          </form>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="relative flex-1 min-w-[200px]">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={t.searchMemories}
                className="min-h-[44px] w-full rounded-xl border border-slate-200 bg-white pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none dark:border-slate-800 dark:bg-slate-900 dark:text-slate-100"
              />
            </div>

            {memories.length > 0 && (
              <div className="flex items-center gap-2">
                {confirmClear ? (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        onClearMemories();
                        setConfirmClear(false);
                      }}
                      className="min-h-[44px] rounded-xl bg-red-600 px-3.5 py-2 text-xs font-medium text-white hover:bg-red-700 whitespace-nowrap"
                    >
                      {t.clearAll}
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmClear(false)}
                      className="min-h-[44px] rounded-xl border border-slate-200 px-3.5 py-2 text-xs font-medium text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800 whitespace-nowrap"
                    >
                      {language === 'hi' ? 'रद्द करें' : 'Cancel'}
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmClear(true)}
                    className="min-h-[44px] rounded-xl border border-slate-200 px-3.5 py-2 text-xs font-medium text-slate-600 transition-colors hover:border-red-300 hover:text-red-600 dark:border-slate-800 dark:text-slate-400 dark:hover:border-red-900 dark:hover:text-red-400 whitespace-nowrap"
                  >
                    {t.clearAll}
                  </button>
                )}
              </div>
            )}
          </div>

          {filteredMemories.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-200 bg-white/60 px-6 py-12 text-center dark:border-slate-800 dark:bg-slate-900/50">
              <Brain className="h-8 w-8 text-slate-400" />
              <p className="mt-3 max-w-sm text-sm text-slate-500 dark:text-slate-400">
                {t.noMemories}
              </p>
            </div>
          ) : (
            <ul className="divide-y divide-slate-200 overflow-hidden rounded-2xl border border-slate-200 bg-white dark:divide-slate-800 dark:border-slate-800 dark:bg-slate-900">
              {filteredMemories.map((item) => (
                <li
                  key={item.id}
                  className="flex items-start justify-between gap-3 px-4 py-3.5 transition-colors hover:bg-slate-50/70 dark:hover:bg-slate-800/40"
                >
                  <div className="min-w-0 flex-1">
                    <p className="text-sm leading-relaxed text-slate-900 dark:text-slate-100">
                      {item.text}
                    </p>
                    <div className="mt-1 flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                      <span>{t.categoryLabels[item.category]}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono">
                        {new Date(item.createdAt).toLocaleDateString(
                          language === 'hi' ? 'hi-IN' : 'en-US',
                          { month: 'short', day: 'numeric' }
                        )}
                      </span>
                      {item.pinned && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="text-blue-600 dark:text-blue-400">
                            {language === 'hi' ? 'पिन किया गया' : 'Pinned'}
                          </span>
                        </>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => onTogglePin(item.id)}
                      aria-label="Pin memory"
                      className={`flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl transition-colors ${
                        item.pinned
                          ? 'text-blue-600 bg-blue-50 dark:bg-blue-950/60 dark:text-blue-400'
                          : 'text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200'
                      }`}
                    >
                      <Pin className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteMemory(item.id)}
                      aria-label="Delete memory"
                      className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl text-slate-400 transition-colors hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950/40 dark:hover:text-red-400"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* Right column: Official Server Model Connectors */}
        <section className="lg:col-span-5 space-y-4">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center gap-2.5">
              <Server className="h-5 w-5 text-blue-600 dark:text-blue-400" />
              <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
                {t.connectorsTitle}
              </h2>
            </div>
            <p className="mt-2 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
              {t.connectorsSubtitle}
            </p>

            <div className="mt-4 divide-y divide-slate-100 dark:divide-slate-800">
              {providers.length > 0
                ? providers.map((p) => {
                    const providerModels = models.filter((m) => m.providerKey === p.key);
                    return (
                      <div key={p.key} className="py-3.5 first:pt-1 last:pb-1 space-y-1.5">
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0">
                            <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                              {p.name}
                            </div>
                            <div className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                              <span className="font-mono">{p.requiredEnvVar}</span>
                              <span aria-hidden="true"> · </span>
                              <span>
                                {p.freeTierAvailable ? t.freeTierBadge : t.apiKeyRequiredBadge}
                              </span>
                            </div>
                          </div>
                          <div className="shrink-0 pt-0.5">
                            {p.configured ? (
                              <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700 dark:text-emerald-400 whitespace-nowrap">
                                <Check className="h-3.5 w-3.5" />
                                {t.readyLabel}
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 text-xs font-medium text-amber-700 dark:text-amber-400 whitespace-nowrap">
                                <KeyRound className="h-3.5 w-3.5" />
                                {t.notConfiguredLabel}
                              </span>
                            )}
                          </div>
                        </div>
                        <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                          {language === 'hi' ? p.noteHi : p.note}
                        </p>
                        <div className="text-xs text-slate-500 dark:text-slate-400">
                          {providerModels
                            .map((m) => (language === 'hi' ? m.nameHi : m.name))
                            .join(' · ')}
                        </div>
                      </div>
                    );
                  })
                : models.map((m) => (
                    <div key={m.id} className="flex items-start justify-between gap-3 py-3 first:pt-1 last:pb-1">
                      <div className="min-w-0">
                        <div className="text-sm font-medium text-slate-900 dark:text-slate-100">
                          {language === 'hi' ? m.nameHi : m.name}
                        </div>
                        <div className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                          {m.provider} · {m.tier}
                        </div>
                      </div>
                      <div className="shrink-0 pt-0.5">
                        {m.available ? (
                          <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700 dark:text-emerald-400 whitespace-nowrap">
                            <Check className="h-3.5 w-3.5" />
                            {t.readyLabel}
                          </span>
                        ) : (
                          <span className="text-xs text-amber-700 dark:text-amber-400 whitespace-nowrap">
                            {t.notConfiguredLabel}
                          </span>
                        )}
                      </div>
                    </div>
                  ))}
            </div>
          </div>
        </section>
      </div>
    </div>
  );
};
