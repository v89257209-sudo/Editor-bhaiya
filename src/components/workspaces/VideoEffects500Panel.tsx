import { useEffect, useMemo, useRef, useState } from 'react';
import { Check, Clock, Heart, Plus, Search, Sliders, Sparkles, Trash2, X } from 'lucide-react';
import {
  findVideoEffectById,
  searchVideoEffects,
  VIDEO_EFFECTS_500,
  VIDEO_FX_CATEGORIES,
  type VideoEffectItem,
  type VideoFxCategory,
} from '../../data/videoEffects500';
import {
  buildCombinedFilterCss,
  computeCombinedMotion,
  renderActiveEffectsOverlays,
} from '../../lib/realEffectsRenderer';

const FX_FAVS_KEY = 'vision_fx_favorites_v1';
const FX_RECENT_KEY = 'vision_fx_recent_v1';

function readIds(key: string): string[] {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((x) => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

function writeIds(key: string, ids: string[]) {
  try {
    localStorage.setItem(key, JSON.stringify(ids.slice(0, 80)));
  } catch {
    // ignore storage quota
  }
}

/** Real animated mini-canvas rendering the actual video effect (filter + motion + particles/overlay) */
function FxLivePreviewCanvas({ fx }: { fx: VideoEffectItem }) {
  const ref = useRef<HTMLCanvasElement | null>(null);
  const [hovered, setHovered] = useState(false);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const w = canvas.width;
    const h = canvas.height;
    let raf = 0;
    const start = performance.now();

    const drawFrame = (sec: number) => {
      ctx.save();
      ctx.clearRect(0, 0, w, h);

      // Base simulated subject scene with real CSS color grading filter
      ctx.filter = buildCombinedFilterCss([fx], 0.9);
      const motion = computeCombinedMotion([fx], sec, 4, 0.85, 1.1, Math.pow(Math.max(0, Math.sin(sec * 5)), 3));
      ctx.translate(w / 2 + motion.offsetX * w, h / 2 + motion.offsetY * h);
      ctx.rotate(motion.rotationRad);
      ctx.scale(motion.scale, motion.scale);

      const bg = ctx.createLinearGradient(-w / 2, -h / 2, w / 2, h / 2);
      bg.addColorStop(0, fx.previewFrom);
      bg.addColorStop(1, fx.previewTo);
      ctx.fillStyle = bg;
      ctx.fillRect(-w, -h, w * 2, h * 2);

      // Glowing horizon silhouette so zoom/tilt/blur/color grades are unmistakably visible
      const sun = ctx.createRadialGradient(0, -h * 0.1, 2, 0, -h * 0.1, w * 0.42);
      sun.addColorStop(0, `${fx.accent}DD`);
      sun.addColorStop(0.55, `${fx.accent}35`);
      sun.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = sun;
      ctx.beginPath();
      ctx.arc(0, -h * 0.1, w * 0.45, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = 'rgba(0,0,0,0.45)';
      ctx.beginPath();
      ctx.arc(0, h * 0.16, w * 0.16, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(0, h * 0.44, w * 0.34, h * 0.25, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // Draw actual animated overlay (particles, lightning, petals, aura, rays, flash...)
      const beat = Math.pow(Math.max(0, Math.sin(sec * 5.2)), 4);
      renderActiveEffectsOverlays(ctx, w, h, [fx], sec, 0.9, 1.0, beat, true);

      // Mini title preview if text effect
      if (fx.textStyle && fx.textStyle !== 'none') {
        ctx.save();
        ctx.font = '800 13px "Plus Jakarta Sans", system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = fx.textStyle === 'gold' ? '#FDE047' : fx.textStyle === 'fire' ? '#FB923C' : fx.textStyle === 'crimson' ? '#F87171' : '#FFFFFF';
        ctx.shadowColor = fx.accent;
        ctx.shadowBlur = 10;
        ctx.fillText('FX', w / 2, h * 0.5);
        ctx.restore();
      }
    };

    // Always render 1 rich frame; animate smoothly on hover or continuously for small batches
    drawFrame(1.25);
    if (hovered) {
      const loop = (now: number) => {
        drawFrame((now - start) / 1000 + 1.25);
        raf = window.requestAnimationFrame(loop);
      };
      raf = window.requestAnimationFrame(loop);
    }

    return () => {
      if (raf) window.cancelAnimationFrame(raf);
    };
  }, [fx, hovered]);

  return (
    <canvas
      ref={ref}
      width={120}
      height={74}
      onPointerEnter={() => setHovered(true)}
      onPointerLeave={() => setHovered(false)}
      className="h-[62px] w-full rounded-lg border border-white/10 bg-black object-cover"
    />
  );
}

interface Props {
  appliedEffectIds: string[];
  effectIntensity: number;
  animationTiming: number;
  onToggleEffect: (id: string) => void;
  onClearAllEffects: () => void;
  onChangeIntensity: (val: number) => void;
  onChangeTiming: (val: number) => void;
}

export function VideoEffects500Panel({
  appliedEffectIds,
  effectIntensity,
  animationTiming,
  onToggleEffect,
  onClearAllEffects,
  onChangeIntensity,
  onChangeTiming,
}: Props) {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<VideoFxCategory | 'All' | 'Favorites' | 'Recent'>('All');
  const [visibleCount, setVisibleCount] = useState(24);
  const [favorites, setFavorites] = useState<string[]>(() => readIds(FX_FAVS_KEY));
  const [recent, setRecent] = useState<string[]>(() => readIds(FX_RECENT_KEY));

  const appliedSet = useMemo(() => new Set(appliedEffectIds), [appliedEffectIds]);
  const favSet = useMemo(() => new Set(favorites), [favorites]);

  const results = useMemo(
    () => searchVideoEffects(query, category, favorites, recent),
    [query, category, favorites, recent]
  );

  useEffect(() => {
    setVisibleCount(24);
  }, [query, category]);

  const toggleFav = (id: string) => {
    setFavorites((prev) => {
      const next = prev.includes(id) ? prev.filter((x) => x !== id) : [id, ...prev];
      writeIds(FX_FAVS_KEY, next);
      return next;
    });
  };

  const handleApply = (id: string) => {
    onToggleEffect(id);
    setRecent((prev) => {
      const next = [id, ...prev.filter((x) => x !== id)].slice(0, 30);
      writeIds(FX_RECENT_KEY, next);
      return next;
    });
  };

  const shown = results.slice(0, visibleCount);

  return (
    <div className="mt-3 space-y-2.5">
      {/* Active Applied Effects + Intensity & Animation Timing Controls */}
      <div className="rounded-xl border border-violet-400/35 bg-[#15122b] p-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-violet-200">
            <Sparkles className="h-3.5 w-3.5 text-fuchsia-300" />
            Active Video Effects ({appliedEffectIds.length} / 6)
          </span>
          {appliedEffectIds.length > 0 && (
            <button
              type="button"
              onClick={onClearAllEffects}
              className="text-[10px] font-medium text-rose-300 hover:underline"
            >
              Clear All
            </button>
          )}
        </div>

        {appliedEffectIds.length > 0 ? (
          <div className="mt-1.5 flex flex-wrap gap-1.5">
            {appliedEffectIds.map((id) => {
              const fx = findVideoEffectById(id);
              if (!fx) return null;
              return (
                <span
                  key={id}
                  className="inline-flex items-center gap-1 rounded-full border border-fuchsia-400/40 bg-fuchsia-500/20 px-2.5 py-0.5 text-[10px] font-semibold text-white"
                >
                  {fx.name}
                  <button
                    type="button"
                    onClick={() => onToggleEffect(id)}
                    aria-label={`Remove ${fx.name}`}
                    className="text-fuchsia-200 hover:text-rose-300"
                  >
                    <Trash2 className="h-2.5 w-2.5" />
                  </button>
                </span>
              );
            })}
          </div>
        ) : (
          <p className="mt-1 text-[10.5px] text-[#94A3B8]">
            Stack up to 6 real effects below — lightning, fire, 3D zoom, particles, devotional aura & pro color grades.
          </p>
        )}

        {/* Intensity & Animation Timing Sliders */}
        <div className="mt-2.5 grid grid-cols-2 gap-3 border-t border-white/10 pt-2">
          <label className="block space-y-0.5 text-[9.5px] text-[#B8C0D8]">
            <span className="inline-flex items-center gap-1">
              <Sliders className="h-2.5 w-2.5" /> Effect Intensity ({Math.round(effectIntensity * 100)}%)
            </span>
            <input
              type="range"
              min={0.1}
              max={1.5}
              step={0.05}
              value={effectIntensity}
              onChange={(e) => onChangeIntensity(Number(e.target.value))}
              className="w-full accent-fuchsia-500"
            />
          </label>
          <label className="block space-y-0.5 text-[9.5px] text-[#B8C0D8]">
            <span>Animation Speed ({animationTiming.toFixed(1)}×)</span>
            <input
              type="range"
              min={0.4}
              max={2.0}
              step={0.1}
              value={animationTiming}
              onChange={(e) => onChangeTiming(Number(e.target.value))}
              className="w-full accent-sky-400"
            />
          </label>
        </div>
      </div>

      {/* Search All 540+ Effects (Hindi + Hinglish + English) */}
      <div className="relative">
        <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#94A3B8]" />
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={`Search ${VIDEO_EFFECTS_500.length} effects (Hindi/English): lightning, fire, 3d, बारिश, महादेव, hdr...`}
          className="w-full rounded-xl border border-white/10 bg-[#090B14] py-2 pl-8 pr-8 text-xs text-white outline-none focus:border-fuchsia-400"
        />
        {query && (
          <button
            type="button"
            onClick={() => setQuery('')}
            aria-label="Clear effect search"
            className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#94A3B8] hover:text-white"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        )}
      </div>

      {/* Category Pills */}
      <div className="flex gap-1 overflow-x-auto pb-1 vision-subtle-scroll">
        {(
          [
            { id: 'All', label: `All (${VIDEO_EFFECTS_500.length})` },
            { id: 'Favorites', label: `★ Fav (${favorites.length})` },
            { id: 'Recent', label: `Recent (${recent.length})` },
          ] as const
        ).map((c) => (
          <button
            key={c.id}
            type="button"
            onClick={() => setCategory(c.id)}
            className={`inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-1 text-[10px] font-semibold transition ${
              category === c.id
                ? 'bg-fuchsia-600 text-white'
                : 'border border-white/10 bg-[#14182b] text-[#A8B2CC] hover:text-white'
            }`}
          >
            {c.id === 'Recent' && <Clock className="h-2.5 w-2.5" />}
            {c.label}
          </button>
        ))}
        {VIDEO_FX_CATEGORIES.map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => setCategory(cat)}
            className={`shrink-0 whitespace-nowrap rounded-full px-2.5 py-1 text-[10px] font-semibold transition ${
              category === cat
                ? 'bg-violet-600 text-white'
                : 'border border-white/10 bg-[#14182b] text-[#A8B2CC] hover:text-white'
            }`}
          >
            {cat.replace(' Effects', '').replace('Professional ', 'Pro ')}
          </button>
        ))}
      </div>

      <p className="text-[9.5px] text-[#94A3B8]">
        Showing {shown.length} of {results.length} matching effects (hover any card for live animation preview)
      </p>

      {/* Live Preview Effects Grid */}
      <div className="max-h-72 overflow-y-auto pr-0.5 vision-subtle-scroll">
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          {shown.map((fx) => {
            const isApplied = appliedSet.has(fx.id);
            const isFav = favSet.has(fx.id);
            return (
              <div
                key={fx.id}
                className={`flex flex-col rounded-xl border p-1.5 transition ${
                  isApplied
                    ? 'border-fuchsia-400/70 bg-fuchsia-500/15 shadow'
                    : 'border-white/[0.08] bg-[#13172a] hover:border-white/25'
                }`}
              >
                <div className="relative">
                  <FxLivePreviewCanvas fx={fx} />
                  <button
                    type="button"
                    onClick={() => toggleFav(fx.id)}
                    aria-label={isFav ? 'Remove favorite' : 'Add favorite'}
                    className={`absolute right-1 top-1 rounded-full bg-black/65 p-1 backdrop-blur transition ${
                      isFav ? 'text-rose-400' : 'text-white/75 hover:text-white'
                    }`}
                  >
                    <Heart className={`h-3 w-3 ${isFav ? 'fill-rose-400' : ''}`} />
                  </button>
                </div>
                <p className="mt-1 truncate text-[10.5px] font-bold text-white">{fx.name}</p>
                <p className="truncate text-[8.5px] text-[#94A3B8]">{fx.category.replace(' Effects', '')}</p>
                <button
                  type="button"
                  onClick={() => handleApply(fx.id)}
                  className={`mt-1.5 inline-flex w-full items-center justify-center gap-1 rounded-lg py-1 text-[9.5px] font-bold transition ${
                    isApplied
                      ? 'bg-emerald-600 text-white hover:bg-rose-600'
                      : 'bg-violet-600 text-white hover:bg-violet-500'
                  }`}
                >
                  {isApplied ? <Check className="h-3 w-3" /> : <Plus className="h-3 w-3" />}
                  {isApplied ? 'Applied' : 'Apply Effect'}
                </button>
              </div>
            );
          })}
        </div>

        {results.length === 0 && (
          <p className="py-6 text-center text-xs text-[#94A3B8]">
            No effects match &ldquo;{query}&rdquo;. Try &ldquo;lightning&rdquo;, &ldquo;fire&rdquo;, &ldquo;3d&rdquo;, &ldquo;mahadev&rdquo;, or &ldquo;hdr&rdquo;.
          </p>
        )}

        {shown.length < results.length && (
          <button
            type="button"
            onClick={() => setVisibleCount((n) => n + 24)}
            className="mt-2.5 w-full rounded-xl border border-white/15 bg-white/[0.06] py-2 text-[11px] font-semibold text-white hover:bg-white/[0.12]"
          >
            Load More Effects ({results.length - shown.length} remaining)
          </button>
        )}
      </div>
    </div>
  );
}
