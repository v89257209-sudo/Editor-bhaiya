import React, { useMemo, useRef, useState } from 'react';
import {
  Circle,
  Copy,
  Download,
  MoveDown,
  MoveUp,
  Plus,
  Square,
  Star,
  Trash2,
  Type,
  Upload,
} from 'lucide-react';
import { PDFDocument } from 'pdf-lib';
import { triggerBlobDownload } from '../../lib/mediaCapabilities';

type ElementKind = 'text' | 'rect' | 'circle' | 'star' | 'image';
type TextEffect = 'none' | 'neon' | 'gradient' | '3d' | 'curved';

interface DesignElement {
  id: string;
  kind: ElementKind;
  x: number;
  y: number;
  w: number;
  h: number;
  fill: string;
  accent?: string;
  stroke?: string;
  strokeWidth?: number;
  opacity: number;
  rotation: number;
  radius?: number;
  text?: string;
  fontSize?: number;
  fontFamily?: string;
  fontWeight?: number;
  letterSpacing?: number;
  effect?: TextEffect;
  curveAmount?: number;
  src?: string;
}

interface DesignTemplate {
  id: string;
  label: string;
  category: string;
  w: number;
  h: number;
  bg: string;
  elements: DesignElement[];
}

const FONT_CHOICES = [
  { label: 'Outfit Display', value: '"Outfit", system-ui, sans-serif' },
  { label: 'Plus Jakarta Sans', value: '"Plus Jakarta Sans", system-ui, sans-serif' },
  { label: 'JetBrains Mono', value: '"JetBrains Mono", ui-monospace, monospace' },
  { label: 'Editorial Serif', value: 'Georgia, "Times New Roman", serif' },
  { label: 'Impact Poster', value: 'Impact, "Arial Black", sans-serif' },
];

const TEMPLATES: DesignTemplate[] = [
  {
    id: 'logo',
    label: 'Logo Mark',
    category: 'Branding',
    w: 800,
    h: 800,
    bg: '#09090F',
    elements: [
      { id: 'l1', kind: 'circle', x: 260, y: 180, w: 280, h: 280, fill: '#7c3aed', accent: '#38bdf8', opacity: 0.95, rotation: 0 },
      { id: 'l2', kind: 'star', x: 320, y: 240, w: 160, h: 160, fill: '#ffffff', opacity: 1, rotation: 0 },
      { id: 'l3', kind: 'text', x: 160, y: 500, w: 480, h: 90, fill: '#f8fafc', accent: '#38bdf8', text: 'AURA LABS', fontSize: 68, fontFamily: FONT_CHOICES[0].value, fontWeight: 700, letterSpacing: 6, effect: 'gradient', opacity: 1, rotation: 0 },
    ],
  },
  {
    id: 'poster',
    label: 'Event Poster',
    category: 'Print',
    w: 750,
    h: 1050,
    bg: '#0D0E18',
    elements: [
      { id: 'p1', kind: 'rect', x: 48, y: 48, w: 654, h: 954, fill: 'transparent', stroke: '#818cf8', strokeWidth: 3, opacity: 0.6, rotation: 0, radius: 18 },
      { id: 'p2', kind: 'circle', x: 175, y: 190, w: 400, h: 400, fill: '#4f46e5', opacity: 0.35, rotation: 0 },
      { id: 'p3', kind: 'text', x: 75, y: 310, w: 600, h: 160, fill: '#f8fafc', accent: '#38bdf8', text: 'FUTURE SOUND', fontSize: 82, fontFamily: FONT_CHOICES[4].value, fontWeight: 700, letterSpacing: 4, effect: '3d', opacity: 1, rotation: 0 },
      { id: 'p4', kind: 'text', x: 95, y: 530, w: 560, h: 70, fill: '#c4b5fd', text: 'OCT 24 · STUDIO ONE', fontSize: 30, fontFamily: FONT_CHOICES[2].value, fontWeight: 500, letterSpacing: 4, effect: 'none', opacity: 1, rotation: 0 },
    ],
  },
  {
    id: 'thumbnail',
    label: 'YouTube Thumbnail',
    category: 'Social',
    w: 1280,
    h: 720,
    bg: '#090B14',
    elements: [
      { id: 't1', kind: 'rect', x: 56, y: 130, w: 680, h: 460, fill: '#171929', stroke: '#7c3aed', strokeWidth: 4, opacity: 0.9, rotation: -2, radius: 24 },
      { id: 't2', kind: 'text', x: 96, y: 200, w: 600, h: 180, fill: '#38bdf8', accent: '#a855f7', text: 'BUILD ANYTHING', fontSize: 86, fontFamily: FONT_CHOICES[4].value, fontWeight: 700, letterSpacing: 2, effect: 'neon', opacity: 1, rotation: 0 },
      { id: 't3', kind: 'text', x: 96, y: 400, w: 560, h: 80, fill: '#f4f5fa', text: 'Complete Creator Workflow', fontSize: 40, fontFamily: FONT_CHOICES[0].value, fontWeight: 600, letterSpacing: 1, effect: 'none', opacity: 0.95, rotation: 0 },
    ],
  },
  {
    id: 'business-card',
    label: 'Business Card',
    category: 'Print',
    w: 1050,
    h: 600,
    bg: '#10121E',
    elements: [
      { id: 'b1', kind: 'rect', x: 0, y: 0, w: 18, h: 600, fill: '#7c3aed', opacity: 1, rotation: 0, radius: 0 },
      { id: 'b2', kind: 'text', x: 84, y: 190, w: 700, h: 80, fill: '#ffffff', text: 'ALEX MERCER', fontSize: 56, fontFamily: FONT_CHOICES[0].value, fontWeight: 700, letterSpacing: 4, effect: 'none', opacity: 1, rotation: 0 },
      { id: 'b3', kind: 'text', x: 84, y: 280, w: 700, h: 50, fill: '#93c5fd', text: 'Creative Director · VISION AI STUDIO', fontSize: 26, fontFamily: FONT_CHOICES[1].value, fontWeight: 500, letterSpacing: 1, effect: 'none', opacity: 1, rotation: 0 },
      { id: 'b4', kind: 'text', x: 84, y: 450, w: 700, h: 40, fill: '#a1a8c0', text: 'hello@visionstudio.app', fontSize: 24, fontFamily: FONT_CHOICES[2].value, fontWeight: 400, letterSpacing: 1, effect: 'none', opacity: 1, rotation: 0 },
    ],
  },
  {
    id: 'social',
    label: 'Social Post',
    category: 'Social',
    w: 1080,
    h: 1080,
    bg: '#0C0E18',
    elements: [
      { id: 's1', kind: 'circle', x: 140, y: 140, w: 800, h: 800, fill: '#6366f1', opacity: 0.25, rotation: 0 },
      { id: 's2', kind: 'text', x: 120, y: 380, w: 840, h: 160, fill: '#f8fafc', accent: '#38bdf8', text: 'ONE STUDIO.', fontSize: 104, fontFamily: FONT_CHOICES[0].value, fontWeight: 700, letterSpacing: 2, effect: 'gradient', opacity: 1, rotation: 0 },
      { id: 's3', kind: 'text', x: 140, y: 560, w: 800, h: 100, fill: '#cbd5e1', text: 'INFINITE CREATIVITY.', fontSize: 52, fontFamily: FONT_CHOICES[1].value, fontWeight: 600, letterSpacing: 5, effect: 'curved', curveAmount: 65, opacity: 1, rotation: 0 },
    ],
  },
  {
    id: 'banner',
    label: 'Web Banner',
    category: 'Marketing',
    w: 1440,
    h: 480,
    bg: '#0B0D18',
    elements: [
      { id: 'bn1', kind: 'rect', x: 40, y: 40, w: 1360, h: 400, fill: '#14172A', stroke: '#4f46e5', strokeWidth: 2, opacity: 0.9, rotation: 0, radius: 24 },
      { id: 'bn2', kind: 'text', x: 100, y: 150, w: 1000, h: 120, fill: '#ffffff', accent: '#38bdf8', text: 'LAUNCH YOUR NEXT MASTERPIECE', fontSize: 64, fontFamily: FONT_CHOICES[0].value, fontWeight: 700, letterSpacing: 2, effect: 'gradient', opacity: 1, rotation: 0 },
      { id: 'bn3', kind: 'text', x: 100, y: 270, w: 800, h: 60, fill: '#a1a8c0', text: 'Video · Photo · 3D · Animation · Audio · Print', fontSize: 30, fontFamily: FONT_CHOICES[1].value, fontWeight: 400, letterSpacing: 2, effect: 'none', opacity: 1, rotation: 0 },
    ],
  },
  {
    id: 'flyer',
    label: 'Flyer',
    category: 'Print',
    w: 850,
    h: 1100,
    bg: '#0F1020',
    elements: [
      { id: 'f1', kind: 'rect', x: 0, y: 0, w: 850, h: 260, fill: '#7c3aed', opacity: 0.85, rotation: 0, radius: 0 },
      { id: 'f2', kind: 'text', x: 70, y: 80, w: 710, h: 110, fill: '#ffffff', text: 'CREATIVE SUMMIT', fontSize: 68, fontFamily: FONT_CHOICES[0].value, fontWeight: 700, letterSpacing: 3, effect: '3d', opacity: 1, rotation: 0 },
      { id: 'f3', kind: 'text', x: 70, y: 380, w: 710, h: 90, fill: '#e2e8f0', text: 'Design, Film & Sound Workshops', fontSize: 38, fontFamily: FONT_CHOICES[3].value, fontWeight: 600, letterSpacing: 1, effect: 'none', opacity: 1, rotation: 0 },
    ],
  },
  {
    id: 'invitation',
    label: 'Invitation Card',
    category: 'Print',
    w: 800,
    h: 1000,
    bg: '#10121C',
    elements: [
      { id: 'i1', kind: 'rect', x: 50, y: 50, w: 700, h: 900, fill: 'transparent', stroke: '#c4b5fd', strokeWidth: 3, opacity: 0.75, rotation: 0, radius: 12 },
      { id: 'i2', kind: 'text', x: 100, y: 300, w: 600, h: 90, fill: '#f8fafc', text: 'You Are Invited', fontSize: 64, fontFamily: FONT_CHOICES[3].value, fontWeight: 700, letterSpacing: 2, effect: 'none', opacity: 1, rotation: 0 },
      { id: 'i3', kind: 'text', x: 100, y: 450, w: 600, h: 60, fill: '#94a3b8', text: 'Evening Premiere · 7:00 PM', fontSize: 28, fontFamily: FONT_CHOICES[1].value, fontWeight: 400, letterSpacing: 2, effect: 'none', opacity: 1, rotation: 0 },
    ],
  },
  {
    id: 'brochure',
    label: 'Brochure Panel',
    category: 'Print',
    w: 1100,
    h: 850,
    bg: '#0E101A',
    elements: [
      { id: 'br1', kind: 'rect', x: 0, y: 0, w: 366, h: 850, fill: '#16192B', opacity: 1, rotation: 0, radius: 0 },
      { id: 'br2', kind: 'rect', x: 366, y: 0, w: 366, h: 850, fill: '#111321', opacity: 1, rotation: 0, radius: 0 },
      { id: 'br3', kind: 'text', x: 40, y: 120, w: 286, h: 100, fill: '#c4b5fd', text: '01. Vision', fontSize: 44, fontFamily: FONT_CHOICES[0].value, fontWeight: 700, effect: 'none', opacity: 1, rotation: 0 },
      { id: 'br4', kind: 'text', x: 406, y: 120, w: 286, h: 100, fill: '#38bdf8', text: '02. Craft', fontSize: 44, fontFamily: FONT_CHOICES[0].value, fontWeight: 700, effect: 'none', opacity: 1, rotation: 0 },
      { id: 'br5', kind: 'text', x: 772, y: 120, w: 286, h: 100, fill: '#f8fafc', text: '03. Share', fontSize: 44, fontFamily: FONT_CHOICES[0].value, fontWeight: 700, effect: 'none', opacity: 1, rotation: 0 },
    ],
  },
  {
    id: 'magazine',
    label: 'Magazine Cover',
    category: 'Editorial',
    w: 850,
    h: 1120,
    bg: '#09090F',
    elements: [
      { id: 'm1', kind: 'text', x: 50, y: 50, w: 750, h: 160, fill: '#f8fafc', text: 'ATELIER', fontSize: 138, fontFamily: FONT_CHOICES[3].value, fontWeight: 700, letterSpacing: 14, effect: 'none', opacity: 1, rotation: 0 },
      { id: 'm2', kind: 'circle', x: 175, y: 310, w: 500, h: 500, fill: '#2563eb', opacity: 0.45, rotation: 0 },
      { id: 'm3', kind: 'text', x: 70, y: 840, w: 710, h: 100, fill: '#c4b5fd', text: 'The Modern Digital Creator', fontSize: 46, fontFamily: FONT_CHOICES[0].value, fontWeight: 600, effect: 'none', opacity: 1, rotation: 0 },
    ],
  },
];

function starPath(w: number, h: number): string {
  const cx = w / 2;
  const cy = h / 2;
  const outer = Math.min(w, h) * 0.48;
  const inner = outer * 0.45;
  const pts: string[] = [];
  for (let i = 0; i < 10; i++) {
    const r = i % 2 === 0 ? outer : inner;
    const a = (Math.PI / 5) * i - Math.PI / 2;
    pts.push(`${cx + Math.cos(a) * r},${cy + Math.sin(a) * r}`);
  }
  return `M${pts.join('L')}Z`;
}

export function GraphicDesignStudio() {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const imgInputRef = useRef<HTMLInputElement | null>(null);
  const dragRef = useRef<{ id: string; startX: number; startY: number; origX: number; origY: number } | null>(null);

  const [tplId, setTplId] = useState(TEMPLATES[0].id);
  const [artW, setArtW] = useState(TEMPLATES[0].w);
  const [artH, setArtH] = useState(TEMPLATES[0].h);
  const [bgColor, setBgColor] = useState(TEMPLATES[0].bg);
  const [transparentBg, setTransparentBg] = useState(false);
  const [elements, setElements] = useState<DesignElement[]>(TEMPLATES[0].elements.map((e) => ({ ...e })));
  const [selectedId, setSelectedId] = useState<string | null>(TEMPLATES[0].elements[2].id);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [exportFmt, setExportFmt] = useState<'svg' | 'png' | 'jpeg' | 'webp' | 'pdf'>('png');

  const selected = useMemo(() => elements.find((e) => e.id === selectedId) || null, [elements, selectedId]);

  const loadTemplate = (t: DesignTemplate) => {
    setTplId(t.id);
    setArtW(t.w);
    setArtH(t.h);
    setBgColor(t.bg);
    setElements(t.elements.map((e) => ({ ...e })));
    setSelectedId(t.elements[0]?.id || null);
    setStatusMsg(`Loaded ${t.label} template (${t.w}×${t.h}).`);
  };

  const addElement = (kind: ElementKind) => {
    const id = `${kind}-${Date.now()}`;
    const el: DesignElement = {
      id,
      kind,
      x: Math.round(artW * 0.3),
      y: Math.round(artH * 0.35),
      w: kind === 'text' ? 420 : 180,
      h: kind === 'text' ? 90 : 180,
      fill: kind === 'text' ? '#f8fafc' : '#7c3aed',
      accent: '#38bdf8',
      opacity: 1,
      rotation: 0,
      radius: kind === 'rect' ? 16 : 0,
      text: kind === 'text' ? 'New Headline' : undefined,
      fontSize: 56,
      fontFamily: FONT_CHOICES[0].value,
      fontWeight: 700,
      letterSpacing: 1,
      effect: 'none',
      curveAmount: 60,
    };
    setElements((prev) => [...prev, el]);
    setSelectedId(id);
  };

  const handleImageUpload = (files: FileList | null) => {
    const f = files?.[0];
    if (!f || !f.type.startsWith('image/')) return;
    const reader = new FileReader();
    reader.onload = () => {
      const id = `img-${Date.now()}`;
      setElements((prev) => [
        ...prev,
        {
          id,
          kind: 'image',
          x: Math.round(artW * 0.25),
          y: Math.round(artH * 0.25),
          w: Math.round(artW * 0.5),
          h: Math.round(artH * 0.5),
          fill: 'transparent',
          opacity: 1,
          rotation: 0,
          src: String(reader.result),
        },
      ]);
      setSelectedId(id);
    };
    reader.readAsDataURL(f);
    if (imgInputRef.current) imgInputRef.current.value = '';
  };

  const updateEl = (id: string, patch: Partial<DesignElement>) => {
    setElements((prev) => prev.map((e) => (e.id === id ? { ...e, ...patch } : e)));
  };

  const moveOrder = (id: string, dir: -1 | 1) => {
    setElements((prev) => {
      const idx = prev.findIndex((e) => e.id === id);
      const nextIdx = idx + dir;
      if (idx < 0 || nextIdx < 0 || nextIdx >= prev.length) return prev;
      const copy = [...prev];
      [copy[idx], copy[nextIdx]] = [copy[nextIdx], copy[idx]];
      return copy;
    });
  };

  const handlePointerDownEl = (e: React.PointerEvent, el: DesignElement) => {
    e.stopPropagation();
    setSelectedId(el.id);
    const svg = svgRef.current;
    if (!svg) return;
    const rect = svg.getBoundingClientRect();
    const scaleX = artW / Math.max(1, rect.width);
    const scaleY = artH / Math.max(1, rect.height);
    dragRef.current = {
      id: el.id,
      startX: e.clientX * scaleX,
      startY: e.clientY * scaleY,
      origX: el.x,
      origY: el.y,
    };
    (e.currentTarget as Element).setPointerCapture?.(e.pointerId);
  };

  const handlePointerMoveSvg = (e: React.PointerEvent) => {
    const drag = dragRef.current;
    const svg = svgRef.current;
    if (!drag || !svg) return;
    const rect = svg.getBoundingClientRect();
    const scaleX = artW / Math.max(1, rect.width);
    const scaleY = artH / Math.max(1, rect.height);
    const nx = drag.origX + (e.clientX * scaleX - drag.startX);
    const ny = drag.origY + (e.clientY * scaleY - drag.startY);
    updateEl(drag.id, { x: Math.round(nx), y: Math.round(ny) });
  };

  const serializeSvg = () => {
    const svg = svgRef.current;
    if (!svg) return '';
    const clone = svg.cloneNode(true) as SVGSVGElement;
    // Strip selection outline from exported file
    clone.querySelectorAll('[data-selection-ui="true"]').forEach((n) => n.remove());
    clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
    return new XMLSerializer().serializeToString(clone);
  };

  const handleExport = async () => {
    const svgString = serializeSvg();
    if (!svgString) return;
    if (exportFmt === 'svg') {
      triggerBlobDownload(new Blob([svgString], { type: 'image/svg+xml;charset=utf-8' }), `vision-design-${tplId}.svg`);
      setStatusMsg('Exported vector SVG (watermark-free).');
      return;
    }

    const svgBlob = new Blob([svgString], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(svgBlob);
    try {
      const img = await new Promise<HTMLImageElement>((resolve, reject) => {
        const el = new Image();
        el.onload = () => resolve(el);
        el.onerror = reject;
        el.src = url;
      });
      const canvas = document.createElement('canvas');
      canvas.width = artW;
      canvas.height = artH;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      if (!transparentBg || exportFmt === 'jpeg') {
        ctx.fillStyle = bgColor;
        ctx.fillRect(0, 0, artW, artH);
      }
      ctx.drawImage(img, 0, 0, artW, artH);

      if (exportFmt === 'pdf') {
        const pdf = await PDFDocument.create();
        const embedded = await pdf.embedPng(canvas.toDataURL('image/png'));
        const page = pdf.addPage([artW, artH]);
        page.drawImage(embedded, { x: 0, y: 0, width: artW, height: artH });
        const bytes = await pdf.save();
        triggerBlobDownload(new Blob([new Uint8Array(bytes)], { type: 'application/pdf' }), `vision-design-${tplId}.pdf`);
        setStatusMsg('Exported PDF (watermark-free).');
      } else {
        const mime = `image/${exportFmt}`;
        const blob = await new Promise<Blob | null>((res) => canvas.toBlob(res, mime, exportFmt === 'png' ? undefined : 0.94));
        if (blob) {
          triggerBlobDownload(blob, `vision-design-${tplId}.${exportFmt === 'jpeg' ? 'jpg' : exportFmt}`);
          setStatusMsg(`Exported ${exportFmt.toUpperCase()} (watermark-free).`);
        }
      }
    } finally {
      URL.revokeObjectURL(url);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-xl font-bold text-white">Graphic Design & Typography Studio</h2>
          <p className="text-xs text-[#A1A8C0]">
            Vector SVG artboards · 10 templates · Neon, gradient, 3D & curved arc text · Export SVG, PNG, JPG, WEBP & PDF
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={exportFmt}
            onChange={(e) => setExportFmt(e.target.value as typeof exportFmt)}
            className="rounded-lg border border-white/10 bg-[#11131E] px-2.5 py-2 text-xs text-white outline-none"
          >
            <option value="png">PNG</option>
            <option value="svg">SVG (Vector)</option>
            <option value="jpeg">JPG</option>
            <option value="webp">WEBP</option>
            <option value="pdf">PDF</option>
          </select>
          <button
            type="button"
            onClick={() => void handleExport()}
            className="vision-gradient-btn inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-semibold text-white whitespace-nowrap"
          >
            <Download className="h-3.5 w-3.5" />
            Export {exportFmt.toUpperCase()}
          </button>
        </div>
      </div>

      {/* Templates Strip */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1 vision-subtle-scroll">
        {TEMPLATES.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => loadTemplate(t)}
            className={`rounded-lg border px-3 py-1.5 text-xs whitespace-nowrap shrink-0 transition ${
              tplId === t.id
                ? 'border-violet-400/50 bg-violet-500/15 font-medium text-white'
                : 'border-white/10 bg-[#11131E] text-[#A1A8C0] hover:text-white'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Add Elements Toolbar */}
      <div className="flex flex-wrap items-center gap-2 rounded-xl border border-white/[0.08] bg-[#11131E] p-2.5">
        <input ref={imgInputRef} type="file" accept="image/*" className="hidden" onChange={(e) => handleImageUpload(e.target.files)} />
        <button type="button" onClick={() => addElement('text')} className="inline-flex items-center gap-1.5 rounded-lg bg-white/[0.05] px-3 py-1.5 text-xs text-white hover:bg-white/10">
          <Type className="h-3.5 w-3.5 text-violet-300" />
          Text
        </button>
        <button type="button" onClick={() => addElement('rect')} className="inline-flex items-center gap-1.5 rounded-lg bg-white/[0.05] px-3 py-1.5 text-xs text-white hover:bg-white/10">
          <Square className="h-3.5 w-3.5 text-sky-300" />
          Rectangle
        </button>
        <button type="button" onClick={() => addElement('circle')} className="inline-flex items-center gap-1.5 rounded-lg bg-white/[0.05] px-3 py-1.5 text-xs text-white hover:bg-white/10">
          <Circle className="h-3.5 w-3.5 text-indigo-300" />
          Circle
        </button>
        <button type="button" onClick={() => addElement('star')} className="inline-flex items-center gap-1.5 rounded-lg bg-white/[0.05] px-3 py-1.5 text-xs text-white hover:bg-white/10">
          <Star className="h-3.5 w-3.5 text-amber-300" />
          Star
        </button>
        <button type="button" onClick={() => imgInputRef.current?.click()} className="inline-flex items-center gap-1.5 rounded-lg bg-white/[0.05] px-3 py-1.5 text-xs text-white hover:bg-white/10">
          <Upload className="h-3.5 w-3.5 text-emerald-300" />
          Image
        </button>
        <div className="ml-auto flex items-center gap-3 text-xs text-[#A1A8C0]">
          <label className="flex items-center gap-1.5">
            BG
            <input type="color" value={bgColor} onChange={(e) => setBgColor(e.target.value)} className="h-6 w-7 rounded bg-transparent" />
          </label>
          <label className="flex items-center gap-1.5">
            <input type="checkbox" checked={transparentBg} onChange={(e) => setTransparentBg(e.target.checked)} className="accent-violet-500" />
            Transparent
          </label>
        </div>
      </div>

      {statusMsg && <p className="text-xs text-[#A1A8C0]">{statusMsg}</p>}

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
        {/* Vector Artboard */}
        <div className="flex items-center justify-center rounded-2xl border border-white/[0.08] bg-[#0B0D16] p-4 xl:col-span-8">
          <svg
            ref={svgRef}
            viewBox={`0 0 ${artW} ${artH}`}
            className="max-h-[65vh] w-full touch-none rounded-lg shadow-2xl"
            style={{
              maxWidth: artW > artH ? '100%' : '520px',
              backgroundImage: transparentBg
                ? 'radial-gradient(#262b40 1px, transparent 1px)'
                : undefined,
              backgroundSize: transparentBg ? '16px 16px' : undefined,
            }}
            onPointerMove={handlePointerMoveSvg}
            onPointerUp={() => {
              dragRef.current = null;
            }}
            onPointerDown={() => setSelectedId(null)}
          >
            <defs>
              <filter id="visionNeonGlow" x="-40%" y="-40%" width="180%" height="180%">
                <feGaussianBlur stdDeviation="8" result="blur" />
                <feMerge>
                  <feMergeNode in="blur" />
                  <feMergeNode in="SourceGraphic" />
                </feMerge>
              </filter>
              {elements.map((el) =>
                el.kind === 'text' && el.effect === 'gradient' ? (
                  <linearGradient key={`g-${el.id}`} id={`grad-${el.id}`} x1="0%" y1="0%" x2="100%" y2="100%">
                    <stop offset="0%" stopColor={el.fill} />
                    <stop offset="100%" stopColor={el.accent || '#38bdf8'} />
                  </linearGradient>
                ) : el.kind === 'text' && el.effect === 'curved' ? (
                  <path
                    key={`p-${el.id}`}
                    id={`curve-${el.id}`}
                    d={`M 0 ${el.h / 2} Q ${el.w / 2} ${el.h / 2 - (el.curveAmount ?? 60)} ${el.w} ${el.h / 2}`}
                  />
                ) : null
              )}
            </defs>

            {!transparentBg && <rect width={artW} height={artH} fill={bgColor} />}

            {elements.map((el) => {
              const cx = el.x + el.w / 2;
              const cy = el.y + el.h / 2;
              const transform = `rotate(${el.rotation} ${cx} ${cy})`;
              const isSel = el.id === selectedId;

              return (
                <g
                  key={el.id}
                  transform={transform}
                  opacity={el.opacity}
                  className="cursor-move"
                  onPointerDown={(e) => handlePointerDownEl(e, el)}
                >
                  {el.kind === 'rect' && (
                    <rect
                      x={el.x}
                      y={el.y}
                      width={el.w}
                      height={el.h}
                      rx={el.radius || 0}
                      fill={el.fill}
                      stroke={el.stroke}
                      strokeWidth={el.strokeWidth || 0}
                    />
                  )}
                  {el.kind === 'circle' && (
                    <ellipse
                      cx={cx}
                      cy={cy}
                      rx={el.w / 2}
                      ry={el.h / 2}
                      fill={el.fill}
                      stroke={el.stroke}
                      strokeWidth={el.strokeWidth || 0}
                    />
                  )}
                  {el.kind === 'star' && (
                    <path
                      d={starPath(el.w, el.h)}
                      transform={`translate(${el.x} ${el.y})`}
                      fill={el.fill}
                    />
                  )}
                  {el.kind === 'image' && el.src && (
                    <image href={el.src} x={el.x} y={el.y} width={el.w} height={el.h} preserveAspectRatio="xMidYMid meet" />
                  )}
                  {el.kind === 'text' && el.effect === 'curved' && (
                    <text
                      fill={el.fill}
                      fontSize={el.fontSize || 48}
                      fontFamily={el.fontFamily}
                      fontWeight={el.fontWeight || 700}
                      letterSpacing={el.letterSpacing || 0}
                      transform={`translate(${el.x} ${el.y})`}
                    >
                      <textPath href={`#curve-${el.id}`} startOffset="50%" textAnchor="middle">
                        {el.text}
                      </textPath>
                    </text>
                  )}
                  {el.kind === 'text' && el.effect !== 'curved' && (
                    <>
                      {el.effect === '3d' &&
                        [6, 4, 2].map((off) => (
                          <text
                            key={off}
                            x={cx + off}
                            y={cy + off}
                            textAnchor="middle"
                            dominantBaseline="central"
                            fill="#312e81"
                            fontSize={el.fontSize || 56}
                            fontFamily={el.fontFamily}
                            fontWeight={el.fontWeight || 700}
                            letterSpacing={el.letterSpacing || 0}
                          >
                            {el.text}
                          </text>
                        ))}
                      <text
                        x={cx}
                        y={cy}
                        textAnchor="middle"
                        dominantBaseline="central"
                        fill={el.effect === 'gradient' ? `url(#grad-${el.id})` : el.fill}
                        stroke={el.stroke}
                        strokeWidth={el.strokeWidth || 0}
                        filter={el.effect === 'neon' ? 'url(#visionNeonGlow)' : undefined}
                        fontSize={el.fontSize || 56}
                        fontFamily={el.fontFamily}
                        fontWeight={el.fontWeight || 700}
                        letterSpacing={el.letterSpacing || 0}
                      >
                        {el.text}
                      </text>
                    </>
                  )}

                  {isSel && (
                    <rect
                      data-selection-ui="true"
                      x={el.x - 4}
                      y={el.y - 4}
                      width={el.w + 8}
                      height={el.h + 8}
                      fill="none"
                      stroke="#38bdf8"
                      strokeWidth={2}
                      strokeDasharray="6 4"
                    />
                  )}
                </g>
              );
            })}
          </svg>
        </div>

        {/* Properties Inspector */}
        <div className="space-y-4 rounded-2xl border border-white/[0.08] bg-[#11131E] p-4 xl:col-span-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-white">Element Inspector</h3>
            {selected && (
              <div className="flex items-center gap-1">
                <button type="button" onClick={() => moveOrder(selected.id, 1)} className="rounded p-1 text-[#717994] hover:text-white">
                  <MoveUp className="h-3.5 w-3.5" />
                </button>
                <button type="button" onClick={() => moveOrder(selected.id, -1)} className="rounded p-1 text-[#717994] hover:text-white">
                  <MoveDown className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const copy = { ...selected, id: `${selected.kind}-${Date.now()}`, x: selected.x + 24, y: selected.y + 24 };
                    setElements((p) => [...p, copy]);
                    setSelectedId(copy.id);
                  }}
                  className="rounded p-1 text-[#717994] hover:text-white"
                >
                  <Copy className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setElements((p) => p.filter((x) => x.id !== selected.id));
                    setSelectedId(null);
                  }}
                  className="rounded p-1 text-[#717994] hover:text-rose-400"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            )}
          </div>

          {!selected ? (
            <p className="py-10 text-center text-xs text-[#717994]">Click any text, shape, or image on the artboard to edit its properties.</p>
          ) : (
            <div className="space-y-3 text-xs">
              {selected.kind === 'text' && (
                <>
                  <label className="block space-y-1">
                    <span className="text-[#A1A8C0]">Text Content</span>
                    <input
                      value={selected.text || ''}
                      onChange={(e) => updateEl(selected.id, { text: e.target.value })}
                      className="w-full rounded-lg border border-white/10 bg-[#0B0D16] px-3 py-2 text-white outline-none focus:border-violet-400"
                    />
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    <label className="space-y-1">
                      <span className="text-[#A1A8C0]">Font</span>
                      <select
                        value={selected.fontFamily}
                        onChange={(e) => updateEl(selected.id, { fontFamily: e.target.value })}
                        className="w-full rounded-lg border border-white/10 bg-[#0B0D16] px-2 py-2 text-white outline-none"
                      >
                        {FONT_CHOICES.map((f) => (
                          <option key={f.label} value={f.value}>{f.label}</option>
                        ))}
                      </select>
                    </label>
                    <label className="space-y-1">
                      <span className="text-[#A1A8C0]">Typography Effect</span>
                      <select
                        value={selected.effect || 'none'}
                        onChange={(e) => updateEl(selected.id, { effect: e.target.value as TextEffect })}
                        className="w-full rounded-lg border border-white/10 bg-[#0B0D16] px-2 py-2 text-white outline-none"
                      >
                        <option value="none">Clean</option>
                        <option value="neon">Neon Glow</option>
                        <option value="gradient">Gradient</option>
                        <option value="3d">3D Extrude</option>
                        <option value="curved">Curved Arc</option>
                      </select>
                    </label>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <label className="space-y-1">
                      <span className="text-[#A1A8C0]">Size ({selected.fontSize}px)</span>
                      <input
                        type="range"
                        min={16}
                        max={160}
                        value={selected.fontSize || 56}
                        onChange={(e) => updateEl(selected.id, { fontSize: Number(e.target.value) })}
                        className="w-full accent-violet-500"
                      />
                    </label>
                    <label className="space-y-1">
                      <span className="text-[#A1A8C0]">Spacing ({selected.letterSpacing || 0})</span>
                      <input
                        type="range"
                        min={-4}
                        max={24}
                        value={selected.letterSpacing || 0}
                        onChange={(e) => updateEl(selected.id, { letterSpacing: Number(e.target.value) })}
                        className="w-full accent-violet-500"
                      />
                    </label>
                  </div>
                  {selected.effect === 'curved' && (
                    <label className="block space-y-1">
                      <span className="text-[#A1A8C0]">Arc Bend ({selected.curveAmount ?? 60})</span>
                      <input
                        type="range"
                        min={-140}
                        max={140}
                        value={selected.curveAmount ?? 60}
                        onChange={(e) => updateEl(selected.id, { curveAmount: Number(e.target.value) })}
                        className="w-full accent-sky-400"
                      />
                    </label>
                  )}
                </>
              )}

              <div className="grid grid-cols-2 gap-2">
                <label className="flex items-center justify-between rounded-lg border border-white/10 bg-[#0B0D16] px-3 py-2 text-[#A1A8C0]">
                  Fill
                  <input type="color" value={selected.fill === 'transparent' ? '#000000' : selected.fill} onChange={(e) => updateEl(selected.id, { fill: e.target.value })} className="h-5 w-7 bg-transparent" />
                </label>
                {selected.effect === 'gradient' && (
                  <label className="flex items-center justify-between rounded-lg border border-white/10 bg-[#0B0D16] px-3 py-2 text-[#A1A8C0]">
                    End Color
                    <input type="color" value={selected.accent || '#38bdf8'} onChange={(e) => updateEl(selected.id, { accent: e.target.value })} className="h-5 w-7 bg-transparent" />
                  </label>
                )}
              </div>

              <div className="grid grid-cols-2 gap-2">
                <label className="space-y-1">
                  <span className="text-[#A1A8C0]">Width ({Math.round(selected.w)})</span>
                  <input type="range" min={30} max={artW} value={selected.w} onChange={(e) => updateEl(selected.id, { w: Number(e.target.value) })} className="w-full accent-violet-500" />
                </label>
                <label className="space-y-1">
                  <span className="text-[#A1A8C0]">Height ({Math.round(selected.h)})</span>
                  <input type="range" min={30} max={artH} value={selected.h} onChange={(e) => updateEl(selected.id, { h: Number(e.target.value) })} className="w-full accent-violet-500" />
                </label>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <label className="space-y-1">
                  <span className="text-[#A1A8C0]">Rotation ({selected.rotation}°)</span>
                  <input type="range" min={-180} max={180} value={selected.rotation} onChange={(e) => updateEl(selected.id, { rotation: Number(e.target.value) })} className="w-full accent-violet-500" />
                </label>
                <label className="space-y-1">
                  <span className="text-[#A1A8C0]">Opacity ({Math.round(selected.opacity * 100)}%)</span>
                  <input type="range" min={5} max={100} value={Math.round(selected.opacity * 100)} onChange={(e) => updateEl(selected.id, { opacity: Number(e.target.value) / 100 })} className="w-full accent-violet-500" />
                </label>
              </div>
            </div>
          )}

          {/* Layer quick-list */}
          <div className="border-t border-white/[0.07] pt-3">
            <p className="mb-2 text-[11px] font-medium text-[#717994]">Artboard Layers ({elements.length})</p>
            <div className="max-h-36 space-y-1 overflow-y-auto vision-subtle-scroll">
              {[...elements].reverse().map((el) => (
                <button
                  key={el.id}
                  type="button"
                  onClick={() => setSelectedId(el.id)}
                  className={`flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-left text-xs ${
                    selectedId === el.id ? 'bg-violet-500/20 text-white' : 'text-[#A1A8C0] hover:bg-white/[0.04]'
                  }`}
                >
                  <span className="truncate">{el.kind === 'text' ? el.text || 'Text' : el.kind}</span>
                  <span className="text-[10px] capitalize text-[#5B637E]">{el.kind}</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
