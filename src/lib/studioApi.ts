import { PresentationSlide, StoryboardScene, SubtitleCue } from '../types/studio';

export interface StoryboardResponse {
  storyboard: {
    title: string;
    logline: string;
    scenes: StoryboardScene[];
  };
  model: string;
}

export interface PresentationResponse {
  deck: {
    deckTitle: string;
    deckSubtitle: string;
    slides: PresentationSlide[];
  };
  model: string;
}

export interface TtsResponse {
  audioBase64: string;
  mimeType: string;
  model: string;
}

export interface CapabilitiesResponse {
  geminiConfigured: boolean;
  features: Record<string, { available: boolean; model: string; reason?: string }>;
}

async function postJson<T>(url: string, body: Record<string, unknown>): Promise<T> {
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(typeof data?.error === 'string' ? data.error : `Request failed (HTTP ${res.status})`);
  }
  return data as T;
}

export async function fetchCapabilities(): Promise<CapabilitiesResponse> {
  const res = await fetch('/api/capabilities');
  if (!res.ok) throw new Error('Unable to check studio capabilities.');
  return res.json();
}

export function generateText(params: {
  toolId: string;
  prompt: string;
  style?: string;
  duration?: string;
  aspectRatio?: string;
  quality?: string;
  targetLanguage?: string;
}): Promise<{ output: string; model: string }> {
  return postJson('/api/ai/write', params);
}

export function generateStoryboard(params: {
  prompt: string;
  style?: string;
  duration?: string;
  aspectRatio?: string;
  sceneCount?: number;
}): Promise<StoryboardResponse> {
  return postJson('/api/ai/storyboard', params);
}

export function generatePresentation(params: {
  prompt: string;
  style?: string;
  slideCount?: number;
}): Promise<PresentationResponse> {
  return postJson('/api/ai/presentation', params);
}

export function generateSpeech(params: {
  text: string;
  voice?: string;
  secondVoice?: string;
  style?: string;
  language?: string;
  mode?: 'single' | 'dialogue';
}): Promise<TtsResponse> {
  return postJson('/api/ai/tts', params);
}

export function transcribeAudio(params: {
  audioBase64: string;
  mimeType: string;
  prompt?: string;
}): Promise<{ transcript: string; model: string }> {
  return postJson('/api/ai/transcribe', params);
}

export function translateSubtitles(params: {
  cues: SubtitleCue[];
  targetLanguage: string;
}): Promise<{ cues: SubtitleCue[]; model: string }> {
  return postJson('/api/ai/subtitles/translate', params);
}

export function base64ToBlobUrl(base64: string, mimeType: string): string {
  const byteChars = atob(base64);
  const byteNumbers = new Uint8Array(byteChars.length);
  for (let i = 0; i < byteChars.length; i += 1) {
    byteNumbers[i] = byteChars.charCodeAt(i);
  }
  const blob = new Blob([byteNumbers], { type: mimeType });
  return URL.createObjectURL(blob);
}

export function fileToBase64(file: File): Promise<{ base64: string; mimeType: string }> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      const base64 = result.includes(',') ? result.split(',')[1] : result;
      resolve({ base64, mimeType: file.type || 'application/octet-stream' });
    };
    reader.onerror = () => reject(new Error('Failed to read selected file.'));
    reader.readAsDataURL(file);
  });
}

export function downloadTextFile(filename: string, content: string, mimeType = 'text/plain;charset=utf-8') {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function downloadBlobUrl(filename: string, url: string) {
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
}

export function parseSrtOrVtt(raw: string): SubtitleCue[] {
  const cleaned = raw.replace(/^WEBVTT[^\n]*\n*/i, '').replace(/\r/g, '').trim();
  if (!cleaned) return [];
  const blocks = cleaned.split(/\n{2,}/);
  const cues: SubtitleCue[] = [];
  for (let i = 0; i < blocks.length; i += 1) {
    const lines = blocks[i].split('\n').map((l) => l.trim()).filter(Boolean);
    const timeLineIndex = lines.findIndex((line) => line.includes('-->'));
    if (timeLineIndex === -1) continue;
    const [startRaw, endRaw] = lines[timeLineIndex].split('-->').map((s) => s.trim().split(' ')[0]);
    const text = lines.slice(timeLineIndex + 1).join('\n');
    if (text) {
      cues.push({
        id: cues.length + 1,
        start: startRaw.replace('.', ','),
        end: endRaw.replace('.', ','),
        text,
      });
    }
  }
  return cues;
}

export function formatSrt(cues: SubtitleCue[]): string {
  return cues
    .map((cue, idx) => `${idx + 1}\n${cue.start} --> ${cue.end}\n${cue.text}`)
    .join('\n\n');
}

export function formatVtt(cues: SubtitleCue[]): string {
  const body = cues
    .map((cue) => `${cue.start.replace(',', '.')} --> ${cue.end.replace(',', '.')}\n${cue.text}`)
    .join('\n\n');
  return `WEBVTT\n\n${body}`;
}

export function buildPresentationHtml(title: string, subtitle: string, slides: PresentationSlide[]): string {
  const safe = (s: string) =>
    s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const slideMarkup = slides
    .map(
      (slide) => `
      <section class="slide">
        <div class="meta">Slide ${slide.slideNumber}</div>
        <h2>${safe(slide.title)}</h2>
        <p class="sub">${safe(slide.subtitle)}</p>
        <ul>${slide.bullets.map((b) => `<li>${safe(b)}</li>`).join('')}</ul>
        <div class="notes"><strong>Visual:</strong> ${safe(slide.visualDirection)}<br/><strong>Notes:</strong> ${safe(slide.speakerNotes)}</div>
      </section>`
    )
    .join('');

  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"/><title>${safe(title)}</title>
<style>
  body{margin:0;background:#09090f;color:#f4f5fa;font-family:system-ui,-apple-system,sans-serif;padding:40px 24px;}
  .wrap{max-width:960px;margin:0 auto;}
  header{margin-bottom:32px;border-bottom:1px solid rgba(255,255,255,.1);padding-bottom:20px;}
  h1{margin:0;font-size:36px;background:linear-gradient(120deg,#c4b5fd,#38bdf8);-webkit-background-clip:text;color:transparent;}
  .slide{background:#11131e;border:1px solid rgba(255,255,255,.08);border-radius:16px;padding:32px;margin-bottom:20px;}
  .meta{font-size:12px;color:#818cf8;margin-bottom:8px;}
  h2{margin:0 0 8px;font-size:26px;}
  .sub{color:#a1a8c0;margin:0 0 18px;}
  ul{margin:0 0 20px;padding-left:20px;line-height:1.7;}
  .notes{font-size:13px;color:#94a3b8;border-top:1px solid rgba(255,255,255,.08);padding-top:14px;}
</style></head><body><div class="wrap"><header><h1>${safe(title)}</h1><p class="sub">${safe(subtitle)}</p></header>${slideMarkup}</div></body></html>`;
}
