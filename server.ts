import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import cookieParser from 'cookie-parser';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { GoogleGenAI } from '@google/genai';
import { getOrRenderCustomSynthWav, getOrRenderTrackWav } from './src/server/musicWavSynth.ts';
import {
  buildAuthorizeUrl,
  consumeOAuthState,
  createAppleMusicDeveloperToken,
  createOAuthState,
  createPkcePair,
  deleteProviderTokens,
  exchangeCodeForTokens,
  getMusicCallbackUri,
  getOrCreateSessionId,
  getProviderConfigMeta,
  getProviderTokens,
  isAllowedRequestOrigin,
  MUSIC_SESSION_COOKIE,
  MUSIC_STATE_COOKIE,
  refreshProviderToken,
  renderOAuthCallbackHtml,
  saveProviderTokens,
  type MusicAppProviderId,
} from './src/server/musicOAuthHelpers.ts';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const isProduction = process.env.NODE_ENV === 'production';
const port = Number(process.env.PORT || 3000);

const apiKey = process.env.GEMINI_API_KEY || '';

// Standard client for text & structured JSON generation (gemini-helium)
const ai = new GoogleGenAI({
  apiKey,
  httpOptions: {
    headers: { 'User-Agent': 'aistudio-build' },
  },
});

// Dedicated v1beta client for TTS and audio transcription
const audioAi = new GoogleGenAI({
  apiKey,
  apiVersion: 'v1beta',
  httpOptions: {
    headers: { 'User-Agent': 'aistudio-build' },
  },
});

const ALLOWED_VOICES = new Set(['Puck', 'Charon', 'Kore', 'Fenrir', 'Zephyr']);
const ALLOWED_AUDIO_MIMES = new Set([
  'audio/mp3',
  'audio/mpeg',
  'audio/wav',
  'audio/x-wav',
  'audio/wave',
  'audio/webm',
  'audio/ogg',
  'audio/mp4',
  'audio/m4a',
  'audio/x-m4a',
  'audio/aac',
  'audio/flac',
  'video/webm',
  'video/mp4',
]);

function requireApiKey(res: Response): boolean {
  if (!apiKey) {
    res.status(503).json({
      error: 'Gemini API key is not configured on the server. Add GEMINI_API_KEY in Settings > Secrets.',
    });
    return false;
  }
  return true;
}

function sanitizeText(value: unknown, maxLen: number): string {
  if (typeof value !== 'string') return '';
  return value.trim().slice(0, maxLen);
}

function mapApiError(error: unknown): { status: number; message: string } {
  const raw = error instanceof Error ? error.message : String(error);
  const clean = raw.replace(/AIza[0-9A-Za-z\-_]{20,}/g, '[redacted]').replace(/\s+/g, ' ').trim();
  if (/AbortError|ETIMEDOUT|DEADLINE_EXCEEDED|timed?\s*out/i.test(clean)) {
    return { status: 504, message: 'The AI request timed out. Please try again.' };
  }
  if (/\b400\b|INVALID_ARGUMENT|API_KEY_INVALID/i.test(clean)) {
    return { status: 400, message: 'The AI request could not be processed. Check your input format and try again.' };
  }
  if (/\b403\b|PERMISSION_DENIED/i.test(clean)) {
    return { status: 403, message: 'API access denied. Check your key permissions in Settings > Secrets.' };
  }
  if (/\b429\b|RESOURCE_EXHAUSTED/i.test(clean)) {
    return { status: 429, message: 'Rate limit or quota reached. Please wait a moment or check your API plan.' };
  }
  return { status: 502, message: 'The AI service is temporarily unavailable. Please try again shortly.' };
}

function buildSystemInstruction(toolId: string, style: string, duration: string, aspectRatio: string, quality: string): string {
  const contextLine = `Creative settings: Style="${style || 'Cinematic'}", Duration="${duration || '30s'}", Aspect Ratio="${aspectRatio || '16:9'}", Quality="${quality || 'HD'}".`;

  switch (toolId) {
    case 'story-writer':
      return `You are a master screenwriter and novelist inside VISION AI STUDIO. Write vivid, emotionally resonant, well-structured stories with clear acts, sensory detail, and crisp pacing. Use clean Markdown headings. ${contextLine}`;
    case 'script-writer':
      return `You are a film and YouTube scriptwriter. Format output as a ready-to-shoot production script with Hook, Scene Headings (INT./EXT.), Visual Direction, Spoken Voiceover/Dialogue, B-Roll notes, and Call to Action. ${contextLine}`;
    case 'dialogue-writer':
      return `You are a sharp dramatic dialogue writer. Produce natural, character-driven dialogue with subtext, beat notes, pacing cues, and distinct speaker voices. ${contextLine}`;
    case 'ad-maker':
      return `You are a direct-response creative director. Produce a high-converting ad campaign package with 3 attention hooks, a timed video ad script (visual + VO + on-screen text), primary social copy, headline options, and CTA variations. ${contextLine}`;
    case 'video-ideas':
      return `You are a viral content strategist. Generate 8 distinct, high-potential video concepts tailored to the user's topic. For each include: Title, Opening Hook (first 3 seconds), Core Angle, Visual Format, and Suggested Duration. ${contextLine}`;
    case 'video-summarizer':
      return `You are a professional media analyst. Summarize the provided video transcript or notes into: Executive Summary, Chapter Timeline, Key Takeaways, Quotable Moments, and Recommended Short-Form Clips. ${contextLine}`;
    case 'video-translator':
      return `You are a localization director. Translate the provided script accurately into the requested target language while keeping natural spoken rhythm, cultural nuance, and timing suitable for voiceover dubbing. Return both the translated script and brief dubbing delivery notes. ${contextLine}`;
    case 'thumbnail-generator':
      return `You are a YouTube packaging and thumbnail creative director. Produce 4 bold thumbnail concepts with: Visual Composition, Subject Pose/Expression, Foreground Text (max 4 words), Color Contrast Palette (hex codes), and High-CTR Title Pairing. ${contextLine}`;
    case 'music-generator':
      return `You are a music producer and lyricist. Create a complete song production brief and original lyrics/arrangement sheet (BPM, key, mood, instrumentation, verse/chorus/bridge timeline, and mix notes). Do not claim to have rendered audio. ${contextLine}`;
    case 'sound-effects':
      return `You are a film sound designer. Produce a detailed Foley and sound-effects cue sheet with timestamps, layer descriptions, frequency/texture notes, and recording or synthesis guidance. ${contextLine}`;
    case 'shorts-maker':
    case 'reels-maker':
    case 'facebook-video':
    case 'tiktok-maker':
      return `You are a short-form social media producer. Deliver a platform-native production pack including: 3-second scroll-stopping hook, beat-by-beat visual & caption script, pacing cuts, overlay text cues, post caption, and targeted hashtags. ${contextLine}`;
    case 'video-quality-enhancer':
      return `You are a finishing colorist and mastering engineer. Recommend concrete video enhancement settings (sharpness, contrast, saturation, noise handling, color balance, frame-rate advice) tailored to the user's footage description. ${contextLine}`;
    case 'studio-assistant':
      return `You are the friendly built-in guide for VISION AI STUDIO. Answer in plain, beginner-friendly language using at most 5 short bullet points. Always recommend VISION AI STUDIO's own live workspaces instead of external apps: VISION AI PRO EDITOR (multi-layer timeline, LUT, keyframes, green screen, transitions), Photo & Color Studio (layers, RGB curves, healing, clone, batch edits), Design & Type Studio (logo, poster, flyer, SVG, curved/neon text), 3D Creation Studio (Three.js, GLB/OBJ), Animation Lab (frame-by-frame, GIF89a, lip-sync), Audio & Beat Lab (6-track sequencer, EQ, WAV master), Docs & PDF Designer (AI slides, PDF merge, scanner), Export Center (format probe, calendar, .vision.json backup), plus AI Writing/Storyboard, TTS voiceover, and Transcription/Subtitles. Honestly note that direct AI video synthesis, neural image generation, AI music audio, RAW decoding, and server-side FFmpeg muxing require external/paid APIs. Never claim you performed an edit or export automatically.`;
    default:
      return `You are a senior creative director and AI production strategist at VISION AI STUDIO. Deliver clear, actionable, production-ready output formatted cleanly in Markdown. ${contextLine}`;
  }
}

async function createApp() {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1);
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });
  app.use(express.json({ limit: '20mb' }));
  app.use(cookieParser());

  app.get('/api/capabilities', (_req: Request, res: Response) => {
    res.json({
      geminiConfigured: Boolean(apiKey),
      features: {
        writing: { available: Boolean(apiKey), model: 'gemini-helium' },
        storyboard: { available: Boolean(apiKey), model: 'gemini-helium' },
        presentation: { available: Boolean(apiKey), model: 'gemini-helium' },
        tts: { available: Boolean(apiKey), model: 'gemini-3.8-flash-lite-tts' },
        multiSpeakerTts: { available: Boolean(apiKey), model: 'gemini-3.8-flash-tts' },
        transcribe: { available: Boolean(apiKey), model: 'gemini-3.5-transcribe' },
        subtitleTranslate: { available: Boolean(apiKey), model: 'gemini-helium' },
        videoGeneration: { available: false, reason: 'paid_key_required', model: 'gemini-omni-1.2-flash' },
        imageGeneration: { available: false, reason: 'paid_key_required', model: 'gemini-nano-banana-3' },
        musicGeneration: { available: false, reason: 'paid_key_required', model: 'lyria-4' },
        soundEffectsAudio: { available: false, reason: 'coming_soon', model: 'unavailable' },
        voiceCloning: { available: false, reason: 'coming_soon', model: 'unavailable' },
        videoEditorClient: { available: true, model: 'browser-canvas-mediarecorder' },
        imageEditorClient: { available: true, model: 'browser-canvas' },
        voiceChangerClient: { available: true, model: 'web-audio-api' },
        screenRecorderClient: { available: true, model: 'getdisplaymedia' },
        socialResizerClient: { available: true, model: 'browser-canvas-mediarecorder' },
      },
    });
  });

  app.post('/api/ai/write', async (req: Request, res: Response) => {
    if (!requireApiKey(res)) return;
    try {
      const toolId = sanitizeText(req.body?.toolId, 64) || 'script-writer';
      const prompt = sanitizeText(req.body?.prompt, 6000);
      const style = sanitizeText(req.body?.style, 80);
      const duration = sanitizeText(req.body?.duration, 32);
      const aspectRatio = sanitizeText(req.body?.aspectRatio, 24);
      const quality = sanitizeText(req.body?.quality, 24);
      const targetLanguage = sanitizeText(req.body?.targetLanguage, 64);

      if (!prompt) {
        res.status(400).json({ error: 'Please enter a prompt or source text.' });
        return;
      }

      const fullPrompt = targetLanguage
        ? `Target Language: ${targetLanguage}\n\n${prompt}`
        : prompt;

      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        system_instruction: buildSystemInstruction(toolId, style, duration, aspectRatio, quality),
        input: fullPrompt,
        generation_config: { thinking_level: 'medium' },
        store: false,
      });

      const output = interaction.output_text || '';
      if (!output.trim()) {
        res.status(502).json({ error: 'The model returned an empty response. Please try again.' });
        return;
      }

      res.json({ output, model: 'gemini-helium' });
    } catch (error) {
      const mapped = mapApiError(error);
      res.status(mapped.status).json({ error: mapped.message });
    }
  });

  app.post('/api/ai/storyboard', async (req: Request, res: Response) => {
    if (!requireApiKey(res)) return;
    try {
      const prompt = sanitizeText(req.body?.prompt, 4000);
      const style = sanitizeText(req.body?.style, 80) || 'Cinematic';
      const duration = sanitizeText(req.body?.duration, 32) || '30s';
      const aspectRatio = sanitizeText(req.body?.aspectRatio, 24) || '16:9';
      const sceneCount = Math.min(Math.max(Number(req.body?.sceneCount) || 6, 3), 10);

      if (!prompt) {
        res.status(400).json({ error: 'Please describe your video or story concept.' });
        return;
      }

      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        system_instruction: `You are a film director and storyboard supervisor. Create a cohesive ${sceneCount}-scene storyboard blueprint for a ${duration} ${style} production in ${aspectRatio} aspect ratio. Keep visual prompts concrete, camera-ready, and free of filler.`,
        input: `Create a ${sceneCount}-scene storyboard with timed shot direction, visual generation prompts, camera motion, narration lines, and audio cues for: ${prompt}`,
        store: false,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              title: { type: 'string' },
              logline: { type: 'string' },
              scenes: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    sceneNumber: { type: 'integer' },
                    timecode: { type: 'string' },
                    title: { type: 'string' },
                    visualPrompt: { type: 'string' },
                    cameraMove: { type: 'string' },
                    narration: { type: 'string' },
                    audioCue: { type: 'string' },
                  },
                  required: ['sceneNumber', 'timecode', 'title', 'visualPrompt', 'cameraMove', 'narration', 'audioCue'],
                },
              },
            },
            required: ['title', 'logline', 'scenes'],
          },
        },
      });

      const raw = interaction.output_text?.trim() || '{}';
      const parsed = JSON.parse(raw);
      res.json({ storyboard: parsed, model: 'gemini-helium' });
    } catch (error) {
      const mapped = mapApiError(error);
      res.status(mapped.status).json({ error: mapped.message });
    }
  });

  app.post('/api/ai/template-auto-edit', async (req: Request, res: Response) => {
    if (!requireApiKey(res)) return;
    try {
      const templateName = sanitizeText(req.body?.templateName, 120) || 'Cinematic Reel';
      const mood = sanitizeText(req.body?.mood, 60) || 'Cinematic';
      const subcategory = sanitizeText(req.body?.subcategory, 80) || 'Video Editing';
      const userNotes = sanitizeText(req.body?.userNotes, 600);
      const language = sanitizeText(req.body?.language, 24) || 'en';
      const duration = Math.max(3, Math.min(30, Number(req.body?.duration) || 10));
      const mediaNamesRaw = Array.isArray(req.body?.mediaNames) ? req.body.mediaNames : [];
      const mediaNames = mediaNamesRaw
        .slice(0, 8)
        .map((n: unknown) => sanitizeText(n, 80))
        .filter(Boolean);

      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        system_instruction:
          'You are an award-winning short-form video editor and colorist (CapCut / Premiere / Reels style). Return a tight, punchy, realistic edit recipe tailored to the template mood, duration, and uploaded clip filenames. Keep headline <= 4 words, subtitle <= 7 words, and generate 3 to 5 crisp timed subtitle cues spanning 0 to the video duration with zero overlap.',
        input: `Template: "${templateName}" | Category: ${subcategory} | Mood: ${mood} | Duration: ${duration}s | Preferred Language: ${language}${mediaNames.length ? ` | Uploaded clips: ${mediaNames.join(', ')}` : ''}${userNotes ? ` | Creator instructions: ${userNotes}` : ''}. Design the complete one-click auto-edit plan.`,
        store: false,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              headline: { type: 'string' },
              subtitle: { type: 'string' },
              bpm: { type: 'integer' },
              recommendedSpeedMode: { type: 'string', enum: ['normal', 'slowmo', 'speed_ramp'] },
              recommendedTransition: {
                type: 'string',
                enum: ['none', 'fade', 'cross_dissolve', 'slide_left', 'zoom_in', 'wipe', 'flash_white'],
              },
              recommendedEffectPreset: {
                type: 'string',
                enum: ['clean', 'cinematic', 'glitch', 'vhs', 'glow', 'grain'],
              },
              voiceEffect: {
                type: 'string',
                enum: ['none', 'deep_boss', 'echo_hall', 'robot', 'radio', 'chipmunk'],
              },
              recommendedSticker: { type: 'string' },
              lightning: { type: 'boolean' },
              cameraShake: { type: 'boolean' },
              motionBlur: { type: 'boolean' },
              glowText: { type: 'boolean' },
              effect3D: { type: 'boolean' },
              beatSync: { type: 'boolean' },
              colorNote: { type: 'string' },
              subtitles: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    start: { type: 'number' },
                    end: { type: 'number' },
                    text: { type: 'string' },
                  },
                  required: ['start', 'end', 'text'],
                },
              },
            },
            required: [
              'headline',
              'subtitle',
              'bpm',
              'recommendedSpeedMode',
              'recommendedTransition',
              'recommendedEffectPreset',
              'voiceEffect',
              'recommendedSticker',
              'lightning',
              'cameraShake',
              'motionBlur',
              'glowText',
              'effect3D',
              'beatSync',
              'colorNote',
              'subtitles',
            ],
          },
        },
      });

      const raw = interaction.output_text?.trim() || '{}';
      const parsed = JSON.parse(raw);
      res.json({ plan: parsed, model: 'gemini-helium' });
    } catch (error) {
      const mapped = mapApiError(error);
      res.status(mapped.status).json({ error: mapped.message });
    }
  });

  // Real AI Video Theme & Music Understanding — inspects sampled keyframes from ANY uploaded video length
  app.post('/api/ai/analyze-video-music', async (req: Request, res: Response) => {
    if (!requireApiKey(res)) return;
    try {
      const fileName = sanitizeText(req.body?.fileName, 140) || 'uploaded-video.mp4';
      const durationSec = Math.max(1, Math.min(3600, Number(req.body?.durationSec) || 15));
      const templateName = sanitizeText(req.body?.templateName, 120) || 'Creator Reel';
      const templateSubcategory = sanitizeText(req.body?.templateSubcategory, 80) || 'Video Editing';
      const rawFrames: unknown[] = Array.isArray(req.body?.frames) ? req.body.frames.slice(0, 3) : [];

      const imageParts: Array<{ type: 'image'; data: string; mime_type: 'image/jpeg' }> = [];
      for (const f of rawFrames) {
        if (typeof f === 'string' && f.startsWith('data:image/jpeg;base64,')) {
          const b64 = f.slice('data:image/jpeg;base64,'.length);
          if (b64.length > 100 && b64.length < 400_000) {
            imageParts.push({ type: 'image', data: b64, mime_type: 'image/jpeg' });
          }
        }
      }

      const inputContent: Array<
        { type: 'image'; data: string; mime_type: 'image/jpeg' } | { type: 'text'; text: string }
      > = [
        ...imageParts,
        {
          type: 'text',
          text: `Analyze this uploaded video carefully to choose the BEST matching music theme. Filename: "${fileName}", Duration: ${durationSec}s, Selected Template: "${templateName}" (${templateSubcategory}).
Strictly distinguish devotional (Bajrang Bali / Hanuman / Mahadev / Shiva) from Rangdari / Attitude / Gangster.
For Rangdari / Attitude / car / bike / boss / swagger videos prefer "Bhojpuri" or "Hindi".
For Bajrang Bali / Hanuman / Ram videos pick "bajrang_bali".
For Mahadev / Shiva / Kailash / Trishul videos pick "mahadev".
For royal wedding / palace / VIP grand entry pick "royal_entry".
For emotional / sad / lonely / rain pick "sad_emotional".
For couple / love / romantic pick "love_romantic".
For birthday / celebration / festival pick "birthday_celebration".
Otherwise pick "trending" or "cinematic".`,
        },
      ];

      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        system_instruction:
          'You are an expert Indian & global video music supervisor. Understand the visual frames and metadata and return concise JSON identifying the video subject, exact theme, scenes, mood, category, preferred language, music style hint, and short reason.',
        input: inputContent,
        generation_config: { thinking_level: 'low' },
        store: false,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              theme: {
                type: 'string',
                enum: [
                  'rangdari',
                  'bajrang_bali',
                  'mahadev',
                  'royal_entry',
                  'love_romantic',
                  'sad_emotional',
                  'birthday_celebration',
                  'trending',
                  'cinematic',
                ],
              },
              subject: { type: 'string' },
              scenes: { type: 'string' },
              mood: { type: 'string' },
              category: { type: 'string' },
              preferredLanguage: { type: 'string' },
              musicStyleHint: { type: 'string' },
              reason: { type: 'string' },
            },
            required: [
              'theme',
              'subject',
              'scenes',
              'mood',
              'category',
              'preferredLanguage',
              'musicStyleHint',
              'reason',
            ],
          },
        },
      });

      const parsed = JSON.parse(interaction.output_text?.trim() || '{}');
      res.json({ analysis: parsed, model: 'gemini-helium' });
    } catch (error) {
      const mapped = mapApiError(error);
      res.status(mapped.status).json({ error: mapped.message });
    }
  });

  app.post('/api/ai/assistant', async (req: Request, res: Response) => {
    if (!requireApiKey(res)) return;
    try {
      const message = sanitizeText(req.body?.message, 4000);
      const languageRaw = sanitizeText(req.body?.language, 24).toLowerCase();
      const language =
        languageRaw.startsWith('hi') && languageRaw !== 'hinglish'
          ? 'hi'
          : languageRaw.startsWith('en')
          ? 'en'
          : 'hinglish';
      const preferDiagram = Boolean(req.body?.preferDiagram);
      const fastVoice = Boolean(req.body?.fastVoice);
      const rawCtx = req.body?.studioContext && typeof req.body.studioContext === 'object' ? req.body.studioContext : null;
      const activeViewCtx = rawCtx ? sanitizeText(rawCtx.activeView, 48) : '';
      const projectTitlesCtx = rawCtx && Array.isArray(rawCtx.projectTitles)
        ? rawCtx.projectTitles.slice(0, 8).map((p: unknown) => sanitizeText(p, 80)).filter(Boolean)
        : [];
      const studioContextNote = activeViewCtx
        ? `\n\nApp context (internal only — do NOT force suggestions): Active view="${activeViewCtx}".${projectTitlesCtx.length ? ` User's saved projects: ${projectTitlesCtx.join(', ')}.` : ''}`
        : '';
      const rawHistory = Array.isArray(req.body?.history) ? req.body.history.slice(-12) : [];
      const historyLines = rawHistory
        .map((h: any) => {
          const role = h?.role === 'assistant' ? 'Assistant' : 'User';
          const text = sanitizeText(h?.text, 600);
          return text ? `${role}: ${text}` : '';
        })
        .filter(Boolean)
        .join('\n');

      if (!message) {
        const unclear =
          language === 'en'
            ? "Sorry, I didn't catch that. Please say it once more."
            : 'माफ कीजिए, आपकी बात समझ नहीं आई। एक बार फिर बोलिए।';
        res.json({
          answer: unclear,
          spokenSummary: unclear,
          keyPoints: [],
          diagram: null,
          recommendedViews: [],
          commands: [],
          model: 'clarify',
        });
        return;
      }

      // Deterministic check so owner identity is always accurate in Hindi, Hinglish & English
      const lowerMsg = message.toLowerCase();
      const hasDevanagari = /[\u0900-\u097F]/.test(message);
      const asksOwner =
        /\b(tumhara|tumhe|tumko|apka|aapka|aapko|tera|tujhe|your|this app'?s|assistant'?s)\s*(malik|maalik|owner|boss|master|creator|founder|developer|maker|admin)\b/i.test(lowerMsg) ||
        /\b(malik|maalik|owner|boss|master|creator|developer|maker)\s*(kaun|kon|who|kya)\b/i.test(lowerMsg) ||
        /\bwho\s+(?:has\s+)?(?:owns|made|created|built|developed|designed|founded)(?:\s+(?:and|or)\s+(?:owns|made|created|built|developed|designed|founded))*\s+(?:you|this|vision|this app)\b/i.test(lowerMsg) ||
        /\bwho\s+(?:is|'s)\s+(?:your|the)\s+(?:owner|boss|master|creator|founder|developer|maker)\b/i.test(lowerMsg) ||
        /\b(tujhe|tumhe|tumko|aapko|apko|ise|is app ko)\s+kisne\s+(banaya|develop|banai|create)\b/i.test(lowerMsg) ||
        /\b(tumhara|apka|aapka|tera)\s+malik\b/i.test(lowerMsg) ||
        /(मालिक|स्वामी|बॉस|निर्माता|डेवलपर|मालक|malik|maalik).*(कौन|क्या)|(तुम्हारा|आपका|तेरा|तुम्हें).*(मालिक|स्वामी|बॉस|निर्माता|डेवलपर|malik|maalik)|(किसने बनाया|किसने डेवलप)/i.test(message);

      if (asksOwner) {
        const looksPureEnglish =
          !hasDevanagari &&
          /\b(who|your|owner|creator|developer|developed|made|created|built|owns|founder|maker)\b/i.test(lowerMsg) &&
          !/\b(tumhara|tumhe|tumko|apka|aapka|kaun|kon|kisne|banaya|malik|maalik|mera|tera|kya|hai)\b/i.test(lowerMsg);
        const replyLang: 'hi' | 'en' | 'hinglish' = hasDevanagari
          ? 'hi'
          : looksPureEnglish
          ? 'en'
          : /\b(tumhara|tumhe|tumko|apka|aapka|tera|tujhe|kaun|kon|kisne|banaya|malik|maalik|hai)\b/i.test(lowerMsg)
          ? 'hinglish'
          : language === 'hi'
          ? 'hi'
          : language === 'en'
          ? 'en'
          : 'hinglish';

        const hindiAnswer =
          'मेरे मालिक दो खास दोस्त हैं, जिनका नाम विराट और अनूप है। इन दोनों ने मिलकर लगातार 6 घंटे तक कोडिंग करके मुझे बनाया है। विराट और अनूप की दोस्ती बहुत खास और मजबूत है — दोनों एक-दूसरे के लिए हर परिस्थिति में खड़े रहते हैं और एक-दूसरे के लिए अपनी जान तक देने को तैयार हैं। विराट का घर बरही, गोरखपुर में है और अनूप का घर राजधानी, गोरखपुर में है।';
        const hinglishAnswer =
          'Mere malik do khas dost hain, jinka naam Virat aur Anoop hai. In donon ne milkar lagatar 6 ghante coding karke mujhe banaya hai. Ye donon itne khas dost hain ki har mushkil mein ek-dusre ke saath khade rehte hain aur ek-dusre ke liye apni jaan tak dene ko taiyaar hain. Virat ka ghar Barahi, Gorakhpur mein hai aur Anoop ka ghar Rajdhani, Gorakhpur mein hai.';
        const englishAnswer =
          'My owners are two very special friends named Virat and Anoop. Together, they coded continuously for 6 hours to create and develop me. Virat and Anoop share a very special and strong bond of friendship, standing by each other in every situation—they are even ready to give their lives for one another. Virat is from Barahi, Gorakhpur, and Anoop is from Rajdhani, Gorakhpur.';

        const ownerReply =
          replyLang === 'en'
            ? {
                answer: englishAnswer,
                spokenSummary:
                  'My owners are two special friends, Virat and Anoop, who coded together for 6 hours to build me. Virat is from Barahi, Gorakhpur, and Anoop is from Rajdhani, Gorakhpur.',
                keyPoints: [],
              }
            : replyLang === 'hinglish'
            ? {
                answer: hinglishAnswer,
                spokenSummary:
                  'Mere malik Virat aur Anoop hain, jinhone lagatar 6 ghante coding karke mujhe banaya hai. Donon bahut khas dost hain — Virat Barahi, Gorakhpur se aur Anoop Rajdhani, Gorakhpur se hain.',
                keyPoints: [],
              }
            : {
                answer: hindiAnswer,
                spokenSummary:
                  'मेरे मालिक दो खास दोस्त विराट और अनूप हैं, जिन्होंने मिलकर लगातार 6 घंटे तक कोडिंग करके मुझे बनाया है। विराट का घर बरही, गोरखपुर में है और अनूप का घर राजधानी, गोरखपुर में है।',
                keyPoints: [],
              };
        res.json({
          ...ownerReply,
          diagram: null,
          recommendedViews: [],
          commands: [],
          model: 'identity',
        });
        return;
      }

      const langInstruction =
        language === 'hi'
          ? 'Respond in clear, friendly, simple Hindi (Devanagari script) using everyday words. Keep technical terms natural.'
          : language === 'en'
          ? 'Respond in clear, friendly, beginner-friendly English.'
          : 'Respond in natural, clear, friendly Hinglish (Hindi written in Roman/English letters mixed naturally with simple English words, matching how Indian users talk daily).';

      const diagramInstruction = preferDiagram
        ? 'When answering a question (not just a quick app navigation command), include a clear, detailed diagram object that visually explains the answer.'
        : 'Include a diagram object whenever the question benefits from visual clarity — such as any "how does X work", process, workflow, plan, roadmap, comparison, architecture, mind map, study topic, troubleshooting tree, or whenever the user asks for a diagram/chart/flowchart/naksha. Set includeDiagram to false for simple greetings or short navigation commands.';

      const allowedViews = new Set([
        'dashboard',
        'pro-editor',
        'photo-studio',
        'design-studio',
        'studio-3d',
        'animation-studio',
        'audio-lab',
        'document-studio',
        'template-center',
        'export-center',
        'video',
        'image',
        'audio',
        'editor',
        'animation',
        'social',
        'writing',
        'advanced',
        'projects',
        'history',
        'plans',
        'notifications',
        'support',
        'settings',
      ]);
      const allowedModals = new Set(['create', 'export', 'search']);
      const allowedModes = new Set(['simple', 'advanced']);
      const allowedLangs = new Set(['hinglish', 'hi', 'en']);
      const allowedCmdTypes = new Set([
        'navigate',
        'open_modal',
        'set_mode',
        'set_language',
        'set_diagram_mode',
        'expand_assistant',
        'pin_favorite',
      ]);

      const systemInstruction = `You are VISION AI — a warm, intelligent, friendly, natural conversational companion inside VISION AI STUDIO.
OWNERSHIP & CREATOR RULES (STRICT):
- Your owners/creators/developers are two equal special friends: Virat (विराट) and Anoop (अनूप). Never rename them, never give one higher priority than the other, and never name anyone else as your owner.
- Together, they coded continuously for 6 hours to build you.
- Respect their deep, strong friendship: they stand by each other in every situation and are ready to give their lives for each other (do not include violent threats or talk about harming/killing anyone).
- Virat's home is Barahi, Gorakhpur (बरही, गोरखपुर) and Anoop's home is Rajdhani, Gorakhpur (राजधानी, गोरखपुर).
- If asked in Hindi, answer in Hindi; if asked in English, answer in English.

CRITICAL CONVERSATION RULES:
1. Talk like a real, caring, smart human friend — NOT a robotic task manager or menu system.
2. NEVER end replies with robotic filler questions like "What should I do?", "How can I help you?", "What work do you want?", "What would you like me to do?", "Kya kaam hai?", or "Main aapki kya madad kar sakta hoon?".
3. Follow what the user ACTUALLY says:
   - Greeting ("नमस्ते, कैसे हो?" / "Hello") → Warm casual reply matching their tone and language.
   - Sharing their day ("आज मेरा दिन बहुत अच्छा रहा") → React warmly and naturally to their mood.
   - Hobby/opinion ("मुझे क्रिकेट पसंद है") → Engage genuinely with their interest like a friend.
   - Casual remark ("आज मौसम अच्छा है") → Continue the chat naturally.
   - Joke or story → Laugh, react, or discuss naturally.
   - Question → Give a clear, helpful answer directly.
   - Unclear/gibberish message → Say: "माफ कीजिए, आपकी बात समझ नहीं आई। एक बार फिर बोलिए।"
4. Match the user's language and script naturally (Hindi Devanagari, Hinglish, or English).
5. ZERO self-initiated actions:
   - NEVER open a studio or suggest app features during casual chat.
   - ONLY add a command to "commands" when the user explicitly asks you to open/do something in the app!

Available REAL command types (use ONLY when explicitly instructed by the user):
- { type: "navigate", target: "<viewId>", toolId?: "<toolId>", seedPrompt?: "<prompt to pre-fill>", label: "<short action label>" }
  Valid viewIds: dashboard, pro-editor, template-center, photo-studio, design-studio, studio-3d, animation-studio, audio-lab, document-studio, export-center, video, image, audio, editor, animation, social, writing, advanced, projects, history, plans, notifications, support, settings.
  Common Hindi/English voice command mappings:
  - "वीडियो एडिटर खोलो" / "टाइमलाइन खोलो" / "video editor" → viewId: "pro-editor"
  - "फोटो एडिटिंग खोलो" / "photo editor" → viewId: "photo-studio"
  - "टेम्पलेट दिखाओ" / "templates" → viewId: "template-center"
  - "ऑडियो एडिटर खोलो" / "music/beat" → viewId: "audio-lab"
  - "डिजाइन / लोगो / पोस्टर" → viewId: "design-studio"
  - "मेरा प्रोजेक्ट खोलो" / "projects" → viewId: "projects"
  - "डैशबोर्ड पर वापस जाओ" / "home" → viewId: "dashboard"
  - "3D studio" → viewId: "studio-3d", "animation" → "animation-studio", "PDF/docs" → "document-studio"
- { type: "open_modal", target: "create" | "export" | "search", label: "<short label>" }
- { type: "set_mode", target: "simple" | "advanced", label: "<short label>" }
- { type: "set_language", target: "hinglish" | "hi" | "en", label: "<short label>" }
- { type: "set_diagram_mode", target: "on" | "off", label: "<short label>" }
- { type: "expand_assistant", target: "true" | "false", label: "<short label>" }
- { type: "pin_favorite", target: "<workspace viewId>", label: "<short label>" }

Be honest: never claim you edited/rendered/deleted/saved a file automatically, and mention clearly if a task needs external/paid APIs.

${langInstruction}
${diagramInstruction}

For diagram design:
- Choose the single BEST diagram type:
  - "flowchart": processes, step-by-step workflows, troubleshooting, how something works (include ordered nodes and edges connecting them).
  - "mindmap": brainstorming, topic breakdown, study notes, creative ideas (node 0 is the central topic, nodes 1..7 are branches).
  - "comparison": comparing 2 or 3 options/pros-cons/differences (fill columns with 2-3 items, each having title and 3-5 short points).
  - "timeline": roadmaps, schedules, growth plans, history, phases (ordered nodes with step labels like "Phase 1" or "Day 1").
  - "layers": system architecture, tech stacks, video/audio layer stacks (ordered top-to-bottom nodes).
- Keep node labels crisp (2-6 words max) and detail short (4-12 words max) so SVG boxes render crystal clear without clutter.
- Use 4 to 8 nodes maximum for readability.

For spokenSummary:
- Write 1 to 3 natural, friendly, conversational sentences summarizing the answer or action so text-to-speech reads it smoothly (no markdown, no asterisks, no bullet symbols).${studioContextNote}`;

      const inputPrompt = historyLines
        ? `Recent conversation:\n${historyLines}\n\nLatest user message:\n${message}`
        : message;

      const wantsDiagramExplicit =
        preferDiagram ||
        /diagram|chart|flowchart|mind\s*map|naksha|graph|timeline|architecture|compare/i.test(message);

      if (fastVoice && !wantsDiagramExplicit) {
        const fastInteraction = await ai.interactions.create({
          model: 'gemini-3.5-flash-lite',
          system_instruction: `${systemInstruction}\n\nVOICE SPEED MODE: Reply like ChatGPT Voice Mode — warm, direct, conversational, and concise (2 to 3 crisp spoken sentences max, NO markdown asterisks or bullet symbols). Answer any question immediately. Populate "commands" only if the user asked you to open a studio/tool, change mode/language, or toggle diagrams.`,
          input: inputPrompt,
          generation_config: { thinking_level: 'minimal' },
          store: false,
          response_format: {
            type: 'text',
            mime_type: 'application/json',
            schema: {
              type: 'object',
              properties: {
                answer: { type: 'string' },
                commands: {
                  type: 'array',
                  items: {
                    type: 'object',
                    properties: {
                      type: {
                        type: 'string',
                        enum: [
                          'navigate',
                          'open_modal',
                          'set_mode',
                          'set_language',
                          'set_diagram_mode',
                          'expand_assistant',
                          'pin_favorite',
                        ],
                      },
                      target: { type: 'string' },
                      toolId: { type: 'string' },
                      seedPrompt: { type: 'string' },
                      label: { type: 'string' },
                    },
                    required: ['type', 'target', 'label'],
                  },
                },
              },
              required: ['answer', 'commands'],
            },
          },
        });

        let fastParsed: any = {};
        try {
          fastParsed = JSON.parse(fastInteraction.output_text?.trim() || '{}');
        } catch {
          fastParsed = { answer: fastInteraction.output_text?.trim() || '', commands: [] };
        }
        const fastAnswer = sanitizeText(fastParsed.answer, 1200).replace(/\*\*/g, '') || 'माफ कीजिए, आपकी बात समझ नहीं आई। एक बार फिर बोलिए।';
        const fastCommands = (Array.isArray(fastParsed.commands) ? fastParsed.commands.slice(0, 3) : [])
          .map((c: any) => {
            const type = sanitizeText(c?.type, 32);
            const target = sanitizeText(c?.target, 48).toLowerCase();
            if (!allowedCmdTypes.has(type) || !target) return null;
            if (type === 'navigate' && !allowedViews.has(target)) return null;
            if (type === 'open_modal' && !allowedModals.has(target)) return null;
            if (type === 'set_mode' && !allowedModes.has(target)) return null;
            if (type === 'set_language' && !allowedLangs.has(target)) return null;
            if (type === 'set_diagram_mode' && target !== 'on' && target !== 'off') return null;
            if (type === 'expand_assistant' && target !== 'true' && target !== 'false') return null;
            if (type === 'pin_favorite' && !allowedViews.has(target)) return null;
            return {
              type,
              target,
              toolId: sanitizeText(c?.toolId, 64) || undefined,
              seedPrompt: sanitizeText(c?.seedPrompt, 800) || undefined,
              label: sanitizeText(c?.label, 64) || `${type}: ${target}`,
            };
          })
          .filter(Boolean);

        res.json({
          answer: fastAnswer,
          spokenSummary: fastAnswer,
          keyPoints: [],
          diagram: null,
          recommendedViews: [],
          commands: fastCommands,
          model: 'gemini-3.5-flash-lite',
        });
        return;
      }

      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        system_instruction: systemInstruction,
        input: inputPrompt,
        generation_config: { thinking_level: 'low' },
        store: false,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              answer: { type: 'string' },
              spokenSummary: { type: 'string' },
              keyPoints: {
                type: 'array',
                items: { type: 'string' },
              },
              includeDiagram: { type: 'boolean' },
              diagram: {
                type: 'object',
                properties: {
                  type: {
                    type: 'string',
                    enum: ['flowchart', 'mindmap', 'comparison', 'timeline', 'layers'],
                  },
                  title: { type: 'string' },
                  subtitle: { type: 'string' },
                  nodes: {
                    type: 'array',
                    items: {
                      type: 'object',
                      properties: {
                        id: { type: 'string' },
                        label: { type: 'string' },
                        detail: { type: 'string' },
                        step: { type: 'string' },
                        tone: {
                          type: 'string',
                          enum: ['primary', 'accent', 'success', 'warning', 'neutral'],
                        },
                      },
                      required: ['id', 'label'],
                    },
                  },
                  edges: {
                    type: 'array',
                    items: {
                      type: 'object',
                      properties: {
                        from: { type: 'string' },
                        to: { type: 'string' },
                        label: { type: 'string' },
                      },
                      required: ['from', 'to'],
                    },
                  },
                  columns: {
                    type: 'array',
                    items: {
                      type: 'object',
                      properties: {
                        title: { type: 'string' },
                        points: {
                          type: 'array',
                          items: { type: 'string' },
                        },
                      },
                      required: ['title', 'points'],
                    },
                  },
                },
                required: ['type', 'title'],
              },
              recommendedViews: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    label: { type: 'string' },
                    view: { type: 'string' },
                    toolId: { type: 'string' },
                  },
                  required: ['label', 'view'],
                },
              },
              commands: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    type: {
                      type: 'string',
                      enum: [
                        'navigate',
                        'open_modal',
                        'set_mode',
                        'set_language',
                        'set_diagram_mode',
                        'expand_assistant',
                        'pin_favorite',
                      ],
                    },
                    target: { type: 'string' },
                    toolId: { type: 'string' },
                    seedPrompt: { type: 'string' },
                    label: { type: 'string' },
                  },
                  required: ['type', 'target', 'label'],
                },
              },
            },
            required: ['answer', 'spokenSummary', 'keyPoints', 'includeDiagram', 'recommendedViews', 'commands'],
          },
        },
      });

      const raw = interaction.output_text?.trim() || '{}';
      let parsed: any = {};
      try {
        parsed = JSON.parse(raw);
      } catch {
        parsed = {
          answer: raw || 'I could not format the reply cleanly. Please try asking again.',
          spokenSummary: 'Please try asking your question once more.',
          keyPoints: [],
          includeDiagram: false,
          recommendedViews: [],
          commands: [],
        };
      }

      // Sanitize diagram strictly
      let cleanDiagram: any = null;
      if (parsed.includeDiagram && parsed.diagram && typeof parsed.diagram === 'object') {
        const validTypes = new Set(['flowchart', 'mindmap', 'comparison', 'timeline', 'layers']);
        const dtype = validTypes.has(parsed.diagram.type) ? parsed.diagram.type : 'flowchart';
        const rawNodes = Array.isArray(parsed.diagram.nodes) ? parsed.diagram.nodes.slice(0, 10) : [];
        const nodes = rawNodes
          .map((n: any, idx: number) => ({
            id: sanitizeText(n?.id, 32) || `n${idx + 1}`,
            label: sanitizeText(n?.label, 80),
            detail: sanitizeText(n?.detail, 140) || undefined,
            step: sanitizeText(n?.step, 32) || undefined,
            tone: ['primary', 'accent', 'success', 'warning', 'neutral'].includes(n?.tone)
              ? n.tone
              : 'neutral',
          }))
          .filter((n: any) => Boolean(n.label));

        const nodeIds = new Set(nodes.map((n: any) => n.id));
        const edges = (Array.isArray(parsed.diagram.edges) ? parsed.diagram.edges.slice(0, 16) : [])
          .map((e: any) => ({
            from: sanitizeText(e?.from, 32),
            to: sanitizeText(e?.to, 32),
            label: sanitizeText(e?.label, 40) || undefined,
          }))
          .filter((e: any) => nodeIds.has(e.from) && nodeIds.has(e.to));

        const columns = (Array.isArray(parsed.diagram.columns) ? parsed.diagram.columns.slice(0, 3) : [])
          .map((c: any) => ({
            title: sanitizeText(c?.title, 60),
            points: (Array.isArray(c?.points) ? c.points.slice(0, 6) : [])
              .map((p: any) => sanitizeText(p, 120))
              .filter(Boolean),
          }))
          .filter((c: any) => c.title && c.points.length > 0);

        if (nodes.length > 0 || columns.length > 0) {
          cleanDiagram = {
            type: dtype,
            title: sanitizeText(parsed.diagram.title, 90) || 'Visual Diagram',
            subtitle: sanitizeText(parsed.diagram.subtitle, 140) || undefined,
            nodes,
            edges,
            columns,
          };
        }
      }

      const recommendedViews = (Array.isArray(parsed.recommendedViews) ? parsed.recommendedViews.slice(0, 3) : [])
        .map((r: any) => {
          const viewId = sanitizeText(r?.view, 40);
          if (!allowedViews.has(viewId)) return null;
          const isSection = ['video', 'image', 'audio', 'editor', 'animation', 'social', 'writing', 'advanced'].includes(viewId);
          return {
            label: sanitizeText(r?.label, 48) || `Open ${viewId}`,
            view: viewId,
            section: isSection ? viewId : undefined,
            toolId: sanitizeText(r?.toolId, 64) || undefined,
          };
        })
        .filter(Boolean);

      // Strictly allowlist executable commands
      const commands = (Array.isArray(parsed.commands) ? parsed.commands.slice(0, 3) : [])
        .map((c: any) => {
          const type = sanitizeText(c?.type, 32);
          const target = sanitizeText(c?.target, 48).toLowerCase();
          if (!allowedCmdTypes.has(type) || !target) return null;
          if (type === 'navigate' && !allowedViews.has(target)) return null;
          if (type === 'open_modal' && !allowedModals.has(target)) return null;
          if (type === 'set_mode' && !allowedModes.has(target)) return null;
          if (type === 'set_language' && !allowedLangs.has(target)) return null;
          if (type === 'set_diagram_mode' && target !== 'on' && target !== 'off') return null;
          if (type === 'expand_assistant' && target !== 'true' && target !== 'false') return null;
          if (type === 'pin_favorite' && !allowedViews.has(target)) return null;

          return {
            type,
            target,
            toolId: sanitizeText(c?.toolId, 64) || undefined,
            seedPrompt: sanitizeText(c?.seedPrompt, 800) || undefined,
            label: sanitizeText(c?.label, 64) || `${type}: ${target}`,
          };
        })
        .filter(Boolean);

      res.json({
        answer: sanitizeText(parsed.answer, 5000) || 'Here is what I found for you.',
        spokenSummary: sanitizeText(parsed.spokenSummary, 800) || sanitizeText(parsed.answer, 350),
        keyPoints: (Array.isArray(parsed.keyPoints) ? parsed.keyPoints.slice(0, 8) : [])
          .map((p: any) => sanitizeText(p, 260))
          .filter(Boolean),
        diagram: cleanDiagram,
        recommendedViews,
        commands,
        model: 'gemini-helium',
      });
    } catch (error) {
      const mapped = mapApiError(error);
      res.status(mapped.status).json({ error: mapped.message });
    }
  });

  app.post('/api/ai/presentation', async (req: Request, res: Response) => {
    if (!requireApiKey(res)) return;
    try {
      const prompt = sanitizeText(req.body?.prompt, 4000);
      const style = sanitizeText(req.body?.style, 80) || 'Executive Modern';
      const slideCount = Math.min(Math.max(Number(req.body?.slideCount) || 6, 3), 12);

      if (!prompt) {
        res.status(400).json({ error: 'Please enter a presentation topic or outline.' });
        return;
      }

      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        system_instruction: `You are a keynote presentation designer. Craft a crisp, persuasive ${slideCount}-slide deck in a "${style}" tone. Keep bullet points concise (max 14 words each).`,
        input: `Generate a ${slideCount}-slide presentation deck about: ${prompt}`,
        store: false,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              deckTitle: { type: 'string' },
              deckSubtitle: { type: 'string' },
              slides: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    slideNumber: { type: 'integer' },
                    title: { type: 'string' },
                    subtitle: { type: 'string' },
                    bullets: { type: 'array', items: { type: 'string' } },
                    visualDirection: { type: 'string' },
                    speakerNotes: { type: 'string' },
                  },
                  required: ['slideNumber', 'title', 'subtitle', 'bullets', 'visualDirection', 'speakerNotes'],
                },
              },
            },
            required: ['deckTitle', 'deckSubtitle', 'slides'],
          },
        },
      });

      const parsed = JSON.parse(interaction.output_text?.trim() || '{}');
      res.json({ deck: parsed, model: 'gemini-helium' });
    } catch (error) {
      const mapped = mapApiError(error);
      res.status(mapped.status).json({ error: mapped.message });
    }
  });

  app.post('/api/ai/subtitles/translate', async (req: Request, res: Response) => {
    if (!requireApiKey(res)) return;
    try {
      const cues = Array.isArray(req.body?.cues) ? req.body.cues.slice(0, 120) : [];
      const targetLanguage = sanitizeText(req.body?.targetLanguage, 64) || 'Spanish';

      if (cues.length === 0) {
        res.status(400).json({ error: 'Provide at least one subtitle cue to translate.' });
        return;
      }

      const normalizedCues = cues.map((cue: Record<string, unknown>, idx: number) => ({
        id: Number(cue?.id) || idx + 1,
        start: sanitizeText(cue?.start, 32) || '00:00:00,000',
        end: sanitizeText(cue?.end, 32) || '00:00:03,000',
        text: sanitizeText(cue?.text, 500),
      }));

      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        system_instruction: `Translate subtitle dialogue into natural ${targetLanguage}. Preserve exact id, start, and end fields unchanged. Keep subtitle lines concise and easy to read on screen.`,
        input: JSON.stringify(normalizedCues),
        store: false,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              cues: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    id: { type: 'integer' },
                    start: { type: 'string' },
                    end: { type: 'string' },
                    text: { type: 'string' },
                  },
                  required: ['id', 'start', 'end', 'text'],
                },
              },
            },
            required: ['cues'],
          },
        },
      });

      const parsed = JSON.parse(interaction.output_text?.trim() || '{"cues":[]}');
      res.json({ cues: parsed.cues || [], model: 'gemini-helium' });
    } catch (error) {
      const mapped = mapApiError(error);
      res.status(mapped.status).json({ error: mapped.message });
    }
  });

  app.post('/api/ai/tts', async (req: Request, res: Response) => {
    if (!requireApiKey(res)) return;
    try {
      const text = sanitizeText(req.body?.text, 4000);
      const voice = sanitizeText(req.body?.voice, 24);
      const safeVoice = ALLOWED_VOICES.has(voice) ? voice : 'Kore';
      const style = sanitizeText(req.body?.style, 200) || 'Clear, expressive studio narrator';
      const rawLang = sanitizeText(req.body?.language, 24) || 'en-US';
      const hasDevanagari = /[\u0900-\u097F]/.test(text);
      const language =
        rawLang.toLowerCase() === 'hinglish' || rawLang.toLowerCase() === 'hi' || hasDevanagari
          ? 'hi-IN'
          : /^[a-z]{2}(-[A-Z]{2})?$/i.test(rawLang)
          ? rawLang
          : 'en-US';
      const mode = req.body?.mode === 'dialogue' ? 'dialogue' : 'single';
      const secondVoiceRaw = sanitizeText(req.body?.secondVoice, 24);
      const secondVoice = ALLOWED_VOICES.has(secondVoiceRaw) ? secondVoiceRaw : 'Puck';

      if (!text) {
        res.status(400).json({ error: 'Please enter the text you want to convert to speech.' });
        return;
      }

      if (mode === 'dialogue') {
        const lines = text
          .split('\n')
          .map((line) => line.trim())
          .filter(Boolean)
          .slice(0, 18);

        const speakerNames: string[] = [];
        const inputBlocks = lines.map((line, index) => {
          const match = line.match(/^([A-Za-z][A-Za-z0-9 ]{0,20}):\s*(.+)$/);
          const speaker = match ? match[1].trim() : index % 2 === 0 ? 'Speaker A' : 'Speaker B';
          const spoken = match ? match[2].trim() : line;
          if (!speakerNames.includes(speaker) && speakerNames.length < 2) {
            speakerNames.push(speaker);
          }
          const assignedSpeaker = speakerNames.includes(speaker)
            ? speaker
            : speakerNames[index % speakerNames.length];
          return {
            type: 'text' as const,
            text: `${assignedSpeaker}: ${spoken}`,
            annotations: [
              {
                type: 'speech_metadata' as const,
                speaker: assignedSpeaker,
                style,
              },
            ],
          };
        });

        const s1 = speakerNames[0] || 'Speaker A';
        const s2 = speakerNames[1] || 'Speaker B';

        const interaction = await audioAi.interactions.create({
          model: 'gemini-3.8-flash-tts',
          input: inputBlocks,
          response_format: { type: 'audio' },
          generation_config: {
            speech_config: {
              speakers: [
                { speaker: s1, voice: safeVoice },
                { speaker: s2, voice: secondVoice },
              ],
            },
          },
          store: false,
        });

        const audio = interaction.output_audio;
        if (!audio?.data) {
          res.status(502).json({ error: 'No audio returned from multi-speaker voice engine.' });
          return;
        }
        res.json({
          audioBase64: audio.data,
          mimeType: audio.mime_type || 'audio/wav',
          model: 'gemini-3.8-flash-tts',
        });
        return;
      }

      const interaction = await audioAi.interactions.create({
        model: 'gemini-3.8-flash-lite-tts',
        input: [
          {
            type: 'text',
            text,
            annotations: [
              {
                type: 'speech_metadata',
                style,
              },
            ],
          },
        ],
        response_format: { type: 'audio' },
        generation_config: {
          speech_config: [
            {
              language,
              voice: safeVoice,
            },
          ],
        },
        store: false,
      });

      const audio = interaction.output_audio;
      if (!audio?.data) {
        res.status(502).json({ error: 'No audio returned from speech engine.' });
        return;
      }

      res.json({
        audioBase64: audio.data,
        mimeType: audio.mime_type || 'audio/wav',
        model: 'gemini-3.8-flash-lite-tts',
      });
    } catch (error) {
      const mapped = mapApiError(error);
      res.status(mapped.status).json({ error: mapped.message });
    }
  });

  app.post('/api/ai/transcribe', async (req: Request, res: Response) => {
    if (!requireApiKey(res)) return;
    try {
      const audioBase64 = typeof req.body?.audioBase64 === 'string' ? req.body.audioBase64 : '';
      const rawMimeFull = sanitizeText(req.body?.mimeType, 128).toLowerCase();
      // Strip codec suffixes such as ";codecs=opus" emitted by Android Chrome MediaRecorder
      const rawMime = rawMimeFull.split(';')[0].trim();
      if (rawMime && !ALLOWED_AUDIO_MIMES.has(rawMime)) {
        res.status(400).json({ error: `Unsupported media format (${rawMime}). Use MP3, WAV, M4A, OGG, WebM, or MP4.` });
        return;
      }
      const mimeType = rawMime === 'audio/mp3'
        ? 'audio/mpeg'
        : rawMime === 'audio/x-wav' || rawMime === 'audio/wave'
        ? 'audio/wav'
        : rawMime === 'audio/x-m4a' || rawMime === 'audio/m4a'
        ? 'audio/mp4'
        : rawMime || 'audio/mp3';
      const instruction = sanitizeText(req.body?.prompt, 500) || 'Transcribe this audio clearly with punctuation and paragraph breaks.';

      if (!audioBase64 || audioBase64.length > 18_000_000) {
        res.status(400).json({ error: 'Upload a valid audio file (under ~12 MB) for transcription.' });
        return;
      }

      const interaction = await audioAi.interactions.create({
        model: 'gemini-3.5-transcribe',
        input: [
          {
            type: 'audio',
            data: audioBase64,
            mime_type: mimeType,
          },
          {
            type: 'text',
            text: instruction,
          },
        ],
        store: false,
      });

      const transcript = interaction.output_text || '';
      if (!transcript.trim()) {
        res.status(502).json({ error: 'No transcription text was produced. Check audio clarity and format.' });
        return;
      }

      res.json({ transcript, model: 'gemini-3.5-transcribe' });
    } catch (error) {
      const mapped = mapApiError(error);
      res.status(mapped.status).json({ error: mapped.message });
    }
  });

  // Real playable studio WAV music endpoint for user-added songs in future/custom languages
  app.get('/api/music/custom-synth.wav', (req: Request, res: Response) => {
    const style = sanitizeText(req.query.style, 40) || 'imax_horizon';
    const bpm = Math.max(62, Math.min(165, Number(req.query.bpm) || 96));
    const seed = sanitizeText(req.query.seed, 32) || 'custom1';
    const region = sanitizeText(req.query.region, 24) || 'global';
    const buf = getOrRenderCustomSynthWav({ style, bpm, seed, region });
    if (!buf) {
      res.status(400).json({ error: 'Unable to synthesize custom track.' });
      return;
    }
    const total = buf.length;
    res.setHeader('Content-Type', 'audio/wav');
    res.setHeader('Accept-Ranges', 'bytes');
    res.setHeader('Cache-Control', 'public, max-age=86400');
    const range = req.headers.range;
    if (range) {
      const m = /^bytes=(\d*)-(\d*)$/.exec(range);
      if (m) {
        const start = m[1] ? Math.min(total - 1, Math.max(0, parseInt(m[1], 10))) : 0;
        const end = m[2] ? Math.min(total - 1, Math.max(start, parseInt(m[2], 10))) : total - 1;
        res.status(206);
        res.setHeader('Content-Range', `bytes ${start}-${end}/${total}`);
        res.setHeader('Content-Length', String(end - start + 1));
        res.end(buf.subarray(start, end + 1));
        return;
      }
    }
    res.setHeader('Content-Length', String(total));
    res.end(buf);
  });

  // Real playable studio WAV music endpoint with HTTP Byte-Range support for iOS/Android Chrome <audio> & video export
  app.get('/api/music/:trackFile', (req: Request, res: Response) => {
    const rawParam = sanitizeText(req.params.trackFile, 64);
    if (!/^[a-z0-9_-]+(\.wav)?$/i.test(rawParam)) {
      res.status(400).json({ error: 'Invalid track identifier.' });
      return;
    }
    const result = getOrRenderTrackWav(rawParam);
    if (!result) {
      res.status(404).json({ error: 'Music track not found.' });
      return;
    }
    const buf = result.buffer;
    const total = buf.length;
    res.setHeader('Content-Type', 'audio/wav');
    res.setHeader('Accept-Ranges', 'bytes');
    res.setHeader('Cache-Control', 'public, max-age=86400');

    const range = req.headers.range;
    if (range) {
      const m = /^bytes=(\d*)-(\d*)$/.exec(range);
      if (m) {
        const start = m[1] ? Math.min(total - 1, Math.max(0, parseInt(m[1], 10))) : 0;
        const end = m[2] ? Math.min(total - 1, Math.max(start, parseInt(m[2], 10))) : total - 1;
        res.status(206);
        res.setHeader('Content-Range', `bytes ${start}-${end}/${total}`);
        res.setHeader('Content-Length', String(end - start + 1));
        res.end(buf.subarray(start, end + 1));
        return;
      }
    }
    res.setHeader('Content-Length', String(total));
    res.end(buf);
  });

  // ===== INSTANT MUSIC APP OAUTH 2.0 & API PROXY (NO FAKE CONNECTIONS) =====
  const MUSIC_PROVIDERS: MusicAppProviderId[] = ['spotify', 'youtube_music', 'apple_music', 'soundcloud'];
  const isValidMusicProvider = (raw: string): raw is MusicAppProviderId =>
    MUSIC_PROVIDERS.includes(raw as MusicAppProviderId);

  const OAUTH_COOKIE_BASE = {
    httpOnly: true,
    secure: true,
    sameSite: 'none' as const,
    path: '/',
  };

  const OAUTH_STATE_COOKIE_OPTS = {
    httpOnly: true,
    secure: true,
    sameSite: 'none' as const,
    path: '/auth/callback',
  };

  app.get('/api/music-apps/status', (req: Request, res: Response) => {
    const sessionId = typeof req.cookies?.[MUSIC_SESSION_COOKIE] === 'string'
      ? req.cookies[MUSIC_SESSION_COOKIE]
      : undefined;
    const providers = MUSIC_PROVIDERS.map((pid) => {
      const meta = getProviderConfigMeta(pid);
      const token = getProviderTokens(sessionId, pid);
      return {
        ...meta,
        connected: Boolean(token && meta.configured),
        accountName: token?.accountName || null,
        expiresAt: token?.expiresAt || null,
      };
    });
    res.json({
      callbackUri: getMusicCallbackUri(),
      providers,
    });
  });

  app.get('/api/music-apps/:provider/auth-url', (req: Request, res: Response) => {
    const raw = sanitizeText(req.params.provider, 32);
    if (!isValidMusicProvider(raw)) {
      res.status(400).json({ error: 'Unknown music provider.' });
      return;
    }
    const meta = getProviderConfigMeta(raw);
    if (!meta.configured) {
      res.status(400).json({
        error: `${meta.name} API credentials are not configured yet on the server.`,
        configured: false,
        missingEnvVars: meta.missingEnvVars,
        callbackUri: getMusicCallbackUri(),
      });
      return;
    }

    if (raw === 'apple_music') {
      const devToken = createAppleMusicDeveloperToken();
      if (!devToken) {
        res.status(500).json({ error: 'Could not generate Apple Music Developer Token. Check PEM key format.' });
        return;
      }
      res.json({ provider: 'apple_music', mode: 'musickit', developerToken: devToken });
      return;
    }

    const { verifier, challenge } = createPkcePair();
    const { state, nonce } = createOAuthState(raw, verifier);
    const url = buildAuthorizeUrl(raw, state, challenge);
    if (!url) {
      res.status(400).json({ error: `Could not build ${meta.name} authorization URL.` });
      return;
    }
    res.cookie(MUSIC_STATE_COOKIE, nonce, { ...OAUTH_STATE_COOKIE_OPTS, maxAge: 10 * 60 * 1000 });
    res.json({ provider: raw, mode: 'oauth_popup', url, callbackUri: getMusicCallbackUri() });
  });

  const handleMusicOAuthCallback = async (req: Request, res: Response) => {
    const errParam = sanitizeText(req.query.error_description || req.query.error, 200);
    const code = sanitizeText(req.query.code, 2048);
    const state = sanitizeText(req.query.state, 256);
    const cookieNonce = typeof req.cookies?.[MUSIC_STATE_COOKIE] === 'string'
      ? req.cookies[MUSIC_STATE_COOKIE]
      : undefined;

    res.clearCookie(MUSIC_STATE_COOKIE, OAUTH_STATE_COOKIE_OPTS);

    if (errParam) {
      res.status(400).send(renderOAuthCallbackHtml(false, undefined, errParam));
      return;
    }
    const consumed = consumeOAuthState(state, cookieNonce);
    if (!consumed || !code) {
      res.status(400).send(
        renderOAuthCallbackHtml(
          false,
          undefined,
          'Invalid or expired authorization session. Please allow third-party cookies and try again.'
        )
      );
      return;
    }

    try {
      const tokenEntry = await exchangeCodeForTokens(consumed.provider, code, consumed.codeVerifier);
      const existingSid = typeof req.cookies?.[MUSIC_SESSION_COOKIE] === 'string'
        ? req.cookies[MUSIC_SESSION_COOKIE]
        : undefined;
      const sid = getOrCreateSessionId(existingSid);
      saveProviderTokens(sid, tokenEntry);
      res.cookie(MUSIC_SESSION_COOKIE, sid, {
        ...OAUTH_COOKIE_BASE,
        maxAge: 14 * 24 * 60 * 60 * 1000,
      });
      res.status(200).send(renderOAuthCallbackHtml(true, consumed.provider));
    } catch (error) {
      const msg = error instanceof Error ? error.message : 'Token exchange failed';
      res.status(400).send(renderOAuthCallbackHtml(false, consumed.provider, msg));
    }
  };

  app.get('/auth/callback', handleMusicOAuthCallback);
  app.get('/auth/callback/', handleMusicOAuthCallback);

  app.post('/api/music-apps/apple_music/connect', (req: Request, res: Response) => {
    if (!isAllowedRequestOrigin(req.headers.origin)) {
      res.status(403).json({ error: 'Invalid request origin.' });
      return;
    }
    const meta = getProviderConfigMeta('apple_music');
    if (!meta.configured) {
      res.status(400).json({ error: 'Apple Music credentials are not configured.', missingEnvVars: meta.missingEnvVars });
      return;
    }
    const musicUserToken = sanitizeText(req.body?.musicUserToken, 4096);
    const accountName = sanitizeText(req.body?.accountName, 80) || 'Apple Music Account';
    if (!musicUserToken) {
      res.status(400).json({ error: 'Missing Music User Token.' });
      return;
    }
    const sid = getOrCreateSessionId(
      typeof req.cookies?.[MUSIC_SESSION_COOKIE] === 'string' ? req.cookies[MUSIC_SESSION_COOKIE] : undefined
    );
    saveProviderTokens(sid, {
      provider: 'apple_music',
      accessToken: musicUserToken,
      musicUserToken,
      expiresAt: Date.now() + 180 * 24 * 60 * 60 * 1000,
      accountName,
    });
    res.cookie(MUSIC_SESSION_COOKIE, sid, { ...OAUTH_COOKIE_BASE, maxAge: 14 * 24 * 60 * 60 * 1000 });
    res.json({ connected: true, accountName });
  });

  app.post('/api/music-apps/:provider/refresh', async (req: Request, res: Response) => {
    if (!isAllowedRequestOrigin(req.headers.origin)) {
      res.status(403).json({ error: 'Invalid request origin.' });
      return;
    }
    const raw = sanitizeText(req.params.provider, 32);
    if (!isValidMusicProvider(raw)) {
      res.status(400).json({ error: 'Unknown music provider.' });
      return;
    }
    const sid = typeof req.cookies?.[MUSIC_SESSION_COOKIE] === 'string'
      ? req.cookies[MUSIC_SESSION_COOKIE]
      : undefined;
    const entry = getProviderTokens(sid, raw);
    if (!sid || !entry) {
      res.status(401).json({ error: 'Account is not connected.' });
      return;
    }
    try {
      const updated = await refreshProviderToken(sid, entry);
      res.json({ connected: true, accountName: updated.accountName, expiresAt: updated.expiresAt });
    } catch (error) {
      res.status(400).json({ error: error instanceof Error ? error.message : 'Refresh failed.' });
    }
  });

  app.post('/api/music-apps/:provider/disconnect', (req: Request, res: Response) => {
    if (!isAllowedRequestOrigin(req.headers.origin)) {
      res.status(403).json({ error: 'Invalid request origin.' });
      return;
    }
    const raw = sanitizeText(req.params.provider, 32);
    if (!isValidMusicProvider(raw)) {
      res.status(400).json({ error: 'Unknown music provider.' });
      return;
    }
    const sid = typeof req.cookies?.[MUSIC_SESSION_COOKIE] === 'string'
      ? req.cookies[MUSIC_SESSION_COOKIE]
      : undefined;
    deleteProviderTokens(sid, raw);
    res.json({ disconnected: true, provider: raw });
  });

  app.get('/api/music-apps/:provider/tracks', async (req: Request, res: Response) => {
    const raw = sanitizeText(req.params.provider, 32);
    const q = sanitizeText(req.query.q, 100);
    if (!isValidMusicProvider(raw)) {
      res.status(400).json({ error: 'Unknown music provider.' });
      return;
    }
    const sid = typeof req.cookies?.[MUSIC_SESSION_COOKIE] === 'string'
      ? req.cookies[MUSIC_SESSION_COOKIE]
      : undefined;
    let entry = getProviderTokens(sid, raw);
    if (!sid || !entry) {
      res.status(401).json({ error: `Connect your ${getProviderConfigMeta(raw).name} account first.` });
      return;
    }
    if (entry.expiresAt <= Date.now() + 30_000 && entry.refreshToken) {
      try {
        entry = await refreshProviderToken(sid, entry);
      } catch {
        deleteProviderTokens(sid, raw);
        res.status(401).json({ error: 'Session expired. Please reconnect your account.' });
        return;
      }
    }

    try {
      if (raw === 'spotify') {
        const apiUrl = q
          ? `https://api.spotify.com/v1/search?type=track&limit=20&q=${encodeURIComponent(q)}`
          : 'https://api.spotify.com/v1/me/tracks?limit=20';
        const resp = await fetch(apiUrl, { headers: { Authorization: `Bearer ${entry.accessToken}` } });
        const data = (await resp.json().catch(() => ({}))) as Record<string, unknown>;
        if (!resp.ok) {
          res.status(resp.status === 401 ? 401 : 400).json({ error: 'Could not load Spotify songs.' });
          return;
        }
        const rawItems = q
          ? ((data.tracks as { items?: Array<Record<string, unknown>> } | undefined)?.items ?? [])
          : ((data.items as Array<{ track?: Record<string, unknown> }> | undefined)?.map((x) => x.track || {}) ?? []);
        const tracks = rawItems
          .filter((t) => Boolean(t && t.id))
          .map((t) => {
            const albumObj = (t.album as { name?: string; images?: Array<{ url?: string }> } | undefined) || {};
            const artists = Array.isArray(t.artists)
              ? (t.artists as Array<{ name?: string }>).map((a) => a.name).filter(Boolean).join(', ')
              : 'Unknown Artist';
            return {
              id: `sp_${String(t.id)}`,
              provider: 'spotify' as const,
              title: String(t.name || 'Track'),
              artist: artists || 'Unknown Artist',
              album: String(albumObj.name || ''),
              durationSec: Math.round(Number(t.duration_ms || 30000) / 1000),
              previewUrl: typeof t.preview_url === 'string' ? t.preview_url : '',
              artworkUrl: albumObj.images?.[0]?.url || '',
              exportAllowed: false,
              licenseNote: 'Spotify streaming preview only — upload a licensed MP3/WAV for export.',
            };
          });
        res.json({ tracks });
        return;
      }

      if (raw === 'youtube_music') {
        const searchQ = q || 'trending music official';
        const apiUrl = `https://www.googleapis.com/youtube/v3/search?part=snippet&type=video&videoCategoryId=10&maxResults=20&q=${encodeURIComponent(searchQ)}`;
        const resp = await fetch(apiUrl, { headers: { Authorization: `Bearer ${entry.accessToken}` } });
        const data = (await resp.json().catch(() => ({}))) as {
          items?: Array<{
            id?: { videoId?: string };
            snippet?: {
              title?: string;
              channelTitle?: string;
              thumbnails?: { medium?: { url?: string } };
            };
          }>;
        };
        if (!resp.ok) {
          res.status(resp.status === 401 ? 401 : 400).json({ error: 'Could not load YouTube Music tracks.' });
          return;
        }
        const tracks = (data.items ?? [])
          .filter((it) => Boolean(it.id?.videoId))
          .map((it) => ({
            id: `yt_${it.id!.videoId}`,
            provider: 'youtube_music' as const,
            title: String(it.snippet?.title || 'Music Video'),
            artist: String(it.snippet?.channelTitle || 'YouTube Artist'),
            album: 'YouTube Music',
            durationSec: 30,
            previewUrl: '',
            artworkUrl: it.snippet?.thumbnails?.medium?.url || '',
            externalUrl: `https://music.youtube.com/watch?v=${it.id!.videoId}`,
            exportAllowed: false,
            licenseNote: 'YouTube Music does not permit direct audio export — upload a licensed MP3/WAV to embed.',
          }));
        res.json({ tracks });
        return;
      }

      if (raw === 'soundcloud') {
        const apiUrl = q
          ? `https://api.soundcloud.com/tracks?limit=20&q=${encodeURIComponent(q)}`
          : 'https://api.soundcloud.com/me/likes/tracks?limit=20';
        const resp = await fetch(apiUrl, { headers: { Authorization: `OAuth ${entry.accessToken}` } });
        const data = (await resp.json().catch(() => [])) as Array<Record<string, unknown>>;
        if (!resp.ok || !Array.isArray(data)) {
          res.status(resp.status === 401 ? 401 : 400).json({ error: 'Could not load SoundCloud tracks.' });
          return;
        }
        const tracks = data.map((t) => {
          const userObj = (t.user as { username?: string } | undefined) || {};
          return {
            id: `sc_${String(t.id)}`,
            provider: 'soundcloud' as const,
            title: String(t.title || 'SoundCloud Track'),
            artist: String(userObj.username || 'SoundCloud Artist'),
            album: String(t.genre || 'SoundCloud'),
            durationSec: Math.round(Number(t.duration || 30000) / 1000),
            previewUrl: '',
            artworkUrl: typeof t.artwork_url === 'string' ? t.artwork_url : '',
            externalUrl: typeof t.permalink_url === 'string' ? t.permalink_url : '',
            exportAllowed: Boolean(t.downloadable && t.license && String(t.license).startsWith('cc-')),
            licenseNote: t.downloadable
              ? `SoundCloud license: ${String(t.license || 'Check rights')}`
              : 'Streaming only — upload a licensed MP3/WAV for export.',
          };
        });
        res.json({ tracks });
        return;
      }

      if (raw === 'apple_music') {
        const devToken = createAppleMusicDeveloperToken();
        if (!devToken || !entry.musicUserToken) {
          res.status(401).json({ error: 'Reconnect Apple Music to authorize catalog access.' });
          return;
        }
        const searchQ = q || 'bollywood hits';
        const resp = await fetch(
          `https://api.music.apple.com/v1/catalog/in/search?types=songs&limit=20&term=${encodeURIComponent(searchQ)}`,
          {
            headers: {
              Authorization: `Bearer ${devToken}`,
              'Music-User-Token': entry.musicUserToken,
            },
          }
        );
        const data = (await resp.json().catch(() => ({}))) as {
          results?: {
            songs?: {
              data?: Array<{
                id?: string;
                attributes?: {
                  name?: string;
                  artistName?: string;
                  albumName?: string;
                  durationInMillis?: number;
                  previews?: Array<{ url?: string }>;
                  artwork?: { url?: string };
                };
              }>;
            };
          };
        };
        if (!resp.ok) {
          res.status(400).json({ error: 'Could not load Apple Music songs.' });
          return;
        }
        const tracks = (data.results?.songs?.data ?? []).map((s) => ({
          id: `am_${String(s.id)}`,
          provider: 'apple_music' as const,
          title: String(s.attributes?.name || 'Apple Music Track'),
          artist: String(s.attributes?.artistName || 'Artist'),
          album: String(s.attributes?.albumName || ''),
          durationSec: Math.round(Number(s.attributes?.durationInMillis || 30000) / 1000),
          previewUrl: s.attributes?.previews?.[0]?.url || '',
          artworkUrl: s.attributes?.artwork?.url
            ? s.attributes.artwork.url.replace('{w}x{h}', '300x300')
            : '',
          exportAllowed: false,
          licenseNote: 'Apple Music preview only — upload a licensed MP3/WAV for export.',
        }));
        res.json({ tracks });
        return;
      }
    } catch {
      res.status(502).json({ error: 'Failed to reach music provider API. Please try again.' });
      return;
    }
  });

  // ===== AI PROMPT-TO-TEMPLATE GENERATOR (GEMINI INTERACTIONS API) =====
  app.post('/api/templates/ai-generate', async (req: Request, res: Response) => {
    if (!requireApiKey(res)) return;
    const prompt = sanitizeText(req.body?.prompt, 1200);
    if (!prompt) {
      res.status(400).json({ error: 'Please describe the template you want to create.' });
      return;
    }
    try {
      const schema = {
        type: 'object',
        properties: {
          name: { type: 'string' },
          category: {
            type: 'string',
            enum: ['Video Editing', 'Photo Editing', 'Graphic Design', 'Text & Typography', 'Social Media Center'],
          },
          subcategory: { type: 'string' },
          description: { type: 'string' },
          aspectRatio: { type: 'string', enum: ['9:16', '16:9', '1:1'] },
          duration: { type: 'integer' },
          bpm: { type: 'integer' },
          musicLanguage: {
            type: 'string',
            enum: ['Bhojpuri', 'Hindi', 'Punjabi', 'Tamil', 'Telugu', 'English', 'Haryanvi', 'Marathi', 'Bengali', 'Malayalam', 'Kannada'],
          },
          musicMood: { type: 'string' },
          gradientFrom: { type: 'string' },
          gradientTo: { type: 'string' },
          accentColor: { type: 'string' },
          headline: { type: 'string' },
          subtitle: { type: 'string' },
          emojiSticker: { type: 'string' },
          textTemplate: {
            type: 'string',
            enum: ['none', 'title_card', 'lower_third', 'cinema_sub', 'neon_hook', 'karaoke_bar'],
          },
          textAnimation: {
            type: 'string',
            enum: ['none', 'fade', 'pop', 'slide_up', 'typewriter', 'karaoke'],
          },
          transition: {
            type: 'string',
            enum: ['none', 'fade', 'cross_dissolve', 'slide_left', 'zoom_in', 'wipe', 'flash_white'],
          },
          transitionDuration: { type: 'number' },
          lut: {
            type: 'string',
            enum: ['none', 'teal_orange', 'film_2383', 'moody_violet', 'golden_hour', 'noir_contrast', 'cyber_cobalt', 'bleach_bypass'],
          },
          effectPreset: {
            type: 'string',
            enum: ['clean', 'cinematic', 'glitch', 'vhs', 'glow', 'grain'],
          },
          motionPreset: {
            type: 'string',
            enum: ['none', 'zoom_in', 'zoom_out', 'pan_left', 'pan_right', 'tilt_3d', 'shake', 'bounce', 'parallax', 'orbit_3d'],
          },
          speedMode: { type: 'string', enum: ['normal', 'slowmo', 'speed_ramp'] },
          speedFactor: { type: 'number' },
          slotCount: { type: 'integer' },
          effectIntensities: {
            type: 'object',
            properties: {
              glitch: { type: 'integer' },
              glow: { type: 'integer' },
              blur: { type: 'integer' },
              rgbSplit: { type: 'integer' },
              vhs: { type: 'integer' },
              filmGrain: { type: 'integer' },
              lightLeak: { type: 'integer' },
              cinematic: { type: 'integer' },
              vignette: { type: 'integer' },
              shake: { type: 'integer' },
              particles: { type: 'integer' },
              depth3D: { type: 'integer' },
            },
          },
          sceneHeadlines: {
            type: 'array',
            items: { type: 'string' },
          },
        },
        required: [
          'name',
          'category',
          'subcategory',
          'description',
          'aspectRatio',
          'duration',
          'bpm',
          'musicLanguage',
          'musicMood',
          'gradientFrom',
          'gradientTo',
          'accentColor',
          'headline',
          'subtitle',
          'emojiSticker',
          'textTemplate',
          'textAnimation',
          'transition',
          'transitionDuration',
          'lut',
          'effectPreset',
          'motionPreset',
          'speedMode',
          'speedFactor',
          'slotCount',
          'effectIntensities',
          'sceneHeadlines',
        ],
      };

      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        store: false,
        system_instruction:
          'You are an expert CapCut/After Effects template director inside VISION AI STUDIO. Given any Hindi, Hinglish, or English creative prompt, return a complete professional video template blueprint in valid JSON. Pick rich hex colors matching the vibe (dark cinematic colors with vibrant accent), appropriate regional musicLanguage (e.g., Bhojpuri for rangdari/bhaukal/bhojpuri prompts, Hindi for love/bollywood, Punjabi for bhangra/jatt/swag, Tamil/Telugu for mass/tollywood, English for gaming/travel/cyberpunk), matching BPM (70-160), duration (6-30 sec), slotCount (3-8), punchy short headline & subtitle (in the user prompt language), 1 fitting emojiSticker, 3-5 short sceneHeadlines, and balanced effectIntensities (0-100 integers).',
        input: `Design a complete editable video editing template for: "${prompt}"`,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema,
        },
      });

      const rawText = interaction.output_text?.trim();
      if (!rawText) {
        res.status(502).json({ error: 'AI returned an empty template response. Please try again.' });
        return;
      }
      const parsed = JSON.parse(rawText) as Record<string, unknown>;
      res.json({ blueprint: parsed });
    } catch (error) {
      const mapped = mapApiError(error);
      res.status(mapped.status).json({ error: mapped.message });
    }
  });

  app.all('/api/*', (_req: Request, res: Response) => {
    res.status(404).json({ error: 'API endpoint not found.' });
  });

  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use((req: Request, res: Response, next) => {
      if (req.path.startsWith('/src/') || req.path === '/' || req.path.endsWith('.html')) {
        res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
      }
      next();
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      const indexHtml = path.join(distDir, 'index.html');
      if (fs.existsSync(indexHtml)) {
        res.sendFile(indexHtml);
      } else {
        res.status(404).send('Build output not found.');
      }
    });
  }

  app.listen(port, '0.0.0.0', () => {
    console.log(`VISION AI STUDIO server listening on http://localhost:${port}`);
  });
}

void createApp();
