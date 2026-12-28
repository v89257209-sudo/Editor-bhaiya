import { useEffect, useRef, useState } from 'react';
import { Download, Mic, Monitor, Pause, Play, Square } from 'lucide-react';

export function ScreenRecorderWorkspace() {
  const [recording, setRecording] = useState(false);
  const [paused, setPaused] = useState(false);
  const [includeMic, setIncludeMic] = useState(true);
  const [seconds, setSeconds] = useState(0);
  const [recordedUrl, setRecordedUrl] = useState<string | null>(null);
  const [recordedExt, setRecordedExt] = useState<'webm' | 'mp4'>('webm');
  const [error, setError] = useState<string | null>(null);

  const recorderRef = useRef<MediaRecorder | null>(null);
  const recordedUrlRef = useRef<string | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    if (recording && !paused) {
      timerRef.current = window.setInterval(() => setSeconds((s) => s + 1), 1000);
    } else if (timerRef.current) {
      window.clearInterval(timerRef.current);
    }
    return () => {
      if (timerRef.current) window.clearInterval(timerRef.current);
    };
  }, [recording, paused]);

  useEffect(() => {
    return () => {
      if (recorderRef.current && recorderRef.current.state !== 'inactive') {
        recorderRef.current.stop();
      }
      if (recordedUrlRef.current) URL.revokeObjectURL(recordedUrlRef.current);
    };
  }, []);

  const startCapture = async () => {
    setError(null);
    if (!navigator.mediaDevices || !navigator.mediaDevices.getDisplayMedia) {
      setError('Screen capture is not supported by this browser.');
      return;
    }
    try {
      const displayStream = await navigator.mediaDevices.getDisplayMedia({
        video: true,
        audio: true,
      });

      const tracks = [...displayStream.getTracks()];
      if (includeMic) {
        try {
          const mic = await navigator.mediaDevices.getUserMedia({ audio: true });
          tracks.push(...mic.getAudioTracks());
        } catch {
          // Proceed without mic if denied
        }
      }

      const combined = new MediaStream(tracks);
      const preferredTypes = [
        'video/webm;codecs=vp9,opus',
        'video/webm;codecs=vp8,opus',
        'video/webm',
        'video/mp4',
      ];
      const supportedMime =
        typeof MediaRecorder !== 'undefined'
          ? preferredTypes.find((t) => MediaRecorder.isTypeSupported(t))
          : undefined;
      const rec = supportedMime
        ? new MediaRecorder(combined, { mimeType: supportedMime })
        : new MediaRecorder(combined);
      chunksRef.current = [];
      rec.ondataavailable = (e) => {
        if (e.data.size > 0) chunksRef.current.push(e.data);
      };
      rec.onstop = () => {
        const mime = rec.mimeType || supportedMime || 'video/webm';
        const blob = new Blob(chunksRef.current, { type: mime });
        if (recordedUrlRef.current) URL.revokeObjectURL(recordedUrlRef.current);
        const nextUrl = URL.createObjectURL(blob);
        recordedUrlRef.current = nextUrl;
        setRecordedExt(mime.includes('mp4') ? 'mp4' : 'webm');
        setRecordedUrl(nextUrl);
        tracks.forEach((t) => t.stop());
        setRecording(false);
        setPaused(false);
      };

      displayStream.getVideoTracks()[0].addEventListener('ended', () => {
        if (rec.state !== 'inactive') rec.stop();
      });

      rec.start();
      recorderRef.current = rec;
      setSeconds(0);
      setRecording(true);
      setPaused(false);
    } catch {
      setError('Screen recording permission was cancelled or blocked in this preview frame. Open in a dedicated browser tab to capture.');
    }
  };

  const togglePause = () => {
    const rec = recorderRef.current;
    if (!rec) return;
    if (rec.state === 'recording') {
      rec.pause();
      setPaused(true);
    } else if (rec.state === 'paused') {
      rec.resume();
      setPaused(false);
    }
  };

  const stopCapture = () => {
    if (recorderRef.current && recorderRef.current.state !== 'inactive') {
      recorderRef.current.stop();
    }
  };

  const fmt = `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`;

  return (
    <div className="rounded-2xl border border-white/[0.08] bg-[#11131E] p-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h3 className="font-display text-xl font-semibold text-white">Browser Screen Recorder</h3>
          <p className="mt-1 text-xs text-[#A1A8C0]">
            Capture your entire screen, application window, or browser tab with optional microphone narration.
          </p>
        </div>
        <div className="font-mono text-lg tabular-nums text-violet-300">{fmt}</div>
      </div>

      <div className="mt-5 flex flex-wrap items-center gap-3">
        <label className="inline-flex items-center gap-2 rounded-lg border border-white/10 bg-[#0B0D16] px-3 py-2 text-xs text-[#CBD5E1]">
          <input
            type="checkbox"
            checked={includeMic}
            disabled={recording}
            onChange={(e) => setIncludeMic(e.target.checked)}
            className="accent-violet-500"
          />
          <Mic className="h-3.5 w-3.5 text-violet-300" />
          Include Microphone
        </label>

        {!recording ? (
          <button
            type="button"
            onClick={startCapture}
            className="vision-gradient-btn inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-sm font-semibold text-white"
          >
            <Monitor className="h-4 w-4" />
            Start Recording
          </button>
        ) : (
          <>
            <button
              type="button"
              onClick={togglePause}
              className="inline-flex items-center gap-2 rounded-xl border border-white/15 bg-white/[0.06] px-4 py-2.5 text-sm font-medium text-white"
            >
              {paused ? <Play className="h-4 w-4" /> : <Pause className="h-4 w-4" />}
              {paused ? 'Resume' : 'Pause'}
            </button>
            <button
              type="button"
              onClick={stopCapture}
              className="inline-flex items-center gap-2 rounded-xl bg-rose-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-rose-500"
            >
              <Square className="h-3.5 w-3.5" />
              Stop & Save
            </button>
          </>
        )}
      </div>

      {error && (
        <div className="mt-4 rounded-xl border border-amber-400/25 bg-amber-500/10 p-3.5 text-xs text-amber-100">
          {error}
        </div>
      )}

      {recordedUrl && (
        <div className="mt-6 space-y-3 rounded-xl border border-white/10 bg-[#0B0D16] p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-medium text-white">Recorded Capture Ready</span>
            <a
              href={recordedUrl}
              download={`vision-screen-recording.${recordedExt}`}
              className="inline-flex items-center gap-1.5 rounded-lg bg-violet-600 px-3.5 py-2 text-xs font-medium text-white hover:bg-violet-500"
            >
              <Download className="h-3.5 w-3.5" />
              Download {recordedExt.toUpperCase()}
            </a>
          </div>
          <video controls src={recordedUrl} className="aspect-video w-full rounded-lg bg-black" />
        </div>
      )}
    </div>
  );
}
