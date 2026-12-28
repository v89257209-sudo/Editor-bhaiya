import { useRef, useState } from 'react';
import { PDFDocument, rgb, StandardFonts } from 'pdf-lib';
import * as pdfjsLib from 'pdfjs-dist';
import pdfjsWorker from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import {
  Copy,
  Download,
  FileText,
  Image as ImageIcon,
  Layers,
  Plus,
  ScanLine,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import { applyDocumentScanFilter } from '../../lib/colorMath';
import { triggerBlobDownload } from '../../lib/mediaCapabilities';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfjsWorker;

type DocTab = 'slides' | 'img2pdf' | 'merge' | 'pdf2img' | 'scanner';

interface SlideItem {
  id: string;
  title: string;
  subtitle: string;
  bullets: string;
  accent: string;
}

const DEFAULT_SLIDES: SlideItem[] = [
  {
    id: 's1',
    title: 'VISION AI STUDIO',
    subtitle: 'One Studio. Infinite Creativity.',
    bullets: 'Multi-track Video & Color Grading\nVector Design, 3D & Animation\nAudio Production & Document Suite',
    accent: '#7c3aed',
  },
  {
    id: 's2',
    title: 'Creative Workflow',
    subtitle: 'Idea to final export in one place',
    bullets: 'Storyboard & script with live AI\nEdit, color grade, and mix locally\nExport watermark-free in open formats',
    accent: '#2563eb',
  },
];

function hexToRgb(hex: string) {
  const clean = hex.replace('#', '');
  const n = parseInt(clean.length === 6 ? clean : '7c3aed', 16);
  return rgb(((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255);
}

export function DocumentStudioWorkspace() {
  const [tab, setTab] = useState<DocTab>('slides');
  const [slides, setSlides] = useState<SlideItem[]>(DEFAULT_SLIDES);
  const [activeSlideIdx, setActiveSlideIdx] = useState(0);
  const [aiTopic, setAiTopic] = useState('');
  const [aiBusy, setAiBusy] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Img -> PDF
  const imgInputRef = useRef<HTMLInputElement | null>(null);
  const [pdfImages, setPdfImages] = useState<Array<{ name: string; dataUrl: string; type: string }>>([]);

  // Merge PDF
  const mergeInputRef = useRef<HTMLInputElement | null>(null);
  const [mergeFiles, setMergeFiles] = useState<File[]>([]);
  const [addPageNums, setAddPageNums] = useState(true);

  // PDF -> Img
  const pdfToImgRef = useRef<HTMLInputElement | null>(null);
  const [renderedPages, setRenderedPages] = useState<string[]>([]);

  // Document scanner
  const scanInputRef = useRef<HTMLInputElement | null>(null);
  const scanCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const [scanSrc, setScanSrc] = useState<string | null>(null);
  const [scanMode, setScanMode] = useState<'bw' | 'grayscale' | 'color'>('bw');
  const [scanStrength, setScanStrength] = useState(55);

  const activeSlide = slides[activeSlideIdx] || slides[0];

  const handleGenerateAiDeck = async () => {
    if (!aiTopic.trim()) return;
    setAiBusy(true);
    setErrorMsg(null);
    try {
      const res = await fetch('/api/ai/presentation', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt: aiTopic.trim(), slideCount: 5 }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Could not generate slides.');
      const next: SlideItem[] = (json.slides || []).map((s: { title?: string; subtitle?: string; bullets?: string[] }, idx: number) => ({
        id: `ai-${Date.now()}-${idx}`,
        title: String(s.title || `Slide ${idx + 1}`),
        subtitle: String(s.subtitle || ''),
        bullets: Array.isArray(s.bullets) ? s.bullets.join('\n') : '',
        accent: idx % 2 === 0 ? '#7c3aed' : '#2563eb',
      }));
      if (next.length > 0) {
        setSlides(next);
        setActiveSlideIdx(0);
        setStatusMsg(`Generated ${next.length}-slide deck via Gemini.`);
      }
    } catch (e) {
      setErrorMsg(e instanceof Error ? e.message : 'AI deck generation failed.');
    } finally {
      setAiBusy(false);
    }
  };

  const exportSlidesPdf = async () => {
    try {
      const doc = await PDFDocument.create();
      const fontBold = await doc.embedFont(StandardFonts.HelveticaBold);
      const fontReg = await doc.embedFont(StandardFonts.Helvetica);

      slides.forEach((s, idx) => {
        const page = doc.addPage([960, 540]);
        page.drawRectangle({ x: 0, y: 0, width: 960, height: 540, color: rgb(0.04, 0.045, 0.08) });
        page.drawRectangle({ x: 0, y: 528, width: 960, height: 12, color: hexToRgb(s.accent) });
        page.drawText(s.title.slice(0, 60), { x: 60, y: 420, size: 38, font: fontBold, color: rgb(0.96, 0.96, 0.99) });
        if (s.subtitle) {
          page.drawText(s.subtitle.slice(0, 90), { x: 60, y: 372, size: 19, font: fontReg, color: rgb(0.65, 0.72, 0.88) });
        }
        const lines = s.bullets.split('\n').map((l) => l.trim()).filter(Boolean);
        lines.slice(0, 8).forEach((line, li) => {
          page.drawText(`• ${line.slice(0, 96)}`, { x: 72, y: 310 - li * 34, size: 17, font: fontReg, color: rgb(0.88, 0.9, 0.95) });
        });
        page.drawText(`${idx + 1} / ${slides.length}`, { x: 880, y: 26, size: 11, font: fontReg, color: rgb(0.45, 0.5, 0.62) });
      });

      const bytes = await doc.save();
      triggerBlobDownload(new Blob([new Uint8Array(bytes)], { type: 'application/pdf' }), 'vision-presentation.pdf');
      setStatusMsg(`Exported ${slides.length}-page PDF deck (watermark-free).`);
    } catch {
      setErrorMsg('PDF slide export failed.');
    }
  };

  const handleAddPdfImages = (files: FileList | null) => {
    if (!files) return;
    Array.from(files).forEach((f) => {
      if (!f.type.startsWith('image/')) return;
      const r = new FileReader();
      r.onload = () => setPdfImages((p) => [...p, { name: f.name, dataUrl: String(r.result), type: f.type }]);
      r.readAsDataURL(f);
    });
    if (imgInputRef.current) imgInputRef.current.value = '';
  };

  const exportImagesToPdf = async () => {
    try {
      const doc = await PDFDocument.create();
      for (const item of pdfImages) {
        const bytes = await (await fetch(item.dataUrl)).arrayBuffer();
        const img = item.type.includes('png') ? await doc.embedPng(bytes) : await doc.embedJpg(bytes);
        const page = doc.addPage([img.width, img.height]);
        page.drawImage(img, { x: 0, y: 0, width: img.width, height: img.height });
      }
      const out = await doc.save();
      triggerBlobDownload(new Blob([new Uint8Array(out)], { type: 'application/pdf' }), 'vision-images.pdf');
      setStatusMsg(`Combined ${pdfImages.length} image(s) into PDF.`);
    } catch {
      setErrorMsg('Image-to-PDF failed (WEBP images should be converted to PNG/JPG first in Export Center).');
    }
  };

  const handleMergePdfs = async () => {
    if (mergeFiles.length < 1) return;
    setErrorMsg(null);
    try {
      const merged = await PDFDocument.create();
      for (const file of mergeFiles) {
        const buf = await file.arrayBuffer();
        const src = await PDFDocument.load(buf);
        const copied = await merged.copyPages(src, src.getPageIndices());
        copied.forEach((p) => merged.addPage(p));
      }
      if (addPageNums) {
        const font = await merged.embedFont(StandardFonts.Helvetica);
        const pages = merged.getPages();
        pages.forEach((p, idx) => {
          p.drawText(`${idx + 1} / ${pages.length}`, { x: p.getWidth() - 60, y: 18, size: 10, font, color: rgb(0.35, 0.35, 0.4) });
        });
      }
      const bytes = await merged.save();
      triggerBlobDownload(new Blob([new Uint8Array(bytes)], { type: 'application/pdf' }), 'vision-merged.pdf');
      setStatusMsg(`Merged ${mergeFiles.length} PDF file(s) successfully.`);
    } catch {
      setErrorMsg('Could not merge one of the PDFs. Check that files are valid and not password-protected.');
    }
  };

  const handlePdfToImages = async (files: FileList | null) => {
    const file = files?.[0];
    if (!file) return;
    setErrorMsg(null);
    setRenderedPages([]);
    try {
      const buf = await file.arrayBuffer();
      const pdf = await pdfjsLib.getDocument({ data: buf }).promise;
      const urls: string[] = [];
      const count = Math.min(pdf.numPages, 12);
      for (let i = 1; i <= count; i++) {
        const page = await pdf.getPage(i);
        const vp = page.getViewport({ scale: 1.5 });
        const canvas = document.createElement('canvas');
        canvas.width = vp.width;
        canvas.height = vp.height;
        const ctx = canvas.getContext('2d')!;
        await page.render({ canvasContext: ctx, viewport: vp, canvas }).promise;
        urls.push(canvas.toDataURL('image/png'));
      }
      setRenderedPages(urls);
      setStatusMsg(`Rendered ${urls.length} of ${pdf.numPages} PDF page(s) to PNG.`);
    } catch {
      setErrorMsg('Could not decode PDF pages. Ensure it is an unencrypted PDF.');
    }
    if (pdfToImgRef.current) pdfToImgRef.current.value = '';
  };

  const runScanRender = (src: string, mode: 'bw' | 'grayscale' | 'color', strength: number) => {
    const img = new Image();
    img.onload = () => {
      const c = scanCanvasRef.current;
      if (!c) return;
      const maxW = 1100;
      const scale = Math.min(1, maxW / img.naturalWidth);
      c.width = Math.round(img.naturalWidth * scale);
      c.height = Math.round(img.naturalHeight * scale);
      const ctx = c.getContext('2d', { willReadFrequently: true });
      if (!ctx) return;
      ctx.drawImage(img, 0, 0, c.width, c.height);
      applyDocumentScanFilter(ctx, c.width, c.height, mode, strength);
    };
    img.src = src;
  };

  const handleScanUpload = (files: FileList | null) => {
    const f = files?.[0];
    if (!f || !f.type.startsWith('image/')) return;
    const r = new FileReader();
    r.onload = () => {
      const src = String(r.result);
      setScanSrc(src);
      window.setTimeout(() => runScanRender(src, scanMode, scanStrength), 20);
    };
    r.readAsDataURL(f);
    if (scanInputRef.current) scanInputRef.current.value = '';
  };

  const exportScanPdf = async () => {
    const c = scanCanvasRef.current;
    if (!c) return;
    const doc = await PDFDocument.create();
    const img = await doc.embedPng(c.toDataURL('image/png'));
    const page = doc.addPage([img.width, img.height]);
    page.drawImage(img, { x: 0, y: 0, width: img.width, height: img.height });
    const bytes = await doc.save();
    triggerBlobDownload(new Blob([new Uint8Array(bytes)], { type: 'application/pdf' }), 'vision-scanned-doc.pdf');
    setStatusMsg('Exported enhanced scan as PDF.');
  };

  return (
    <div className="space-y-4">
      <div>
        <h2 className="font-display text-xl font-bold text-white">Document, Presentation & PDF Designer</h2>
        <p className="text-xs text-[#A1A8C0]">
          Slide decks with live AI · Multi-page PDF export · Image-to-PDF · PDF Merge · PDF-to-Image · Document Scanner
        </p>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-2 rounded-xl border border-white/[0.08] bg-[#11131E] p-2">
        {([
          { id: 'slides' as const, label: 'Presentation Designer', icon: Layers },
          { id: 'img2pdf' as const, label: 'Image to PDF', icon: ImageIcon },
          { id: 'merge' as const, label: 'Merge & Number PDF', icon: FileText },
          { id: 'pdf2img' as const, label: 'PDF to Image', icon: Download },
          { id: 'scanner' as const, label: 'Document Scanner', icon: ScanLine },
        ]).map((t) => {
          const Icon = t.icon;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-medium whitespace-nowrap ${
                tab === t.id ? 'bg-violet-600 text-white' : 'text-[#A1A8C0] hover:text-white'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              {t.label}
            </button>
          );
        })}
      </div>

      {errorMsg && <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-2.5 text-xs text-rose-100">{errorMsg}</div>}
      {statusMsg && !errorMsg && <p className="text-xs text-sky-300">{statusMsg}</p>}

      {tab === 'slides' && (
        <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
          <div className="space-y-3 rounded-2xl border border-white/[0.08] bg-[#11131E] p-4 xl:col-span-4">
            <div className="flex gap-2">
              <input
                value={aiTopic}
                onChange={(e) => setAiTopic(e.target.value)}
                placeholder="AI deck topic..."
                className="flex-1 rounded-lg border border-white/10 bg-[#0B0D16] px-3 py-2 text-xs text-white outline-none"
              />
              <button
                type="button"
                disabled={aiBusy}
                onClick={() => void handleGenerateAiDeck()}
                className="vision-gradient-btn inline-flex items-center gap-1 rounded-lg px-3 py-2 text-xs font-semibold text-white whitespace-nowrap disabled:opacity-50"
              >
                <Sparkles className="h-3.5 w-3.5" />
                {aiBusy ? '...' : 'Draft'}
              </button>
            </div>

            <div className="space-y-1.5 max-h-60 overflow-y-auto vision-subtle-scroll">
              {slides.map((s, idx) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => setActiveSlideIdx(idx)}
                  className={`flex w-full items-center justify-between rounded-lg border px-3 py-2 text-left text-xs ${
                    idx === activeSlideIdx ? 'border-violet-400/50 bg-violet-500/15 text-white' : 'border-white/[0.06] bg-[#0B0D16] text-[#A1A8C0]'
                  }`}
                >
                  <span className="truncate">{idx + 1}. {s.title}</span>
                </button>
              ))}
            </div>

            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => {
                  const n = { id: `s-${Date.now()}`, title: 'New Slide', subtitle: '', bullets: 'Key point one\nKey point two', accent: '#7c3aed' };
                  setSlides((p) => [...p, n]);
                  setActiveSlideIdx(slides.length);
                }}
                className="inline-flex flex-1 items-center justify-center gap-1 rounded-lg border border-white/10 py-2 text-xs text-white"
              >
                <Plus className="h-3 w-3" />
                Add
              </button>
              <button
                type="button"
                onClick={() => {
                  const c = { ...activeSlide, id: `dup-${Date.now()}` };
                  setSlides((p) => [...p, c]);
                  setActiveSlideIdx(slides.length);
                }}
                className="rounded-lg border border-white/10 px-3 py-2 text-xs text-white"
              >
                <Copy className="h-3.5 w-3.5" />
              </button>
              {slides.length > 1 && (
                <button
                  type="button"
                  onClick={() => {
                    setSlides((p) => p.filter((_, i) => i !== activeSlideIdx));
                    setActiveSlideIdx((i) => Math.max(0, i - 1));
                  }}
                  className="rounded-lg border border-white/10 px-3 py-2 text-xs text-rose-300"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              )}
            </div>

            <button
              type="button"
              onClick={() => void exportSlidesPdf()}
              className="vision-gradient-btn flex w-full items-center justify-center gap-1.5 rounded-xl py-2.5 text-xs font-semibold text-white"
            >
              <Download className="h-4 w-4" />
              Export {slides.length}-Page PDF
            </button>
          </div>

          <div className="space-y-4 rounded-2xl border border-white/[0.08] bg-[#11131E] p-5 xl:col-span-8">
            <div className="relative aspect-video w-full overflow-hidden rounded-xl border border-white/10 bg-[#0A0C16] p-6 sm:p-10">
              <div className="absolute inset-x-0 top-0 h-2" style={{ backgroundColor: activeSlide.accent }} />
              <h3 className="font-display text-2xl font-bold text-white sm:text-4xl">{activeSlide.title}</h3>
              {activeSlide.subtitle && <p className="mt-2 text-sm text-[#A1A8C0] sm:text-base">{activeSlide.subtitle}</p>}
              <ul className="mt-6 space-y-2 text-xs text-[#E2E8F0] sm:text-sm">
                {activeSlide.bullets.split('\n').filter(Boolean).map((line, i) => (
                  <li key={i}>• {line}</li>
                ))}
              </ul>
              <span className="absolute bottom-3 right-4 font-mono text-[11px] text-[#5B637E]">
                {activeSlideIdx + 1} / {slides.length}
              </span>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <input
                value={activeSlide.title}
                onChange={(e) => setSlides((p) => p.map((s, i) => (i === activeSlideIdx ? { ...s, title: e.target.value } : s)))}
                placeholder="Slide title"
                className="rounded-lg border border-white/10 bg-[#0B0D16] px-3 py-2 text-xs text-white outline-none"
              />
              <div className="flex gap-2">
                <input
                  value={activeSlide.subtitle}
                  onChange={(e) => setSlides((p) => p.map((s, i) => (i === activeSlideIdx ? { ...s, subtitle: e.target.value } : s)))}
                  placeholder="Subtitle"
                  className="flex-1 rounded-lg border border-white/10 bg-[#0B0D16] px-3 py-2 text-xs text-white outline-none"
                />
                <input
                  type="color"
                  value={activeSlide.accent}
                  onChange={(e) => setSlides((p) => p.map((s, i) => (i === activeSlideIdx ? { ...s, accent: e.target.value } : s)))}
                  className="h-9 w-10 rounded bg-transparent"
                />
              </div>
              <textarea
                rows={4}
                value={activeSlide.bullets}
                onChange={(e) => setSlides((p) => p.map((s, i) => (i === activeSlideIdx ? { ...s, bullets: e.target.value } : s)))}
                placeholder="One bullet per line..."
                className="rounded-lg border border-white/10 bg-[#0B0D16] p-3 text-xs text-white outline-none sm:col-span-2"
              />
            </div>
          </div>
        </div>
      )}

      {tab === 'img2pdf' && (
        <div className="space-y-4 rounded-2xl border border-white/[0.08] bg-[#11131E] p-6">
          <input ref={imgInputRef} type="file" accept="image/png,image/jpeg" multiple className="hidden" onChange={(e) => handleAddPdfImages(e.target.files)} />
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => imgInputRef.current?.click()} className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-[#0B0D16] px-4 py-2 text-xs text-white">
              <Upload className="h-3.5 w-3.5" />
              Add PNG / JPG Images
            </button>
            <button type="button" disabled={pdfImages.length === 0} onClick={() => void exportImagesToPdf()} className="vision-gradient-btn inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-semibold text-white disabled:opacity-40">
              <Download className="h-3.5 w-3.5" />
              Export Combined PDF ({pdfImages.length})
            </button>
          </div>
          {pdfImages.length > 0 && (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {pdfImages.map((img, i) => (
                <div key={i} className="relative overflow-hidden rounded-xl border border-white/10 bg-[#0B0D16] p-2">
                  <img src={img.dataUrl} alt={img.name} className="h-28 w-full rounded object-cover" />
                  <button
                    type="button"
                    onClick={() => setPdfImages((p) => p.filter((_, idx) => idx !== i))}
                    className="mt-1.5 w-full text-[11px] text-rose-300"
                  >
                    Remove
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {tab === 'merge' && (
        <div className="space-y-4 rounded-2xl border border-white/[0.08] bg-[#11131E] p-6">
          <input
            ref={mergeInputRef}
            type="file"
            accept="application/pdf"
            multiple
            className="hidden"
            onChange={(e) => {
              if (e.target.files) setMergeFiles((p) => [...p, ...Array.from(e.target.files!)]);
              if (mergeInputRef.current) mergeInputRef.current.value = '';
            }}
          />
          <div className="flex flex-wrap items-center gap-3">
            <button type="button" onClick={() => mergeInputRef.current?.click()} className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-[#0B0D16] px-4 py-2 text-xs text-white">
              <Upload className="h-3.5 w-3.5" />
              Add PDF Files
            </button>
            <label className="flex items-center gap-1.5 text-xs text-[#CBD5E1]">
              <input type="checkbox" checked={addPageNums} onChange={(e) => setAddPageNums(e.target.checked)} className="accent-violet-500" />
              Stamp Page Numbers
            </label>
            <button type="button" disabled={mergeFiles.length === 0} onClick={() => void handleMergePdfs()} className="vision-gradient-btn inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-semibold text-white disabled:opacity-40">
              <Download className="h-3.5 w-3.5" />
              Merge & Download ({mergeFiles.length})
            </button>
          </div>
          <div className="space-y-2">
            {mergeFiles.map((f, i) => (
              <div key={i} className="flex items-center justify-between rounded-lg border border-white/[0.07] bg-[#0B0D16] px-3 py-2 text-xs text-white">
                <span className="truncate">{i + 1}. {f.name}</span>
                <button type="button" onClick={() => setMergeFiles((p) => p.filter((_, idx) => idx !== i))} className="text-rose-300">Remove</button>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === 'pdf2img' && (
        <div className="space-y-4 rounded-2xl border border-white/[0.08] bg-[#11131E] p-6">
          <input ref={pdfToImgRef} type="file" accept="application/pdf" className="hidden" onChange={(e) => void handlePdfToImages(e.target.files)} />
          <button type="button" onClick={() => pdfToImgRef.current?.click()} className="vision-gradient-btn inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-semibold text-white">
            <Upload className="h-3.5 w-3.5" />
            Select PDF to Convert
          </button>
          <p className="text-[11px] text-[#717994]">Renders up to 12 pages at a time locally via pdf.js into crisp PNG downloads.</p>
          {renderedPages.length > 0 && (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              {renderedPages.map((src, i) => (
                <div key={i} className="rounded-xl border border-white/10 bg-[#0B0D16] p-2">
                  <img src={src} alt={`Page ${i + 1}`} className="w-full rounded bg-white" />
                  <a href={src} download={`page-${i + 1}.png`} className="mt-2 block text-center text-xs font-medium text-sky-300 hover:text-white">
                    Download Page {i + 1} PNG
                  </a>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {tab === 'scanner' && (
        <div className="space-y-4 rounded-2xl border border-white/[0.08] bg-[#11131E] p-6">
          <input ref={scanInputRef} type="file" accept="image/*" className="hidden" onChange={(e) => handleScanUpload(e.target.files)} />
          <div className="flex flex-wrap items-center gap-3">
            <button type="button" onClick={() => scanInputRef.current?.click()} className="vision-gradient-btn inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-semibold text-white">
              <ScanLine className="h-3.5 w-3.5" />
              Upload Document Photo
            </button>
            <select
              value={scanMode}
              onChange={(e) => {
                const m = e.target.value as 'bw' | 'grayscale' | 'color';
                setScanMode(m);
                if (scanSrc) runScanRender(scanSrc, m, scanStrength);
              }}
              className="rounded-lg border border-white/10 bg-[#0B0D16] px-3 py-2 text-xs text-white"
            >
              <option value="bw">Crisp B&W Scan</option>
              <option value="grayscale">Grayscale</option>
              <option value="color">Enhanced Color</option>
            </select>
            <label className="flex items-center gap-2 text-xs text-[#A1A8C0]">
              Contrast
              <input
                type="range"
                min={10}
                max={95}
                value={scanStrength}
                onChange={(e) => {
                  const v = Number(e.target.value);
                  setScanStrength(v);
                  if (scanSrc) runScanRender(scanSrc, scanMode, v);
                }}
                className="w-24 accent-violet-500"
              />
            </label>
            {scanSrc && (
              <button type="button" onClick={() => void exportScanPdf()} className="inline-flex items-center gap-1.5 rounded-lg bg-sky-600 px-4 py-2 text-xs font-semibold text-white">
                <Download className="h-3.5 w-3.5" />
                Save Scan PDF
              </button>
            )}
          </div>
          {scanSrc && <canvas ref={scanCanvasRef} className="max-h-[60vh] max-w-full rounded-xl border border-white/10 bg-white shadow-xl" />}
        </div>
      )}
    </div>
  );
}
