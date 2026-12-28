import { useEffect, useRef, useState } from 'react';
import { Download, Loader2, Save, Sparkles, Upload } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { downloadTextFile, generateText } from '../lib/studioApi';

const PLATFORMS = [
  { id: 'shorts-maker', label: 'YouTube Shorts', w: 1080, h: 1920, ratio: '9:16', safeNote: 'Top 140px · Bottom 320px UI zone' },
  { id: 'reels-maker', label: 'Instagram Reels', w: 1080, h: 1920, ratio: '9:16', safeNote: 'Keep hooks inside central 4:5 zone' },
  { id: 'tiktok-maker', label: 'TikTok Format', w: 1080, h: 1920, ratio: '9:16', safeNote: 'Avoid right-rail buttons & bottom caption bar' },
  { id: 'facebook-video', label: 'Facebook Video', w: 1080, h: 1350, ratio: '4:5', safeNote: 'Ideal vertical-feed mobile framing' },
  { id: 'square-auto', label: 'Auto Resize 1:1', w: 1080, h: 1080, ratio: '1:1', safeNote: 'Universal square feed preset' },
];

export function SocialCreatorWorkspace() {
  const { spendCredits, logGeneration, saveStudioProject } = useAuth();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);

  const [platformId, setPlatformId] = useState('shorts-maker');
  const [fitMode, setFitMode] = useState<'cover' | 'blur-fit'>('blur-fit');
  const [showSafeZones, setShowSafeZones] = useState(true);
  const [hookText, setHookText] = useState('3 Edits That Double Retention');
  const [mediaType, setMediaType] = useState<'none' | 'image' | 'video'>('none');
  const [mediaUrl, setMediaUrl] = useState<string | null>(null);
  const [imgObj, setImgObj] = useState<HTMLImageElement | null>(null);

  // AI copy pack
  const [topic, setTopic] = useState('Quick editing workflow tips for creators using AI scripts and captions');
  const [generating, setGenerating] = useState(false);
  const [copyPack, setCopyPack] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [savedNotice, setSavedNotice] = useState(false);

  const platform = PLATFORMS.find((p) => p.id === platformId) || PLATFORMS[0];

  useEffect(() => {
    return () => {
      if (mediaUrl) URL.revokeObjectURL(mediaUrl);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleUpload = (file: File | null) => {
    if (!file) return;
    setError(null);
    if (!file.type.startsWith('image/') && !file.type.startsWith('video/')) {
      setError('Please upload an image or video file.');
      if (fileRef.current) fileRef.current.value = '';
      return;
    }
    if (mediaUrl) URL.revokeObjectURL(mediaUrl);
    const url = URL.createObjectURL(file);
    setMediaUrl(url);
    if (file.type.startsWith('video/')) {
      setMediaType('video');
      setImgObj(null);
    } else {
      setMediaType('image');
      const img = new Image();
      img.onload = () => setImgObj(img);
      img.onerror = () => setError('Could not load this image format.');
      img.src = url;
    }
    if (fileRef.current) fileRef.current.value = '';
  };

  useEffect(() => {
    let raf = 0;
    const render = () => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const w = canvas.width;
      const h = canvas.height;
      ctx.clearRect(0, 0, w, h);

      const bgGrad = ctx.createLinearGradient(0, 0, w, h);
      bgGrad.addColorStop(0, '#13112B');
      bgGrad.addColorStop(0.5, '#1E1B4B');
      bgGrad.addColorStop(1, '#0A2540');
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, w, h);

      const drawMedia = (el: HTMLImageElement | HTMLVideoElement, natW: number, natH: number) => {
        if (!natW || !natH) return;
        const srcRatio = natW / natH;
        const dstRatio = w / h;

        if (fitMode === 'blur-fit') {
          ctx.save();
          ctx.filter = 'blur(26px) brightness(0.65)';
          const bw = srcRatio > dstRatio ? h * srcRatio : w;
          const bh = srcRatio > dstRatio ? h : w / srcRatio;
          ctx.drawImage(el, (w - bw) / 2, (h - bh) / 2, bw, bh);
          ctx.restore();
          ctx.filter = 'none';

          const fw = srcRatio > dstRatio ? w : h * srcRatio;
          const fh = srcRatio > dstRatio ? w / srcRatio : h;
          ctx.drawImage(el, (w - fw) / 2, (h - fh) / 2, fw, fh);
        } else {
          const cw = srcRatio > dstRatio ? h * srcRatio : w;
          const ch = srcRatio > dstRatio ? h : w / srcRatio;
          ctx.drawImage(el, (w - cw) / 2, (h - ch) / 2, cw, ch);
        }
      };

      if (mediaType === 'image' && imgObj) {
        drawMedia(imgObj, imgObj.naturalWidth, imgObj.naturalHeight);
      } else if (mediaType === 'video' && videoRef.current && videoRef.current.readyState >= 2) {
        drawMedia(videoRef.current, videoRef.current.videoWidth, videoRef.current.videoHeight);
      }

      // Hook banner
      if (hookText.trim()) {
        ctx.fillStyle = 'rgba(9,9,15,0.75)';
        ctx.beginPath();
        ctx.roundRect(w * 0.08, h * 0.14, w * 0.84, 78, 18);
        ctx.fill();
        ctx.fillStyle = '#FFFFFF';
        ctx.font = '700 32px Outfit, system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(hookText.slice(0, 44), w / 2, h * 0.14 + 50, w * 0.78);
        ctx.textAlign = 'left';
      }

      if (showSafeZones) {
        ctx.strokeStyle = 'rgba(56, 189, 248, 0.55)';
        ctx.setLineDash([8, 8]);
        ctx.lineWidth = 2;
        ctx.strokeRect(26, 70, w - 52, h - 180);
        ctx.setLineDash([]);
      }

      raf = requestAnimationFrame(render);
    };
    raf = requestAnimationFrame(render);
    return () => cancelAnimationFrame(raf);
  }, [fitMode, showSafeZones, hookText, mediaType, imgObj, platformId]);

  const handleExportFrame = () => {
    const offscreen = document.createElement('canvas');
    offscreen.width = platform.w;
    offscreen.height = platform.h;
    const ctx = offscreen.getContext('2d');
    if (!ctx) return;

    const w = offscreen.width;
    const h = offscreen.height;
    const bgGrad = ctx.createLinearGradient(0, 0, w, h);
    bgGrad.addColorStop(0, '#13112B');
    bgGrad.addColorStop(0.5, '#1E1B4B');
    bgGrad.addColorStop(1, '#0A2540');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, w, h);

    const drawMedia = (el: HTMLImageElement | HTMLVideoElement, natW: number, natH: number) => {
      if (!natW || !natH) return;
      const srcRatio = natW / natH;
      const dstRatio = w / h;
      if (fitMode === 'blur-fit') {
        ctx.save();
        ctx.filter = 'blur(42px) brightness(0.65)';
        const bw = srcRatio > dstRatio ? h * srcRatio : w;
        const bh = srcRatio > dstRatio ? h : w / srcRatio;
        ctx.drawImage(el, (w - bw) / 2, (h - bh) / 2, bw, bh);
        ctx.restore();
        ctx.filter = 'none';
        const fw = srcRatio > dstRatio ? w : h * srcRatio;
        const fh = srcRatio > dstRatio ? w / srcRatio : h;
        ctx.drawImage(el, (w - fw) / 2, (h - fh) / 2, fw, fh);
      } else {
        const cw = srcRatio > dstRatio ? h * srcRatio : w;
        const ch = srcRatio > dstRatio ? h : w / srcRatio;
        ctx.drawImage(el, (w - cw) / 2, (h - ch) / 2, cw, ch);
      }
    };

    if (mediaType === 'image' && imgObj) {
      drawMedia(imgObj, imgObj.naturalWidth, imgObj.naturalHeight);
    } else if (mediaType === 'video' && videoRef.current && videoRef.current.readyState >= 2) {
      drawMedia(videoRef.current, videoRef.current.videoWidth, videoRef.current.videoHeight);
    }

    if (hookText.trim()) {
      ctx.fillStyle = 'rgba(9,9,15,0.75)';
      ctx.beginPath();
      ctx.roundRect(w * 0.08, h * 0.14, w * 0.84, Math.round(h * 0.08), 32);
      ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      ctx.font = `700 ${Math.round(w * 0.058)}px Outfit, system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(hookText.slice(0, 44), w / 2, h * 0.14 + Math.round(h * 0.04), w * 0.78);
    }

    const url = offscreen.toDataURL('image/png');
    const a = document.createElement('a');
    a.href = url;
    a.download = `vision-${platformId}-${platform.ratio.replace(':', 'x')}.png`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  const handleGenerateCopy = async () => {
    if (!topic.trim()) return;
    setGenerating(true);
    setError(null);
    try {
      const res = await generateText({
        toolId: platformId,
        prompt: topic,
        style: platform.label,
        duration: '30s',
        aspectRatio: platform.ratio,
      });
      setCopyPack(res.output);
      await spendCredits(3);
      await logGeneration({
        toolId: platformId,
        toolName: platform.label,
        section: 'social',
        model: res.model,
        prompt: topic,
        outputPreview: res.output.slice(0, 1200),
        outputType: 'text',
        creditsUsed: 3,
        status: 'completed',
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to generate social pack.');
    } finally {
      setGenerating(false);
    }
  };

  const handleSave = async () => {
    setError(null);
    try {
      const saved = await saveStudioProject({
        title: `${platform.label} — ${hookText.slice(0, 32)}`.slice(0, 120),
        section: 'social',
        toolId: platformId,
        prompt: topic,
        content: copyPack || hookText,
        aspectRatio: platform.ratio,
        style: platform.label,
        duration: '30s',
        quality: '1080p',
        status: 'completed',
      });
      if (saved) {
        setSavedNotice(true);
        window.setTimeout(() => setSavedNotice(false), 3000);
      }
    } catch {
      setError('Could not save this social pack to your cloud library.');
    }
  };

  const previewW = 540;
  const previewH = Math.round((previewW * platform.h) / platform.w);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap gap-2">
        {PLATFORMS.map((p) => (
          <button
            key={p.id}
            type="button"
            onClick={() => setPlatformId(p.id)}
            className={`rounded-xl px-4 py-2 text-xs font-medium transition whitespace-nowrap shrink-0 ${
              platformId === p.id
                ? 'vision-gradient-btn text-white'
                : 'border border-white/10 bg-[#11131E] text-[#A1A8C0] hover:text-white'
            }`}
          >
            {p.label} ({p.ratio})
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        <div className="flex flex-col items-center rounded-2xl border border-white/[0.08] bg-[#11131E] p-5 xl:col-span-5">
          <div className="mb-3 flex w-full items-center justify-between text-xs text-[#717994]">
            <span>
              {platform.w}×{platform.h}
            </span>
            <span>{platform.safeNote}</span>
          </div>
          <canvas
            ref={canvasRef}
            width={previewW}
            height={previewH}
            className="max-h-[480px] w-auto rounded-xl border border-white/10"
          />
          {mediaType === 'video' && mediaUrl && (
            <video ref={videoRef} src={mediaUrl} autoPlay muted loop playsInline className="hidden" />
          )}
          <div className="mt-4 flex w-full flex-wrap gap-2">
            <input
              ref={fileRef}
              type="file"
              accept="image/*,video/*"
              onChange={(e) => handleUpload(e.target.files?.[0] || null)}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-white/10 bg-white/[0.04] px-3 py-2 text-xs font-medium text-white hover:bg-white/[0.08]"
            >
              <Upload className="h-3.5 w-3.5" />
              Upload Media
            </button>
            <button
              type="button"
              onClick={handleExportFrame}
              className="vision-gradient-btn inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold text-white"
            >
              <Download className="h-3.5 w-3.5" />
              Export Frame
            </button>
          </div>
        </div>

        <div className="space-y-4 xl:col-span-7">
          <div className="rounded-2xl border border-white/[0.08] bg-[#11131E] p-5 sm:p-6">
            <h3 className="font-display text-lg font-semibold text-white">Framing & Overlay Controls</h3>
            <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-xs text-[#A1A8C0]">On-Screen Hook Headline</label>
                <input
                  value={hookText}
                  onChange={(e) => setHookText(e.target.value)}
                  className="w-full rounded-lg border border-white/10 bg-[#0B0D16] px-3 py-2 text-xs text-white outline-none focus:border-violet-500/60"
                />
              </div>
              <div>
                <label className="mb-1.5 block text-xs text-[#A1A8C0]">Automatic Resize Mode</label>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setFitMode('blur-fit')}
                    className={`flex-1 rounded-lg py-2 text-xs ${
                      fitMode === 'blur-fit' ? 'bg-violet-600 text-white' : 'border border-white/10 text-[#A1A8C0]'
                    }`}
                  >
                    Blur Fill Fit
                  </button>
                  <button
                    type="button"
                    onClick={() => setFitMode('cover')}
                    className={`flex-1 rounded-lg py-2 text-xs ${
                      fitMode === 'cover' ? 'bg-violet-600 text-white' : 'border border-white/10 text-[#A1A8C0]'
                    }`}
                  >
                    Smart Cover
                  </button>
                </div>
              </div>
            </div>
            <label className="mt-3 flex items-center gap-2 text-xs text-[#A1A8C0]">
              <input
                type="checkbox"
                checked={showSafeZones}
                onChange={(e) => setShowSafeZones(e.target.checked)}
                className="accent-violet-500"
              />
              Show platform safe-zone guides in preview
            </label>
          </div>

          <div className="rounded-2xl border border-white/[0.08] bg-[#11131E] p-5 sm:p-6">
            <h3 className="font-display text-lg font-semibold text-white">AI Hook, Script & Hashtag Pack</h3>
            <p className="mt-1 text-xs text-[#717994]">
              Generate platform-native hooks, beat-by-beat pacing, caption copy, and hashtags with Gemini Helium.
            </p>
            <textarea
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              rows={3}
              className="mt-4 w-full rounded-xl border border-white/10 bg-[#0B0D16] px-3.5 py-2.5 text-sm text-white outline-none focus:border-violet-500/60"
            />
            {error && <p className="mt-2 text-xs text-rose-300">{error}</p>}
            <div className="mt-3 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={handleGenerateCopy}
                disabled={generating}
                className="vision-gradient-btn inline-flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-semibold text-white disabled:opacity-50"
              >
                {generating ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Sparkles className="h-3.5 w-3.5" />}
                Generate {platform.label} Pack
              </button>
              {copyPack && (
                <>
                  <button
                    type="button"
                    onClick={() => downloadTextFile(`${platformId}-pack.md`, copyPack, 'text/markdown')}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 px-3 py-2 text-xs text-white hover:bg-white/5"
                  >
                    <Download className="h-3.5 w-3.5" />
                    Download
                  </button>
                  <button
                    type="button"
                    onClick={handleSave}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 px-3 py-2 text-xs text-white hover:bg-white/5"
                  >
                    <Save className="h-3.5 w-3.5" />
                    Save
                  </button>
                </>
              )}
              {savedNotice && <span className="self-center text-xs text-emerald-300">Saved</span>}
            </div>
            {copyPack && (
              <div className="mt-4 max-h-72 overflow-y-auto vision-subtle-scroll whitespace-pre-wrap rounded-xl border border-white/[0.08] bg-[#0B0D16] p-4 text-xs leading-relaxed text-[#E2E6F5]">
                {copyPack}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
