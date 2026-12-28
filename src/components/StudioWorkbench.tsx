import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  BookmarkCheck,
  Check,
  Copy,
  Download,
  Film,
  Loader2,
  Mic,
  Play,
  Presentation,
  Save,
  Sparkles,
  Subtitles,
  Upload,
  Volume2,
  X,
} from 'lucide-react';
import { LANGUAGES, TTS_VOICES } from '../data/catalog';
import { useAuth } from '../contexts/AuthContext';
import {
  base64ToBlobUrl,
  buildPresentationHtml,
  downloadBlobUrl,
  downloadTextFile,
  fileToBase64,
  formatSrt,
  formatVtt,
  generatePresentation,
  generateSpeech,
  generateStoryboard,
  generateText,
  parseSrtOrVtt,
  transcribeAudio,
  translateSubtitles,
} from '../lib/studioApi';
import {
  PresentationSlide,
  StoryboardScene,
  SubtitleCue,
  ToolDefinition,
} from '../types/studio';

interface Props {
  tool: ToolDefinition;
  initialPrompt?: string;
  initialContent?: string;
  onOpenEditor?: () => void;
  onOpenThumbnailCanvas?: (title: string) => void;
}

const PROGRESS_STEPS = [
  'Analyzing creative brief',
  'Structuring scenes and parameters',
  'Running secure AI engine',
  'Preparing preview and export',
];

export function StudioWorkbench({
  tool,
  initialPrompt,
  initialContent,
  onOpenEditor,
  onOpenThumbnailCanvas,
}: Props) {
  const { user, profile, spendCredits, logGeneration, saveStudioProject } = useAuth();

  const [prompt, setPrompt] = useState(initialPrompt ?? tool.defaultPrompt);
  const [style, setStyle] = useState(tool.styles?.[0] || 'Cinematic');
  const [duration, setDuration] = useState(tool.durations?.[1] || tool.durations?.[0] || '30s');
  const [aspectRatio, setAspectRatio] = useState(
    tool.aspectRatios?.[0] || profile?.preferredAspectRatio || '16:9'
  );
  const [quality, setQuality] = useState(tool.qualities?.[1] || tool.qualities?.[0] || '1080p');
  const [voice, setVoice] = useState('Kore');
  const [secondVoice, setSecondVoice] = useState('Puck');
  const [voiceStyle, setVoiceStyle] = useState('Clear, cinematic studio narration');
  const [targetLanguage, setTargetLanguage] = useState('Spanish');

  const [uploadedFile, setUploadedFile] = useState<File | null>(null);
  const [uploadPreviewUrl, setUploadPreviewUrl] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [generating, setGenerating] = useState(false);
  const [progressStep, setProgressStep] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  // Real generated results
  const [textResult, setTextResult] = useState(initialContent || '');
  const [storyboard, setStoryboard] = useState<{
    title: string;
    logline: string;
    scenes: StoryboardScene[];
  } | null>(null);
  const [deck, setDeck] = useState<{
    deckTitle: string;
    deckSubtitle: string;
    slides: PresentationSlide[];
  } | null>(null);
  const [activeSlide, setActiveSlide] = useState(0);
  const [subtitleCues, setSubtitleCues] = useState<SubtitleCue[]>([]);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [audioLoading, setAudioLoading] = useState(false);
  const [lastModel, setLastModel] = useState<string>('');

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [avatarSpeaking, setAvatarSpeaking] = useState(false);

  useEffect(() => {
    setPrompt(initialPrompt ?? tool.defaultPrompt);
    setStyle(tool.styles?.[0] || 'Cinematic');
    setDuration(tool.durations?.[1] || tool.durations?.[0] || '30s');
    setAspectRatio(tool.aspectRatios?.[0] || '16:9');
    setQuality(tool.qualities?.[1] || tool.qualities?.[0] || '1080p');
    setError(null);
    setSavedNotice(null);
    setTextResult(initialContent || '');
    setStoryboard(null);
    setDeck(null);
    setActiveSlide(0);
    setSubtitleCues([]);
    setLastModel('');
    if (audioUrl) {
      URL.revokeObjectURL(audioUrl);
      setAudioUrl(null);
    }
    setUploadedFile(null);
    if (uploadPreviewUrl) {
      URL.revokeObjectURL(uploadPreviewUrl);
      setUploadPreviewUrl(null);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tool.id, initialPrompt, initialContent]);

  useEffect(() => {
    return () => {
      if (audioUrl) URL.revokeObjectURL(audioUrl);
      if (uploadPreviewUrl) URL.revokeObjectURL(uploadPreviewUrl);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!generating) {
      setProgressStep(0);
      return;
    }
    const timer = window.setInterval(() => {
      setProgressStep((s) => Math.min(s + 1, PROGRESS_STEPS.length - 1));
    }, 1800);
    return () => window.clearInterval(timer);
  }, [generating]);

  const handleFileChange = (file: File | null) => {
    if (uploadPreviewUrl) URL.revokeObjectURL(uploadPreviewUrl);
    setUploadedFile(file);
    if (file) {
      setUploadPreviewUrl(URL.createObjectURL(file));
    } else {
      setUploadPreviewUrl(null);
    }
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const canRunRealEngine = useMemo(() => {
    if (tool.id === 'lip-sync' || tool.id === 'video-to-video') return false;
    return true;
  }, [tool.id]);

  const handleGenerate = async () => {
    if (!canRunRealEngine) return;
    setError(null);
    setSavedNotice(null);

    if (tool.id === 'video-summarizer' && !prompt.trim() && !uploadedFile) {
      setError('Paste a video transcript or upload an audio/video file to summarize.');
      return;
    }
    if (tool.id === 'subtitle-translator' && !prompt.trim()) {
      setError('Paste valid SRT or VTT subtitle content to translate.');
      return;
    }
    if (tool.id !== 'video-summarizer' && tool.id !== 'subtitle-translator' && !prompt.trim()) {
      setError('Please enter a prompt or script before generating.');
      return;
    }

    if (user && tool.creditCost > 0 && profile && profile.credits < tool.creditCost) {
      setError(`This run requires ${tool.creditCost} credits. You currently have ${profile.credits} credits.`);
      return;
    }

    setGenerating(true);
    setProgressStep(0);

    try {
      let sourcePrompt = prompt.trim();

      // Step 1: If audio/video uploaded for summarizer or translator, transcribe first via Gemini 3.5 Transcribe
      if (uploadedFile && (tool.id === 'video-summarizer' || tool.id === 'video-translator')) {
        if (uploadedFile.size > 12 * 1024 * 1024) {
          throw new Error('Please upload an audio or video file smaller than 12 MB for cloud transcription.');
        }
        const { base64, mimeType } = await fileToBase64(uploadedFile);
        const trans = await transcribeAudio({ audioBase64: base64, mimeType });
        sourcePrompt = sourcePrompt ? `${sourcePrompt}\n\nTranscript:\n${trans.transcript}` : trans.transcript;
      }

      if (tool.id === 'text-to-speech' || tool.id === 'voice-generator' || tool.id === 'talking-avatar') {
        const res = await generateSpeech({
          text: sourcePrompt,
          voice,
          secondVoice,
          style: voiceStyle,
          mode: tool.id === 'voice-generator' ? 'dialogue' : 'single',
        });
        if (audioUrl) URL.revokeObjectURL(audioUrl);
        const blobUrl = base64ToBlobUrl(res.audioBase64, res.mimeType);
        setAudioUrl(blobUrl);
        setTextResult(sourcePrompt);
        setLastModel(res.model);
        await spendCredits(tool.creditCost);
        await logGeneration({
          toolId: tool.id,
          toolName: tool.name,
          section: tool.section,
          model: res.model,
          prompt: sourcePrompt,
          outputPreview: `Generated ${res.mimeType} audio using ${voice}${tool.id === 'voice-generator' ? ` & ${secondVoice}` : ''}`,
          outputType: 'audio',
          creditsUsed: tool.creditCost,
          status: 'completed',
        });
      } else if (tool.outputType === 'storyboard') {
        const res = await generateStoryboard({
          prompt: sourcePrompt,
          style,
          duration,
          aspectRatio,
          sceneCount: duration === '5s' || duration === '10s' ? 4 : 6,
        });
        setStoryboard(res.storyboard);
        setTextResult(JSON.stringify(res.storyboard, null, 2));
        setLastModel(res.model);
        await spendCredits(tool.creditCost);
        await logGeneration({
          toolId: tool.id,
          toolName: tool.name,
          section: tool.section,
          model: res.model,
          prompt: sourcePrompt,
          outputPreview: `${res.storyboard.title} (${res.storyboard.scenes.length} scenes)`,
          outputType: 'storyboard',
          creditsUsed: tool.creditCost,
          status: 'completed',
        });
      } else if (tool.outputType === 'slides') {
        const res = await generatePresentation({
          prompt: sourcePrompt,
          style,
          slideCount: 6,
        });
        setDeck(res.deck);
        setActiveSlide(0);
        setTextResult(JSON.stringify(res.deck, null, 2));
        setLastModel(res.model);
        await spendCredits(tool.creditCost);
        await logGeneration({
          toolId: tool.id,
          toolName: tool.name,
          section: tool.section,
          model: res.model,
          prompt: sourcePrompt,
          outputPreview: `${res.deck.deckTitle} (${res.deck.slides.length} slides)`,
          outputType: 'slides',
          creditsUsed: tool.creditCost,
          status: 'completed',
        });
      } else if (tool.outputType === 'subtitles') {
        const parsed = parseSrtOrVtt(sourcePrompt);
        if (parsed.length === 0) {
          throw new Error(
            'Could not detect SRT/VTT timestamps (e.g. 00:00:01,000 --> 00:00:04,000). Check format or load the sample.'
          );
        }
        const res = await translateSubtitles({ cues: parsed, targetLanguage });
        setSubtitleCues(res.cues);
        setTextResult(formatSrt(res.cues));
        setLastModel(res.model);
        await spendCredits(tool.creditCost);
        await logGeneration({
          toolId: tool.id,
          toolName: tool.name,
          section: tool.section,
          model: res.model,
          prompt: `Translate ${parsed.length} cues to ${targetLanguage}`,
          outputPreview: formatSrt(res.cues).slice(0, 1200),
          outputType: 'subtitles',
          creditsUsed: tool.creditCost,
          status: 'completed',
        });
      } else {
        const res = await generateText({
          toolId: tool.id,
          prompt: sourcePrompt,
          style,
          duration,
          aspectRatio,
          quality,
          targetLanguage: tool.id === 'video-translator' ? targetLanguage : undefined,
        });
        setTextResult(res.output);
        setLastModel(res.model);
        await spendCredits(tool.creditCost);
        await logGeneration({
          toolId: tool.id,
          toolName: tool.name,
          section: tool.section,
          model: res.model,
          prompt: sourcePrompt,
          outputPreview: res.output.slice(0, 1800),
          outputType: 'text',
          creditsUsed: tool.creditCost,
          status: 'completed',
        });
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Generation failed. Please try again.');
    } finally {
      setGenerating(false);
    }
  };

  const handleSynthesizeStoryboardVoice = async () => {
    if (!storyboard) return;
    const narrationText = storyboard.scenes
      .map((s) => s.narration)
      .filter(Boolean)
      .join(' ');
    if (!narrationText) return;
    setAudioLoading(true);
    setError(null);
    try {
      const res = await generateSpeech({
        text: narrationText,
        voice,
        style: 'Cinematic documentary narrator',
        mode: 'single',
      });
      if (audioUrl) URL.revokeObjectURL(audioUrl);
      setAudioUrl(base64ToBlobUrl(res.audioBase64, res.mimeType));
      await spendCredits(5);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Voiceover synthesis failed.');
    } finally {
      setAudioLoading(false);
    }
  };

  const handleDubTranslatedScript = async () => {
    if (!textResult.trim()) return;
    setAudioLoading(true);
    setError(null);
    try {
      const excerpt = textResult.replace(/[#*`]/g, '').slice(0, 1800);
      const res = await generateSpeech({
        text: excerpt,
        voice,
        style: `Natural ${targetLanguage} dubbing voiceover`,
        mode: 'single',
      });
      if (audioUrl) URL.revokeObjectURL(audioUrl);
      setAudioUrl(base64ToBlobUrl(res.audioBase64, res.mimeType));
      await spendCredits(5);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Dubbing voiceover failed.');
    } finally {
      setAudioLoading(false);
    }
  };

  const handleSaveProject = async () => {
    setError(null);
    try {
      const title = storyboard?.title || deck?.deckTitle || `${tool.name} Project`;
      const content = textResult || prompt;
      const saved = await saveStudioProject({
        title,
        section: tool.section,
        toolId: tool.id,
        prompt,
        content,
        style,
        aspectRatio,
        duration,
        quality,
        status: 'completed',
      });
      if (saved) {
        setSavedNotice('Saved to your cloud Project Library.');
        window.setTimeout(() => setSavedNotice(null), 3500);
      }
    } catch {
      setError('Could not save this project to your cloud library. Please try again.');
    }
  };

  const handleCopy = async (value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setError('Clipboard copy is blocked by your browser permissions.');
    }
  };

  const hasResult = Boolean(textResult || storyboard || deck || audioUrl || subtitleCues.length > 0);
  const currentSlide = deck?.slides[activeSlide];

  return (
    <div className="space-y-6">
      {/* Honest API Status Notice when tool is hybrid or coming soon */}
      {(tool.statusNote || tool.availability === 'coming_soon') && (
        <div className="rounded-xl border border-indigo-400/20 bg-indigo-500/[0.07] p-4">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
            <div className="flex items-start gap-3">
              <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-indigo-300" />
              <div>
                <p className="text-sm font-medium text-indigo-100">
                  {tool.availability === 'coming_soon'
                    ? 'Direct media rendering requires a paid API key — Coming Soon'
                    : 'Pre-production AI is live · Direct video rendering requires a paid API key'}
                </p>
                <p className="mt-1 text-xs leading-relaxed text-indigo-200/75">
                  {tool.statusNote ||
                    'Generate structured storyboards, camera prompts, scripts, and playable studio voiceover audio right now.'}
                </p>
              </div>
            </div>
            {tool.section === 'video' && onOpenEditor && (
              <button
                type="button"
                onClick={onOpenEditor}
                className="shrink-0 whitespace-nowrap rounded-lg border border-indigo-300/25 bg-indigo-500/15 px-3 py-1.5 text-xs font-medium text-indigo-100 transition hover:bg-indigo-500/25"
              >
                Open Video Editor
              </button>
            )}
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        {/* Left: Input & Controls */}
        <div className="space-y-5 xl:col-span-5">
          <div className="rounded-2xl border border-white/[0.08] bg-[#11131E] p-5 sm:p-6">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 className="font-display text-xl font-semibold text-white">{tool.name}</h2>
                <p className="mt-1 text-xs leading-relaxed text-[#A1A8C0]">{tool.shortDesc}</p>
              </div>
              <span className="font-mono text-xs tabular-nums text-[#818CF8] whitespace-nowrap shrink-0">
                {tool.creditCost > 0 ? `${tool.creditCost} cr` : 'Free'}
              </span>
            </div>

            <div className="mt-4 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[#717994]">
              <span>{tool.engineLabel}</span>
            </div>

            {/* Upload slot when applicable */}
            {tool.acceptsUpload && tool.acceptsUpload !== 'none' && (
              <div className="mt-5">
                <label className="mb-2 block text-xs font-medium text-[#A1A8C0]">
                  Reference {tool.acceptsUpload === 'media' ? 'audio or video' : tool.acceptsUpload} (optional)
                </label>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept={
                    tool.acceptsUpload === 'image'
                      ? 'image/*'
                      : tool.acceptsUpload === 'video'
                      ? 'video/*'
                      : tool.acceptsUpload === 'audio'
                      ? 'audio/*'
                      : 'audio/*,video/*'
                  }
                  onChange={(e) => handleFileChange(e.target.files?.[0] || null)}
                  className="hidden"
                />
                {!uploadedFile ? (
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="flex w-full items-center justify-center gap-2 rounded-xl border border-dashed border-white/15 bg-white/[0.02] px-4 py-4 text-xs font-medium text-[#A1A8C0] transition hover:border-violet-400/45 hover:bg-violet-500/[0.05] hover:text-white"
                  >
                    <Upload className="h-4 w-4" />
                    Choose file from device
                  </button>
                ) : (
                  <div className="flex items-center justify-between gap-3 rounded-xl border border-white/10 bg-[#0B0D16] px-3.5 py-2.5">
                    <div className="min-w-0">
                      <p className="truncate text-xs font-medium text-white">{uploadedFile.name}</p>
                      <p className="font-mono text-[11px] tabular-nums text-[#717994]">
                        {(uploadedFile.size / (1024 * 1024)).toFixed(2)} MB
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleFileChange(null)}
                      aria-label="Remove uploaded file"
                      className="rounded-lg p-1.5 text-[#717994] hover:bg-white/5 hover:text-white"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>
                )}
              </div>
            )}

            {/* Prompt input */}
            <div className="mt-5">
              <div className="mb-2 flex items-center justify-between">
                <label className="text-xs font-medium text-[#A1A8C0]">
                  {tool.id === 'subtitle-translator'
                    ? 'SRT / VTT Subtitle Source'
                    : tool.id === 'text-to-speech' || tool.id === 'voice-generator' || tool.id === 'talking-avatar'
                    ? 'Script to Speak'
                    : 'Prompt / Brief'}
                </label>
                {tool.id === 'subtitle-translator' && (
                  <button
                    type="button"
                    onClick={() =>
                      setPrompt(
                        `1\n00:00:00,000 --> 00:00:03,200\nWelcome to VISION AI STUDIO.\n\n2\n00:00:03,400 --> 00:00:07,000\nCreate scripts, voices, and edits in one workspace.\n\n3\n00:00:07,200 --> 00:00:10,500\nImagine it. Create it. Share it.`
                      )
                    }
                    className="text-xs text-violet-300 hover:text-violet-200"
                  >
                    Load sample SRT
                  </button>
                )}
              </div>
              <textarea
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                rows={tool.id === 'subtitle-translator' ? 7 : 5}
                placeholder={tool.placeholder}
                className="w-full resize-y rounded-xl border border-white/10 bg-[#0B0D16] px-3.5 py-3 text-sm leading-relaxed text-white placeholder-[#5B637E] outline-none transition focus:border-violet-500/60"
              />
            </div>

            {/* Voice controls */}
            {(tool.id === 'text-to-speech' ||
              tool.id === 'voice-generator' ||
              tool.id === 'talking-avatar' ||
              tool.outputType === 'storyboard' ||
              tool.id === 'video-translator') && (
              <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-xs text-[#A1A8C0]">
                    {tool.id === 'voice-generator' ? 'Speaker 1 Voice' : 'Narrator Voice'}
                  </label>
                  <select
                    value={voice}
                    onChange={(e) => setVoice(e.target.value)}
                    className="w-full rounded-lg border border-white/10 bg-[#0B0D16] px-3 py-2 text-xs text-white outline-none focus:border-violet-500/60"
                  >
                    {TTS_VOICES.map((v) => (
                      <option key={v.id} value={v.id}>
                        {v.label} — {v.note}
                      </option>
                    ))}
                  </select>
                </div>

                {tool.id === 'voice-generator' ? (
                  <div>
                    <label className="mb-1.5 block text-xs text-[#A1A8C0]">Speaker 2 Voice</label>
                    <select
                      value={secondVoice}
                      onChange={(e) => setSecondVoice(e.target.value)}
                      className="w-full rounded-lg border border-white/10 bg-[#0B0D16] px-3 py-2 text-xs text-white outline-none focus:border-violet-500/60"
                    >
                      {TTS_VOICES.map((v) => (
                        <option key={v.id} value={v.id}>
                          {v.label} — {v.note}
                        </option>
                      ))}
                    </select>
                  </div>
                ) : tool.id === 'video-translator' ? (
                  <div>
                    <label className="mb-1.5 block text-xs text-[#A1A8C0]">Target Language</label>
                    <select
                      value={targetLanguage}
                      onChange={(e) => setTargetLanguage(e.target.value)}
                      className="w-full rounded-lg border border-white/10 bg-[#0B0D16] px-3 py-2 text-xs text-white outline-none focus:border-violet-500/60"
                    >
                      {LANGUAGES.map((lang) => (
                        <option key={lang} value={lang}>
                          {lang}
                        </option>
                      ))}
                    </select>
                  </div>
                ) : (
                  <div>
                    <label className="mb-1.5 block text-xs text-[#A1A8C0]">Delivery Direction</label>
                    <input
                      value={voiceStyle}
                      onChange={(e) => setVoiceStyle(e.target.value)}
                      placeholder="Warm, confident host"
                      className="w-full rounded-lg border border-white/10 bg-[#0B0D16] px-3 py-2 text-xs text-white outline-none focus:border-violet-500/60"
                    />
                  </div>
                )}
              </div>
            )}

            {/* Target language for subtitle translator */}
            {tool.id === 'subtitle-translator' && (
              <div className="mt-4">
                <label className="mb-1.5 block text-xs text-[#A1A8C0]">Translate To</label>
                <select
                  value={targetLanguage}
                  onChange={(e) => setTargetLanguage(e.target.value)}
                  className="w-full rounded-lg border border-white/10 bg-[#0B0D16] px-3 py-2 text-xs text-white outline-none focus:border-violet-500/60"
                >
                  {LANGUAGES.map((lang) => (
                    <option key={lang} value={lang}>
                      {lang}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {/* Style / Duration / Aspect Ratio / Quality */}
            {(tool.styles || tool.durations || tool.aspectRatios || tool.qualities) && (
              <div className="mt-4 grid grid-cols-2 gap-3">
                {tool.styles && (
                  <div>
                    <label className="mb-1.5 block text-xs text-[#A1A8C0]">Style</label>
                    <select
                      value={style}
                      onChange={(e) => setStyle(e.target.value)}
                      className="w-full rounded-lg border border-white/10 bg-[#0B0D16] px-3 py-2 text-xs text-white outline-none focus:border-violet-500/60"
                    >
                      {tool.styles.map((opt) => (
                        <option key={opt} value={opt}>
                          {opt}
                        </option>
                      ))}
                    </select>
                  </div>
                )}
                {tool.durations && (
                  <div>
                    <label className="mb-1.5 block text-xs text-[#A1A8C0]">Duration / Length</label>
                    <select
                      value={duration}
                      onChange={(e) => setDuration(e.target.value)}
                      className="w-full rounded-lg border border-white/10 bg-[#0B0D16] px-3 py-2 text-xs text-white outline-none focus:border-violet-500/60"
                    >
                      {tool.durations.map((opt) => (
                        <option key={opt} value={opt}>
                          {opt}
                        </option>
                      ))}
                    </select>
                  </div>
                )}
                {tool.aspectRatios && (
                  <div>
                    <label className="mb-1.5 block text-xs text-[#A1A8C0]">Aspect Ratio</label>
                    <select
                      value={aspectRatio}
                      onChange={(e) => setAspectRatio(e.target.value)}
                      className="w-full rounded-lg border border-white/10 bg-[#0B0D16] px-3 py-2 text-xs text-white outline-none focus:border-violet-500/60"
                    >
                      {tool.aspectRatios.map((opt) => (
                        <option key={opt} value={opt}>
                          {opt}
                        </option>
                      ))}
                    </select>
                  </div>
                )}
                {tool.qualities && (
                  <div>
                    <label className="mb-1.5 block text-xs text-[#A1A8C0]">Quality Target</label>
                    <select
                      value={quality}
                      onChange={(e) => setQuality(e.target.value)}
                      className="w-full rounded-lg border border-white/10 bg-[#0B0D16] px-3 py-2 text-xs text-white outline-none focus:border-violet-500/60"
                    >
                      {tool.qualities.map((opt) => (
                        <option key={opt} value={opt}>
                          {opt}
                        </option>
                      ))}
                    </select>
                  </div>
                )}
              </div>
            )}

            {error && (
              <div className="mt-4 rounded-xl border border-rose-500/25 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-200">
                {error}
              </div>
            )}

            {savedNotice && (
              <div className="mt-4 flex items-center gap-2 rounded-xl border border-emerald-500/25 bg-emerald-500/10 px-3.5 py-2.5 text-xs text-emerald-200">
                <BookmarkCheck className="h-4 w-4" />
                {savedNotice}
              </div>
            )}

            <button
              type="button"
              onClick={handleGenerate}
              disabled={generating || !canRunRealEngine}
              className="vision-gradient-btn mt-5 flex w-full items-center justify-center gap-2 rounded-xl px-5 py-3 text-sm font-semibold text-white transition disabled:cursor-not-allowed disabled:opacity-50"
            >
              {generating ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  {PROGRESS_STEPS[progressStep]}...
                </>
              ) : !canRunRealEngine ? (
                'Coming Soon — External API Required'
              ) : (
                <>
                  <Sparkles className="h-4 w-4" />
                  {tool.id === 'text-to-speech' || tool.id === 'voice-generator' || tool.id === 'talking-avatar'
                    ? 'Generate Studio Audio'
                    : tool.outputType === 'storyboard'
                    ? 'Generate Storyboard Blueprint'
                    : tool.outputType === 'slides'
                    ? 'Generate Presentation Deck'
                    : tool.outputType === 'subtitles'
                    ? 'Translate Subtitles'
                    : tool.id === 'music-generator'
                    ? 'Generate Lyrics & Arrangement'
                    : tool.id === 'sound-effects'
                    ? 'Generate Sound Cue Sheet'
                    : 'Generate Result'}
                </>
              )}
            </button>
          </div>
        </div>

        {/* Right: Output / Preview / Actions */}
        <div className="xl:col-span-7">
          <div className="flex min-h-[460px] flex-col rounded-2xl border border-white/[0.08] bg-[#11131E] p-5 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.08] pb-4">
              <div>
                <h3 className="font-display text-base font-semibold text-white">Studio Output</h3>
                <p className="mt-0.5 text-xs text-[#717994]">
                  {lastModel
                    ? `Generated with ${lastModel}`
                    : 'Preview, download, or save your creation to Projects.'}
                </p>
              </div>
              {hasResult && (
                <div className="flex flex-wrap items-center gap-2">
                  {textResult && (
                    <button
                      type="button"
                      onClick={() => handleCopy(textResult)}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-white/[0.03] px-3 py-1.5 text-xs font-medium text-[#F4F5FA] hover:bg-white/[0.08] whitespace-nowrap shrink-0"
                    >
                      {copied ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
                      {copied ? 'Copied' : 'Copy'}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={handleSaveProject}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-white/[0.03] px-3 py-1.5 text-xs font-medium text-[#F4F5FA] hover:bg-white/[0.08] whitespace-nowrap shrink-0"
                  >
                    <Save className="h-3.5 w-3.5" />
                    Save Project
                  </button>
                </div>
              )}
            </div>

            {/* Generating progress */}
            {generating && (
              <div className="flex flex-1 flex-col items-center justify-center py-12 text-center">
                <div className="mb-5 h-12 w-12 rounded-2xl border border-violet-400/30 bg-violet-500/10 flex items-center justify-center">
                  <Loader2 className="h-6 w-6 animate-spin text-violet-300" />
                </div>
                <p className="font-display text-lg font-semibold text-white">{PROGRESS_STEPS[progressStep]}</p>
                <p className="mt-1 max-w-sm text-xs text-[#717994]">
                  Processing securely through VISION AI STUDIO backend.
                </p>
                <div className="mt-6 h-1.5 w-64 overflow-hidden rounded-full bg-white/10">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-violet-500 to-sky-400 transition-all duration-500"
                    style={{ width: `${((progressStep + 1) / PROGRESS_STEPS.length) * 100}%` }}
                  />
                </div>
              </div>
            )}

            {/* Empty state */}
            {!generating && !hasResult && (
              <div className="flex flex-1 flex-col items-center justify-center py-12 text-center">
                <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl border border-white/[0.08] bg-white/[0.02] text-[#818CF8]">
                  {tool.outputType === 'audio' ? (
                    <Mic className="h-6 w-6" />
                  ) : tool.outputType === 'storyboard' ? (
                    <Film className="h-6 w-6" />
                  ) : tool.outputType === 'slides' ? (
                    <Presentation className="h-6 w-6" />
                  ) : tool.outputType === 'subtitles' ? (
                    <Subtitles className="h-6 w-6" />
                  ) : (
                    <Sparkles className="h-6 w-6" />
                  )}
                </div>
                <p className="font-display text-base font-medium text-white">Ready to create</p>
                <p className="mt-1.5 max-w-sm text-xs leading-relaxed text-[#717994]">
                  Configure your prompt and creative settings on the left, then generate real output you can preview, download, and save.
                </p>
              </div>
            )}

            {/* Audio result */}
            {!generating && audioUrl && (
              <div className="mt-5 rounded-xl border border-violet-400/20 bg-[#0B0D16] p-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-violet-500/20 text-violet-300">
                      <Volume2 className="h-5 w-5" />
                    </div>
                    <div>
                      <p className="text-sm font-medium text-white">Synthesized Studio Audio</p>
                      <p className="text-xs text-[#717994]">24 kHz mono WAV · Ready to download</p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => downloadBlobUrl(`vision-studio-${tool.id}.wav`, audioUrl)}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-violet-600 px-3.5 py-2 text-xs font-medium text-white hover:bg-violet-500 whitespace-nowrap shrink-0"
                  >
                    <Download className="h-3.5 w-3.5" />
                    Download WAV
                  </button>
                </div>

                {/* Reactive Avatar visualizer for Talking Avatar */}
                {tool.id === 'talking-avatar' && (
                  <div className="mt-4 flex flex-col items-center justify-center rounded-xl border border-white/[0.06] bg-[#11131E] py-6">
                    <div className="relative flex h-24 w-24 items-center justify-center overflow-hidden rounded-full border-2 border-violet-400/60 bg-gradient-to-br from-violet-600/40 to-sky-500/40">
                      {uploadPreviewUrl ? (
                        <img
                          src={uploadPreviewUrl}
                          alt="Uploaded avatar portrait"
                          className={`h-full w-full object-cover transition-transform duration-150 ${
                            avatarSpeaking ? 'scale-105' : 'scale-100'
                          }`}
                        />
                      ) : (
                        <span className="font-display text-2xl font-bold text-white">VA</span>
                      )}
                    </div>
                    <div className="mt-4 flex items-end gap-1 h-6">
                      {[10, 18, 12, 24, 16, 22, 11, 19, 14].map((h, i) => (
                        <div
                          key={i}
                          className={`w-1.5 rounded-full bg-gradient-to-t from-violet-500 to-sky-400 transition-all duration-150 ${
                            avatarSpeaking ? 'opacity-100' : 'opacity-30'
                          }`}
                          style={{ height: avatarSpeaking ? `${h}px` : '6px' }}
                        />
                      ))}
                    </div>
                    <p className="mt-2 text-xs text-[#717994]">
                      Audio-reactive presenter preview (full video lip-sync API coming soon)
                    </p>
                  </div>
                )}

                <audio
                  ref={audioRef}
                  controls
                  src={audioUrl}
                  onPlay={() => setAvatarSpeaking(true)}
                  onPause={() => setAvatarSpeaking(false)}
                  onEnded={() => setAvatarSpeaking(false)}
                  className="mt-4 w-full"
                />
              </div>
            )}

            {/* Storyboard result */}
            {!generating && storyboard && (
              <div className="mt-5 space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h4 className="font-display text-lg font-semibold text-white">{storyboard.title}</h4>
                    <p className="mt-1 text-xs text-[#A1A8C0]">{storyboard.logline}</p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={handleSynthesizeStoryboardVoice}
                      disabled={audioLoading}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-violet-400/30 bg-violet-500/15 px-3 py-1.5 text-xs font-medium text-violet-100 hover:bg-violet-500/25 whitespace-nowrap shrink-0"
                    >
                      {audioLoading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Play className="h-3.5 w-3.5" />}
                      Generate Voiceover
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        downloadTextFile(
                          `storyboard-${tool.id}.json`,
                          JSON.stringify(storyboard, null, 2),
                          'application/json'
                        )
                      }
                      className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-white/[0.04] px-3 py-1.5 text-xs font-medium text-white hover:bg-white/[0.08] whitespace-nowrap shrink-0"
                    >
                      <Download className="h-3.5 w-3.5" />
                      Export JSON
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                  {storyboard.scenes.map((scene) => (
                    <div
                      key={scene.sceneNumber}
                      className="rounded-xl border border-white/[0.08] bg-[#0B0D16] p-4"
                    >
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="font-medium text-violet-300">
                          Scene {scene.sceneNumber}: {scene.title}
                        </span>
                        <span className="font-mono tabular-nums text-[#717994]">{scene.timecode}</span>
                      </div>
                      <p className="mt-2.5 text-xs leading-relaxed text-[#E2E6F5]">{scene.visualPrompt}</p>
                      <div className="mt-3 space-y-1 border-t border-white/[0.06] pt-2.5 text-[11px] text-[#94A3B8]">
                        <p>
                          <span className="text-[#717994]">Camera:</span> {scene.cameraMove}
                        </p>
                        <p>
                          <span className="text-[#717994]">Narration:</span> {scene.narration}
                        </p>
                        <p>
                          <span className="text-[#717994]">Audio:</span> {scene.audioCue}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Presentation deck result */}
            {!generating && deck && currentSlide && (
              <div className="mt-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h4 className="font-display text-lg font-semibold text-white">{deck.deckTitle}</h4>
                    <p className="text-xs text-[#A1A8C0]">{deck.deckSubtitle}</p>
                  </div>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        downloadTextFile(
                          'vision-presentation.html',
                          buildPresentationHtml(deck.deckTitle, deck.deckSubtitle, deck.slides),
                          'text/html;charset=utf-8'
                        )
                      }
                      className="inline-flex items-center gap-1.5 rounded-lg bg-violet-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-violet-500 whitespace-nowrap shrink-0"
                    >
                      <Download className="h-3.5 w-3.5" />
                      Download Deck HTML
                    </button>
                  </div>
                </div>

                {/* Live 16:9 Slide preview */}
                <div className="relative flex aspect-video flex-col justify-between overflow-hidden rounded-2xl border border-white/10 bg-gradient-to-br from-[#16192C] via-[#0E101D] to-[#111936] p-6 sm:p-10">
                  <div>
                    <p className="font-mono text-xs text-violet-300 tabular-nums">
                      Slide {currentSlide.slideNumber} of {deck.slides.length}
                    </p>
                    <h5 className="mt-2 font-display text-2xl font-bold text-white sm:text-3xl">
                      {currentSlide.title}
                    </h5>
                    <p className="mt-1 text-sm text-[#A1A8C0]">{currentSlide.subtitle}</p>
                    <ul className="mt-5 space-y-2 text-sm text-[#E2E6F5]">
                      {currentSlide.bullets.map((bullet, idx) => (
                        <li key={idx} className="flex items-start gap-2.5">
                          <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-sky-400" />
                          <span>{bullet}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                  <div className="border-t border-white/10 pt-3 text-[11px] text-[#8B95B2]">
                    Visual direction: {currentSlide.visualDirection}
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2">
                  <button
                    type="button"
                    disabled={activeSlide === 0}
                    onClick={() => setActiveSlide((s) => Math.max(0, s - 1))}
                    className="rounded-lg border border-white/10 px-3 py-1.5 text-xs text-white disabled:opacity-40"
                  >
                    Previous Slide
                  </button>
                  <div className="flex flex-wrap justify-center gap-1.5">
                    {deck.slides.map((s, idx) => (
                      <button
                        key={s.slideNumber}
                        type="button"
                        onClick={() => setActiveSlide(idx)}
                        className={`h-7 w-7 rounded-md font-mono text-xs transition ${
                          idx === activeSlide
                            ? 'bg-violet-600 text-white'
                            : 'border border-white/10 text-[#A1A8C0] hover:bg-white/5'
                        }`}
                      >
                        {s.slideNumber}
                      </button>
                    ))}
                  </div>
                  <button
                    type="button"
                    disabled={activeSlide === deck.slides.length - 1}
                    onClick={() => setActiveSlide((s) => Math.min(deck.slides.length - 1, s + 1))}
                    className="rounded-lg border border-white/10 px-3 py-1.5 text-xs text-white disabled:opacity-40"
                  >
                    Next Slide
                  </button>
                </div>

                <div className="rounded-xl border border-white/[0.06] bg-[#0B0D16] p-3.5 text-xs text-[#A1A8C0]">
                  <span className="font-medium text-white">Speaker Notes: </span>
                  {currentSlide.speakerNotes}
                </div>
              </div>
            )}

            {/* Translated subtitles */}
            {!generating && subtitleCues.length > 0 && (
              <div className="mt-5 space-y-4">
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => downloadTextFile(`subtitles-${targetLanguage.toLowerCase()}.srt`, formatSrt(subtitleCues))}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-violet-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-violet-500"
                  >
                    <Download className="h-3.5 w-3.5" />
                    Download SRT
                  </button>
                  <button
                    type="button"
                    onClick={() => downloadTextFile(`subtitles-${targetLanguage.toLowerCase()}.vtt`, formatVtt(subtitleCues))}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-white/[0.04] px-3 py-1.5 text-xs font-medium text-white hover:bg-white/[0.08]"
                  >
                    <Download className="h-3.5 w-3.5" />
                    Download VTT
                  </button>
                </div>
                <div className="max-h-96 overflow-y-auto vision-subtle-scroll rounded-xl border border-white/[0.08] bg-[#0B0D16]">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-white/[0.08] text-[#717994]">
                      <tr>
                        <th className="px-3 py-2.5 font-medium">#</th>
                        <th className="px-3 py-2.5 font-medium">Timecode</th>
                        <th className="px-3 py-2.5 font-medium">{targetLanguage} Text</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/[0.05]">
                      {subtitleCues.map((cue) => (
                        <tr key={cue.id} className="hover:bg-white/[0.02]">
                          <td className="px-3 py-2.5 font-mono tabular-nums text-[#717994]">{cue.id}</td>
                          <td className="px-3 py-2.5 font-mono tabular-nums text-violet-300 whitespace-nowrap">
                            {cue.start} → {cue.end}
                          </td>
                          <td className="px-3 py-2.5 text-[#E2E6F5]">{cue.text}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* Markdown / text result */}
            {!generating &&
              textResult &&
              !storyboard &&
              !deck &&
              subtitleCues.length === 0 &&
              tool.id !== 'text-to-speech' &&
              tool.id !== 'voice-generator' &&
              tool.id !== 'talking-avatar' && (
                <div className="mt-5 flex-1 space-y-4">
                  <div className="max-h-[520px] overflow-y-auto vision-subtle-scroll whitespace-pre-wrap rounded-xl border border-white/[0.08] bg-[#0B0D16] p-5 text-sm leading-relaxed text-[#E2E6F5]">
                    {textResult}
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => downloadTextFile(`vision-${tool.id}.md`, textResult, 'text/markdown;charset=utf-8')}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-white/[0.04] px-3.5 py-2 text-xs font-medium text-white hover:bg-white/[0.08]"
                    >
                      <Download className="h-3.5 w-3.5" />
                      Download Markdown
                    </button>
                    {tool.id === 'video-translator' && (
                      <button
                        type="button"
                        onClick={handleDubTranslatedScript}
                        disabled={audioLoading}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-violet-600 px-3.5 py-2 text-xs font-medium text-white hover:bg-violet-500"
                      >
                        {audioLoading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Volume2 className="h-3.5 w-3.5" />}
                        Generate Dubbed Voiceover
                      </button>
                    )}
                    {tool.id === 'thumbnail-generator' && onOpenThumbnailCanvas && (
                      <button
                        type="button"
                        onClick={() => onOpenThumbnailCanvas(prompt)}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-violet-600 px-3.5 py-2 text-xs font-medium text-white hover:bg-violet-500"
                      >
                        Open Thumbnail Maker Canvas
                      </button>
                    )}
                  </div>
                </div>
              )}
          </div>
        </div>
      </div>
    </div>
  );
}
