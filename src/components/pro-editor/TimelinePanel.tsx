import { useRef, useState } from 'react';
import {
  Copy,
  Eye,
  EyeOff,
  Lock,
  Magnet,
  Merge,
  Music,
  Plus,
  Scissors,
  Trash2,
  Type,
  Unlock,
  Video,
  Volume2,
  VolumeX,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { TimelineClip, TimelineTrack, TrackType } from './types';
import { formatTimecode } from './renderEngine';

interface Props {
  tracks: TimelineTrack[];
  clips: TimelineClip[];
  selectedClipId: string | null;
  currentTime: number;
  totalDuration: number;
  fps: number;
  zoom: number;
  snapEnabled: boolean;
  beatMarkers: number[];
  sceneMarkers: number[];
  waveforms: Record<string, number[]>;
  onSelectClip: (id: string | null) => void;
  onSeek: (time: number) => void;
  onZoomChange: (z: number) => void;
  onToggleSnap: () => void;
  onMoveClip: (clipId: string, newStartTime: number) => void;
  onTrimClip: (clipId: string, side: 'left' | 'right', deltaSec: number) => void;
  onDragStart?: () => void;
  onSplit: () => void;
  onDelete: () => void;
  onDuplicate: () => void;
  onMergeAdjacent: () => void;
  onAddTrack: (type: TrackType) => void;
  onToggleTrack: (trackId: string, field: 'muted' | 'hidden' | 'locked') => void;
  onRenameTrack?: (trackId: string, newName: string) => void;
}

export function TimelinePanel({
  tracks,
  clips,
  selectedClipId,
  currentTime,
  totalDuration,
  fps,
  zoom,
  snapEnabled,
  beatMarkers,
  sceneMarkers,
  waveforms,
  onSelectClip,
  onSeek,
  onZoomChange,
  onToggleSnap,
  onMoveClip,
  onTrimClip,
  onDragStart,
  onSplit,
  onDelete,
  onDuplicate,
  onMergeAdjacent,
  onAddTrack,
  onToggleTrack,
  onRenameTrack,
}: Props) {
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const pxPerSec = Math.max(28, Math.round(zoom * 64));
  const timelineLength = Math.max(18, Math.ceil(totalDuration + 6));
  const timelineWidth = timelineLength * pxPerSec;

  const [editingTrackId, setEditingTrackId] = useState<string | null>(null);
  const [editingTrackName, setEditingTrackName] = useState('');

  const commitTrackRename = (trackId: string) => {
    const trimmed = editingTrackName.trim().slice(0, 28);
    if (trimmed && onRenameTrack) onRenameTrack(trackId, trimmed);
    setEditingTrackId(null);
  };

  const [dragState, setDragState] = useState<{
    clipId: string;
    mode: 'move' | 'trim_l' | 'trim_r';
    startX: number;
    origStart: number;
  } | null>(null);

  const getSnapTime = (rawTime: number, excludeClipId: string): number => {
    if (!snapEnabled) return Math.max(0, rawTime);
    const targets: number[] = [0, currentTime, ...beatMarkers, ...sceneMarkers];
    clips.forEach((c) => {
      if (c.id !== excludeClipId) {
        targets.push(c.startTime, c.startTime + c.duration);
      }
    });
    const threshold = 10 / pxPerSec;
    for (const target of targets) {
      if (Math.abs(rawTime - target) <= threshold) return Math.max(0, target);
    }
    return Math.max(0, rawTime);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragState) return;
    const dx = e.clientX - dragState.startX;
    const dt = dx / pxPerSec;
    if (dragState.mode === 'move') {
      const snapped = getSnapTime(dragState.origStart + dt, dragState.clipId);
      onMoveClip(dragState.clipId, Number(snapped.toFixed(2)));
    } else if (dragState.mode === 'trim_l') {
      onTrimClip(dragState.clipId, 'left', dt);
      setDragState({ ...dragState, startX: e.clientX });
    } else {
      onTrimClip(dragState.clipId, 'right', dt);
      setDragState({ ...dragState, startX: e.clientX });
    }
  };

  const handlePointerUp = () => {
    if (dragState) setDragState(null);
  };

  const handleRulerClick = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - rect.left;
    onSeek(Math.max(0, Math.min(timelineLength, x / pxPerSec)));
  };

  const clipColorClass = (type: TimelineClip['type']) => {
    switch (type) {
      case 'text':
        return 'from-fuchsia-600/80 to-violet-600/80 border-fuchsia-300/40';
      case 'audio':
        return 'from-emerald-600/80 to-teal-600/80 border-emerald-300/40';
      case 'image':
        return 'from-sky-600/80 to-indigo-600/80 border-sky-300/40';
      default:
        return 'from-violet-600/85 to-blue-600/85 border-violet-300/45';
    }
  };

  return (
    <div
      className="flex flex-col rounded-2xl border border-white/[0.08] bg-[#0E101A] select-none"
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerLeave={handlePointerUp}
    >
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.07] px-3 py-2.5 sm:px-4">
        <div className="flex flex-wrap items-center gap-1.5">
          <ToolBtn icon={Scissors} label="Split" onClick={onSplit} disabled={!selectedClipId} />
          <ToolBtn icon={Copy} label="Duplicate" onClick={onDuplicate} disabled={!selectedClipId} />
          <ToolBtn icon={Merge} label="Merge" onClick={onMergeAdjacent} disabled={!selectedClipId} />
          <ToolBtn icon={Trash2} label="Cut" onClick={onDelete} disabled={!selectedClipId} danger />
          <div className="mx-1 hidden h-4 w-px bg-white/10 sm:block" />
          <button
            type="button"
            onClick={onToggleSnap}
            className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-[11px] font-medium transition ${
              snapEnabled
                ? 'bg-sky-500/20 text-sky-200 border border-sky-400/35'
                : 'border border-white/10 text-[#717994] hover:text-white'
            }`}
          >
            <Magnet className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Snap</span>
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => onAddTrack('video')}
              className="inline-flex items-center gap-1 rounded-md border border-white/10 px-2 py-1 text-[10px] text-[#A1A8C0] hover:text-white"
            >
              <Plus className="h-3 w-3" /> Video
            </button>
            <button
              type="button"
              onClick={() => onAddTrack('text')}
              className="inline-flex items-center gap-1 rounded-md border border-white/10 px-2 py-1 text-[10px] text-[#A1A8C0] hover:text-white"
            >
              <Plus className="h-3 w-3" /> Text
            </button>
            <button
              type="button"
              onClick={() => onAddTrack('audio')}
              className="inline-flex items-center gap-1 rounded-md border border-white/10 px-2 py-1 text-[10px] text-[#A1A8C0] hover:text-white"
            >
              <Plus className="h-3 w-3" /> Audio
            </button>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => onZoomChange(Math.max(0.5, Number((zoom - 0.25).toFixed(2))))}
              aria-label="Zoom out timeline"
              className="rounded-md p-1 text-[#717994] hover:bg-white/5 hover:text-white"
            >
              <ZoomOut className="h-3.5 w-3.5" />
            </button>
            <input
              type="range"
              min={0.5}
              max={3}
              step={0.1}
              value={zoom}
              onChange={(e) => onZoomChange(Number(e.target.value))}
              className="w-16 sm:w-24 accent-violet-500"
            />
            <button
              type="button"
              onClick={() => onZoomChange(Math.min(3, Number((zoom + 0.25).toFixed(2))))}
              aria-label="Zoom in timeline"
              className="rounded-md p-1 text-[#717994] hover:bg-white/5 hover:text-white"
            >
              <ZoomIn className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* Tracks grid: Fixed header column + scrollable lanes */}
      <div className="flex overflow-hidden">
        {/* Track Labels Column */}
        <div className="w-28 shrink-0 border-r border-white/[0.07] bg-[#0B0D16] sm:w-40">
          <div className="flex h-7 items-center border-b border-white/[0.06] px-2.5 font-mono text-[10px] tabular-nums text-[#717994]">
            {formatTimecode(currentTime, fps)}
          </div>
          {tracks.map((track) => (
            <div
              key={track.id}
              className="flex h-12 items-center justify-between border-b border-white/[0.05] px-2 sm:px-2.5"
            >
              <div className="flex min-w-0 items-center gap-1.5">
                {track.type === 'audio' ? (
                  <Music className="h-3 w-3 shrink-0 text-emerald-400" />
                ) : track.type === 'text' ? (
                  <Type className="h-3 w-3 shrink-0 text-fuchsia-400" />
                ) : (
                  <Video className="h-3 w-3 shrink-0 text-violet-400" />
                )}
                {editingTrackId === track.id ? (
                  <input
                    value={editingTrackName}
                    autoFocus
                    onChange={(e) => setEditingTrackName(e.target.value)}
                    onBlur={() => commitTrackRename(track.id)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') commitTrackRename(track.id);
                      if (e.key === 'Escape') setEditingTrackId(null);
                    }}
                    className="w-full min-w-0 rounded bg-white/10 px-1 py-0.5 text-[10px] text-white outline-none sm:text-[11px]"
                    aria-label="Rename track"
                  />
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      if (!onRenameTrack) return;
                      setEditingTrackId(track.id);
                      setEditingTrackName(track.name);
                    }}
                    title="Click to rename track"
                    className="truncate text-left text-[10px] font-medium text-[#CBD5E1] hover:text-white sm:text-[11px]"
                  >
                    {track.name}
                  </button>
                )}
              </div>
              <div className="flex items-center gap-0.5 shrink-0">
                {track.type === 'audio' ? (
                  <button
                    type="button"
                    onClick={() => onToggleTrack(track.id, 'muted')}
                    className={`rounded p-1 ${track.muted ? 'text-rose-400' : 'text-[#5B637E] hover:text-white'}`}
                    aria-label="Toggle mute"
                  >
                    {track.muted ? <VolumeX className="h-3 w-3" /> : <Volume2 className="h-3 w-3" />}
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => onToggleTrack(track.id, 'hidden')}
                    className={`rounded p-1 ${track.hidden ? 'text-rose-400' : 'text-[#5B637E] hover:text-white'}`}
                    aria-label="Toggle visibility"
                  >
                    {track.hidden ? <EyeOff className="h-3 w-3" /> : <Eye className="h-3 w-3" />}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => onToggleTrack(track.id, 'locked')}
                  className={`rounded p-1 ${track.locked ? 'text-amber-400' : 'text-[#5B637E] hover:text-white'}`}
                  aria-label="Toggle lock"
                >
                  {track.locked ? <Lock className="h-3 w-3" /> : <Unlock className="h-3 w-3" />}
                </button>
              </div>
            </div>
          ))}
        </div>

        {/* Scrollable Time Ruler & Clip Lanes */}
        <div ref={scrollRef} className="relative flex-1 overflow-x-auto vision-subtle-scroll">
          <div className="relative" style={{ width: timelineWidth }}>
            {/* Ruler */}
            <div
              onClick={handleRulerClick}
              className="relative h-7 cursor-pointer border-b border-white/[0.06] bg-[#0B0D16]"
            >
              {Array.from({ length: timelineLength + 1 }).map((_, sec) => (
                <div
                  key={sec}
                  className="absolute top-0 bottom-0 border-l border-white/[0.08] pl-1 font-mono text-[9px] tabular-nums text-[#717994]"
                  style={{ left: sec * pxPerSec }}
                >
                  {sec}s
                </div>
              ))}
              {/* Beat markers */}
              {beatMarkers.map((bt, idx) => (
                <div
                  key={`b_${idx}`}
                  title={`Beat @ ${bt}s`}
                  className="absolute bottom-0 h-2.5 w-1 -translate-x-1/2 rounded-t bg-sky-400"
                  style={{ left: bt * pxPerSec }}
                />
              ))}
              {/* Scene markers */}
              {sceneMarkers.map((st, idx) => (
                <div
                  key={`s_${idx}`}
                  title={`Scene @ ${st}s`}
                  className="absolute top-0 h-2 w-1.5 -translate-x-1/2 rounded-b bg-amber-400"
                  style={{ left: st * pxPerSec }}
                />
              ))}
            </div>

            {/* Track Lanes */}
            {tracks.map((track) => {
              const trackClips = clips.filter((c) => c.trackId === track.id);
              return (
                <div
                  key={track.id}
                  className="relative h-12 border-b border-white/[0.05] bg-[#0E101A]/80"
                >
                  {trackClips.map((clip) => {
                    const selected = clip.id === selectedClipId;
                    const left = clip.startTime * pxPerSec;
                    const width = Math.max(26, clip.duration * pxPerSec);
                    const peaks = waveforms[clip.id];
                    return (
                      <div
                        key={clip.id}
                        onPointerDown={(e) => {
                          if (track.locked) return;
                          e.stopPropagation();
                          e.currentTarget.setPointerCapture?.(e.pointerId);
                          onDragStart?.();
                          onSelectClip(clip.id);
                          setDragState({
                            clipId: clip.id,
                            mode: 'move',
                            startX: e.clientX,
                            origStart: clip.startTime,
                          });
                        }}
                        className={`group touch-none absolute top-1.5 bottom-1.5 flex items-center overflow-hidden rounded-lg border bg-gradient-to-r px-2.5 text-[11px] font-medium text-white shadow-sm cursor-grab active:cursor-grabbing ${clipColorClass(
                          clip.type
                        )} ${selected ? 'ring-2 ring-white ring-offset-1 ring-offset-[#0E101A]' : ''}`}
                        style={{ left, width }}
                      >
                        {/* Left Trim Handle */}
                        <div
                          onPointerDown={(e) => {
                            if (track.locked) return;
                            e.stopPropagation();
                            e.currentTarget.setPointerCapture?.(e.pointerId);
                            onDragStart?.();
                            onSelectClip(clip.id);
                            setDragState({
                              clipId: clip.id,
                              mode: 'trim_l',
                              startX: e.clientX,
                              origStart: clip.startTime,
                            });
                          }}
                          className="touch-none absolute inset-y-0 left-0 w-3 cursor-ew-resize bg-white/0 hover:bg-white/40"
                        />

                        {/* Audio Waveform */}
                        {peaks && peaks.length > 0 && (
                          <div className="pointer-events-none absolute inset-0 flex items-center gap-[1px] px-1 opacity-35">
                            {peaks.slice(0, 64).map((p, i) => (
                              <div
                                key={i}
                                className="flex-1 rounded-full bg-white"
                                style={{ height: `${Math.max(12, Math.round(p * 85))}%` }}
                              />
                            ))}
                          </div>
                        )}

                        <span className="relative z-10 truncate">{clip.name}</span>

                        {/* Keyframe diamonds */}
                        {clip.keyframes.map((kf) => (
                          <span
                            key={kf.id}
                            title={`Keyframe @ ${kf.timeOffset.toFixed(1)}s`}
                            className="pointer-events-none absolute bottom-1 h-1.5 w-1.5 -translate-x-1/2 rotate-45 bg-amber-300"
                            style={{
                              left: `${Math.min(96, Math.max(4, (kf.timeOffset / Math.max(0.1, clip.duration)) * 100))}%`,
                            }}
                          />
                        ))}

                        {/* Right Trim Handle */}
                        <div
                          onPointerDown={(e) => {
                            if (track.locked) return;
                            e.stopPropagation();
                            e.currentTarget.setPointerCapture?.(e.pointerId);
                            onDragStart?.();
                            onSelectClip(clip.id);
                            setDragState({
                              clipId: clip.id,
                              mode: 'trim_r',
                              startX: e.clientX,
                              origStart: clip.startTime,
                            });
                          }}
                          className="touch-none absolute inset-y-0 right-0 w-3 cursor-ew-resize bg-white/0 hover:bg-white/40"
                        />
                      </div>
                    );
                  })}
                </div>
              );
            })}

            {/* Playhead line */}
            <div
              className="pointer-events-none absolute top-0 bottom-0 z-20 w-[2px] bg-sky-400 shadow-[0_0_8px_rgba(56,189,248,0.8)]"
              style={{ left: currentTime * pxPerSec }}
            >
              <div className="h-2.5 w-2.5 -translate-x-[4px] rounded-b-sm bg-sky-400" />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function ToolBtn({
  icon: Icon,
  label,
  onClick,
  disabled,
  danger,
}: {
  icon: typeof Scissors;
  label: string;
  onClick: () => void;
  disabled?: boolean;
  danger?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-[11px] font-medium transition disabled:cursor-not-allowed disabled:opacity-35 ${
        danger
          ? 'border-rose-500/25 bg-rose-500/10 text-rose-200 hover:bg-rose-500/20'
          : 'border-white/10 bg-[#151828] text-[#E2E6F5] hover:border-violet-400/40'
      }`}
    >
      <Icon className="h-3.5 w-3.5" />
      <span className="hidden sm:inline">{label}</span>
    </button>
  );
}
