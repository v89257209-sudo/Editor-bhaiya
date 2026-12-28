import { useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  Bot,
  Check,
  Copy,
  GitBranch,
  Maximize2,
  Mic,
  Minimize2,
  RotateCcw,
  Sparkles,
  Square,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { AppView, StudioSectionId } from '../types/studio';
import { DiagramData, DiagramRenderer } from './DiagramRenderer';
import { LiveVoiceWaveIcon, VoiceInputBar } from './VoiceInputBar';
import { LiveTranscriptItem, LiveVoiceOverlay, LiveVoiceRequestResult } from './LiveVoiceOverlay';
import { base64ToAudioBlobUrl, VOICE_LANGUAGES } from '../lib/voiceUtils';

export type AssistantCommandType =
  | 'navigate'
  | 'open_modal'
  | 'set_mode'
  | 'set_language'
  | 'set_diagram_mode'
  | 'expand_assistant'
  | 'pin_favorite';

export interface AssistantCommand {
  type: AssistantCommandType;
  target: string;
  toolId?: string;
  seedPrompt?: string;
  label: string;
}

interface QuickAction {
  label: string;
  view: AppView;
  section?: StudioSectionId;
  toolId?: string;
}

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  spokenSummary?: string;
  keyPoints?: string[];
  diagram?: DiagramData | null;
  actions?: QuickAction[];
  executedCommands?: AssistantCommand[];
  timestamp: number;
}

const PREF_AUTO_OPEN_KEY = 'vision_voice_auto_open';
const PREF_LANG_KEY = 'vision_voice_lang';

export function getVoiceAutoOpenPref(): boolean {
  try {
    const val = window.localStorage.getItem(PREF_AUTO_OPEN_KEY);
    return val === null ? false : val === 'true';
  } catch {
    return false;
  }
}

const SUGGESTIONS: Record<'hinglish' | 'hi' | 'en', string[]> = {
  hinglish: [
    'Tumhara malik kaun hai?',
    'Pro Editor kholo',
    'YouTube gaming script writer kholo',
    'Website kaise kaam karti hai diagram banao',
  ],
  hi: [
    'तुम्हारा मालिक कौन है?',
    'प्रो एडिटर खोलो',
    'यूट्यूब वीडियो बनाने का फ़्लोचार्ट डायग्राम बनाएं',
    'मेरे प्रोजेक्ट्स के बारे में बताएं',
  ],
  en: [
    'Who is your owner?',
    'Open Pro Editor',
    'Draw a flowchart for making a YouTube video',
    'What projects do I have?',
  ],
};

function getWelcomeText(assistantLang: 'hinglish' | 'hi' | 'en'): string {
  if (assistantLang === 'hi') {
    return 'नमस्ते! मैं VISION AI Assistant हूँ। नीचे माइक से बोलकर टेक्स्ट लिखें (भेजने से पहले एडिट कर सकते हैं), या नीले वेवफ़ॉर्म बटन से लाइव आवाज़ में बात करें।';
  }
  if (assistantLang === 'en') {
    return 'Hi! I am VISION AI Assistant. Use the microphone button for editable voice typing, or tap the blue waveform button to start a live two-way AI voice conversation. Talk. Create. Experience AI.';
  }
  return 'Namaste! Main VISION AI Assistant hoon. Mic button se bolkar editable text type karein, ya blue waveform button dabakar Live AI Voice Mode mein seedha baat karein!';
}

interface Props {
  open: boolean;
  liveVoiceOpen: boolean;
  onSetLiveVoiceOpen: (next: boolean) => void;
  onToggle: () => void;
  onClose: () => void;
  onNavigate: (view: AppView, section?: StudioSectionId, toolId?: string) => void;
  onExecuteCommand: (cmd: AssistantCommand) => boolean;
  activeView: AppView;
  projectTitles: string[];
  initialLangCode?: string;
  onLangCodeChange?: (code: string) => void;
  pendingQuery?: { id: number; text: string } | null;
}

export function SmartAssistantDrawer({
  open,
  liveVoiceOpen,
  onSetLiveVoiceOpen,
  onToggle,
  onClose,
  onNavigate,
  onExecuteCommand,
  activeView,
  projectTitles,
  initialLangCode,
  onLangCodeChange,
  pendingQuery,
}: Props) {
  const [langCode, setLangCode] = useState<string>(() => {
    if (initialLangCode) return initialLangCode;
    try {
      const saved = window.localStorage.getItem(PREF_LANG_KEY);
      if (saved && VOICE_LANGUAGES.some((l) => l.code === saved)) return saved;
      if (saved === 'hi') return 'hi-IN';
      if (saved === 'en') return 'en-US';
    } catch {
      // ignore
    }
    return 'hinglish';
  });

  useEffect(() => {
    if (initialLangCode && initialLangCode !== langCode) {
      setLangCode(initialLangCode);
    }
  }, [initialLangCode, langCode]);

  const activeLang = VOICE_LANGUAGES.find((l) => l.code === langCode) || VOICE_LANGUAGES[0];

  const [autoOpen, setAutoOpen] = useState<boolean>(() => getVoiceAutoOpenPref());
  const [expanded, setExpanded] = useState<boolean>(false);
  const [alwaysDiagram, setAlwaysDiagram] = useState<boolean>(false);
  const [autoSpeak, setAutoSpeak] = useState<boolean>(false);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [speakingId, setSpeakingId] = useState<string | null>(null);
  const [hdLoadingId, setHdLoadingId] = useState<string | null>(null);
  const [ttsError, setTtsError] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const [messages, setMessages] = useState<ChatMessage[]>(() => [
    {
      id: 'welcome',
      role: 'assistant',
      text: getWelcomeText(activeLang.assistantLang),
      spokenSummary: getWelcomeText(activeLang.assistantLang),
      actions: [
        { label: 'Templates', view: 'template-center' },
        { label: 'Pro Editor', view: 'pro-editor' },
        { label: 'Photo & Color', view: 'photo-studio' },
        { label: 'Design & Type', view: 'design-studio' },
      ],
      timestamp: Date.now(),
    },
  ]);

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const audioUrlRef = useRef<string | null>(null);
  const endRef = useRef<HTMLDivElement | null>(null);
  const handledPendingIdRef = useRef<number>(0);

  const stopAllSpeech = () => {
    try {
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    } catch {
      // ignore
    }
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current = null;
    }
    if (audioUrlRef.current) {
      URL.revokeObjectURL(audioUrlRef.current);
      audioUrlRef.current = null;
    }
    setSpeakingId(null);
    setHdLoadingId(null);
  };

  useEffect(() => {
    return () => stopAllSpeech();
  }, []);

  useEffect(() => {
    if (open) {
      endRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, busy, open]);

  const handleLangSelect = (nextCode: string) => {
    setLangCode(nextCode);
    onLangCodeChange?.(nextCode);
    try {
      window.localStorage.setItem(PREF_LANG_KEY, nextCode);
    } catch {
      // ignore
    }
    const nextMeta = VOICE_LANGUAGES.find((l) => l.code === nextCode) || VOICE_LANGUAGES[0];
    setMessages((prev) =>
      prev.length === 1 && prev[0].id === 'welcome'
        ? [
            {
              ...prev[0],
              text: getWelcomeText(nextMeta.assistantLang),
              spokenSummary: getWelcomeText(nextMeta.assistantLang),
            },
          ]
        : prev
    );
  };

  const handleAutoOpenToggle = (checked: boolean) => {
    setAutoOpen(checked);
    try {
      window.localStorage.setItem(PREF_AUTO_OPEN_KEY, String(checked));
    } catch {
      // ignore
    }
  };

  const speakWithBrowser = (msgId: string, text: string) => {
    stopAllSpeech();
    setTtsError('');
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      setTtsError('Browser speech playback is unavailable. Use HD Voice instead.');
      return;
    }
    try {
      const clean = text.replace(/[*_`#>-]+/g, ' ').replace(/\s+/g, ' ').trim();
      if (!clean) return;
      const utter = new SpeechSynthesisUtterance(clean);
      const locale = activeLang.speechLocale;
      const hasDevanagari = /[\u0900-\u097F]/.test(clean);
      utter.lang = hasDevanagari ? 'hi-IN' : locale;
      utter.rate = hasDevanagari || activeLang.assistantLang === 'hi' ? 1.0 : 1.05;
      const voices = window.speechSynthesis.getVoices();
      const targetPrefix = hasDevanagari ? 'hi' : locale.slice(0, 2).toLowerCase();
      const match =
        voices.find((v) => v.lang.toLowerCase() === (hasDevanagari ? 'hi-in' : locale.toLowerCase())) ||
        voices.find((v) => v.lang.toLowerCase().startsWith(targetPrefix)) ||
        voices.find((v) => v.lang.toLowerCase().includes('in'));
      if (match) utter.voice = match;
      utter.onend = () => setSpeakingId((cur) => (cur === msgId ? null : cur));
      utter.onerror = () => setSpeakingId((cur) => (cur === msgId ? null : cur));
      setSpeakingId(msgId);
      window.speechSynthesis.speak(utter);
    } catch {
      setSpeakingId(null);
    }
  };

  const speakWithGeminiTts = async (msgId: string, text: string) => {
    if (speakingId === msgId) {
      stopAllSpeech();
      return;
    }
    stopAllSpeech();
    setHdLoadingId(msgId);
    setTtsError('');
    const ctrl = new AbortController();
    const timeoutId = window.setTimeout(() => ctrl.abort(), 16000);
    try {
      const clean = text.replace(/[*_`#>-]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 900);
      const hasDevanagari = /[\u0900-\u097F]/.test(clean);
      const res = await fetch('/api/ai/tts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: ctrl.signal,
        body: JSON.stringify({
          text: clean,
          voice: 'Kore',
          language: hasDevanagari ? 'hi-IN' : activeLang.speechLocale,
          style: 'Warm, clear studio AI assistant',
          mode: 'single',
        }),
      });
      window.clearTimeout(timeoutId);
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.audioBase64) {
        throw new Error(json.error || 'Gemini HD Voice is temporarily unavailable.');
      }
      const url = base64ToAudioBlobUrl(json.audioBase64, json.mimeType || 'audio/wav');
      audioUrlRef.current = url;
      const audio = new Audio(url);
      audioRef.current = audio;
      audio.onended = () => stopAllSpeech();
      audio.onerror = () => {
        stopAllSpeech();
        setTtsError('Could not play generated HD audio.');
      };
      setHdLoadingId(null);
      setSpeakingId(msgId);
      await audio.play();
    } catch (e) {
      window.clearTimeout(timeoutId);
      setHdLoadingId(null);
      const isAbort = (e as { name?: string })?.name === 'AbortError';
      setTtsError(isAbort ? 'HD Voice timed out. Try Listen for instant voice.' : e instanceof Error ? e.message : 'HD Voice failed.');
    }
  };

  const runAssistantTurn = async (promptText: string, options?: { fastVoice?: boolean; skipAutoSpeak?: boolean }): Promise<LiveVoiceRequestResult> => {
    const clean = promptText.trim();
    const wantsDiagram =
      !options?.fastVoice &&
      (alwaysDiagram ||
        /diagram|chart|flowchart|mind\s*map|naksha|graph|map|timeline|architecture|compare/i.test(clean));

    const userMsg: ChatMessage = {
      id: `u-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      role: 'user',
      text: clean,
      timestamp: Date.now(),
    };
    const nextHistory = [...messages.slice(-12), userMsg].map((m) => ({
      role: m.role,
      text: m.text.slice(0, 400),
    }));
    setMessages((prev) => [...prev, userMsg]);
    setBusy(true);
    setTtsError('');

    const ctrl = new AbortController();
    const timeoutId = window.setTimeout(() => ctrl.abort(), 20000);
    try {
      const res = await fetch('/api/ai/assistant', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: ctrl.signal,
        body: JSON.stringify({
          message: clean,
          language: activeLang.assistantLang,
          preferDiagram: wantsDiagram,
          fastVoice: Boolean(options?.fastVoice) && !wantsDiagram,
          history: nextHistory,
          studioContext: {
            activeView,
            projectTitles: projectTitles.slice(0, 8),
          },
        }),
      });
      window.clearTimeout(timeoutId);
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(json.error || 'Assistant service returned an error.');
      }

      const rawCommands: AssistantCommand[] = Array.isArray(json.commands) ? json.commands : [];
      const executed: AssistantCommand[] = [];
      let shouldMinimizeAfterCmd = false;

      for (const cmd of rawCommands) {
        if (!cmd || !cmd.type || !cmd.target) continue;
        if (cmd.type === 'set_language' && (cmd.target === 'hinglish' || cmd.target === 'hi' || cmd.target === 'en')) {
          handleLangSelect(cmd.target === 'hi' ? 'hi-IN' : cmd.target === 'en' ? 'en-US' : 'hinglish');
          executed.push(cmd);
        } else if (cmd.type === 'set_diagram_mode' && (cmd.target === 'on' || cmd.target === 'off')) {
          setAlwaysDiagram(cmd.target === 'on');
          executed.push(cmd);
        } else if (cmd.type === 'expand_assistant') {
          setExpanded(cmd.target === 'true');
          executed.push(cmd);
        } else if (onExecuteCommand(cmd)) {
          executed.push(cmd);
          if (cmd.type === 'navigate' || cmd.type === 'open_modal') {
            shouldMinimizeAfterCmd = true;
          }
        }
      }

      const msgId = `a-${Date.now()}`;
      const replyMsg: ChatMessage = {
        id: msgId,
        role: 'assistant',
        text: String(json.answer || 'Here is your answer.'),
        spokenSummary: String(json.spokenSummary || json.answer || ''),
        keyPoints: Array.isArray(json.keyPoints) ? json.keyPoints : [],
        diagram: json.diagram || null,
        actions: Array.isArray(json.recommendedViews) ? json.recommendedViews : [],
        executedCommands: executed,
        timestamp: Date.now(),
      };
      setMessages((prev) => [...prev, replyMsg]);

      if (!options?.skipAutoSpeak && autoSpeak) {
        speakWithBrowser(msgId, replyMsg.spokenSummary || replyMsg.text);
      }

      if (shouldMinimizeAfterCmd && !options?.fastVoice) {
        window.setTimeout(() => onClose(), 650);
      }

      return {
        replyText: replyMsg.text,
        spokenText: replyMsg.spokenSummary || replyMsg.text,
        commandsCount: executed.length,
      };
    } catch (e) {
      window.clearTimeout(timeoutId);
      const isAbort = (e as { name?: string })?.name === 'AbortError';
      const msg = isAbort
        ? 'Request timed out. Check your connection and tap Retry.'
        : e instanceof Error
        ? e.message
        : 'Assistant connection failed.';
      setMessages((prev) => [
        ...prev,
        {
          id: `e-${Date.now()}`,
          role: 'assistant',
          text: msg,
          timestamp: Date.now(),
        },
      ]);
      throw new Error(msg);
    } finally {
      setBusy(false);
    }
  };

  const handleChatSubmit = (text: string) => {
    setInput('');
    stopAllSpeech();
    void runAssistantTurn(text, { fastVoice: false }).catch(() => {});
  };

  // Allow dashboard hero VoiceInputBar to send directly into Smart Assistant
  useEffect(() => {
    if (pendingQuery && pendingQuery.id !== handledPendingIdRef.current && pendingQuery.text.trim()) {
      handledPendingIdRef.current = pendingQuery.id;
      void runAssistantTurn(pendingQuery.text, { fastVoice: false }).catch(() => {});
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pendingQuery]);

  const handleResetChat = () => {
    stopAllSpeech();
    setTtsError('');
    setMessages([
      {
        id: 'welcome',
        role: 'assistant',
        text: getWelcomeText(activeLang.assistantLang),
        spokenSummary: getWelcomeText(activeLang.assistantLang),
        actions: [
          { label: 'Templates', view: 'template-center' },
          { label: 'Pro Editor', view: 'pro-editor' },
          { label: 'Photo & Color', view: 'photo-studio' },
          { label: 'Design & Type', view: 'design-studio' },
        ],
        timestamp: Date.now(),
      },
    ]);
  };

  const handleCopy = (id: string, text: string) => {
    navigator.clipboard
      ?.writeText(text)
      .then(() => {
        setCopiedId(id);
        window.setTimeout(() => setCopiedId((cur) => (cur === id ? null : cur)), 1500);
      })
      .catch(() => {});
  };

  const liveTranscript: LiveTranscriptItem[] = messages
    .filter((m) => m.id !== 'welcome')
    .map((m) => ({
      id: m.id,
      role: m.role,
      text: m.text,
      timestamp: m.timestamp,
    }));

  return (
    <>
      {/* Dedicated Full-Screen Live AI Voice Mode Overlay */}
      <LiveVoiceOverlay
        open={liveVoiceOpen}
        onClose={() => onSetLiveVoiceOpen(false)}
        languageCode={langCode}
        onLanguageChange={handleLangSelect}
        transcript={liveTranscript}
        onSendTurn={(spokenText) =>
          runAssistantTurn(spokenText, { fastVoice: true, skipAutoSpeak: true })
        }
      />

      {/* Compact Floating Launcher Buttons (when drawer & overlay are closed) */}
      {!open && !liveVoiceOpen && (
        <div className="fixed bottom-4 right-4 z-40 flex items-center gap-2">
          <button
            type="button"
            onClick={onToggle}
            aria-label="Open Smart Assistant"
            className="inline-flex h-12 items-center gap-2 rounded-full border border-white/15 bg-[#121526]/95 px-4 text-xs font-semibold text-white shadow-xl backdrop-blur transition hover:border-violet-400/50 hover:bg-[#191d33]"
          >
            <Mic className="h-4 w-4 text-violet-300" />
            <span className="hidden sm:inline">Assistant</span>
          </button>
          <button
            type="button"
            onClick={() => onSetLiveVoiceOpen(true)}
            aria-label="Open Live AI Voice Mode"
            title="Live AI Voice Mode"
            className="flex h-12 w-12 items-center justify-center rounded-full bg-gradient-to-br from-[#3B82F6] via-[#2563EB] to-[#1D4ED8] text-white shadow-xl shadow-blue-950/70 ring-1 ring-sky-300/45 transition hover:scale-105"
          >
            <LiveVoiceWaveIcon />
          </button>
        </div>
      )}

      {/* Smart Assistant Chat + Voice Typing + Diagrams Drawer */}
      {open && (
        <div
          className={
            expanded
              ? 'fixed inset-0 z-[65] flex items-center justify-center bg-black/80 p-2 backdrop-blur-md sm:p-5'
              : 'fixed bottom-3 right-3 z-[65] flex h-[min(640px,86vh)] w-[calc(100vw-24px)] max-w-[440px] flex-col'
          }
          onClick={expanded ? onClose : undefined}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className={`flex flex-col overflow-hidden rounded-2xl border border-violet-400/30 bg-[#0f1220] shadow-2xl shadow-black/70 ${
              expanded ? 'h-[min(90vh,860px)] w-full max-w-4xl' : 'h-full w-full'
            }`}
          >
            {/* Header */}
            <div className="flex items-center justify-between gap-2 border-b border-white/[0.08] bg-gradient-to-r from-[#171333] via-[#111528] to-[#0e1b2d] px-3.5 py-2.5">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-violet-500 to-sky-400 shadow-lg shadow-violet-900/50">
                  <Bot className="h-4.5 w-4.5 text-white" />
                </div>
                <div className="min-w-0">
                  <p className="truncate font-display text-sm font-bold text-white">VISION AI Assistant</p>
                  <p className="truncate text-[10px] text-sky-200/80">Talk. Create. Experience AI.</p>
                </div>
              </div>

              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={() => setAutoSpeak((v) => !v)}
                  title={autoSpeak ? 'Turn off auto-read replies' : 'Auto-read replies aloud'}
                  aria-label="Toggle auto voice reply"
                  className={`rounded-lg p-1.5 transition ${
                    autoSpeak ? 'bg-sky-500/20 text-sky-300' : 'text-[#717994] hover:bg-white/5 hover:text-white'
                  }`}
                >
                  {autoSpeak ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
                </button>
                <button
                  type="button"
                  onClick={handleResetChat}
                  title="New conversation"
                  aria-label="Clear chat"
                  className="rounded-lg p-1.5 text-[#717994] hover:bg-white/5 hover:text-white"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setExpanded((e) => !e)}
                  title={expanded ? 'Compact panel' : 'Expand full view'}
                  aria-label={expanded ? 'Minimize assistant' : 'Expand assistant'}
                  className="hidden sm:inline-flex rounded-lg p-1.5 text-[#717994] hover:bg-white/5 hover:text-white"
                >
                  {expanded ? <Minimize2 className="h-3.5 w-3.5" /> : <Maximize2 className="h-3.5 w-3.5" />}
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Close Assistant"
                  className="rounded-lg p-1.5 text-[#717994] hover:bg-white/10 hover:text-white"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            {/* Control Bar */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.06] bg-[#0b0d17] px-3 py-2">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setAlwaysDiagram((d) => !d)}
                  className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[10px] font-medium transition ${
                    alwaysDiagram
                      ? 'border-sky-400/40 bg-sky-500/15 text-sky-200'
                      : 'border-white/10 bg-[#121525] text-[#94A3B8] hover:text-white'
                  }`}
                >
                  <GitBranch className="h-3 w-3" />
                  {alwaysDiagram ? 'Diagrams: ON' : 'Diagrams: Auto'}
                </button>
                <label className="inline-flex cursor-pointer items-center gap-1.5 text-[10px] text-[#94A3B8]">
                  <input
                    type="checkbox"
                    checked={autoOpen}
                    onChange={(e) => handleAutoOpenToggle(e.target.checked)}
                    className="h-3 w-3 rounded border-white/20 accent-violet-500"
                  />
                  Open on start
                </label>
              </div>
              <button
                type="button"
                onClick={() => onSetLiveVoiceOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-full bg-blue-600 px-2.5 py-1 text-[10px] font-semibold text-white hover:bg-blue-500"
              >
                Live Voice
              </button>
            </div>

            {/* Chat Messages */}
            <div className="flex-1 space-y-3 overflow-y-auto p-3.5 vision-subtle-scroll">
              {messages.map((m) => (
                <div
                  key={m.id}
                  className={`rounded-2xl px-3.5 py-3 text-xs leading-relaxed ${
                    m.role === 'user'
                      ? 'ml-6 border border-violet-400/30 bg-violet-600/20 text-white sm:ml-12'
                      : 'mr-1 border border-white/[0.07] bg-[#151829] text-[#E2E8F0] sm:mr-4'
                  }`}
                >
                  <p className="whitespace-pre-wrap text-[12.5px] leading-relaxed">{m.text}</p>

                  {m.keyPoints && m.keyPoints.length > 0 && (
                    <ol className="mt-2.5 space-y-1.5 rounded-xl border border-white/[0.06] bg-[#0d101c] p-2.5">
                      {m.keyPoints.map((pt, idx) => (
                        <li key={idx} className="flex items-start gap-2 text-[11.5px] text-[#CBD5E1]">
                          <span className="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-violet-500/25 font-mono text-[9.5px] font-bold text-violet-200">
                            {idx + 1}
                          </span>
                          <span>{pt}</span>
                        </li>
                      ))}
                    </ol>
                  )}

                  {m.diagram && <DiagramRenderer diagram={m.diagram} />}

                  {m.executedCommands && m.executedCommands.length > 0 && (
                    <div className="mt-2.5 flex flex-wrap gap-1.5">
                      {m.executedCommands.map((cmd, idx) => (
                        <button
                          key={`${m.id}-cmd-${idx}`}
                          type="button"
                          onClick={() => onExecuteCommand(cmd)}
                          className="inline-flex items-center gap-1 rounded-lg border border-emerald-400/35 bg-emerald-500/15 px-2.5 py-1 text-[11px] font-medium text-emerald-200 hover:bg-emerald-500/25"
                        >
                          <Check className="h-3 w-3" />
                          {cmd.label}
                        </button>
                      ))}
                    </div>
                  )}

                  {m.actions && m.actions.length > 0 && (
                    <div className="mt-2.5 flex flex-wrap gap-1.5">
                      {m.actions.map((act) => (
                        <button
                          key={`${m.id}-${act.label}`}
                          type="button"
                          onClick={() => {
                            onNavigate(act.view, act.section, act.toolId);
                            onClose();
                          }}
                          className="inline-flex items-center gap-1 rounded-lg bg-sky-500/20 px-2.5 py-1 text-[11px] font-medium text-sky-200 hover:bg-sky-500/30"
                        >
                          {act.label}
                          <ArrowRight className="h-3 w-3" />
                        </button>
                      ))}
                    </div>
                  )}

                  {m.role === 'assistant' && (
                    <div className="mt-2.5 flex flex-wrap items-center gap-1.5 border-t border-white/[0.05] pt-2">
                      <button
                        type="button"
                        onClick={() =>
                          speakingId === m.id
                            ? stopAllSpeech()
                            : speakWithBrowser(m.id, m.spokenSummary || m.text)
                        }
                        className="inline-flex items-center gap-1 rounded-md border border-white/10 bg-white/[0.03] px-2 py-1 text-[10px] text-[#CBD5E1] hover:border-violet-400/40 hover:text-white"
                      >
                        {speakingId === m.id ? (
                          <>
                            <Square className="h-2.5 w-2.5 fill-rose-400 text-rose-400" />
                            Stop
                          </>
                        ) : (
                          <>
                            <Volume2 className="h-3 w-3 text-sky-300" />
                            Listen
                          </>
                        )}
                      </button>
                      <button
                        type="button"
                        disabled={hdLoadingId === m.id}
                        onClick={() => void speakWithGeminiTts(m.id, m.spokenSummary || m.text)}
                        className="inline-flex items-center gap-1 rounded-md border border-white/10 bg-white/[0.03] px-2 py-1 text-[10px] text-[#CBD5E1] hover:border-violet-400/40 hover:text-white disabled:opacity-50"
                      >
                        <Sparkles className="h-3 w-3 text-violet-300" />
                        {hdLoadingId === m.id ? 'Loading...' : 'HD Voice'}
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          handleCopy(
                            m.id,
                            [m.text, ...(m.keyPoints || []).map((p, i) => `${i + 1}. ${p}`)].join('\n')
                          )
                        }
                        className="inline-flex items-center gap-1 rounded-md border border-white/10 bg-white/[0.03] px-2 py-1 text-[10px] text-[#CBD5E1] hover:border-violet-400/40 hover:text-white"
                      >
                        {copiedId === m.id ? <Check className="h-3 w-3 text-emerald-400" /> : <Copy className="h-3 w-3" />}
                        {copiedId === m.id ? 'Copied' : 'Copy'}
                      </button>
                    </div>
                  )}
                </div>
              ))}

              {busy && (
                <div className="flex items-center gap-2.5 rounded-xl border border-white/[0.07] bg-[#151829] px-3.5 py-2.5 text-xs text-[#A1A8C0]">
                  <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-violet-500/30 border-t-violet-400" />
                  <span>Thinking...</span>
                </div>
              )}
              {ttsError && (
                <p className="rounded-lg border border-amber-400/30 bg-amber-500/10 px-3 py-1.5 text-[11px] text-amber-100">
                  {ttsError}
                </p>
              )}
              <div ref={endRef} />
            </div>

            {/* Footer: Quick Chips + Dual-Button VoiceInputBar */}
            <div className="space-y-2 border-t border-white/[0.08] bg-[#0b0d17] p-3">
              <div className="flex gap-1.5 overflow-x-auto pb-0.5 vision-subtle-scroll">
                {SUGGESTIONS[activeLang.assistantLang].map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => handleChatSubmit(s)}
                    className="shrink-0 whitespace-nowrap rounded-lg border border-white/10 bg-[#131627] px-2.5 py-1 text-[10.5px] text-[#CBD5E1] hover:border-violet-400/40 hover:text-white"
                  >
                    {s}
                  </button>
                ))}
              </div>

              <VoiceInputBar
                value={input}
                onChange={setInput}
                onSubmit={handleChatSubmit}
                onOpenLiveVoice={() => onSetLiveVoiceOpen(true)}
                languageCode={langCode}
                onLanguageChange={handleLangSelect}
                disabled={busy}
                compact
                placeholder="Ask anything or tap mic to speak..."
              />
            </div>
          </div>
        </div>
      )}
    </>
  );
}
