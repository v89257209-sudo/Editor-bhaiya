import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Copy,
  Download,
  Eraser,
  Eye,
  Film,
  Mic,
  Pause,
  Pencil,
  Play,
  Plus,
  Trash2,
  Upload,
} from 'lucide-react';
import { encodeAnimatedGif } from '../../lib/gifEncoder';
import { triggerBlobDownload } from '../../lib/mediaCapabilities';

type AnimWorkspaceMode = 'frames' | 'motion' | 'lipsync';

const CANVAS_W = 640;
const CANVAS_H = 360;

function makeBlankDataUrl(): string {
  const c = document.createElement('canvas');
  c.width = CANVAS_W;
  c.height = CANVAS_H;
  return c.toDataURL('image/png');
}

export function AnimationStudioWorkspace() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const drawBufferRef = useRef<HTMLCanvasElement | null>(null);
  const drawingRef = useRef(false);
  const lastPtRef = useRef<{ x: number; y: number } | null>(null);
  const audioInputRef = useRef<HTMLInputElement | null>(null);
  const audioElRef = useRef<HTMLAudioElement | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const micStreamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef<number>(0);

  const [mode, setMode] = useState<AnimWorkspaceMode>('frames');
  const [frames, setFrames] = useState<string[]>(() => [makeBlankDataUrl(), makeBlankDataUrl()]);
  const [currentIdx, setCurrentIdx] = useState(0);
  const [onionSkin, setOnionSkin] = useState(true);
  const [playing, setPlaying] = useState(false);
  const [fps, setFps] = useState(8);
  const [tool, setTool] = useState<'brush' | 'eraser'>('brush');
  const [brushSize, setBrushSize] = useState(10);
  const [brushColor, setBrushColor] = useState('#a78bfa');
  const [motionText, setMotionText] = useState('VISION');
  const [motionColor, setMotionColor] = useState('#38bdf8');
  const [mouthLevel, setMouthLevel] = useState(0);
  const [micActive, setMicActive] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  // Sync current frame into draw buffer and repaint canvas with optional onion skin
  const repaintFrameCanvas = useCallback(async () => {
    const canvas = canvasRef.current;
    if (!canvas || mode !== 'frames') return;
    canvas.width = CANVAS_W;
    canvas.height = CANVAS_H;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.fillStyle = '#0D0F1A';
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

    // Subtle grid
    ctx.strokeStyle = 'rgba(255,255,255,0.035)';
    ctx.lineWidth = 1;
    for (let x = 0; x < CANVAS_W; x += 40) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, CANVAS_H);
      ctx.stroke();
    }
    for (let y = 0; y < CANVAS_H; y += 40) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(CANVAS_W, y);
      ctx.stroke();
    }

    const loadImg = (src: string) =>
      new Promise<HTMLImageElement | null>((resolve) => {
        const im = new Image();
        im.onload = () => resolve(im);
        im.onerror = () => resolve(null);
        im.src = src;
      });

    if (onionSkin && !playing && currentIdx > 0 && frames[currentIdx - 1]) {
      const prev = await loadImg(frames[currentIdx - 1]);
      if (prev) {
        ctx.save();
        ctx.globalAlpha = 0.25;
        ctx.drawImage(prev, 0, 0, CANVAS_W, CANVAS_H);
        ctx.restore();
      }
    }

    if (frames[currentIdx]) {
      const cur = await loadImg(frames[currentIdx]);
      if (cur) {
        ctx.drawImage(cur, 0, 0, CANVAS_W, CANVAS_H);
        if (!drawBufferRef.current) drawBufferRef.current = document.createElement('canvas');
        const db = drawBufferRef.current;
        db.width = CANVAS_W;
        db.height = CANVAS_H;
        const dbCtx = db.getContext('2d');
        dbCtx?.clearRect(0, 0, CANVAS_W, CANVAS_H);
        dbCtx?.drawImage(cur, 0, 0, CANVAS_W, CANVAS_H);
      }
    }
  }, [currentIdx, frames, mode, onionSkin, playing]);

  useEffect(() => {
    void repaintFrameCanvas();
  }, [repaintFrameCanvas]);

  // Playback timer for frame-by-frame mode
  useEffect(() => {
    if (!playing || mode !== 'frames') return;
    const id = window.setInterval(() => {
      setCurrentIdx((i) => (i + 1) % Math.max(1, frames.length));
    }, Math.round(1000 / Math.max(1, fps)));
    return () => window.clearInterval(id);
  }, [playing, mode, fps, frames.length]);

  // Motion graphics & Lip-sync animation loop
  useEffect(() => {
    if (mode === 'frames') return;
    const start = performance.now();
    const bins = new Uint8Array(64);
    const loop = (now: number) => {
      const canvas = canvasRef.current;
      if (canvas) {
        canvas.width = CANVAS_W;
        canvas.height = CANVAS_H;
        const ctx = canvas.getContext('2d');
        if (ctx) {
          const t = (now - start) / 1000;
          ctx.fillStyle = '#0B0D18';
          ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

          if (mode === 'motion') {
            // Smooth bezier-like orbit path & kinetic logo animation
            const px = CANVAS_W / 2 + Math.sin(t * 1.4) * 160;
            const py = CANVAS_H / 2 + Math.sin(t * 2.8) * 58;
            // Trail dots
            for (let k = 1; k <= 6; k++) {
              const tt = t - k * 0.08;
              ctx.fillStyle = `rgba(124,58,237,${0.32 - k * 0.045})`;
              ctx.beginPath();
              ctx.arc(CANVAS_W / 2 + Math.sin(tt * 1.4) * 160, CANVAS_H / 2 + Math.sin(tt * 2.8) * 58, 22 - k * 2.5, 0, Math.PI * 2);
              ctx.fill();
            }
            ctx.strokeStyle = 'rgba(255,255,255,0.08)';
            ctx.lineWidth = 2;
            ctx.beginPath();
            for (let s = 0; s <= 120; s++) {
              const a = (s / 120) * Math.PI * 2;
              const lx = CANVAS_W / 2 + Math.sin(a) * 160;
              const ly = CANVAS_H / 2 + Math.sin(a * 2) * 58;
              if (s === 0) ctx.moveTo(lx, ly);
              else ctx.lineTo(lx, ly);
            }
            ctx.stroke();

            ctx.save();
            ctx.translate(px, py);
            ctx.rotate(Math.sin(t * 1.4) * 0.08);
            ctx.fillStyle = motionColor;
            ctx.beginPath();
            ctx.roundRect(-84, -36, 168, 72, 20);
            ctx.fill();
            ctx.fillStyle = '#09090F';
            ctx.font = '700 28px "Outfit", sans-serif';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText((motionText || 'VISION').slice(0, 10), 0, 1);
            ctx.restore();
          } else {
            // Live Audio Lip-Sync Avatar
            let amp = 0;
            if (analyserRef.current) {
              analyserRef.current.getByteTimeDomainData(bins);
              let sum = 0;
              for (let i = 0; i < bins.length; i++) {
                const v = (bins[i] - 128) / 128;
                sum += v * v;
              }
              amp = Math.min(1, Math.sqrt(sum / bins.length) * 4.5);
              setMouthLevel(amp);
            } else {
              amp = (Math.sin(t * 5) * 0.5 + 0.5) * 0.12;
            }
            const bob = Math.sin(t * 2.2) * 5;
            const cx = CANVAS_W / 2;
            const cy = CANVAS_H / 2 + bob;

            // Head silhouette
            const grad = ctx.createRadialGradient(cx, cy - 30, 16, cx, cy, 120);
            grad.addColorStop(0, '#818cf8');
            grad.addColorStop(1, '#312e81');
            ctx.fillStyle = grad;
            ctx.beginPath();
            ctx.arc(cx, cy, 98, 0, Math.PI * 2);
            ctx.fill();

            // Eyes
            ctx.fillStyle = '#f8fafc';
            ctx.beginPath();
            ctx.arc(cx - 34, cy - 22, 11, 0, Math.PI * 2);
            ctx.arc(cx + 34, cy - 22, 11, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#09090F';
            ctx.beginPath();
            ctx.arc(cx - 34, cy - 22, 5, 0, Math.PI * 2);
            ctx.arc(cx + 34, cy - 22, 5, 0, Math.PI * 2);
            ctx.fill();

            // Audio-reactive mouth
            ctx.fillStyle = '#09090F';
            ctx.beginPath();
            ctx.ellipse(cx, cy + 30, 28, Math.max(5, 6 + amp * 26), 0, 0, Math.PI * 2);
            ctx.fill();

            // Amplitude bar
            ctx.fillStyle = 'rgba(255,255,255,0.12)';
            ctx.fillRect(cx - 90, CANVAS_H - 36, 180, 6);
            ctx.fillStyle = '#38bdf8';
            ctx.fillRect(cx - 90, CANVAS_H - 36, 180 * amp, 6);
          }
        }
      }
      rafRef.current = requestAnimationFrame(loop);
    };
    rafRef.current = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(rafRef.current);
  }, [mode, motionColor, motionText]);

  // Cleanup audio on unmount
  useEffect(() => {
    return () => {
      cancelAnimationFrame(rafRef.current);
      micStreamRef.current?.getTracks().forEach((t) => t.stop());
      audioCtxRef.current?.close().catch(() => {});
    };
  }, []);

  const getPt = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    return {
      x: ((e.clientX - r.left) / Math.max(1, r.width)) * CANVAS_W,
      y: ((e.clientY - r.top) / Math.max(1, r.height)) * CANVAS_H,
    };
  };

  const commitDrawBuffer = () => {
    if (!drawBufferRef.current) return;
    const url = drawBufferRef.current.toDataURL('image/png');
    setFrames((prev) => prev.map((f, i) => (i === currentIdx ? url : f)));
  };

  const strokeTo = (pt: { x: number; y: number }) => {
    if (!drawBufferRef.current) {
      drawBufferRef.current = document.createElement('canvas');
      drawBufferRef.current.width = CANVAS_W;
      drawBufferRef.current.height = CANVAS_H;
    }
    const dbCtx = drawBufferRef.current.getContext('2d');
    const cCtx = canvasRef.current?.getContext('2d');
    if (!dbCtx || !cCtx) return;

    const prev = lastPtRef.current || pt;
    const applyStroke = (ctx: CanvasRenderingContext2D, isBuffer: boolean) => {
      ctx.save();
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.lineWidth = brushSize;
      if (tool === 'eraser') {
        ctx.globalCompositeOperation = isBuffer ? 'destination-out' : 'source-over';
        ctx.strokeStyle = isBuffer ? 'rgba(0,0,0,1)' : '#0D0F1A';
      } else {
        ctx.strokeStyle = brushColor;
      }
      ctx.beginPath();
      ctx.moveTo(prev.x, prev.y);
      ctx.lineTo(pt.x, pt.y);
      ctx.stroke();
      ctx.restore();
    };
    applyStroke(dbCtx, true);
    applyStroke(cCtx, false);
    lastPtRef.current = pt;
  };

  const startMicLipSync = async () => {
    try {
      if (micActive) {
        micStreamRef.current?.getTracks().forEach((t) => t.stop());
        micStreamRef.current = null;
        analyserRef.current = null;
        setMicActive(false);
        return;
      }
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const ctx = audioCtxRef.current || new AudioContext();
      audioCtxRef.current = ctx;
      if (ctx.state === 'suspended') await ctx.resume();
      const src = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 128;
      src.connect(analyser);
      micStreamRef.current = stream;
      analyserRef.current = analyser;
      setMicActive(true);
      setStatusMsg('Live microphone lip-sync active. Speak to animate.');
    } catch {
      setStatusMsg('Microphone access was blocked or unavailable.');
    }
  };

  const handleUploadLipAudio = (files: FileList | null) => {
    const f = files?.[0];
    if (!f) return;
    const url = URL.createObjectURL(f);
    const audio = audioElRef.current || new Audio();
    audioElRef.current = audio;
    audio.src = url;
    audio.loop = true;
    const ctx = audioCtxRef.current || new AudioContext();
    audioCtxRef.current = ctx;
    try {
      const src = ctx.createMediaElementSource(audio);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 128;
      src.connect(analyser);
      analyser.connect(ctx.destination);
      analyserRef.current = analyser;
    } catch {
      // Source already connected
    }
    void audio.play().catch(() => {});
    setStatusMsg(`Playing "${f.name}" for lip-sync.`);
    if (audioInputRef.current) audioInputRef.current.value = '';
  };

  const exportGif = async () => {
    setExporting(true);
    setStatusMsg('Encoding animated GIF...');
    try {
      const off = document.createElement('canvas');
      off.width = 480;
      off.height = 270;
      const octx = off.getContext('2d', { willReadFrequently: true });
      if (!octx) return;

      const imgs: ImageData[] = [];
      if (mode === 'frames') {
        for (const src of frames) {
          octx.fillStyle = '#0D0F1A';
          octx.fillRect(0, 0, off.width, off.height);
          const im = await new Promise<HTMLImageElement | null>((res) => {
            const el = new Image();
            el.onload = () => res(el);
            el.onerror = () => res(null);
            el.src = src;
          });
          if (im) octx.drawImage(im, 0, 0, off.width, off.height);
          imgs.push(octx.getImageData(0, 0, off.width, off.height));
        }
      } else {
        // Capture 16 frames of motion path / kinetic logo
        for (let f = 0; f < 16; f++) {
          const t = (f / 16) * ((Math.PI * 2) / 1.4);
          octx.fillStyle = '#0B0D18';
          octx.fillRect(0, 0, off.width, off.height);
          const px = off.width / 2 + Math.sin(t * 1.4) * 120;
          const py = off.height / 2 + Math.sin(t * 2.8) * 44;
          octx.fillStyle = motionColor;
          octx.beginPath();
          octx.roundRect(px - 62, py - 26, 124, 52, 14);
          octx.fill();
          octx.fillStyle = '#09090F';
          octx.font = '700 20px "Outfit", sans-serif';
          octx.textAlign = 'center';
          octx.textBaseline = 'middle';
          octx.fillText((motionText || 'VISION').slice(0, 10), px, py + 1);
          imgs.push(octx.getImageData(0, 0, off.width, off.height));
        }
      }

      const blob = encodeAnimatedGif(imgs, off.width, off.height, Math.round(1000 / Math.max(2, fps)));
      triggerBlobDownload(blob, 'vision-animation.gif');
      setStatusMsg(`Exported animated GIF (${imgs.length} frames, watermark-free).`);
    } catch {
      setStatusMsg('GIF export failed.');
    } finally {
      setExporting(false);
    }
  };

  const exportWebM = () => {
    const canvas = canvasRef.current;
    if (!canvas || typeof MediaRecorder === 'undefined' || !canvas.captureStream) {
      setStatusMsg('Canvas video recording is not supported in this browser.');
      return;
    }
    const stream = canvas.captureStream(fps);
    const mime = ['video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm', 'video/mp4'].find((t) =>
      MediaRecorder.isTypeSupported(t)
    );
    const rec = mime ? new MediaRecorder(stream, { mimeType: mime }) : new MediaRecorder(stream);
    const chunks: Blob[] = [];
    rec.ondataavailable = (e) => {
      if (e.data.size > 0) chunks.push(e.data);
    };
    rec.onstop = () => {
      const m = rec.mimeType || mime || 'video/webm';
      triggerBlobDownload(new Blob(chunks, { type: m }), `vision-animation.${m.includes('mp4') ? 'mp4' : 'webm'}`);
      setExporting(false);
      setStatusMsg('Exported animation clip (watermark-free).');
    };
    setExporting(true);
    setPlaying(true);
    rec.start();
    const durationMs = mode === 'frames' ? Math.max(1500, (frames.length / Math.max(1, fps)) * 1000 * 2) : 3000;
    window.setTimeout(() => {
      if (rec.state !== 'inactive') rec.stop();
      setPlaying(false);
    }, durationMs);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-xl font-bold text-white">2D Animation & Motion Studio</h2>
          <p className="text-xs text-[#A1A8C0]">
            Frame-by-frame onion-skinning · Motion-path logo animation · Live audio lip-sync · Real GIF & video export
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={exporting}
            onClick={() => void exportGif()}
            className="vision-gradient-btn inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-semibold text-white whitespace-nowrap disabled:opacity-50"
          >
            <Download className="h-3.5 w-3.5" />
            {exporting ? 'Exporting...' : 'Export GIF'}
          </button>
          <button
            type="button"
            disabled={exporting}
            onClick={exportWebM}
            className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-[#11131E] px-3.5 py-2 text-xs font-medium text-white hover:border-violet-400/40 whitespace-nowrap disabled:opacity-50"
          >
            <Film className="h-3.5 w-3.5" />
            Export Clip
          </button>
        </div>
      </div>

      {/* Mode Switcher */}
      <div className="flex flex-wrap items-center gap-2 rounded-xl border border-white/[0.08] bg-[#11131E] p-2">
        {([
          { id: 'frames' as const, label: 'Frame-by-Frame' },
          { id: 'motion' as const, label: 'Motion Path & Logo' },
          { id: 'lipsync' as const, label: 'Audio Lip-Sync Avatar' },
        ]).map((m) => (
          <button
            key={m.id}
            type="button"
            onClick={() => {
              setPlaying(false);
              setMode(m.id);
            }}
            className={`rounded-lg px-3.5 py-1.5 text-xs font-medium whitespace-nowrap ${
              mode === m.id ? 'bg-violet-600 text-white' : 'text-[#A1A8C0] hover:text-white'
            }`}
          >
            {m.label}
          </button>
        ))}

        <div className="ml-auto flex items-center gap-3 px-2 text-xs text-[#A1A8C0]">
          <span className="tabular-nums">{fps} FPS</span>
          <input type="range" min={2} max={24} value={fps} onChange={(e) => setFps(Number(e.target.value))} className="w-24 accent-violet-500" />
        </div>
      </div>

      {statusMsg && <p className="text-xs text-sky-300">{statusMsg}</p>}

      {/* Canvas Stage */}
      <div className="rounded-2xl border border-white/[0.08] bg-[#0B0D16] p-4">
        <div className="flex justify-center">
          <canvas
            ref={canvasRef}
            onPointerDown={(e) => {
              if (mode !== 'frames' || playing) return;
              drawingRef.current = true;
              const pt = getPt(e);
              lastPtRef.current = pt;
              strokeTo(pt);
              e.currentTarget.setPointerCapture?.(e.pointerId);
            }}
            onPointerMove={(e) => {
              if (!drawingRef.current || mode !== 'frames' || playing) return;
              strokeTo(getPt(e));
            }}
            onPointerUp={() => {
              if (!drawingRef.current) return;
              drawingRef.current = false;
              lastPtRef.current = null;
              commitDrawBuffer();
            }}
            className={`w-full max-w-[760px] touch-none rounded-xl border border-white/10 shadow-2xl ${mode === 'frames' ? 'cursor-crosshair' : ''}`}
          />
        </div>

        {/* Mode-specific controls */}
        {mode === 'frames' && (
          <div className="mt-4 space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <button type="button" onClick={() => setPlaying((p) => !p)} className="inline-flex items-center gap-1.5 rounded-lg bg-violet-600 px-3.5 py-1.5 text-xs font-medium text-white">
                {playing ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                {playing ? 'Pause' : 'Play'}
              </button>
              <button type="button" onClick={() => setTool('brush')} className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs ${tool === 'brush' ? 'bg-white/15 text-white' : 'text-[#A1A8C0]'}`}>
                <Pencil className="h-3.5 w-3.5" />
                Brush
              </button>
              <button type="button" onClick={() => setTool('eraser')} className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs ${tool === 'eraser' ? 'bg-white/15 text-white' : 'text-[#A1A8C0]'}`}>
                <Eraser className="h-3.5 w-3.5" />
                Erase
              </button>
              <input type="color" value={brushColor} onChange={(e) => setBrushColor(e.target.value)} className="h-7 w-8 rounded bg-transparent" />
              <input type="range" min={2} max={40} value={brushSize} onChange={(e) => setBrushSize(Number(e.target.value))} className="w-20 accent-violet-500" />
              <button type="button" onClick={() => setOnionSkin((o) => !o)} className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs ${onionSkin ? 'border-sky-400/40 bg-sky-500/15 text-sky-200' : 'border-white/10 text-[#A1A8C0]'}`}>
                <Eye className="h-3.5 w-3.5" />
                Onion Skin
              </button>
              <div className="ml-auto flex gap-1.5">
                <button type="button" onClick={() => { setFrames((p) => [...p, makeBlankDataUrl()]); setCurrentIdx(frames.length); }} className="inline-flex items-center gap-1 rounded-lg border border-white/10 px-2.5 py-1.5 text-xs text-white">
                  <Plus className="h-3 w-3" />
                  Add Frame
                </button>
                <button type="button" onClick={() => { setFrames((p) => [...p, p[currentIdx]]); setCurrentIdx(frames.length); }} className="inline-flex items-center gap-1 rounded-lg border border-white/10 px-2.5 py-1.5 text-xs text-white">
                  <Copy className="h-3 w-3" />
                  Duplicate
                </button>
                {frames.length > 1 && (
                  <button
                    type="button"
                    onClick={() => {
                      setFrames((p) => p.filter((_, i) => i !== currentIdx));
                      setCurrentIdx((i) => Math.max(0, i - 1));
                    }}
                    className="rounded-lg border border-white/10 px-2 py-1.5 text-xs text-rose-300"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            </div>

            <div className="flex gap-2 overflow-x-auto pb-1 vision-subtle-scroll">
              {frames.map((src, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => {
                    setPlaying(false);
                    setCurrentIdx(idx);
                  }}
                  className={`relative h-14 w-24 shrink-0 overflow-hidden rounded-lg border ${
                    idx === currentIdx ? 'border-violet-400 ring-1 ring-violet-400' : 'border-white/10'
                  } bg-[#0D0F1A]`}
                >
                  <img src={src} alt={`Frame ${idx + 1}`} className="h-full w-full object-cover" />
                  <span className="absolute bottom-0.5 right-1 font-mono text-[10px] text-white/80">{idx + 1}</span>
                </button>
              ))}
            </div>
          </div>
        )}

        {mode === 'motion' && (
          <div className="mt-4 flex flex-wrap items-center gap-3 text-xs">
            <input
              value={motionText}
              onChange={(e) => setMotionText(e.target.value)}
              maxLength={10}
              placeholder="Logo Text"
              className="rounded-lg border border-white/10 bg-[#11131E] px-3 py-2 text-white outline-none"
            />
            <label className="flex items-center gap-2 text-[#A1A8C0]">
              Badge Color
              <input type="color" value={motionColor} onChange={(e) => setMotionColor(e.target.value)} className="h-7 w-8 rounded bg-transparent" />
            </label>
          </div>
        )}

        {mode === 'lipsync' && (
          <div className="mt-4 flex flex-wrap items-center gap-3 text-xs">
            <input ref={audioInputRef} type="file" accept="audio/*" className="hidden" onChange={(e) => handleUploadLipAudio(e.target.files)} />
            <button type="button" onClick={() => void startMicLipSync()} className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 font-medium ${micActive ? 'bg-rose-600 text-white' : 'bg-violet-600 text-white'}`}>
              <Mic className="h-3.5 w-3.5" />
              {micActive ? 'Stop Live Mic' : 'Start Live Mic'}
            </button>
            <button type="button" onClick={() => audioInputRef.current?.click()} className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-[#11131E] px-3.5 py-2 text-white">
              <Upload className="h-3.5 w-3.5" />
              Load Audio Track
            </button>
            <span className="font-mono tabular-nums text-[#717994]">Level: {Math.round(mouthLevel * 100)}%</span>
          </div>
        )}
      </div>
    </div>
  );
}
