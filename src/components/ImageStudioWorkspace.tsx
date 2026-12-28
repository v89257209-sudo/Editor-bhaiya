import { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  Download,
  Eraser,
  FlipHorizontal,
  Image as ImageIcon,
  RotateCw,
  Save,
  Sparkles,
  Upload,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';

export type ImageMode =
  | 'text-to-image'
  | 'image-editing'
  | 'background-remover'
  | 'photo-enhancement'
  | 'ai-avatar'
  | 'thumbnail-maker'
  | 'logo-maker'
  | 'poster-maker';

interface Props {
  mode: ImageMode;
  initialHeadline?: string;
}

const PRESETS: Record<string, { width: number; height: number; label: string }> = {
  'thumbnail-maker': { width: 1280, height: 720, label: 'YouTube Thumbnail (1280×720)' },
  'poster-maker': { width: 1080, height: 1350, label: 'Editorial Poster (1080×1350)' },
  'logo-maker': { width: 1024, height: 1024, label: 'Brand Logo (1024×1024)' },
  'ai-avatar': { width: 1024, height: 1024, label: 'Studio Avatar (1024×1024)' },
};

const PALETTES = [
  { name: 'Violet Cosmos', from: '#1E1B4B', via: '#4C1D95', to: '#0C4A6E' },
  { name: 'Electric Sapphire', from: '#09090F', via: '#1D4ED8', to: '#6D28D9' },
  { name: 'Obsidian Gold', from: '#0C0A09', via: '#27272A', to: '#713F12' },
  { name: 'Cyber Teal', from: '#042F2E', via: '#0F172A', to: '#312E81' },
];

export function ImageStudioWorkspace({ mode, initialHeadline }: Props) {
  const { saveStudioProject } = useAuth();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [sourceImg, setSourceImg] = useState<HTMLImageElement | null>(null);
  const [imgName, setImgName] = useState('');

  // Adjustments
  const [brightness, setBrightness] = useState(100);
  const [contrast, setContrast] = useState(100);
  const [saturate, setSaturate] = useState(100);
  const [blur, setBlur] = useState(0);
  const [grayscale, setGrayscale] = useState(0);
  const [sepia, setSepia] = useState(0);
  const [rotation, setRotation] = useState(0);
  const [flipX, setFlipX] = useState(false);
  const [sharpen, setSharpen] = useState(false);

  // Background remover
  const [bgColor, setBgColor] = useState('#00ff00');
  const [tolerance, setTolerance] = useState(55);
  const [removeBgActive, setRemoveBgActive] = useState(mode === 'background-remover');

  // Graphic design / overlay
  const [headline, setHeadline] = useState(initialHeadline || 'VISION STUDIO');
  const [subline, setSubline] = useState('Imagine It. Create It. Share It.');
  const [monogram, setMonogram] = useState('VA');
  const [paletteIdx, setPaletteIdx] = useState(0);
  const [logoShape, setLogoShape] = useState<'hex' | 'circle' | 'rounded'>('hex');
  const [savedNotice, setSavedNotice] = useState(false);
  const [imageError, setImageError] = useState<string | null>(null);

  // Prompt draft for Text-to-Image coming soon notice
  const [promptDraft, setPromptDraft] = useState(
    'Sculptural dark glass prisms lit by cobalt and violet rim light on matte obsidian slate'
  );

  useEffect(() => {
    setRemoveBgActive(mode === 'background-remover');
    if (mode === 'photo-enhancement') {
      setBrightness(106);
      setContrast(118);
      setSaturate(116);
      setSharpen(true);
    } else if (mode === 'image-editing') {
      setBrightness(100);
      setContrast(100);
      setSaturate(100);
      setSharpen(false);
    }
    if (initialHeadline && (mode === 'thumbnail-maker' || mode === 'poster-maker')) {
      setHeadline(initialHeadline.slice(0, 48));
    }
  }, [mode, initialHeadline]);

  const handleUpload = (file: File | null) => {
    if (!file) return;
    setImageError(null);
    if (!file.type.startsWith('image/')) {
      setImageError('Please select a valid image file (PNG, JPG, WebP, or GIF).');
      if (fileRef.current) fileRef.current.value = '';
      return;
    }
    setImgName(file.name);
    const reader = new FileReader();
    reader.onerror = () => setImageError('Could not read this image file.');
    reader.onload = () => {
      const img = new Image();
      img.onload = () => setSourceImg(img);
      img.onerror = () => setImageError('Unable to decode this image format. Try PNG or JPG.');
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
    if (fileRef.current) fileRef.current.value = '';
  };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const preset = PRESETS[mode];
    const targetW = preset ? preset.width : sourceImg ? Math.min(sourceImg.naturalWidth, 1400) : 1024;
    const targetH = preset ? preset.height : sourceImg ? Math.round((targetW / sourceImg.naturalWidth) * sourceImg.naturalHeight) : 640;
    canvas.width = targetW;
    canvas.height = targetH;

    ctx.clearRect(0, 0, targetW, targetH);

    // Draw background gradient for design tools
    const pal = PALETTES[paletteIdx];
    const isTransparentExport = mode === 'background-remover' || mode === 'logo-maker';
    if (!isTransparentExport) {
      const grad = ctx.createLinearGradient(0, 0, targetW, targetH);
      grad.addColorStop(0, pal.from);
      grad.addColorStop(0.55, pal.via);
      grad.addColorStop(1, pal.to);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, targetW, targetH);
    }

    // Draw source image if loaded
    if (sourceImg) {
      ctx.save();
      ctx.translate(targetW / 2, targetH / 2);
      ctx.rotate((rotation * Math.PI) / 180);
      ctx.scale(flipX ? -1 : 1, 1);

      const effectiveContrast = sharpen ? contrast + 14 : contrast;
      ctx.filter = `brightness(${brightness}%) contrast(${effectiveContrast}%) saturate(${saturate}%) blur(${blur}px) grayscale(${grayscale}%) sepia(${sepia}%)`;

      const imgRatio = sourceImg.naturalWidth / sourceImg.naturalHeight;
      const canvasRatio = targetW / targetH;
      let drawW = targetW;
      let drawH = targetH;
      if (mode === 'background-remover' || mode === 'image-editing' || mode === 'photo-enhancement') {
        if (imgRatio > canvasRatio) {
          drawW = targetW;
          drawH = targetW / imgRatio;
        } else {
          drawH = targetH;
          drawW = targetH * imgRatio;
        }
      } else {
        if (imgRatio > canvasRatio) {
          drawH = targetH;
          drawW = targetH * imgRatio;
        } else {
          drawW = targetW;
          drawH = targetW / imgRatio;
        }
      }

      if (mode === 'ai-avatar') {
        ctx.beginPath();
        ctx.arc(0, 0, Math.min(targetW, targetH) * 0.42, 0, Math.PI * 2);
        ctx.clip();
      }
      ctx.drawImage(sourceImg, -drawW / 2, -drawH / 2, drawW, drawH);
      ctx.restore();
      ctx.filter = 'none';

      // Real chroma-key / solid-color background removal
      if (removeBgActive && mode === 'background-remover') {
        const frame = ctx.getImageData(0, 0, targetW, targetH);
        const data = frame.data;
        const rT = parseInt(bgColor.slice(1, 3), 16);
        const gT = parseInt(bgColor.slice(3, 5), 16);
        const bT = parseInt(bgColor.slice(5, 7), 16);
        const maxDist = tolerance * 2.4;

        for (let i = 0; i < data.length; i += 4) {
          const dr = data[i] - rT;
          const dg = data[i + 1] - gT;
          const db = data[i + 2] - bT;
          const dist = Math.sqrt(dr * dr + dg * dg + db * db);
          if (dist < maxDist) {
            data[i + 3] = 0;
          } else if (dist < maxDist + 24) {
            data[i + 3] = Math.round(((dist - maxDist) / 24) * 255);
          }
        }
        ctx.putImageData(frame, 0, 0);
      }
    }

    // Specialized graphic modes
    if (mode === 'logo-maker') {
      const cx = targetW / 2;
      const cy = targetH / 2;
      const size = 280;
      const grad = ctx.createLinearGradient(cx - size, cy - size, cx + size, cy + size);
      grad.addColorStop(0, '#8B5CF6');
      grad.addColorStop(0.5, '#4F46E5');
      grad.addColorStop(1, '#38BDF8');

      ctx.save();
      ctx.fillStyle = grad;
      ctx.beginPath();
      if (logoShape === 'circle') {
        ctx.arc(cx, cy, size, 0, Math.PI * 2);
      } else if (logoShape === 'rounded') {
        ctx.roundRect(cx - size, cy - size, size * 2, size * 2, 110);
      } else {
        for (let i = 0; i < 6; i += 1) {
          const angle = (Math.PI / 3) * i - Math.PI / 6;
          const px = cx + size * Math.cos(angle);
          const py = cy + size * Math.sin(angle);
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
      }
      ctx.fill();
      ctx.lineWidth = 10;
      ctx.strokeStyle = 'rgba(255,255,255,0.28)';
      ctx.stroke();

      ctx.fillStyle = '#FFFFFF';
      ctx.font = '700 210px Outfit, system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(monogram.slice(0, 3).toUpperCase(), cx, cy + 8);
      ctx.restore();
    }

    if (mode === 'ai-avatar' && !sourceImg) {
      const cx = targetW / 2;
      const cy = targetH / 2;
      const ringGrad = ctx.createLinearGradient(0, 0, targetW, targetH);
      ringGrad.addColorStop(0, '#A78BFA');
      ringGrad.addColorStop(1, '#38BDF8');
      ctx.strokeStyle = ringGrad;
      ctx.lineWidth = 22;
      ctx.beginPath();
      ctx.arc(cx, cy, 380, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#FFFFFF';
      ctx.font = '700 240px Outfit, system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(monogram.slice(0, 2).toUpperCase(), cx, cy + 12);
    }

    if (mode === 'thumbnail-maker') {
      const scrim = ctx.createLinearGradient(0, targetH * 0.25, 0, targetH);
      scrim.addColorStop(0, 'rgba(9,9,15,0.08)');
      scrim.addColorStop(1, 'rgba(9,9,15,0.88)');
      ctx.fillStyle = scrim;
      ctx.fillRect(0, 0, targetW, targetH);

      ctx.fillStyle = '#38BDF8';
      ctx.font = '600 26px "Plus Jakarta Sans", system-ui, sans-serif';
      ctx.fillText(subline.slice(0, 60), 72, targetH - 220);

      ctx.fillStyle = '#FFFFFF';
      ctx.font = '700 84px Outfit, system-ui, sans-serif';
      wrapText(ctx, headline.slice(0, 56), 72, targetH - 135, targetW - 144, 92);
    }

    if (mode === 'poster-maker') {
      const scrim = ctx.createLinearGradient(0, 0, 0, targetH);
      scrim.addColorStop(0, 'rgba(9,9,15,0.35)');
      scrim.addColorStop(0.6, 'rgba(9,9,15,0.2)');
      scrim.addColorStop(1, 'rgba(9,9,15,0.92)');
      ctx.fillStyle = scrim;
      ctx.fillRect(0, 0, targetW, targetH);

      ctx.strokeStyle = 'rgba(255,255,255,0.2)';
      ctx.lineWidth = 2;
      ctx.strokeRect(48, 48, targetW - 96, targetH - 96);

      ctx.fillStyle = '#C4B5FD';
      ctx.font = '600 26px "Plus Jakarta Sans", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(subline.slice(0, 48), targetW / 2, 130);

      ctx.fillStyle = '#FFFFFF';
      ctx.font = '700 96px Outfit, system-ui, sans-serif';
      wrapTextCentered(ctx, headline.slice(0, 48), targetW / 2, targetH - 260, targetW - 180, 102);
      ctx.textAlign = 'left';
    }
  }, [
    mode,
    sourceImg,
    brightness,
    contrast,
    saturate,
    blur,
    grayscale,
    sepia,
    rotation,
    flipX,
    sharpen,
    bgColor,
    tolerance,
    removeBgActive,
    headline,
    subline,
    monogram,
    paletteIdx,
    logoShape,
  ]);

  const handleCanvasClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (mode !== 'background-remover' || !canvasRef.current) return;
    const rect = canvasRef.current.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const scaleX = canvasRef.current.width / rect.width;
    const scaleY = canvasRef.current.height / rect.height;
    const x = Math.max(0, Math.min(canvasRef.current.width - 1, Math.floor((e.clientX - rect.left) * scaleX)));
    const y = Math.max(0, Math.min(canvasRef.current.height - 1, Math.floor((e.clientY - rect.top) * scaleY)));
    const ctx = canvasRef.current.getContext('2d');
    if (!ctx) return;
    const pixel = ctx.getImageData(x, y, 1, 1).data;
    const hex = `#${[pixel[0], pixel[1], pixel[2]]
      .map((n) => n.toString(16).padStart(2, '0'))
      .join('')}`;
    setBgColor(hex);
    setRemoveBgActive(true);
  };

  const handleExport = (format: 'png' | 'jpeg' = 'png') => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const mime = format === 'jpeg' ? 'image/jpeg' : 'image/png';
    const url = canvas.toDataURL(mime, 0.94);
    const a = document.createElement('a');
    a.href = url;
    a.download = `vision-${mode}.${format}`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  const handleSaveMeta = async () => {
    setImageError(null);
    try {
      const saved = await saveStudioProject({
        title: `${mode.replace(/-/g, ' ')} — ${headline || imgName || 'Canvas'}`.slice(0, 120),
        section: 'image',
        toolId: mode,
        prompt: mode === 'text-to-image' ? promptDraft : `${headline} | ${subline}`,
        content: `Canvas settings: brightness=${brightness}%, contrast=${contrast}%, saturate=${saturate}%, palette=${PALETTES[paletteIdx].name}`,
        style: PALETTES[paletteIdx].name,
        aspectRatio: PRESETS[mode] ? `${PRESETS[mode].width}x${PRESETS[mode].height}` : 'Auto',
        duration: 'Still',
        quality: 'HD PNG',
        status: 'saved',
      });
      if (saved) {
        setSavedNotice(true);
        window.setTimeout(() => setSavedNotice(false), 3000);
      }
    } catch {
      setImageError('Could not save this image project to your cloud library.');
    }
  };

  if (mode === 'text-to-image') {
    return (
      <div className="rounded-2xl border border-white/[0.08] bg-[#11131E] p-6 sm:p-8">
        <div className="flex items-start gap-3 rounded-xl border border-indigo-400/25 bg-indigo-500/[0.08] p-4">
          <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-indigo-300" />
          <div>
            <p className="text-sm font-semibold text-white">Direct AI Image Synthesis — Paid API Required (Coming Soon)</p>
            <p className="mt-1 text-xs leading-relaxed text-indigo-100/80">
              Text-to-image generation requires a paid image generation key, which is currently disabled. We never show fake AI-generated images. Draft your image prompt below or switch to our live Canvas Photo Editor, Background Remover, Thumbnail Maker, Logo Maker, or Poster Maker.
            </p>
          </div>
        </div>
        <div className="mt-6">
          <label className="mb-2 block text-xs font-medium text-[#A1A8C0]">Draft Image Prompt (saveable to Projects)</label>
          <textarea
            value={promptDraft}
            onChange={(e) => setPromptDraft(e.target.value)}
            rows={4}
            className="w-full rounded-xl border border-white/10 bg-[#0B0D16] px-4 py-3 text-sm text-white outline-none focus:border-violet-500/60"
          />
          <button
            type="button"
            onClick={handleSaveMeta}
            className="vision-gradient-btn mt-4 inline-flex items-center gap-2 rounded-lg px-4 py-2.5 text-xs font-medium text-white"
          >
            <Save className="h-4 w-4" />
            Save Prompt to Library
          </button>
          {savedNotice && <span className="ml-3 text-xs text-emerald-300">Saved to Projects</span>}
        </div>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
      {/* Controls */}
      <div className="space-y-4 rounded-2xl border border-white/[0.08] bg-[#11131E] p-5 xl:col-span-4">
        <div className="flex items-center justify-between">
          <h3 className="font-display text-lg font-semibold capitalize text-white">
            {mode.replace(/-/g, ' ')}
          </h3>
          <span className="text-xs text-emerald-300">Live Canvas</span>
        </div>

        <input
          ref={fileRef}
          type="file"
          accept="image/*"
          onChange={(e) => handleUpload(e.target.files?.[0] || null)}
          className="hidden"
        />
        {mode !== 'logo-maker' && (
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="flex w-full items-center justify-center gap-2 rounded-xl border border-dashed border-white/15 bg-white/[0.02] px-4 py-3 text-xs font-medium text-[#E2E6F5] transition hover:border-violet-400/50 hover:bg-violet-500/10"
          >
            <Upload className="h-4 w-4" />
            {sourceImg ? `Replace Image (${imgName.slice(0, 18)})` : 'Upload Image'}
          </button>
        )}

        {/* Text / Brand inputs for maker modes */}
        {(mode === 'thumbnail-maker' || mode === 'poster-maker') && (
          <div className="space-y-3 border-t border-white/[0.06] pt-4">
            <div>
              <label className="mb-1 block text-xs text-[#A1A8C0]">Headline</label>
              <input
                value={headline}
                onChange={(e) => setHeadline(e.target.value)}
                className="w-full rounded-lg border border-white/10 bg-[#0B0D16] px-3 py-2 text-xs text-white outline-none focus:border-violet-500/60"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs text-[#A1A8C0]">Subtitle / Kicker</label>
              <input
                value={subline}
                onChange={(e) => setSubline(e.target.value)}
                className="w-full rounded-lg border border-white/10 bg-[#0B0D16] px-3 py-2 text-xs text-white outline-none focus:border-violet-500/60"
              />
            </div>
          </div>
        )}

        {(mode === 'logo-maker' || mode === 'ai-avatar') && (
          <div className="space-y-3 border-t border-white/[0.06] pt-4">
            <div>
              <label className="mb-1 block text-xs text-[#A1A8C0]">Monogram Letters</label>
              <input
                value={monogram}
                maxLength={3}
                onChange={(e) => setMonogram(e.target.value)}
                className="w-full rounded-lg border border-white/10 bg-[#0B0D16] px-3 py-2 text-xs text-white outline-none focus:border-violet-500/60"
              />
            </div>
            {mode === 'logo-maker' && (
              <div className="flex gap-2">
                {(['hex', 'circle', 'rounded'] as const).map((shape) => (
                  <button
                    key={shape}
                    type="button"
                    onClick={() => setLogoShape(shape)}
                    className={`flex-1 rounded-lg py-1.5 text-xs capitalize transition ${
                      logoShape === shape
                        ? 'bg-violet-600 text-white'
                        : 'border border-white/10 bg-white/[0.02] text-[#A1A8C0]'
                    }`}
                  >
                    {shape}
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Background Remover controls */}
        {mode === 'background-remover' && (
          <div className="space-y-3 border-t border-white/[0.06] pt-4">
            <div className="flex items-center justify-between text-xs text-[#A1A8C0]">
              <span>Key Color (or click canvas)</span>
              <input
                type="color"
                value={bgColor}
                onChange={(e) => {
                  setBgColor(e.target.value);
                  setRemoveBgActive(true);
                }}
                className="h-7 w-10 cursor-pointer rounded border border-white/10 bg-transparent"
              />
            </div>
            <Slider label="Tolerance" value={tolerance} min={5} max={140} onChange={setTolerance} />
            <button
              type="button"
              onClick={() => setRemoveBgActive((v) => !v)}
              className={`flex w-full items-center justify-center gap-2 rounded-lg py-2 text-xs font-medium ${
                removeBgActive
                  ? 'bg-violet-600 text-white'
                  : 'border border-white/10 bg-white/[0.03] text-[#A1A8C0]'
              }`}
            >
              <Eraser className="h-3.5 w-3.5" />
              {removeBgActive ? 'Removal Active (Transparent PNG)' : 'Enable Removal'}
            </button>
          </div>
        )}

        {/* Palette picker */}
        {mode !== 'background-remover' && (
          <div className="border-t border-white/[0.06] pt-4">
            <p className="mb-2 text-xs text-[#A1A8C0]">Backdrop Palette</p>
            <div className="grid grid-cols-2 gap-2">
              {PALETTES.map((p, i) => (
                <button
                  key={p.name}
                  type="button"
                  onClick={() => setPaletteIdx(i)}
                  className={`flex items-center gap-2 rounded-lg border px-2.5 py-2 text-left text-[11px] transition ${
                    paletteIdx === i
                      ? 'border-violet-400/60 bg-violet-500/15 text-white'
                      : 'border-white/10 bg-white/[0.02] text-[#A1A8C0]'
                  }`}
                >
                  <span
                    className="h-3.5 w-3.5 shrink-0 rounded-full"
                    style={{ background: `linear-gradient(135deg, ${p.from}, ${p.via}, ${p.to})` }}
                  />
                  <span className="truncate">{p.name}</span>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Sliders */}
        {mode !== 'logo-maker' && (
          <div className="space-y-3 border-t border-white/[0.06] pt-4">
            <Slider label="Brightness" value={brightness} min={30} max={200} unit="%" onChange={setBrightness} />
            <Slider label="Contrast" value={contrast} min={30} max={200} unit="%" onChange={setContrast} />
            <Slider label="Saturation" value={saturate} min={0} max={220} unit="%" onChange={setSaturate} />
            <Slider label="Blur" value={blur} min={0} max={14} unit="px" onChange={setBlur} />
            <Slider label="Grayscale" value={grayscale} min={0} max={100} unit="%" onChange={setGrayscale} />
            <Slider label="Sepia" value={sepia} min={0} max={100} unit="%" onChange={setSepia} />
            <div className="flex gap-2 pt-1">
              <button
                type="button"
                onClick={() => setRotation((r) => (r + 90) % 360)}
                className="flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-white/10 py-2 text-xs text-white hover:bg-white/5"
              >
                <RotateCw className="h-3.5 w-3.5" />
                Rotate
              </button>
              <button
                type="button"
                onClick={() => setFlipX((f) => !f)}
                className="flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-white/10 py-2 text-xs text-white hover:bg-white/5"
              >
                <FlipHorizontal className="h-3.5 w-3.5" />
                Flip
              </button>
              <button
                type="button"
                onClick={() => setSharpen((s) => !s)}
                className={`flex flex-1 items-center justify-center gap-1.5 rounded-lg py-2 text-xs transition ${
                  sharpen ? 'bg-violet-600 text-white' : 'border border-white/10 text-[#A1A8C0]'
                }`}
              >
                <Sparkles className="h-3.5 w-3.5" />
                Enhance
              </button>
            </div>
            <button
              type="button"
              onClick={() => {
                setBrightness(100);
                setContrast(100);
                setSaturate(100);
                setBlur(0);
                setGrayscale(0);
                setSepia(0);
                setRotation(0);
                setFlipX(false);
                setSharpen(false);
              }}
              className="w-full rounded-lg border border-white/10 py-1.5 text-[11px] text-[#A1A8C0] hover:text-white"
            >
              Reset Adjustments
            </button>
          </div>
        )}

        {imageError && <p className="text-xs text-rose-300">{imageError}</p>}

        <div className="flex gap-2 border-t border-white/[0.06] pt-4">
          <button
            type="button"
            onClick={() => handleExport('png')}
            className="vision-gradient-btn flex flex-1 items-center justify-center gap-1.5 rounded-lg py-2.5 text-xs font-semibold text-white"
          >
            <Download className="h-3.5 w-3.5" />
            Export PNG
          </button>
          <button
            type="button"
            onClick={handleSaveMeta}
            className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-white/10 bg-white/[0.04] px-3.5 py-2.5 text-xs font-medium text-white hover:bg-white/[0.08]"
          >
            <Save className="h-3.5 w-3.5" />
            Save
          </button>
        </div>
        {savedNotice && <p className="text-center text-xs text-emerald-300">Saved to your project library.</p>}
      </div>

      {/* Canvas Viewport */}
      <div className="flex flex-col rounded-2xl border border-white/[0.08] bg-[#11131E] p-5 xl:col-span-8">
        <div className="mb-3 flex items-center justify-between text-xs text-[#717994]">
          <span>{PRESETS[mode]?.label || 'Live Canvas Preview'}</span>
          {mode === 'background-remover' && <span>Click any pixel to sample removal color</span>}
        </div>
        <div className="relative flex flex-1 min-h-[380px] items-center justify-center overflow-hidden rounded-xl border border-white/[0.06] bg-[#0B0D16] p-4">
          <canvas
            ref={canvasRef}
            onClick={handleCanvasClick}
            className={`max-h-[540px] max-w-full rounded-lg object-contain ${
              mode === 'background-remover' ? 'cursor-crosshair' : ''
            }`}
          />
          {!sourceImg && mode !== 'logo-maker' && mode !== 'ai-avatar' && mode !== 'thumbnail-maker' && mode !== 'poster-maker' && (
            <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
              <ImageIcon className="mb-3 h-10 w-10 text-[#5B637E]" />
              <p className="text-sm font-medium text-white">Upload a photo to start editing</p>
              <p className="mt-1 text-xs text-[#717994]">All processing happens instantly in your browser.</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function Slider({
  label,
  value,
  min,
  max,
  unit = '',
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  unit?: string;
  onChange: (n: number) => void;
}) {
  return (
    <div>
      <div className="mb-1 flex items-center justify-between text-xs">
        <span className="text-[#A1A8C0]">{label}</span>
        <span className="font-mono tabular-nums text-[#E2E6F5]">
          {value}
          {unit}
        </span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="w-full accent-violet-500"
      />
    </div>
  );
}

function wrapText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  lineHeight: number
) {
  const words = text.split(' ');
  let line = '';
  let offsetY = y;
  for (let i = 0; i < words.length; i += 1) {
    const testLine = line + words[i] + ' ';
    if (ctx.measureText(testLine).width > maxWidth && i > 0) {
      ctx.fillText(line.trim(), x, offsetY);
      line = words[i] + ' ';
      offsetY += lineHeight;
    } else {
      line = testLine;
    }
  }
  ctx.fillText(line.trim(), x, offsetY);
}

function wrapTextCentered(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  lineHeight: number
) {
  const words = text.split(' ');
  let line = '';
  let offsetY = y;
  for (let i = 0; i < words.length; i += 1) {
    const testLine = line + words[i] + ' ';
    if (ctx.measureText(testLine).width > maxWidth && i > 0) {
      ctx.fillText(line.trim(), x, offsetY);
      line = words[i] + ' ';
      offsetY += lineHeight;
    } else {
      line = testLine;
    }
  }
  ctx.fillText(line.trim(), x, offsetY);
}
