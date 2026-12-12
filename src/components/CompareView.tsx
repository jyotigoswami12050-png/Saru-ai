import React, { useEffect, useRef, useState } from 'react';
import { Check, Copy, ImagePlus, KeyRound, Play, Sparkles, Trophy, X } from 'lucide-react';
import {
  AIModelInfo,
  ChatAttachment,
  ComparisonRun,
  LanguageCode,
  MemoryItem,
} from '../types';
import { UI_COPY } from '../i18n';

interface CompareViewProps {
  language: LanguageCode;
  models: AIModelInfo[];
  memories: MemoryItem[];
  history: ComparisonRun[];
  onSaveRun: (run: ComparisonRun) => void;
  onUpdateRun: (run: ComparisonRun) => void;
}

export const CompareView: React.FC<CompareViewProps> = ({
  language,
  models,
  memories,
  history,
  onSaveRun,
  onUpdateRun,
}) => {
  const t = UI_COPY[language];
  const availableModels = models.filter((m) => m.available);

  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [keyNoticeModel, setKeyNoticeModel] = useState<AIModelInfo | null>(null);
  const [prompt, setPrompt] = useState('');
  const [attachment, setAttachment] = useState<ChatAttachment | null>(null);
  const [running, setRunning] = useState(false);
  const [synthesizing, setSynthesizing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [activeRunId, setActiveRunId] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);

  const groupedProviders = Array.from(
    models.reduce((acc, m) => {
      const list = acc.get(m.provider) ?? [];
      list.push(m);
      acc.set(m.provider, list);
      return acc;
    }, new Map<string, AIModelInfo[]>())
  );

  useEffect(() => {
    if (selectedIds.length === 0 && availableModels.length >= 2) {
      // Pick up to 1 ready model from each provider first for rich cross-provider comparison
      const picked: string[] = [];
      const seenProviders = new Set<string>();
      for (const m of availableModels) {
        if (!seenProviders.has(m.provider) && picked.length < 3) {
          picked.push(m.id);
          seenProviders.add(m.provider);
        }
      }
      for (const m of availableModels) {
        if (!picked.includes(m.id) && picked.length < 3) {
          picked.push(m.id);
        }
      }
      setSelectedIds(picked);
    }
  }, [availableModels, selectedIds.length]);

  const activeRun =
    history.find((r) => r.id === activeRunId) ?? history[0] ?? null;

  const toggleModel = (model: AIModelInfo) => {
    if (!model.available) {
      setKeyNoticeModel(model);
      return;
    }
    setKeyNoticeModel(null);
    setSelectedIds((prev) => {
      if (prev.includes(model.id)) {
        return prev.length > 2 ? prev.filter((x) => x !== model.id) : prev;
      }
      if (prev.length >= 4) {
        return [...prev.slice(1), model.id];
      }
      return [...prev, model.id];
    });
  };

  const handleImagePick = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result || '');
      const commaIdx = result.indexOf(',');
      if (commaIdx === -1) return;
      const header = result.slice(0, commaIdx);
      const mimeMatch = header.match(/data:([^;]+);base64/);
      setAttachment({
        mimeType: mimeMatch?.[1] || file.type || 'image/jpeg',
        data: result.slice(commaIdx + 1),
        previewUrl: result,
        name: file.name,
      });
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const runComparison = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = prompt.trim();
    if (!trimmed || running || selectedIds.length < 2) return;

    setErrorMsg(null);
    setRunning(true);
    try {
      const res = await fetch('/api/compare', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt: trimmed,
          modelIds: selectedIds,
          memories: memories.map((m) => ({ text: m.text, category: m.category })),
          language,
          image: attachment
            ? { data: attachment.data, mimeType: attachment.mimeType }
            : undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Comparison request failed.');
      }

      const newRun: ComparisonRun = {
        id: `cmp_${Date.now()}`,
        prompt: trimmed,
        timestamp: Date.now(),
        results: data.results || [],
      };
      onSaveRun(newRun);
      setActiveRunId(newRun.id);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Comparison failed.');
    } finally {
      setRunning(false);
    }
  };

  const handleSynthesize = async () => {
    if (!activeRun || synthesizing) return;
    setSynthesizing(true);
    setErrorMsg(null);
    try {
      const res = await fetch('/api/synthesize', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt: activeRun.prompt,
          results: activeRun.results,
          language,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Synthesis failed.');
      onUpdateRun({ ...activeRun, synthesis: data.synthesis });
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Synthesis failed.');
    } finally {
      setSynthesizing(false);
    }
  };

  const handleCopy = async (key: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 1800);
    } catch {
      // ignore
    }
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 pb-24 md:px-6 md:pb-10 space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-100">
          {t.compareTitle}
        </h1>
        <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-slate-600 dark:text-slate-400">
          {t.compareSubtitle}
        </p>
      </div>

      {/* Model selection + prompt form */}
      <form
        onSubmit={runComparison}
        className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900 sm:p-5 space-y-4"
      >
        <div className="space-y-3">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            {t.selectModels}
          </div>
          <div className="space-y-2.5">
            {groupedProviders.map(([providerName, providerModels]) => (
              <div key={providerName} className="flex flex-wrap items-center gap-2">
                <span className="w-28 shrink-0 text-xs font-medium text-slate-500 dark:text-slate-400">
                  {providerName}
                </span>
                <div className="flex flex-wrap gap-2">
                  {providerModels.map((m) => {
                    const selected = selectedIds.includes(m.id);
                    return (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => toggleModel(m)}
                        className={`inline-flex min-h-[40px] items-center gap-2 rounded-xl border px-3.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                          !m.available
                            ? 'border-dashed border-slate-200 bg-slate-50/50 text-slate-500 hover:border-amber-400 hover:text-amber-700 dark:border-slate-800 dark:bg-slate-950/40 dark:text-slate-400 dark:hover:border-amber-700 dark:hover:text-amber-300'
                            : selected
                            ? 'border-blue-600 bg-blue-50 text-blue-800 dark:border-blue-500 dark:bg-blue-950/60 dark:text-blue-200'
                            : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-300 dark:hover:bg-slate-800'
                        }`}
                      >
                        {!m.available ? (
                          <KeyRound className="h-3.5 w-3.5 text-amber-600 dark:text-amber-400" />
                        ) : selected ? (
                          <Check className="h-3.5 w-3.5" />
                        ) : null}
                        <span>{language === 'hi' ? m.nameHi : m.name}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>

          {keyNoticeModel && (
            <div className="flex items-start justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50/80 px-3.5 py-2.5 text-xs text-amber-950 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-200">
              <div className="flex items-start gap-2">
                <KeyRound className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
                <div>
                  <span className="font-semibold">
                    {keyNoticeModel.provider} — {language === 'hi' ? keyNoticeModel.nameHi : keyNoticeModel.name}:
                  </span>{' '}
                  {language === 'hi' ? keyNoticeModel.keyGuideHi : keyNoticeModel.keyGuide}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setKeyNoticeModel(null)}
                aria-label="Dismiss"
                className="text-amber-700 hover:text-amber-950 dark:text-amber-300"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          )}
        </div>

        {attachment && (
          <div className="flex items-center gap-2.5 rounded-xl border border-slate-200 bg-slate-50 p-2 dark:border-slate-800 dark:bg-slate-950">
            <img
              src={attachment.previewUrl}
              alt={attachment.name}
              className="h-12 w-12 rounded-lg object-cover"
            />
            <span className="min-w-0 flex-1 truncate text-xs text-slate-700 dark:text-slate-300">
              {attachment.name}
            </span>
            <button
              type="button"
              onClick={() => setAttachment(null)}
              aria-label="Remove attachment"
              className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-800"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        )}

        <div className="flex flex-col gap-2.5 sm:flex-row sm:items-end">
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            onChange={handleImagePick}
            className="hidden"
          />
          <div className="flex flex-1 items-end gap-2">
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              aria-label={t.attachImage}
              className="flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-xl border border-slate-200 text-slate-600 transition-colors hover:bg-slate-100 dark:border-slate-800 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              <ImagePlus className="h-5 w-5" />
            </button>
            <textarea
              rows={2}
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              placeholder={t.comparePlaceholder}
              className="min-h-[44px] flex-1 resize-none rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none dark:border-slate-800 dark:bg-slate-950 dark:text-slate-100"
            />
          </div>
          <button
            type="submit"
            disabled={running || !prompt.trim() || selectedIds.length < 2}
            className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-40 whitespace-nowrap shrink-0"
          >
            <Play className="h-4 w-4" />
            <span>{running ? t.comparing : t.compareRun}</span>
          </button>
        </div>
      </form>

      {errorMsg && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-700 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300">
          {errorMsg}
        </div>
      )}

      {/* Recent Runs Tabs */}
      {history.length > 1 && (
        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          {history.slice(0, 6).map((run) => {
            const isCurrent = activeRun?.id === run.id;
            return (
              <button
                key={run.id}
                type="button"
                onClick={() => setActiveRunId(run.id)}
                className={`max-w-[220px] truncate rounded-xl border px-3 py-1.5 text-xs transition-colors whitespace-nowrap shrink-0 ${
                  isCurrent
                    ? 'border-slate-900 bg-slate-900 text-white dark:border-slate-100 dark:bg-slate-100 dark:text-slate-900'
                    : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-100 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400'
                }`}
              >
                {run.prompt}
              </button>
            );
          })}
        </div>
      )}

      {/* Active Comparison Results */}
      {activeRun && (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-3 dark:border-slate-800">
            <div className="min-w-0 flex-1">
              <div className="text-sm font-medium text-slate-900 dark:text-slate-100">
                {activeRun.prompt}
              </div>
              <div className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                {activeRun.results.length} models ·{' '}
                <span className="font-mono">
                  {new Date(activeRun.timestamp).toLocaleTimeString(
                    language === 'hi' ? 'hi-IN' : 'en-US',
                    { hour: '2-digit', minute: '2-digit' }
                  )}
                </span>
              </div>
            </div>
            <button
              type="button"
              onClick={handleSynthesize}
              disabled={synthesizing}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-medium text-slate-800 transition-colors hover:border-blue-500 hover:text-blue-700 disabled:opacity-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200 whitespace-nowrap shrink-0"
            >
              <Sparkles className="h-4 w-4 text-blue-600 dark:text-blue-400" />
              <span>{synthesizing ? t.synthesizing : t.synthesizeBtn}</span>
            </button>
          </div>

          {activeRun.synthesis && (
            <div className="rounded-2xl border border-blue-200 bg-blue-50/60 p-4 dark:border-blue-900/60 dark:bg-blue-950/30 sm:p-5">
              <div className="mb-2 flex items-center justify-between gap-2">
                <h2 className="text-sm font-semibold text-blue-950 dark:text-blue-100">
                  {t.synthesizedTitle}
                </h2>
                <button
                  type="button"
                  onClick={() => handleCopy('synthesis', activeRun.synthesis || '')}
                  className="inline-flex items-center gap-1 text-xs text-blue-700 hover:underline dark:text-blue-300"
                >
                  {copiedKey === 'synthesis' ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                  <span>{copiedKey === 'synthesis' ? t.copied : t.copy}</span>
                </button>
              </div>
              <div className="whitespace-pre-wrap text-sm leading-relaxed text-slate-800 dark:text-slate-200">
                {activeRun.synthesis}
              </div>
            </div>
          )}

          <div
            className={`grid grid-cols-1 gap-4 ${
              activeRun.results.length === 2
                ? 'md:grid-cols-2'
                : 'md:grid-cols-2 lg:grid-cols-3'
            }`}
          >
            {activeRun.results.map((entry) => {
              const isPreferred = activeRun.preferredModelId === entry.modelId;
              return (
                <article
                  key={entry.modelId}
                  className={`flex flex-col rounded-2xl border bg-white p-4 dark:bg-slate-900 ${
                    isPreferred
                      ? 'border-blue-600 ring-1 ring-blue-600 dark:border-blue-500 dark:ring-blue-500'
                      : 'border-slate-200 dark:border-slate-800'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2 border-b border-slate-100 pb-3 dark:border-slate-800">
                    <div className="min-w-0">
                      <h3 className="truncate text-sm font-semibold text-slate-900 dark:text-slate-100">
                        {entry.modelName}
                      </h3>
                      <div className="mt-0.5 flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                        <span>{entry.provider}</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono">{entry.latencyMs}ms</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono">
                          {entry.wordCount} {t.words}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="my-3.5 flex-1 whitespace-pre-wrap break-words text-sm leading-relaxed text-slate-800 dark:text-slate-200">
                    {entry.error ? (
                      <span className="text-red-600 dark:text-red-400">{entry.error}</span>
                    ) : (
                      entry.text
                    )}
                  </div>

                  <div className="flex items-center justify-between gap-2 border-t border-slate-100 pt-3 dark:border-slate-800">
                    <button
                      type="button"
                      onClick={() => handleCopy(entry.modelId, entry.text)}
                      disabled={!entry.text}
                      className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl px-2.5 text-xs font-medium text-slate-600 hover:bg-slate-100 disabled:opacity-40 dark:text-slate-300 dark:hover:bg-slate-800"
                    >
                      {copiedKey === entry.modelId ? (
                        <Check className="h-3.5 w-3.5 text-emerald-600" />
                      ) : (
                        <Copy className="h-3.5 w-3.5" />
                      )}
                      <span>{copiedKey === entry.modelId ? t.copied : t.copy}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        onUpdateRun({
                          ...activeRun,
                          preferredModelId: isPreferred ? undefined : entry.modelId,
                        })
                      }
                      disabled={!entry.text}
                      className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-xl px-3 text-xs font-medium transition-colors disabled:opacity-40 ${
                        isPreferred
                          ? 'bg-blue-600 text-white'
                          : 'border border-slate-200 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800'
                      }`}
                    >
                      <Trophy className="h-3.5 w-3.5" />
                      <span>{isPreferred ? t.bestPicked : t.markBest}</span>
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
