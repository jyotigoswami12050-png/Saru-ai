import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Download,
  Eye,
  Mic,
  MicOff,
  RotateCcw,
  Send,
  Trash2,
  Upload,
} from 'lucide-react';
import { LanguageCode, PointerSpot, VisualEditLayer } from '../types';
import { UI_COPY } from '../i18n';

interface LiveStudioViewProps {
  language: LanguageCode;
}

const SAMPLE_IMAGES = [
  {
    id: 'cafe',
    url: '/src/assets/images/studio_courtyard_cafe_1796910353248.jpg',
    labelKey: 'sampleCafe' as const,
  },
  {
    id: 'desk',
    url: '/src/assets/images/studio_desk_workspace_1796910350945.jpg',
    labelKey: 'sampleDesk' as const,
  },
];

function floatTo16BitPCMBase64(float32Array: Float32Array): string {
  const buffer = new ArrayBuffer(float32Array.length * 2);
  const view = new DataView(buffer);
  for (let i = 0; i < float32Array.length; i++) {
    const clamped = Math.max(-1, Math.min(1, float32Array[i]));
    view.setInt16(i * 2, clamped < 0 ? clamped * 0x8000 : clamped * 0x7fff, true);
  }
  const bytes = new Uint8Array(buffer);
  let binary = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}

function base64PCMToFloat32(base64: string): Float32Array<ArrayBuffer> {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  const view = new DataView(bytes.buffer);
  const sampleCount = Math.floor(bytes.byteLength / 2);
  const float32 = new Float32Array(new ArrayBuffer(sampleCount * 4));
  for (let i = 0; i < sampleCount; i++) {
    float32[i] = view.getInt16(i * 2, true) / 0x8000;
  }
  return float32;
}

export const LiveStudioView: React.FC<LiveStudioViewProps> = ({ language }) => {
  const t = UI_COPY[language];

  const [imageSrc, setImageSrc] = useState<string>(SAMPLE_IMAGES[0].url);
  const [pointer, setPointer] = useState<PointerSpot>({ x: 50, y: 45 });
  const [layers, setLayers] = useState<VisualEditLayer[]>([]);
  const [showOriginal, setShowOriginal] = useState(false);

  const [typedInstruction, setTypedInstruction] = useState('');
  const [applyingTyped, setApplyingTyped] = useState(false);

  const [liveState, setLiveState] = useState<'idle' | 'connecting' | 'active'>('idle');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [transcripts, setTranscripts] = useState<
    Array<{ id: string; speaker: 'user' | 'saru'; text: string }>
  >([]);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const loadedImageRef = useRef<HTMLImageElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Live API Refs (avoid stale closures inside audio/ws callbacks)
  const wsRef = useRef<WebSocket | null>(null);
  const inputAudioCtxRef = useRef<AudioContext | null>(null);
  const outputAudioCtxRef = useRef<AudioContext | null>(null);
  const micStreamRef = useRef<MediaStream | null>(null);
  const processorRef = useRef<ScriptProcessorNode | null>(null);
  const nextStartTimeRef = useRef<number>(0);
  const activeSourcesRef = useRef<Set<AudioBufferSourceNode>>(new Set());
  const videoIntervalRef = useRef<number | null>(null);
  const lastFrameSentAtRef = useRef<number>(0);
  const pointerRef = useRef<PointerSpot>(pointer);
  pointerRef.current = pointer;

  const renderCanvas = useCallback(() => {
    const canvas = canvasRef.current;
    const img = loadedImageRef.current;
    if (!canvas || !img) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const w = img.naturalWidth || 1200;
    const h = img.naturalHeight || 900;
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }

    ctx.clearRect(0, 0, w, h);
    ctx.save();
    ctx.filter = 'none';
    ctx.drawImage(img, 0, 0, w, h);
    ctx.restore();

    if (showOriginal || layers.length === 0) return;

    // Apply each localized visual adjustment layer using a feathered radial mask
    for (const layer of layers) {
      const cx = (layer.xPercent / 100) * w;
      const cy = (layer.yPercent / 100) * h;
      const radiusPx = (layer.radiusPercent / 100) * Math.max(w, h);

      const layerCanvas = document.createElement('canvas');
      layerCanvas.width = w;
      layerCanvas.height = h;
      const lctx = layerCanvas.getContext('2d');
      if (!lctx) continue;

      lctx.filter = [
        `hue-rotate(${layer.hueRotate}deg)`,
        `saturate(${layer.saturate}%)`,
        `brightness(${layer.brightness}%)`,
        `contrast(${layer.contrast}%)`,
        `sepia(${layer.sepia}%)`,
        layer.blur > 0 ? `blur(${layer.blur}px)` : '',
      ]
        .filter(Boolean)
        .join(' ');
      lctx.drawImage(img, 0, 0, w, h);
      lctx.filter = 'none';

      if (layer.tintOpacity > 0) {
        lctx.save();
        lctx.globalCompositeOperation = 'color';
        lctx.globalAlpha = layer.tintOpacity;
        lctx.fillStyle = layer.tintColor;
        lctx.fillRect(0, 0, w, h);
        lctx.restore();
      }

      // Feathered radial alpha mask centered at the pointed coordinates
      lctx.save();
      lctx.globalCompositeOperation = 'destination-in';
      const grad = lctx.createRadialGradient(cx, cy, radiusPx * 0.2, cx, cy, radiusPx);
      grad.addColorStop(0, 'rgba(0,0,0,1)');
      grad.addColorStop(0.65, 'rgba(0,0,0,0.85)');
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      lctx.fillStyle = grad;
      lctx.fillRect(0, 0, w, h);
      lctx.restore();

      ctx.drawImage(layerCanvas, 0, 0);
    }
  }, [layers, showOriginal]);

  // Load image whenever imageSrc changes
  useEffect(() => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      loadedImageRef.current = img;
      renderCanvas();
    };
    img.src = imageSrc;
  }, [imageSrc, renderCanvas]);

  useEffect(() => {
    renderCanvas();
  }, [renderCanvas]);

  const captureCleanJpegBase64 = useCallback((): string | null => {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    // Scale down cleanly for fast Live API streaming (<= 768px wide)
    const maxW = 768;
    const scale = canvas.width > maxW ? maxW / canvas.width : 1;
    const temp = document.createElement('canvas');
    temp.width = Math.round(canvas.width * scale);
    temp.height = Math.round(canvas.height * scale);
    const tctx = temp.getContext('2d');
    if (!tctx) return null;
    tctx.drawImage(canvas, 0, 0, temp.width, temp.height);
    const dataUrl = temp.toDataURL('image/jpeg', 0.8);
    const idx = dataUrl.indexOf(',');
    return idx === -1 ? null : dataUrl.slice(idx + 1);
  }, []);

  const stopAudioPlaybackQueue = useCallback(() => {
    for (const src of activeSourcesRef.current) {
      try {
        src.stop();
      } catch {
        // ignore
      }
    }
    activeSourcesRef.current.clear();
    if (outputAudioCtxRef.current) {
      nextStartTimeRef.current = outputAudioCtxRef.current.currentTime;
    }
  }, []);

  const play24kHzPCM = useCallback((base64Data: string) => {
    const ctx = outputAudioCtxRef.current;
    if (!ctx) return;
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }

    const float32 = base64PCMToFloat32(base64Data);
    if (float32.length === 0) return;

    const buffer = ctx.createBuffer(1, float32.length, 24000);
    buffer.copyToChannel(float32, 0);

    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.connect(ctx.destination);

    const now = ctx.currentTime;
    const startAt = Math.max(now, nextStartTimeRef.current);
    source.start(startAt);
    nextStartTimeRef.current = startAt + buffer.duration;

    activeSourcesRef.current.add(source);
    source.onended = () => {
      activeSourcesRef.current.delete(source);
    };
  }, []);

  const stopLiveSession = useCallback(() => {
    if (videoIntervalRef.current !== null) {
      window.clearInterval(videoIntervalRef.current);
      videoIntervalRef.current = null;
    }
    if (processorRef.current) {
      processorRef.current.disconnect();
      processorRef.current.onaudioprocess = null;
      processorRef.current = null;
    }
    if (micStreamRef.current) {
      micStreamRef.current.getTracks().forEach((track) => track.stop());
      micStreamRef.current = null;
    }
    if (inputAudioCtxRef.current) {
      inputAudioCtxRef.current.close().catch(() => {});
      inputAudioCtxRef.current = null;
    }
    stopAudioPlaybackQueue();
    if (outputAudioCtxRef.current) {
      outputAudioCtxRef.current.close().catch(() => {});
      outputAudioCtxRef.current = null;
    }
    if (wsRef.current) {
      wsRef.current.close();
      wsRef.current = null;
    }
    setLiveState('idle');
  }, [stopAudioPlaybackQueue]);

  useEffect(() => {
    return () => {
      stopLiveSession();
    };
  }, [stopLiveSession]);

  const startLiveSession = async () => {
    if (liveState !== 'idle') {
      stopLiveSession();
      return;
    }
    setErrorMsg(null);
    setLiveState('connecting');

    try {
      const micStream = await navigator.mediaDevices.getUserMedia({ audio: true });
      micStreamRef.current = micStream;

      const inputCtx = new AudioContext({ sampleRate: 16000 });
      const outputCtx = new AudioContext({ sampleRate: 24000 });
      inputAudioCtxRef.current = inputCtx;
      outputAudioCtxRef.current = outputCtx;
      nextStartTimeRef.current = outputCtx.currentTime;

      const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const ws = new WebSocket(`${protocol}//${window.location.host}/api/live?lang=${language}`);
      wsRef.current = ws;

      ws.onopen = () => {
        // Wait for server "ready" message when Gemini Live connects
      };

      ws.onmessage = (event) => {
        try {
          const msg = JSON.parse(event.data) as {
            type: string;
            data?: string;
            text?: string;
            error?: string;
            layer?: VisualEditLayer;
          };

          if (msg.type === 'ready') {
            setLiveState('active');
            // Send initial image frame + pointer coordinates immediately
            const frame = captureCleanJpegBase64();
            if (frame) {
              ws.send(JSON.stringify({ type: 'video', data: frame }));
              lastFrameSentAtRef.current = Date.now();
            }
            ws.send(
              JSON.stringify({
                type: 'pointer',
                x: pointerRef.current.x,
                y: pointerRef.current.y,
              })
            );

            // Stream 1 FPS max while session is active
            videoIntervalRef.current = window.setInterval(() => {
              if (ws.readyState !== WebSocket.OPEN) return;
              const now = Date.now();
              if (now - lastFrameSentAtRef.current < 1000) return;
              const nextFrame = captureCleanJpegBase64();
              if (nextFrame) {
                ws.send(JSON.stringify({ type: 'video', data: nextFrame }));
                lastFrameSentAtRef.current = now;
              }
            }, 1200);

            // Start microphone PCM capture
            const source = inputCtx.createMediaStreamSource(micStream);
            const processor = inputCtx.createScriptProcessor(4096, 1, 1);
            processorRef.current = processor;
            source.connect(processor);
            processor.connect(inputCtx.destination);
            processor.onaudioprocess = (e) => {
              if (ws.readyState !== WebSocket.OPEN) return;
              const base64Audio = floatTo16BitPCMBase64(e.inputBuffer.getChannelData(0));
              ws.send(JSON.stringify({ type: 'audio', data: base64Audio }));
            };
          } else if (msg.type === 'audio' && msg.data) {
            play24kHzPCM(msg.data);
          } else if (msg.type === 'interrupted') {
            stopAudioPlaybackQueue();
          } else if (msg.type === 'inputTranscript' && msg.text) {
            setTranscripts((prev) => {
              const last = prev[prev.length - 1];
              if (last && last.speaker === 'user') {
                return [...prev.slice(0, -1), { ...last, text: last.text + msg.text }];
              }
              return [...prev.slice(-15), { id: `tr_${Date.now()}`, speaker: 'user', text: msg.text! }];
            });
          } else if (msg.type === 'outputTranscript' && msg.text) {
            setTranscripts((prev) => {
              const last = prev[prev.length - 1];
              if (last && last.speaker === 'saru') {
                return [...prev.slice(0, -1), { ...last, text: last.text + msg.text }];
              }
              return [...prev.slice(-15), { id: `tr_${Date.now()}`, speaker: 'saru', text: msg.text! }];
            });
          } else if (msg.type === 'visual_edit' && msg.layer) {
            setLayers((prev) => [...prev, msg.layer!]);
          } else if (msg.type === 'error' && msg.error) {
            setErrorMsg(msg.error);
            stopLiveSession();
          } else if (msg.type === 'closed') {
            stopLiveSession();
          }
        } catch {
          // ignore malformed messages
        }
      };

      ws.onerror = () => {
        setErrorMsg(
          language === 'hi'
            ? 'लाइव कनेक्शन में समस्या आई। कृपया पुनः प्रयास करें।'
            : 'Live connection error. Please try again.'
        );
        stopLiveSession();
      };

      ws.onclose = () => {
        stopLiveSession();
      };
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Microphone access is required for Live Voice.'
      );
      stopLiveSession();
    }
  };

  const handleCanvasPointer = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const x = Math.min(100, Math.max(0, ((e.clientX - rect.left) / rect.width) * 100));
    const y = Math.min(100, Math.max(0, ((e.clientY - rect.top) / rect.height) * 100));
    setPointer({ x, y });

    if (liveState === 'active' && wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({ type: 'pointer', x, y }));
    }
  };

  const handleUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      setImageSrc(String(reader.result || ''));
      setLayers([]);
      setPointer({ x: 50, y: 50 });
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleTypedEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = typedInstruction.trim();
    if (!trimmed || applyingTyped) return;

    const jpegData = captureCleanJpegBase64();
    if (!jpegData) return;

    setApplyingTyped(true);
    setErrorMsg(null);
    try {
      const res = await fetch('/api/studio/edit-plan', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          imageData: jpegData,
          mimeType: 'image/jpeg',
          pointer,
          instruction: trimmed,
          language,
        }),
      });
      const data = (await res.json()) as { layer?: VisualEditLayer; error?: string };
      if (!res.ok || !data.layer) {
        throw new Error(data.error || 'Could not apply visual edit.');
      }
      setLayers((prev) => [...prev, data.layer!]);
      setTypedInstruction('');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Edit failed.');
    } finally {
      setApplyingTyped(false);
    }
  };

  const handleDownload = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const link = document.createElement('a');
    link.download = `saru-studio-${Date.now()}.png`;
    link.href = canvas.toDataURL('image/png');
    link.click();
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 pb-24 md:px-6 md:pb-10 space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-100">
            {t.studioTitle}
          </h1>
          <p className="mt-1 max-w-2xl text-sm leading-relaxed text-slate-600 dark:text-slate-400">
            {t.studioSubtitle}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            onChange={handleUpload}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800 whitespace-nowrap"
          >
            <Upload className="h-4 w-4" />
            <span>{t.uploadPhoto}</span>
          </button>
          {SAMPLE_IMAGES.map((sample) => (
            <button
              key={sample.id}
              type="button"
              onClick={() => {
                setImageSrc(sample.url);
                setLayers([]);
              }}
              className={`min-h-[44px] rounded-xl border px-3.5 py-2 text-xs font-medium transition-colors whitespace-nowrap ${
                imageSrc === sample.url
                  ? 'border-blue-600 bg-blue-50 text-blue-800 dark:border-blue-500 dark:bg-blue-950/60 dark:text-blue-200'
                  : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-100 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300'
              }`}
            >
              {t[sample.labelKey]}
            </button>
          ))}
        </div>
      </div>

      {errorMsg && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-700 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300">
          {errorMsg}
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
        {/* Left: Interactive Point-and-Edit Canvas */}
        <div className="lg:col-span-7 space-y-3">
          <div className="relative overflow-hidden rounded-2xl border border-slate-200 bg-slate-900 dark:border-slate-800">
            <canvas
              ref={canvasRef}
              onPointerDown={handleCanvasPointer}
              className="block h-auto w-full cursor-crosshair touch-none select-none"
            />
            {/* Visual Pointer Target Ring */}
            <div
              className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 transition-all duration-150"
              style={{ left: `${pointer.x}%`, top: `${pointer.y}%` }}
            >
              <div className="flex h-10 w-10 items-center justify-center rounded-full border-2 border-amber-400 bg-amber-400/20 shadow-md">
                <div className="h-2.5 w-2.5 rounded-full bg-amber-400 ring-2 ring-slate-950" />
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600 dark:text-slate-400">
            <div>
              {t.pointedAt}:{' '}
              <span className="font-mono font-medium text-slate-900 dark:text-slate-100">
                {pointer.x.toFixed(0)}%, {pointer.y.toFixed(0)}%
              </span>{' '}
              · {t.tapToPoint}
            </div>
            <div className="flex items-center gap-2">
              {layers.length > 0 && (
                <>
                  <button
                    type="button"
                    onMouseDown={() => setShowOriginal(true)}
                    onMouseUp={() => setShowOriginal(false)}
                    onMouseLeave={() => setShowOriginal(false)}
                    onTouchStart={() => setShowOriginal(true)}
                    onTouchEnd={() => setShowOriginal(false)}
                    className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200 whitespace-nowrap"
                  >
                    <Eye className="h-3.5 w-3.5" />
                    <span>{t.compareOriginal}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setLayers([])}
                    className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200 whitespace-nowrap"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    <span>{t.resetEdits}</span>
                  </button>
                </>
              )}
              <button
                type="button"
                onClick={handleDownload}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200 whitespace-nowrap"
              >
                <Download className="h-3.5 w-3.5" />
                <span>{t.downloadImage}</span>
              </button>
            </div>
          </div>
        </div>

        {/* Right: Live API Voice & Adjustment Controls */}
        <div className="lg:col-span-5 space-y-4">
          <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900 space-y-4">
            <button
              type="button"
              onClick={startLiveSession}
              disabled={liveState === 'connecting'}
              className={`flex min-h-[48px] w-full items-center justify-center gap-2.5 rounded-xl px-4 py-3 text-sm font-semibold transition-colors ${
                liveState === 'active'
                  ? 'bg-red-600 text-white hover:bg-red-700'
                  : 'bg-blue-600 text-white hover:bg-blue-700 disabled:opacity-60'
              }`}
            >
              {liveState === 'active' ? (
                <>
                  <MicOff className="h-5 w-5" />
                  <span>{t.stopLiveVoice}</span>
                </>
              ) : (
                <>
                  <Mic className="h-5 w-5" />
                  <span>
                    {liveState === 'connecting' ? t.liveConnecting : t.startLiveVoice}
                  </span>
                </>
              )}
            </button>

            <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">
              {liveState === 'active' ? t.liveActive + ' · ' : ''}
              {t.liveSpeakHint}
            </p>

            {/* Typed adjustment fallback */}
            <form onSubmit={handleTypedEdit} className="flex gap-2">
              <input
                type="text"
                value={typedInstruction}
                onChange={(e) => setTypedInstruction(e.target.value)}
                placeholder={t.typedEditPlaceholder}
                className="min-h-[44px] flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none dark:border-slate-800 dark:bg-slate-950 dark:text-slate-100"
              />
              <button
                type="submit"
                disabled={applyingTyped || !typedInstruction.trim()}
                className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl bg-slate-900 px-4 text-xs font-medium text-white hover:bg-slate-800 disabled:opacity-40 dark:bg-slate-100 dark:text-slate-900 dark:hover:bg-slate-200 whitespace-nowrap shrink-0"
              >
                <Send className="h-3.5 w-3.5" />
                <span>{applyingTyped ? t.applyingEdit : t.applyEdit}</span>
              </button>
            </form>
          </div>

          {/* Live Transcript */}
          {transcripts.length > 0 && (
            <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
              <h2 className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                {t.liveTranscript}
              </h2>
              <div className="mt-2.5 max-h-44 space-y-2 overflow-y-auto text-xs leading-relaxed">
                {transcripts.map((item) => (
                  <div key={item.id}>
                    <span className="font-semibold text-slate-900 dark:text-slate-100">
                      {item.speaker === 'user' ? (language === 'hi' ? 'आप: ' : 'You: ') : 'SARU AI: '}
                    </span>
                    <span className="text-slate-700 dark:text-slate-300">{item.text}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Applied Layers List */}
          <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
            <h2 className="text-xs font-semibold text-slate-500 dark:text-slate-400">
              {t.editLayers} ({layers.length})
            </h2>
            {layers.length === 0 ? (
              <p className="mt-2 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                {t.noEditsYet}
              </p>
            ) : (
              <ul className="mt-2.5 divide-y divide-slate-100 dark:divide-slate-800">
                {layers.map((layer) => (
                  <li key={layer.id} className="flex items-start justify-between gap-2 py-2.5 first:pt-1 last:pb-0">
                    <div className="min-w-0">
                      <div className="text-xs font-medium text-slate-900 dark:text-slate-100">
                        {layer.targetDescription || `${layer.xPercent.toFixed(0)}%, ${layer.yPercent.toFixed(0)}%`}
                      </div>
                      <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">
                        {layer.summary}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        setLayers((prev) => prev.filter((l) => l.id !== layer.id))
                      }
                      aria-label="Remove layer"
                      className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-slate-400 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950/40"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
