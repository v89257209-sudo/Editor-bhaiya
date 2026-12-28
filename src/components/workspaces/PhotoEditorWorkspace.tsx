import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Brush,
  Crop,
  Download,
  Eraser,
  Eye,
  EyeOff,
  FlipHorizontal2,
  FlipVertical2,
  Layers,
  MoveDown,
  MoveUp,
  Palette,
  Plus,
  RotateCcw,
  RotateCw,
  Sliders,
  Sparkles,
  Stamp,
  Trash2,
  Upload,
} from 'lucide-react';
import { PDFDocument } from 'pdf-lib';
import {
  applyColorGradeToImageData,
  CINEMATIC_GRADE_PRESETS,
  ColorGradeSettings,
  CurvePoint,
  DEFAULT_COLOR_GRADE,
  IDENTITY_CURVE,
} from '../../lib/colorMath';
import { triggerBlobDownload } from '../../lib/mediaCapabilities';

type PhotoTool = 'move' | 'brush' | 'eraser' | 'heal' | 'clone';
type CurveChannel = 'curveMaster' | 'curveR' | 'curveG' | 'curveB';

interface PhotoLayer {
  id: string;
  name: string;
  type: 'image' | 'text' | 'shape';
  visible: boolean;
  opacity: number;
  blendMode: GlobalCompositeOperation;
  x: number;
  y: number;
  scale: number;
  rotation: number;
  img?: HTMLImageElement;
  paintCanvas?: HTMLCanvasElement;
  text?: string;
  color?: string;
  fontSize?: number;
}

const BLEND_MODES: GlobalCompositeOperation[] = [
  'source-over',
  'multiply',
  'screen',
  'overlay',
  'soft-light',
  'hard-light',
  'difference',
];

function createPaintCanvas(w: number, h: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

function CurvesEditor({
  points,
  color,
  onChange,
  onReset,
}: {
  points: CurvePoint[];
  color: string;
  onChange: (next: CurvePoint[]) => void;
  onReset: () => void;
}) {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const dragIdxRef = useRef<number | null>(null);

  const handlePointer = (e: React.PointerEvent, isStart: boolean) => {
    const svg = svgRef.current;
    if (!svg) return;
    const rect = svg.getBoundingClientRect();
    const x = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    const y = Math.max(0, Math.min(1, 1 - (e.clientY - rect.top) / rect.height));
    if (isStart) {
      let best = 0;
      let bestDist = Infinity;
      points.forEach((p, idx) => {
        const d = Math.hypot(p.x - x, p.y - y);
        if (d < bestDist) {
          bestDist = d;
          best = idx;
        }
      });
      dragIdxRef.current = best;
      (e.currentTarget as Element).setPointerCapture?.(e.pointerId);
    }
    const idx = dragIdxRef.current;
    if (idx === null) return;
    const next = points.map((p, i) => {
      if (i !== idx) return p;
      const lockedX = idx === 0 ? 0 : idx === points.length - 1 ? 1 : Math.max(0.05, Math.min(0.95, x));
      return { x: lockedX, y };
    });
    onChange(next);
  };

  const sorted = [...points].sort((a, b) => a.x - b.x);
  const polyline = sorted.map((p) => `${p.x * 160},${(1 - p.y) * 160}`).join(' ');

  return (
    <div className="space-y-2">
      <svg
        ref={svgRef}
        viewBox="0 0 160 160"
        className="h-36 w-full touch-none rounded-lg border border-white/10 bg-[#09090F] cursor-crosshair"
        onPointerDown={(e) => handlePointer(e, true)}
        onPointerMove={(e) => {
          if (dragIdxRef.current !== null) handlePointer(e, false);
        }}
        onPointerUp={() => {
          dragIdxRef.current = null;
        }}
      >
        {[40, 80, 120].map((v) => (
          <g key={v}>
            <line x1={v} y1={0} x2={v} y2={160} stroke="rgba(255,255,255,0.06)" />
            <line x1={0} y1={v} x2={160} y2={v} stroke="rgba(255,255,255,0.06)" />
          </g>
        ))}
        <line x1={0} y1={160} x2={160} y2={0} stroke="rgba(255,255,255,0.12)" strokeDasharray="3 3" />
        <polyline fill="none" stroke={color} strokeWidth={2} points={polyline} />
        {sorted.map((p, i) => (
          <circle
            key={i}
            cx={p.x * 160}
            cy={(1 - p.y) * 160}
            r={5}
            fill="#09090F"
            stroke={color}
            strokeWidth={2}
          />
        ))}
      </svg>
      <button
        type="button"
        onClick={onReset}
        className="text-[11px] text-[#A1A8C0] hover:text-white"
      >
        Reset curve
      </button>
    </div>
  );
}

export function PhotoEditorWorkspace() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);
  const batchRef = useRef<HTMLInputElement | null>(null);
  const isDrawingRef = useRef(false);
  const lastPtRef = useRef<{ x: number; y: number } | null>(null);
  const cloneSourceRef = useRef<{ x: number; y: number } | null>(null);
  const compositeCacheRef = useRef<HTMLCanvasElement | null>(null);

  const [canvasW, setCanvasW] = useState(1280);
  const [canvasH, setCanvasH] = useState(800);
  const [layers, setLayers] = useState<PhotoLayer[]>([]);
  const [activeLayerId, setActiveLayerId] = useState<string | null>(null);
  const [tool, setTool] = useState<PhotoTool>('move');
  const [brushSize, setBrushSize] = useState(24);
  const [brushColor, setBrushColor] = useState('#8b5cf6');
  const [clonePicking, setClonePicking] = useState(false);
  const [cloneHint, setCloneHint] = useState<string | null>(null);
  const [grade, setGrade] = useState<ColorGradeSettings>(() => ({ ...DEFAULT_COLOR_GRADE }));
  const [curveChannel, setCurveChannel] = useState<CurveChannel>('curveMaster');
  const [rightTab, setRightTab] = useState<'color' | 'curves' | 'wheels' | 'layers'>('color');
  const [flipH, setFlipH] = useState(false);
  const [flipV, setFlipV] = useState(false);
  const [rotation90, setRotation90] = useState(0);
  const [perspectiveSkewX, setPerspectiveSkewX] = useState(0);
  const [transparentBg, setTransparentBg] = useState(false);
  const [cropRatio, setCropRatio] = useState<'original' | '16:9' | '1:1' | '4:5' | '9:16'>('original');
  const [exportFormat, setExportFormat] = useState<'png' | 'jpeg' | 'webp' | 'pdf'>('png');
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [batchBusy, setBatchBusy] = useState(false);
  const [renderTick, setRenderTick] = useState(0);

  const activeLayer = layers.find((l) => l.id === activeLayerId) || layers[layers.length - 1] || null;

  const renderComposite = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    canvas.width = canvasW;
    canvas.height = canvasH;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return;

    ctx.clearRect(0, 0, canvasW, canvasH);
    if (!transparentBg) {
      ctx.fillStyle = '#0F111B';
      ctx.fillRect(0, 0, canvasW, canvasH);
    }

    ctx.save();
    ctx.translate(canvasW / 2, canvasH / 2);
    if (flipH) ctx.scale(-1, 1);
    if (flipV) ctx.scale(1, -1);
    if (rotation90 !== 0) ctx.rotate((rotation90 * Math.PI) / 180);
    if (perspectiveSkewX !== 0) ctx.transform(1, 0, perspectiveSkewX / 100, 1, 0, 0);
    ctx.translate(-canvasW / 2, -canvasH / 2);

    for (const layer of layers) {
      if (!layer.visible) continue;
      ctx.save();
      ctx.globalAlpha = layer.opacity;
      ctx.globalCompositeOperation = layer.blendMode;
      ctx.translate(canvasW / 2 + layer.x, canvasH / 2 + layer.y);
      ctx.rotate((layer.rotation * Math.PI) / 180);
      ctx.scale(layer.scale, layer.scale);

      if (layer.type === 'image' && layer.img) {
        const iw = layer.img.naturalWidth || canvasW;
        const ih = layer.img.naturalHeight || canvasH;
        const fit = Math.min(canvasW / iw, canvasH / ih);
        const dw = iw * fit;
        const dh = ih * fit;
        ctx.drawImage(layer.img, -dw / 2, -dh / 2, dw, dh);
      } else if (layer.type === 'text' && layer.text) {
        ctx.font = `700 ${layer.fontSize || 64}px "Outfit", sans-serif`;
        ctx.fillStyle = layer.color || '#ffffff';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(layer.text, 0, 0);
      }

      if (layer.paintCanvas) {
        ctx.drawImage(layer.paintCanvas, -canvasW / 2, -canvasH / 2, canvasW, canvasH);
      }
      ctx.restore();
    }
    ctx.restore();

    // Save raw composite for clone stamp source sampling
    if (!compositeCacheRef.current) compositeCacheRef.current = document.createElement('canvas');
    const cache = compositeCacheRef.current;
    cache.width = canvasW;
    cache.height = canvasH;
    cache.getContext('2d')?.drawImage(canvas, 0, 0);

    // Apply real pixel-level color grading, curves, lift/gamma/gain & sharpen
    const hasGrade =
      grade.exposure !== 0 ||
      grade.brightness !== 0 ||
      grade.contrast !== 0 ||
      grade.saturation !== 0 ||
      grade.temperature !== 0 ||
      grade.tint !== 0 ||
      grade.highlights !== 0 ||
      grade.shadows !== 0 ||
      grade.sharpen > 0 ||
      grade.hueShift !== 0 ||
      grade.liftR !== 0 || grade.liftG !== 0 || grade.liftB !== 0 ||
      grade.gammaR !== 0 || grade.gammaG !== 0 || grade.gammaB !== 0 ||
      grade.gainR !== 0 || grade.gainG !== 0 || grade.gainB !== 0 ||
      JSON.stringify(grade.curveMaster) !== JSON.stringify(IDENTITY_CURVE) ||
      JSON.stringify(grade.curveR) !== JSON.stringify(IDENTITY_CURVE) ||
      JSON.stringify(grade.curveG) !== JSON.stringify(IDENTITY_CURVE) ||
      JSON.stringify(grade.curveB) !== JSON.stringify(IDENTITY_CURVE);

    if (hasGrade && layers.length > 0) {
      const imgData = ctx.getImageData(0, 0, canvasW, canvasH);
      applyColorGradeToImageData(imgData, grade);
      ctx.putImageData(imgData, 0, 0);
    }

    if (grade.vignette > 0 && layers.length > 0) {
      const grad = ctx.createRadialGradient(
        canvasW / 2,
        canvasH / 2,
        Math.min(canvasW, canvasH) * 0.25,
        canvasW / 2,
        canvasH / 2,
        Math.max(canvasW, canvasH) * 0.72
      );
      grad.addColorStop(0, 'rgba(0,0,0,0)');
      grad.addColorStop(1, `rgba(0,0,0,${(grade.vignette / 100) * 0.85})`);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, canvasW, canvasH);
    }
  }, [canvasW, canvasH, layers, grade, flipH, flipV, rotation90, perspectiveSkewX, transparentBg]);

  useEffect(() => {
    renderComposite();
  }, [renderComposite, renderTick]);

  const handleUploadImage = (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setErrorMsg(null);
    Array.from(files).forEach((file) => {
      if (!file.type.startsWith('image/')) {
        setErrorMsg(`"${file.name}" is not a supported browser image. Camera RAW (DNG/CR2/NEF) requires native desktop decoding.`);
        return;
      }
      const reader = new FileReader();
      reader.onerror = () => setErrorMsg(`Could not read "${file.name}".`);
      reader.onload = () => {
        const img = new Image();
        img.onerror = () => setErrorMsg(`Could not decode "${file.name}".`);
        img.onload = () => {
          const maxW = 1600;
          const nextW = layers.length === 0 ? Math.min(maxW, Math.max(400, img.naturalWidth)) : canvasW;
          const nextH =
            layers.length === 0
              ? Math.max(300, Math.round((img.naturalHeight / Math.max(1, img.naturalWidth)) * nextW))
              : canvasH;
          if (layers.length === 0) {
            setCanvasW(nextW);
            setCanvasH(nextH);
          }
          const id = `layer-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
          const nextLayer: PhotoLayer = {
            id,
            name: file.name.slice(0, 28),
            type: 'image',
            visible: true,
            opacity: 1,
            blendMode: 'source-over',
            x: 0,
            y: 0,
            scale: 1,
            rotation: 0,
            img,
            paintCanvas: createPaintCanvas(nextW, nextH),
          };
          setLayers((prev) => [...prev, nextLayer]);
          setActiveLayerId(id);
          setStatusMsg(`Loaded layer "${file.name}".`);
        };
        img.src = String(reader.result);
      };
      reader.readAsDataURL(file);
    });
    if (fileRef.current) fileRef.current.value = '';
  };

  const addTextLayer = () => {
    const id = `text-${Date.now()}`;
    setLayers((prev) => [
      ...prev,
      {
        id,
        name: 'Text Layer',
        type: 'text',
        visible: true,
        opacity: 1,
        blendMode: 'source-over',
        x: 0,
        y: 0,
        scale: 1,
        rotation: 0,
        text: 'VISION PHOTO',
        color: '#ffffff',
        fontSize: 64,
      },
    ]);
    setActiveLayerId(id);
  };

  const getCanvasPoint = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const c = canvasRef.current;
    if (!c) return { x: 0, y: 0 };
    const r = c.getBoundingClientRect();
    return {
      x: ((e.clientX - r.left) / Math.max(1, r.width)) * canvasW,
      y: ((e.clientY - r.top) / Math.max(1, r.height)) * canvasH,
    };
  };

  const applyBrushStroke = (x: number, y: number) => {
    if (!activeLayer) return;
    let paint = activeLayer.paintCanvas;
    if (!paint) {
      paint = createPaintCanvas(canvasW, canvasH);
      activeLayer.paintCanvas = paint;
    }
    const pctx = paint.getContext('2d');
    if (!pctx) return;

    if (tool === 'brush') {
      pctx.save();
      pctx.fillStyle = brushColor;
      pctx.beginPath();
      pctx.arc(x, y, brushSize / 2, 0, Math.PI * 2);
      pctx.fill();
      pctx.restore();
    } else if (tool === 'eraser') {
      pctx.save();
      pctx.globalCompositeOperation = 'destination-out';
      pctx.beginPath();
      pctx.arc(x, y, brushSize / 2, 0, Math.PI * 2);
      pctx.fill();
      pctx.restore();
    } else if (tool === 'heal' && compositeCacheRef.current) {
      pctx.save();
      pctx.beginPath();
      pctx.arc(x, y, brushSize / 2, 0, Math.PI * 2);
      pctx.clip();
      pctx.filter = `blur(${Math.max(3, Math.round(brushSize / 5))}px)`;
      pctx.drawImage(compositeCacheRef.current, 0, 0);
      pctx.restore();
    } else if (tool === 'clone' && compositeCacheRef.current && cloneSourceRef.current) {
      const src = cloneSourceRef.current;
      pctx.save();
      pctx.beginPath();
      pctx.arc(x, y, brushSize / 2, 0, Math.PI * 2);
      pctx.clip();
      pctx.drawImage(
        compositeCacheRef.current,
        src.x - brushSize / 2,
        src.y - brushSize / 2,
        brushSize,
        brushSize,
        x - brushSize / 2,
        y - brushSize / 2,
        brushSize,
        brushSize
      );
      pctx.restore();
    }
    setRenderTick((t) => t + 1);
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const pt = getCanvasPoint(e);
    if (tool === 'clone' && (e.altKey || clonePicking)) {
      cloneSourceRef.current = pt;
      setClonePicking(false);
      setCloneHint(`Sample point set (${Math.round(pt.x)}, ${Math.round(pt.y)}). Paint to clone.`);
      return;
    }
    if (tool === 'clone' && !cloneSourceRef.current) {
      setCloneHint('Click "Pick Sample" (or Alt-click) to choose the clone source area first.');
      return;
    }
    isDrawingRef.current = true;
    lastPtRef.current = pt;
    if (tool !== 'move') {
      applyBrushStroke(pt.x, pt.y);
    }
    e.currentTarget.setPointerCapture?.(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isDrawingRef.current || !lastPtRef.current) return;
    const pt = getCanvasPoint(e);
    if (tool === 'move' && activeLayer) {
      const dx = pt.x - lastPtRef.current.x;
      const dy = pt.y - lastPtRef.current.y;
      setLayers((prev) =>
        prev.map((l) => (l.id === activeLayer.id ? { ...l, x: l.x + dx, y: l.y + dy } : l))
      );
    } else if (tool !== 'move') {
      applyBrushStroke(pt.x, pt.y);
    }
    lastPtRef.current = pt;
  };

  const handlePointerUp = () => {
    isDrawingRef.current = false;
    lastPtRef.current = null;
  };

  const applyCropPreset = (ratio: typeof cropRatio) => {
    setCropRatio(ratio);
    if (ratio === 'original') return;
    const map = { '16:9': 16 / 9, '1:1': 1, '4:5': 4 / 5, '9:16': 9 / 16 };
    const target = map[ratio];
    if (canvasW / canvasH > target) {
      setCanvasW(Math.max(320, Math.round(canvasH * target)));
    } else {
      setCanvasH(Math.max(320, Math.round(canvasW / target)));
    }
  };

  const updateLayer = (id: string, patch: Partial<PhotoLayer>) => {
    setLayers((prev) => prev.map((l) => (l.id === id ? { ...l, ...patch } : l)));
  };

  const moveLayer = (id: string, dir: -1 | 1) => {
    setLayers((prev) => {
      const idx = prev.findIndex((l) => l.id === id);
      const target = idx + dir;
      if (idx < 0 || target < 0 || target >= prev.length) return prev;
      const copy = [...prev];
      [copy[idx], copy[target]] = [copy[target], copy[idx]];
      return copy;
    });
  };

  const handleExport = async () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    setErrorMsg(null);
    if (exportFormat === 'pdf') {
      try {
        const pngData = canvas.toDataURL('image/png');
        const pdf = await PDFDocument.create();
        const embedded = await pdf.embedPng(pngData);
        const page = pdf.addPage([canvasW, canvasH]);
        page.drawImage(embedded, { x: 0, y: 0, width: canvasW, height: canvasH });
        const bytes = await pdf.save();
        triggerBlobDownload(new Blob([new Uint8Array(bytes)], { type: 'application/pdf' }), 'vision-photo-edit.pdf');
        setStatusMsg('Exported PDF (watermark-free).');
      } catch {
        setErrorMsg('PDF export failed for this canvas size.');
      }
      return;
    }
    const mime = `image/${exportFormat}`;
    canvas.toBlob(
      (blob) => {
        if (!blob) {
          setErrorMsg('Could not encode image export.');
          return;
        }
        triggerBlobDownload(blob, `vision-photo-edit.${exportFormat === 'jpeg' ? 'jpg' : exportFormat}`);
        setStatusMsg(`Exported ${exportFormat.toUpperCase()} (watermark-free).`);
      },
      mime,
      exportFormat === 'png' ? undefined : 0.94
    );
  };

  const handleBatchProcess = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setBatchBusy(true);
    setErrorMsg(null);
    let processed = 0;
    try {
      for (const file of Array.from(files)) {
        if (!file.type.startsWith('image/')) continue;
        const img = await new Promise<HTMLImageElement>((resolve, reject) => {
          const r = new FileReader();
          r.onload = () => {
            const el = new Image();
            el.onload = () => resolve(el);
            el.onerror = reject;
            el.src = String(r.result);
          };
          r.onerror = reject;
          r.readAsDataURL(file);
        });
        const off = document.createElement('canvas');
        off.width = Math.min(1920, img.naturalWidth);
        off.height = Math.round((img.naturalHeight / Math.max(1, img.naturalWidth)) * off.width);
        const octx = off.getContext('2d', { willReadFrequently: true });
        if (!octx) continue;
        octx.drawImage(img, 0, 0, off.width, off.height);
        const data = octx.getImageData(0, 0, off.width, off.height);
        applyColorGradeToImageData(data, grade);
        octx.putImageData(data, 0, 0);
        const outFmt = exportFormat === 'pdf' ? 'png' : exportFormat;
        const blob = await new Promise<Blob | null>((res) => off.toBlob(res, `image/${outFmt}`, 0.92));
        if (blob) {
          triggerBlobDownload(blob, `graded-${file.name.replace(/\.[^.]+$/, '')}.${outFmt === 'jpeg' ? 'jpg' : outFmt}`);
          processed++;
        }
      }
      setStatusMsg(`Batch graded and downloaded ${processed} image${processed === 1 ? '' : 's'}.`);
    } catch {
      setErrorMsg('One or more images failed during batch processing.');
    } finally {
      setBatchBusy(false);
      if (batchRef.current) batchRef.current.value = '';
    }
  };

  const resetAll = () => {
    setGrade({ ...DEFAULT_COLOR_GRADE });
    setFlipH(false);
    setFlipV(false);
    setRotation90(0);
    setPerspectiveSkewX(0);
    setStatusMsg('Color grade and transforms reset.');
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-xl font-bold text-white">Photo Editing & Color Studio</h2>
          <p className="text-xs text-[#A1A8C0]">
            Multi-layer canvas · RGB curves · Color wheels · Healing & clone stamp · Batch grading · Watermark-free export
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <input ref={fileRef} type="file" accept="image/*" multiple className="hidden" onChange={(e) => handleUploadImage(e.target.files)} />
          <input ref={batchRef} type="file" accept="image/*" multiple className="hidden" onChange={(e) => void handleBatchProcess(e.target.files)} />
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-[#11131E] px-3 py-2 text-xs font-medium text-white hover:border-violet-400/40 whitespace-nowrap"
          >
            <Upload className="h-3.5 w-3.5" />
            Add Photo
          </button>
          <button
            type="button"
            onClick={addTextLayer}
            className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-[#11131E] px-3 py-2 text-xs font-medium text-white hover:border-violet-400/40 whitespace-nowrap"
          >
            <Plus className="h-3.5 w-3.5" />
            Text Layer
          </button>
          <button
            type="button"
            disabled={batchBusy}
            onClick={() => batchRef.current?.click()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-[#11131E] px-3 py-2 text-xs font-medium text-sky-200 hover:border-sky-400/40 whitespace-nowrap disabled:opacity-50"
          >
            <Sparkles className="h-3.5 w-3.5" />
            {batchBusy ? 'Grading...' : 'Batch Grade'}
          </button>
          <select
            value={exportFormat}
            onChange={(e) => setExportFormat(e.target.value as typeof exportFormat)}
            className="rounded-lg border border-white/10 bg-[#11131E] px-2.5 py-2 text-xs text-white outline-none"
          >
            <option value="png">PNG</option>
            <option value="jpeg">JPG</option>
            <option value="webp">WEBP</option>
            <option value="pdf">PDF</option>
          </select>
          <button
            type="button"
            onClick={() => void handleExport()}
            disabled={layers.length === 0}
            className="vision-gradient-btn inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-semibold text-white whitespace-nowrap disabled:opacity-40"
          >
            <Download className="h-3.5 w-3.5" />
            Export
          </button>
        </div>
      </div>

      {/* Tool strip */}
      <div className="flex flex-wrap items-center gap-2 rounded-xl border border-white/[0.08] bg-[#11131E] p-2.5">
        {([
          { id: 'move' as const, label: 'Move', icon: Layers },
          { id: 'brush' as const, label: 'Brush', icon: Brush },
          { id: 'eraser' as const, label: 'Mask Eraser', icon: Eraser },
          { id: 'heal' as const, label: 'Retouch / Blur', icon: Sparkles },
          { id: 'clone' as const, label: 'Clone Stamp', icon: Stamp },
        ]).map((t) => {
          const Icon = t.icon;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setTool(t.id)}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium whitespace-nowrap ${
                tool === t.id ? 'bg-violet-600 text-white' : 'text-[#A1A8C0] hover:bg-white/5 hover:text-white'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              {t.label}
            </button>
          );
        })}

        {tool === 'clone' && (
          <button
            type="button"
            onClick={() => {
              setClonePicking(true);
              setCloneHint('Tap or click on the canvas to pick the clone source point.');
            }}
            className={`rounded-lg px-2.5 py-1.5 text-xs font-medium ${
              clonePicking ? 'bg-sky-600 text-white' : 'border border-white/10 text-sky-200'
            }`}
          >
            Pick Sample
          </button>
        )}

        {(tool === 'brush' || tool === 'eraser' || tool === 'heal' || tool === 'clone') && (
          <div className="flex items-center gap-2 px-2 text-xs text-[#A1A8C0]">
            <span>Size {brushSize}</span>
            <input
              type="range"
              min={6}
              max={120}
              value={brushSize}
              onChange={(e) => setBrushSize(Number(e.target.value))}
              className="w-24 accent-violet-500"
            />
            {tool === 'brush' && (
              <input
                type="color"
                value={brushColor}
                onChange={(e) => setBrushColor(e.target.value)}
                className="h-6 w-7 cursor-pointer rounded bg-transparent"
              />
            )}
          </div>
        )}

        <div className="ml-auto flex flex-wrap items-center gap-1.5">
          <button type="button" onClick={() => setFlipH((v) => !v)} title="Flip Horizontal" className="rounded-lg border border-white/10 p-1.5 text-[#A1A8C0] hover:text-white">
            <FlipHorizontal2 className="h-3.5 w-3.5" />
          </button>
          <button type="button" onClick={() => setFlipV((v) => !v)} title="Flip Vertical" className="rounded-lg border border-white/10 p-1.5 text-[#A1A8C0] hover:text-white">
            <FlipVertical2 className="h-3.5 w-3.5" />
          </button>
          <button type="button" onClick={() => setRotation90((r) => (r + 90) % 360)} title="Rotate 90°" className="rounded-lg border border-white/10 p-1.5 text-[#A1A8C0] hover:text-white">
            <RotateCw className="h-3.5 w-3.5" />
          </button>
          <div className="flex items-center gap-1 rounded-lg border border-white/10 px-2 py-1 text-[11px] text-[#A1A8C0]">
            <Crop className="h-3 w-3" />
            <select
              value={cropRatio}
              onChange={(e) => applyCropPreset(e.target.value as typeof cropRatio)}
              className="bg-transparent text-white outline-none"
            >
              <option value="original" className="bg-[#11131E]">Original</option>
              <option value="16:9" className="bg-[#11131E]">16:9</option>
              <option value="1:1" className="bg-[#11131E]">1:1</option>
              <option value="4:5" className="bg-[#11131E]">4:5</option>
              <option value="9:16" className="bg-[#11131E]">9:16</option>
            </select>
          </div>
          <button type="button" onClick={resetAll} title="Reset Grade" className="inline-flex items-center gap-1 rounded-lg border border-white/10 px-2.5 py-1.5 text-[11px] text-[#A1A8C0] hover:text-white">
            <RotateCcw className="h-3 w-3" />
            Reset
          </button>
        </div>
      </div>

      {errorMsg && <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-2.5 text-xs text-rose-100">{errorMsg}</div>}
      {cloneHint && <div className="rounded-xl border border-sky-400/25 bg-sky-500/10 px-4 py-2 text-xs text-sky-100">{cloneHint}</div>}
      {statusMsg && !errorMsg && <div className="text-xs text-[#A1A8C0]">{statusMsg}</div>}

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
        {/* Main canvas viewport */}
        <div className="flex flex-col gap-3 rounded-2xl border border-white/[0.08] bg-[#0B0D16] p-4 xl:col-span-8">
          <div className="relative flex min-h-[340px] items-center justify-center overflow-hidden rounded-xl border border-white/[0.06] bg-[radial-gradient(#1f2438_1px,transparent_1px)] [background-size:16px_16px]">
            {layers.length === 0 ? (
              <div className="max-w-sm space-y-3 p-8 text-center">
                <Palette className="mx-auto h-9 w-9 text-violet-300/80" />
                <p className="text-sm font-medium text-white">Upload a photo or add a layer to begin</p>
                <p className="text-xs text-[#717994]">
                  Supports PNG, JPG, WEBP with real pixel-level color grading, RGB curves, layers, healing blur, and clone stamp.
                </p>
                <button
                  type="button"
                  onClick={() => fileRef.current?.click()}
                  className="vision-gradient-btn rounded-xl px-5 py-2.5 text-xs font-semibold text-white"
                >
                  Open Photo
                </button>
              </div>
            ) : (
              <canvas
                ref={canvasRef}
                onPointerDown={handlePointerDown}
                onPointerMove={handlePointerMove}
                onPointerUp={handlePointerUp}
                onPointerLeave={handlePointerUp}
                className="max-h-[62vh] max-w-full touch-none rounded shadow-2xl cursor-crosshair"
              />
            )}
          </div>

          {/* Cinematic presets strip */}
          <div className="flex items-center gap-2 overflow-x-auto pb-1 vision-subtle-scroll">
            <span className="text-[11px] font-medium text-[#717994] whitespace-nowrap">Presets:</span>
            {CINEMATIC_GRADE_PRESETS.map((p) => (
              <button
                key={p.name}
                type="button"
                onClick={() => setGrade({ ...DEFAULT_COLOR_GRADE, ...p.grade })}
                className="rounded-lg border border-white/10 bg-[#11131E] px-3 py-1.5 text-[11px] text-[#CBD5E1] hover:border-violet-400/40 hover:text-white whitespace-nowrap shrink-0"
              >
                {p.name}
              </button>
            ))}
          </div>

          <p className="text-[11px] text-[#717994]">
            Note: Camera RAW (CR2/NEF/DNG) decoding and neural AI object removal require native desktop decoders or an external paid image API. Background brush masking, healing blur, clone stamp, and full color grading run 100% locally in your browser.
          </p>
        </div>

        {/* Right Inspector Panel */}
        <div className="flex flex-col rounded-2xl border border-white/[0.08] bg-[#11131E] xl:col-span-4">
          <div className="grid grid-cols-4 border-b border-white/[0.08] p-1.5 gap-1">
            {([
              { id: 'color' as const, label: 'Color' },
              { id: 'curves' as const, label: 'Curves' },
              { id: 'wheels' as const, label: 'Wheels' },
              { id: 'layers' as const, label: `Layers (${layers.length})` },
            ]).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setRightTab(tab.id)}
                className={`rounded-lg px-2 py-1.5 text-[11px] font-medium whitespace-nowrap ${
                  rightTab === tab.id ? 'bg-violet-600 text-white' : 'text-[#A1A8C0] hover:text-white'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="max-h-[58vh] flex-1 space-y-3 overflow-y-auto p-4 vision-subtle-scroll">
            {rightTab === 'color' && (
              <>
                <div className="flex items-center justify-between text-xs text-[#A1A8C0]">
                  <span className="inline-flex items-center gap-1.5 font-medium text-white">
                    <Sliders className="h-3.5 w-3.5 text-violet-300" />
                    Color & HDR Adjustments
                  </span>
                  <label className="flex items-center gap-1.5 text-[11px]">
                    <input
                      type="checkbox"
                      checked={transparentBg}
                      onChange={(e) => setTransparentBg(e.target.checked)}
                      className="accent-violet-500"
                    />
                    Transparent BG
                  </label>
                </div>

                {([
                  ['exposure', 'Exposure', -100, 100],
                  ['brightness', 'Brightness', -100, 100],
                  ['contrast', 'Contrast', -100, 100],
                  ['saturation', 'Saturation', -100, 100],
                  ['temperature', 'Temperature', -100, 100],
                  ['tint', 'Tint', -100, 100],
                  ['highlights', 'Highlights', -100, 100],
                  ['shadows', 'Shadows', -100, 100],
                  ['hueShift', 'Hue Shift', -180, 180],
                  ['sharpen', 'Sharpen', 0, 100],
                  ['vignette', 'Vignette', 0, 100],
                ] as const).map(([key, label, min, max]) => (
                  <label key={key} className="block space-y-1">
                    <div className="flex justify-between text-[11px]">
                      <span className="text-[#CBD5E1]">{label}</span>
                      <span className="font-mono tabular-nums text-[#717994]">{grade[key]}</span>
                    </div>
                    <input
                      type="range"
                      min={min}
                      max={max}
                      value={grade[key]}
                      onChange={(e) => setGrade((g) => ({ ...g, [key]: Number(e.target.value) }))}
                      className="w-full accent-violet-500"
                    />
                  </label>
                ))}

                <label className="block space-y-1 pt-2 border-t border-white/[0.06]">
                  <div className="flex justify-between text-[11px]">
                    <span className="text-[#CBD5E1]">Perspective Skew X</span>
                    <span className="font-mono tabular-nums text-[#717994]">{perspectiveSkewX}</span>
                  </div>
                  <input
                    type="range"
                    min={-35}
                    max={35}
                    value={perspectiveSkewX}
                    onChange={(e) => setPerspectiveSkewX(Number(e.target.value))}
                    className="w-full accent-sky-400"
                  />
                </label>
              </>
            )}

            {rightTab === 'curves' && (
              <div className="space-y-3">
                <div className="flex gap-1.5">
                  {([
                    { id: 'curveMaster' as const, label: 'RGB', color: '#e2e8f0' },
                    { id: 'curveR' as const, label: 'Red', color: '#f87171' },
                    { id: 'curveG' as const, label: 'Green', color: '#4ade80' },
                    { id: 'curveB' as const, label: 'Blue', color: '#60a5fa' },
                  ]).map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => setCurveChannel(c.id)}
                      className={`flex-1 rounded-lg py-1 text-xs font-medium ${
                        curveChannel === c.id ? 'bg-white/15 text-white' : 'bg-white/[0.04] text-[#717994]'
                      }`}
                    >
                      {c.label}
                    </button>
                  ))}
                </div>
                <CurvesEditor
                  points={grade[curveChannel]}
                  color={
                    curveChannel === 'curveR'
                      ? '#f87171'
                      : curveChannel === 'curveG'
                      ? '#4ade80'
                      : curveChannel === 'curveB'
                      ? '#60a5fa'
                      : '#c4b5fd'
                  }
                  onChange={(next) => setGrade((g) => ({ ...g, [curveChannel]: next }))}
                  onReset={() => setGrade((g) => ({ ...g, [curveChannel]: IDENTITY_CURVE.map((p) => ({ ...p })) }))}
                />
                <p className="text-[11px] text-[#717994]">
                  Drag control points to shape shadows, midtones, and highlights per RGB channel.
                </p>
              </div>
            )}

            {rightTab === 'wheels' && (
              <div className="space-y-4">
                {([
                  { title: 'Lift (Shadows)', keys: ['liftR', 'liftG', 'liftB'] as const },
                  { title: 'Gamma (Midtones)', keys: ['gammaR', 'gammaG', 'gammaB'] as const },
                  { title: 'Gain (Highlights)', keys: ['gainR', 'gainG', 'gainB'] as const },
                ]).map((group) => (
                  <div key={group.title} className="space-y-2 rounded-xl border border-white/[0.06] bg-[#0B0D16] p-3">
                    <p className="text-xs font-medium text-white">{group.title}</p>
                    {(['R', 'G', 'B'] as const).map((ch, idx) => {
                      const k = group.keys[idx];
                      return (
                        <label key={k} className="block space-y-0.5">
                          <div className="flex justify-between text-[11px]">
                            <span className={ch === 'R' ? 'text-rose-300' : ch === 'G' ? 'text-emerald-300' : 'text-sky-300'}>
                              {ch === 'R' ? 'Red' : ch === 'G' ? 'Green' : 'Blue'}
                            </span>
                            <span className="font-mono tabular-nums text-[#717994]">{grade[k]}</span>
                          </div>
                          <input
                            type="range"
                            min={-50}
                            max={50}
                            value={grade[k]}
                            onChange={(e) => setGrade((g) => ({ ...g, [k]: Number(e.target.value) }))}
                            className="w-full accent-violet-500"
                          />
                        </label>
                      );
                    })}
                  </div>
                ))}
              </div>
            )}

            {rightTab === 'layers' && (
              <div className="space-y-2.5">
                {layers.length === 0 ? (
                  <p className="py-8 text-center text-xs text-[#717994]">No layers yet.</p>
                ) : (
                  [...layers].reverse().map((layer) => {
                    const selected = activeLayer?.id === layer.id;
                    return (
                      <div
                        key={layer.id}
                        onClick={() => setActiveLayerId(layer.id)}
                        className={`cursor-pointer rounded-xl border p-3 transition ${
                          selected ? 'border-violet-400/50 bg-violet-500/10' : 'border-white/[0.07] bg-[#0B0D16]'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="truncate text-xs font-medium text-white">{layer.name}</span>
                          <div className="flex items-center gap-1">
                            <button type="button" onClick={(e) => { e.stopPropagation(); moveLayer(layer.id, 1); }} className="p-1 text-[#717994] hover:text-white">
                              <MoveUp className="h-3 w-3" />
                            </button>
                            <button type="button" onClick={(e) => { e.stopPropagation(); moveLayer(layer.id, -1); }} className="p-1 text-[#717994] hover:text-white">
                              <MoveDown className="h-3 w-3" />
                            </button>
                            <button type="button" onClick={(e) => { e.stopPropagation(); updateLayer(layer.id, { visible: !layer.visible }); }} className="p-1 text-[#717994] hover:text-white">
                              {layer.visible ? <Eye className="h-3 w-3" /> : <EyeOff className="h-3 w-3" />}
                            </button>
                            <button type="button" onClick={(e) => { e.stopPropagation(); setLayers((p) => p.filter((x) => x.id !== layer.id)); }} className="p-1 text-[#717994] hover:text-rose-400">
                              <Trash2 className="h-3 w-3" />
                            </button>
                          </div>
                        </div>

                        {selected && (
                          <div className="mt-2.5 space-y-2 border-t border-white/[0.06] pt-2">
                            {layer.type === 'text' && (
                              <div className="flex gap-2">
                                <input
                                  value={layer.text || ''}
                                  onChange={(e) => updateLayer(layer.id, { text: e.target.value })}
                                  className="flex-1 rounded border border-white/10 bg-[#11131E] px-2 py-1 text-xs text-white"
                                />
                                <input
                                  type="color"
                                  value={layer.color || '#ffffff'}
                                  onChange={(e) => updateLayer(layer.id, { color: e.target.value })}
                                  className="h-7 w-8 rounded bg-transparent"
                                />
                              </div>
                            )}
                            <div className="grid grid-cols-2 gap-2">
                              <label className="text-[11px] text-[#A1A8C0]">
                                Opacity {Math.round(layer.opacity * 100)}%
                                <input
                                  type="range"
                                  min={0}
                                  max={100}
                                  value={Math.round(layer.opacity * 100)}
                                  onChange={(e) => updateLayer(layer.id, { opacity: Number(e.target.value) / 100 })}
                                  className="mt-1 w-full accent-violet-500"
                                />
                              </label>
                              <label className="text-[11px] text-[#A1A8C0]">
                                Scale {Math.round(layer.scale * 100)}%
                                <input
                                  type="range"
                                  min={20}
                                  max={250}
                                  value={Math.round(layer.scale * 100)}
                                  onChange={(e) => updateLayer(layer.id, { scale: Number(e.target.value) / 100 })}
                                  className="mt-1 w-full accent-violet-500"
                                />
                              </label>
                            </div>
                            <select
                              value={layer.blendMode}
                              onChange={(e) => updateLayer(layer.id, { blendMode: e.target.value as GlobalCompositeOperation })}
                              className="w-full rounded border border-white/10 bg-[#11131E] px-2 py-1 text-xs text-white"
                            >
                              {BLEND_MODES.map((m) => (
                                <option key={m} value={m}>
                                  Blend: {m === 'source-over' ? 'Normal' : m}
                                </option>
                              ))}
                            </select>
                          </div>
                        )}
                      </div>
                    );
                  })
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
