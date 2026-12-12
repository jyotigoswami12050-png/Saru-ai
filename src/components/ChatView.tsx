import React, { useEffect, useRef, useState } from 'react';
import {
  Brain,
  Check,
  Copy,
  History,
  ImagePlus,
  KeyRound,
  MessageSquarePlus,
  Send,
  Trash2,
  Volume2,
  X,
} from 'lucide-react';
import {
  AIModelInfo,
  ChatAttachment,
  ChatMessage,
  ChatSession,
  LanguageCode,
  MemoryItem,
} from '../types';
import { UI_COPY } from '../i18n';

interface ChatViewProps {
  language: LanguageCode;
  models: AIModelInfo[];
  sessions: ChatSession[];
  activeSession: ChatSession;
  memories: MemoryItem[];
  onSelectSession: (id: string) => void;
  onNewSession: () => void;
  onDeleteSession: (id: string) => void;
  onUpdateSession: (session: ChatSession) => void;
  onAutoLearnMemories: (items: Array<{ text: string; category: MemoryItem['category'] }>) => MemoryItem[];
  onUndoMemory: (id: string) => void;
}

export const ChatView: React.FC<ChatViewProps> = ({
  language,
  models,
  sessions,
  activeSession,
  memories,
  onSelectSession,
  onNewSession,
  onDeleteSession,
  onUpdateSession,
  onAutoLearnMemories,
  onUndoMemory,
}) => {
  const t = UI_COPY[language];
  const [input, setInput] = useState('');
  const [attachment, setAttachment] = useState<ChatAttachment | null>(null);
  const [streamingText, setStreamingText] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [speakingId, setSpeakingId] = useState<string | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [learnedNotice, setLearnedNotice] = useState<MemoryItem | null>(null);

  const scrollEndRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const availableModels = models.filter((m) => m.available);
  const selectedModel =
    models.find((m) => m.id === activeSession.modelId) ??
    availableModels[0] ??
    models[0];

  const groupedProviders = Array.from(
    models.reduce((acc, m) => {
      const list = acc.get(m.provider) ?? [];
      list.push(m);
      acc.set(m.provider, list);
      return acc;
    }, new Map<string, AIModelInfo[]>())
  );

  useEffect(() => {
    scrollEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [activeSession.messages.length, streamingText]);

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

  const sendMessage = async (overrideText?: string) => {
    const textToSend = (overrideText ?? input).trim();
    if ((!textToSend && !attachment) || isSending) return;
    if (selectedModel && !selectedModel.available) {
      setErrorMsg(language === 'hi' ? selectedModel.keyGuideHi : selectedModel.keyGuide);
      return;
    }

    setErrorMsg(null);
    const userMsg: ChatMessage = {
      id: `msg_${Date.now()}`,
      role: 'user',
      content: textToSend || (language === 'hi' ? 'इस तस्वीर के बारे में बताएँ।' : 'Describe this image.'),
      timestamp: Date.now(),
      attachment: attachment
        ? {
            previewUrl: attachment.previewUrl,
            name: attachment.name,
            mimeType: attachment.mimeType,
          }
        : undefined,
    };

    const currentAttachment = attachment;
    setInput('');
    setAttachment(null);

    const updatedTitle =
      activeSession.messages.length === 0
        ? userMsg.content.slice(0, 42) + (userMsg.content.length > 42 ? '…' : '')
        : activeSession.title;

    const sessionWithUser: ChatSession = {
      ...activeSession,
      title: updatedTitle,
      updatedAt: Date.now(),
      messages: [...activeSession.messages, userMsg],
    };
    onUpdateSession(sessionWithUser);

    setIsSending(true);
    setStreamingText('');

    // Background memory extraction (non-blocking)
    if (textToSend.length >= 10) {
      fetch('/api/memories/extract', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userMessage: textToSend,
          existingMemories: memories.map((m) => ({ text: m.text })),
        }),
      })
        .then((r) => r.json())
        .then((data: { extracted?: Array<{ text: string; category: MemoryItem['category'] }> }) => {
          if (data.extracted && data.extracted.length > 0) {
            const added = onAutoLearnMemories(data.extracted);
            if (added.length > 0) {
              setLearnedNotice(added[0]);
              setTimeout(() => setLearnedNotice(null), 5000);
            }
          }
        })
        .catch(() => {
          // Non-critical background extraction
        });
    }

    try {
      const response = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          modelId: selectedModel?.id || 'gemini-4-hydrogen',
          messages: sessionWithUser.messages.map((m) => ({
            role: m.role,
            content: m.content,
          })),
          memories: memories.map((m) => ({ text: m.text, category: m.category })),
          language,
          image: currentAttachment
            ? { data: currentAttachment.data, mimeType: currentAttachment.mimeType }
            : undefined,
        }),
      });

      if (!response.ok) {
        const errData = await response.json().catch(() => ({}));
        throw new Error(errData.error || 'Failed to get response from SARU AI.');
      }

      const reader = response.body?.getReader();
      if (!reader) throw new Error('Streaming unavailable.');

      const decoder = new TextDecoder();
      let buffer = '';
      let accumulated = '';
      let finalLatency: number | undefined;
      let finalModelName = selectedModel?.name;

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const events = buffer.split('\n\n');
        buffer = events.pop() || '';

        for (const ev of events) {
          if (!ev.startsWith('data: ')) continue;
          const payload = JSON.parse(ev.slice(6)) as {
            chunk?: string;
            done?: boolean;
            latencyMs?: number;
            modelName?: string;
            error?: string;
          };
          if (payload.error) {
            throw new Error(payload.error);
          }
          if (payload.chunk) {
            accumulated += payload.chunk;
            setStreamingText(accumulated);
          }
          if (payload.done) {
            finalLatency = payload.latencyMs;
            finalModelName = payload.modelName || finalModelName;
          }
        }
      }

      const assistantMsg: ChatMessage = {
        id: `msg_${Date.now() + 1}`,
        role: 'assistant',
        content: accumulated || (language === 'hi' ? 'कोई उत्तर प्राप्त नहीं हुआ।' : 'No response received.'),
        timestamp: Date.now(),
        modelId: selectedModel?.id,
        modelName: finalModelName,
        latencyMs: finalLatency,
      };

      onUpdateSession({
        ...sessionWithUser,
        updatedAt: Date.now(),
        messages: [...sessionWithUser.messages, assistantMsg],
      });
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Something went wrong.');
    } finally {
      setIsSending(false);
      setStreamingText('');
    }
  };

  const handleCopy = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 1800);
    } catch {
      // ignore clipboard errors
    }
  };

  const handleSpeak = async (id: string, text: string) => {
    if (speakingId === id && audioRef.current) {
      audioRef.current.pause();
      audioRef.current = null;
      setSpeakingId(null);
      return;
    }

    setSpeakingId(id);
    try {
      const res = await fetch('/api/tts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text, language }),
      });
      const data = (await res.json()) as { audioUrl?: string; error?: string };
      if (!res.ok || !data.audioUrl) throw new Error(data.error || 'TTS failed');
      const audio = new Audio(data.audioUrl);
      audioRef.current = audio;
      audio.onended = () => {
        setSpeakingId(null);
        audioRef.current = null;
      };
      audio.onerror = () => {
        setSpeakingId(null);
        audioRef.current = null;
      };
      await audio.play();
    } catch {
      setSpeakingId(null);
    }
  };

  return (
    <div className="mx-auto flex h-[calc(100dvh-120px)] max-w-7xl flex-col md:h-[calc(100dvh-65px)] md:flex-row">
      {/* Desktop Conversation Sidebar */}
      <aside className="hidden w-64 shrink-0 flex-col border-r border-slate-200 bg-slate-50/70 p-3 dark:border-slate-800 dark:bg-slate-900/50 md:flex">
        <div className="flex items-center justify-between px-2 py-1.5">
          <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
            {t.conversations}
          </span>
          <button
            type="button"
            onClick={onNewSession}
            aria-label={t.newChat}
            className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-600 transition-colors hover:bg-slate-200/70 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            <MessageSquarePlus className="h-4 w-4" />
          </button>
        </div>
        <div className="mt-2 flex-1 space-y-1 overflow-y-auto">
          {sessions.map((s) => {
            const active = s.id === activeSession.id;
            return (
              <div
                key={s.id}
                className={`group flex items-center justify-between rounded-xl px-2.5 py-2 text-sm transition-colors ${
                  active
                    ? 'bg-white font-medium text-slate-900 shadow-xs ring-1 ring-slate-200 dark:bg-slate-800 dark:text-slate-100 dark:ring-slate-700'
                    : 'text-slate-600 hover:bg-slate-200/50 dark:text-slate-400 dark:hover:bg-slate-800/60'
                }`}
              >
                <button
                  type="button"
                  onClick={() => onSelectSession(s.id)}
                  className="min-w-0 flex-1 truncate text-left"
                >
                  {s.title}
                </button>
                {sessions.length > 1 && (
                  <button
                    type="button"
                    onClick={() => onDeleteSession(s.id)}
                    aria-label={t.deleteChat}
                    className="ml-1 hidden h-6 w-6 items-center justify-center rounded-md text-slate-400 hover:bg-red-50 hover:text-red-600 group-hover:flex dark:hover:bg-red-950/40"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            );
          })}
        </div>
      </aside>

      {/* Main Chat Canvas */}
      <div className="flex min-w-0 flex-1 flex-col bg-white dark:bg-slate-950">
        {/* Workspace Toolbar */}
        <div className="flex items-center justify-between gap-2 border-b border-slate-200 px-3 py-2 dark:border-slate-800 sm:px-5">
          <div className="flex min-w-0 items-center gap-2">
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              aria-label={t.conversations}
              className="flex min-h-[40px] min-w-[40px] items-center justify-center rounded-xl border border-slate-200 text-slate-700 hover:bg-slate-100 dark:border-slate-800 dark:text-slate-300 dark:hover:bg-slate-800 md:hidden"
            >
              <History className="h-4 w-4" />
            </button>
            <select
              value={selectedModel?.id || ''}
              onChange={(e) => {
                setErrorMsg(null);
                onUpdateSession({ ...activeSession, modelId: e.target.value });
              }}
              aria-label={t.activeModel}
              className="min-h-[40px] max-w-[230px] truncate rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-medium text-slate-800 focus:border-blue-600 focus:outline-none dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200 sm:max-w-xs sm:text-sm"
            >
              {groupedProviders.map(([providerName, providerModels]) => (
                <optgroup key={providerName} label={providerName}>
                  {providerModels.map((m) => (
                    <option key={m.id} value={m.id}>
                      {(language === 'hi' ? m.nameHi : m.name) +
                        (m.available ? '' : ` · ${t.notConfiguredLabel}`)}
                    </option>
                  ))}
                </optgroup>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400 whitespace-nowrap">
            <Brain className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400" />
            <span className="font-mono">{memories.length}</span>
            <span className="hidden sm:inline">{t.memoriesActive}</span>
          </div>
        </div>

        {/* Provider API Key Explanation Banner when selecting an unconfigured provider */}
        {selectedModel && !selectedModel.available && (
          <div className="mx-3 mt-2 flex flex-col gap-2 rounded-xl border border-amber-200 bg-amber-50/80 px-3.5 py-2.5 text-xs text-amber-950 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-200 sm:mx-5 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-2 min-w-0">
              <KeyRound className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
              <div>
                <div className="font-semibold">
                  {selectedModel.provider} · {language === 'hi' ? selectedModel.nameHi : selectedModel.name}
                </div>
                <p className="mt-0.5 leading-relaxed">
                  {language === 'hi' ? selectedModel.keyGuideHi : selectedModel.keyGuide}
                </p>
              </div>
            </div>
            {availableModels[0] && (
              <button
                type="button"
                onClick={() =>
                  onUpdateSession({ ...activeSession, modelId: availableModels[0].id })
                }
                className="min-h-[36px] shrink-0 rounded-lg bg-amber-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-amber-800 dark:bg-amber-500 dark:text-slate-950 dark:hover:bg-amber-400 whitespace-nowrap"
              >
                {t.switchToFreeModel}
              </button>
            )}
          </div>
        )}

        {/* Auto-learned Memory Toast */}
        {learnedNotice && (
          <div className="mx-3 mt-2 flex items-center justify-between gap-3 rounded-xl border border-blue-200 bg-blue-50/80 px-3.5 py-2 text-xs text-blue-900 dark:border-blue-900/60 dark:bg-blue-950/50 dark:text-blue-200 sm:mx-5">
            <div className="min-w-0 flex-1 truncate">
              <span className="font-medium">{t.memoryLearned}:</span> {learnedNotice.text}
            </div>
            <button
              type="button"
              onClick={() => {
                onUndoMemory(learnedNotice.id);
                setLearnedNotice(null);
              }}
              className="font-medium underline underline-offset-2 shrink-0"
            >
              {t.undo}
            </button>
          </div>
        )}

        {/* Messages Feed */}
        <div className="flex-1 overflow-y-auto px-3 py-5 sm:px-6">
          {activeSession.messages.length === 0 && !streamingText ? (
            <div className="mx-auto flex max-w-2xl flex-col items-center justify-center py-8 text-center sm:py-14">
              <h1 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-100 sm:text-3xl text-balance">
                {t.welcomeTitle}
              </h1>
              <p className="mt-2.5 max-w-lg text-sm leading-relaxed text-slate-600 dark:text-slate-400">
                {t.welcomeSubtitle}
              </p>

              <div className="mt-6 grid w-full grid-cols-1 gap-2.5 text-left sm:grid-cols-3">
                {t.starterPrompts.map((prompt, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => sendMessage(prompt)}
                    className="rounded-2xl border border-slate-200 bg-slate-50/70 p-3.5 text-xs leading-relaxed text-slate-700 transition-colors hover:border-blue-400 hover:bg-blue-50/40 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 dark:hover:border-blue-700"
                  >
                    {prompt}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <div className="mx-auto max-w-3xl space-y-5">
              {activeSession.messages.map((msg) => {
                const isUser = msg.role === 'user';
                return (
                  <div
                    key={msg.id}
                    className={`flex flex-col ${isUser ? 'items-end' : 'items-start'}`}
                  >
                    <div
                      className={`max-w-[90%] rounded-2xl px-4 py-3 text-sm leading-relaxed sm:max-w-[82%] sm:text-[15px] ${
                        isUser
                          ? 'bg-blue-600 text-white'
                          : 'border border-slate-200 bg-slate-50 text-slate-900 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-100'
                      }`}
                    >
                      {msg.attachment && (
                        <img
                          src={msg.attachment.previewUrl}
                          alt={msg.attachment.name}
                          referrerPolicy="no-referrer"
                          className="mb-2.5 max-h-56 rounded-xl object-cover"
                        />
                      )}
                      <div className="whitespace-pre-wrap break-words">{msg.content}</div>
                    </div>

                    {!isUser && (
                      <div className="mt-1.5 flex items-center gap-3 px-1 text-xs text-slate-500 dark:text-slate-400">
                        <span>{msg.modelName || 'SARU AI'}</span>
                        {typeof msg.latencyMs === 'number' && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="font-mono">{msg.latencyMs}ms</span>
                          </>
                        )}
                        <span aria-hidden="true">·</span>
                        <button
                          type="button"
                          onClick={() => handleCopy(msg.id, msg.content)}
                          className="inline-flex items-center gap-1 hover:text-slate-900 dark:hover:text-slate-200"
                        >
                          {copiedId === msg.id ? (
                            <>
                              <Check className="h-3.5 w-3.5 text-emerald-600" />
                              <span>{t.copied}</span>
                            </>
                          ) : (
                            <>
                              <Copy className="h-3.5 w-3.5" />
                              <span>{t.copy}</span>
                            </>
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleSpeak(msg.id, msg.content)}
                          className="inline-flex items-center gap-1 hover:text-slate-900 dark:hover:text-slate-200"
                        >
                          <Volume2 className="h-3.5 w-3.5" />
                          <span>{speakingId === msg.id ? t.listeningAudio : t.listen}</span>
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}

              {streamingText && (
                <div className="flex flex-col items-start">
                  <div className="max-w-[90%] rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm leading-relaxed text-slate-900 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-100 sm:max-w-[82%] sm:text-[15px]">
                    <div className="whitespace-pre-wrap break-words">{streamingText}</div>
                  </div>
                </div>
              )}

              {isSending && !streamingText && (
                <div className="text-xs text-slate-500 dark:text-slate-400">{t.sending}</div>
              )}

              {errorMsg && (
                <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-700 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300">
                  {errorMsg}
                </div>
              )}

              <div ref={scrollEndRef} />
            </div>
          )}
        </div>

        {/* Composer */}
        <div className="border-t border-slate-200 bg-white px-3 py-2.5 dark:border-slate-800 dark:bg-slate-950 sm:px-6 sm:py-3">
          <div className="mx-auto max-w-3xl">
            {attachment && (
              <div className="mb-2 flex items-center gap-2.5 rounded-xl border border-slate-200 bg-slate-50 p-2 dark:border-slate-800 dark:bg-slate-900">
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

            <form
              onSubmit={(e) => {
                e.preventDefault();
                sendMessage();
              }}
              className="flex items-end gap-2"
            >
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={handleImagePick}
                className="hidden"
              />
              {selectedModel?.supportsImages !== false && (
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  aria-label={t.attachImage}
                  className="flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-xl border border-slate-200 text-slate-600 transition-colors hover:bg-slate-100 dark:border-slate-800 dark:text-slate-300 dark:hover:bg-slate-900"
                >
                  <ImagePlus className="h-5 w-5" />
                </button>
              )}
              <textarea
                rows={1}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    sendMessage();
                  }
                }}
                placeholder={t.chatPlaceholder}
                className="max-h-32 min-h-[44px] flex-1 resize-none rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none dark:border-slate-800 dark:bg-slate-900 dark:text-slate-100"
              />
              <button
                type="submit"
                disabled={isSending || (!input.trim() && !attachment) || !selectedModel?.available}
                aria-label={t.send}
                className="inline-flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-40"
              >
                <Send className="h-4 w-4" />
                <span className="hidden sm:inline">{t.send}</span>
              </button>
            </form>
          </div>
        </div>
      </div>

      {/* Mobile Conversations Sheet */}
      {drawerOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end bg-black/50 backdrop-blur-xs md:hidden"
          onClick={() => setDrawerOpen(false)}
        >
          <div
            className="w-full rounded-t-3xl bg-white p-4 pb-8 dark:bg-slate-900"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mx-auto mb-3 h-1.5 w-10 rounded-full bg-slate-300 dark:bg-slate-700" />
            <div className="flex items-center justify-between pb-3">
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                {t.conversations}
              </h2>
              <button
                type="button"
                onClick={() => {
                  onNewSession();
                  setDrawerOpen(false);
                }}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-blue-600 px-3 text-xs font-medium text-white"
              >
                <MessageSquarePlus className="h-4 w-4" />
                <span>{t.newChat}</span>
              </button>
            </div>
            <div className="max-h-72 space-y-1.5 overflow-y-auto">
              {sessions.map((s) => (
                <div
                  key={s.id}
                  className={`flex items-center justify-between rounded-xl px-3 py-2.5 text-sm ${
                    s.id === activeSession.id
                      ? 'bg-blue-50 font-medium text-blue-900 dark:bg-blue-950/60 dark:text-blue-200'
                      : 'text-slate-700 dark:text-slate-300'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => {
                      onSelectSession(s.id);
                      setDrawerOpen(false);
                    }}
                    className="min-w-0 flex-1 truncate text-left"
                  >
                    {s.title}
                  </button>
                  {sessions.length > 1 && (
                    <button
                      type="button"
                      onClick={() => onDeleteSession(s.id)}
                      aria-label={t.deleteChat}
                      className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-400 hover:text-red-600"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
