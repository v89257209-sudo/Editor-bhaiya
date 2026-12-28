import { lazy, Suspense, useEffect, useState } from 'react';
import {
  ArrowLeft,
  Bell,
  Box,
  Clapperboard,
  CreditCard,
  Download,
  FilePenLine,
  FileText,
  Film,
  FolderKanban,
  HelpCircle,
  History,
  Home,
  Image as ImageIcon,
  Layers,
  LayoutTemplate,
  Menu,
  Mic,
  Music,
  Palette,
  PanelLeftClose,
  PanelLeftOpen,
  PenTool,
  Plus,
  Search,
  Settings,
  Share2,
  SlidersHorizontal,
  Sparkles,
  Wand2,
  X,
} from 'lucide-react';
import { ErrorBoundary } from './components/ErrorBoundary';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import { ToastProvider, useToast } from './contexts/ToastContext';
import { estimateLocalStorageUsage, useStudioPrefs } from './hooks/useStudioPrefs';
import {
  getToolById,
  getToolsBySection,
  STUDIO_SECTIONS,
  STUDIO_TOOLS,
} from './data/catalog';
import { AppView, StudioProject, StudioSectionId } from './types/studio';
import { StudioWorkbench } from './components/StudioWorkbench';
import type { ImageMode } from './components/ImageStudioWorkspace';
import {
  HistoryPage,
  NotificationsPage,
  PlansPage,
  ProjectsPage,
  SettingsPage,
  SupportPage,
} from './components/AccountPages';
import { SearchModal } from './components/SearchModal';
import { CreateModal } from './components/CreateModal';
import { QuickExportModal } from './components/QuickExportModal';
import {
  AssistantCommand,
  getVoiceAutoOpenPref,
  SmartAssistantDrawer,
} from './components/SmartAssistantDrawer';
import { ToolsDashboard } from './components/ToolsDashboard';
import { WorkflowsHub, WorkflowPreset } from './components/WorkflowsHub';
import { LearningCenter } from './components/LearningCenter';
import { CapCutHomeShowcase } from './components/CapCutHomeShowcase';
import type { ProEditorProject } from './components/pro-editor/types';

// Lazy-load heavy editing & WebGL/PDF workspaces for fast startup on Android phones
const ImageStudioWorkspace = lazy(() => import('./components/ImageStudioWorkspace').then((m) => ({ default: m.ImageStudioWorkspace })));
const VoiceChangerStudio = lazy(() => import('./components/VoiceChangerStudio').then((m) => ({ default: m.VoiceChangerStudio })));
const VideoEditorWorkspace = lazy(() => import('./components/VideoEditorWorkspace').then((m) => ({ default: m.VideoEditorWorkspace })));
const ProEditorWorkspace = lazy(() => import('./components/pro-editor/ProEditorWorkspace').then((m) => ({ default: m.ProEditorWorkspace })));
const SocialCreatorWorkspace = lazy(() => import('./components/SocialCreatorWorkspace').then((m) => ({ default: m.SocialCreatorWorkspace })));
const ScreenRecorderWorkspace = lazy(() => import('./components/ScreenRecorderWorkspace').then((m) => ({ default: m.ScreenRecorderWorkspace })));
const PhotoEditorWorkspace = lazy(() => import('./components/workspaces/PhotoEditorWorkspace').then((m) => ({ default: m.PhotoEditorWorkspace })));
const GraphicDesignStudio = lazy(() => import('./components/workspaces/GraphicDesignStudio').then((m) => ({ default: m.GraphicDesignStudio })));
const Studio3DWorkspace = lazy(() => import('./components/workspaces/Studio3DWorkspace').then((m) => ({ default: m.Studio3DWorkspace })));
const AnimationStudioWorkspace = lazy(() => import('./components/workspaces/AnimationStudioWorkspace').then((m) => ({ default: m.AnimationStudioWorkspace })));
const AudioProductionStudio = lazy(() => import('./components/workspaces/AudioProductionStudio').then((m) => ({ default: m.AudioProductionStudio })));
const DocumentStudioWorkspace = lazy(() => import('./components/workspaces/DocumentStudioWorkspace').then((m) => ({ default: m.DocumentStudioWorkspace })));
const TemplateCenterWorkspace = lazy(() => import('./components/workspaces/TemplateCenterWorkspace').then((m) => ({ default: m.TemplateCenterWorkspace })));
const ExportCenterWorkspace = lazy(() => import('./components/workspaces/ExportCenterWorkspace').then((m) => ({ default: m.ExportCenterWorkspace })));

function WorkspaceLoader() {
  return (
    <div className="flex min-h-[300px] items-center justify-center rounded-2xl border border-white/[0.06] bg-[#11131E] p-10 text-center">
      <div>
        <div className="mx-auto h-7 w-7 animate-spin rounded-full border-2 border-violet-500/30 border-t-violet-400" />
        <p className="mt-3 text-xs text-[#A1A8C0]">Loading workspace...</p>
      </div>
    </div>
  );
}

const SECTION_ICONS: Record<StudioSectionId, typeof Film> = {
  video: Film,
  image: ImageIcon,
  audio: Mic,
  editor: Clapperboard,
  animation: Layers,
  social: Share2,
  writing: FilePenLine,
  advanced: Wand2,
};

const WORKSPACE_SUITES: Array<{ id: AppView; label: string; desc: string; icon: typeof Film; badge: string }> = [
  { id: 'template-center', label: 'Template Center', desc: '661 ready-made templates across 20+ categories & 11 languages with locked audio', icon: Layers, badge: '660+' },
  { id: 'photo-studio', label: 'Photo & Color', desc: 'Layers, RGB curves, color wheels, healing & clone stamp, batch grade', icon: Palette, badge: 'PRO' },
  { id: 'design-studio', label: 'Design & Type', desc: '10 templates, SVG vectors, neon, 3D & curved arc typography', icon: PenTool, badge: 'SVG' },
  { id: 'studio-3d', label: '3D Studio', desc: 'Composite WebGL models, 3D text, PBR materials, GLB/OBJ export', icon: Box, badge: '3D' },
  { id: 'animation-studio', label: 'Animation Lab', desc: 'Frame-by-frame onion-skin, motion paths, lip-sync & GIF export', icon: Layers, badge: 'GIF' },
  { id: 'audio-lab', label: 'Audio & Beats', desc: '6-track sequencer, 3-band EQ, mic recorder & stereo WAV master', icon: Music, badge: 'WAV' },
  { id: 'document-studio', label: 'Docs & PDF', desc: 'AI slides, PDF merge, image-to-PDF, PDF-to-image & scanner', icon: FileText, badge: 'PDF' },
  { id: 'export-center', label: 'Export Center', desc: 'Live codec/4K/8K probe, converter, calendar & local backups', icon: Download, badge: 'HUB' },
];

function StudioShell() {
  const { user, profile, projects, unreadCount, authError, clearAuthError, signInWithGoogle, signingIn } = useAuth();
  const { notify } = useToast();
  const { mode, setMode, favorites, toggleFavorite, moveFavorite, recents, recordRecent } = useStudioPrefs();

  const [view, setView] = useState<AppView>('dashboard');
  const [selectedToolId, setSelectedToolId] = useState<string>('text-to-video');
  const [projectDraft, setProjectDraft] = useState<{ prompt: string; content: string } | null>(null);
  const [cloudProProject, setCloudProProject] = useState<{ id: string; content: string } | null>(null);
  const [externalProProject, setExternalProProject] = useState<{ id: string; project: ProEditorProject } | null>(null);
  const [selectedTemplateId, setSelectedTemplateId] = useState<string | null>(null);
  const [templateSearchSeed, setTemplateSearchSeed] = useState<string | null>(null);
  const [thumbnailSeedHeadline, setThumbnailSeedHeadline] = useState<string | undefined>(undefined);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [createOpen, setCreateOpen] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);
  const [assistantOpen, setAssistantOpen] = useState(() => getVoiceAutoOpenPref());
  const [liveVoiceOpen, setLiveVoiceOpen] = useState(false);
  const [voiceLangCode, setVoiceLangCode] = useState('hinglish');
  const [pendingAssistantQuery] = useState<{ id: number; text: string } | null>(null);

  // Warn honestly if local browser storage crosses 80%
  useEffect(() => {
    const usage = estimateLocalStorageUsage();
    if (usage.percent >= 80) {
      notify({
        title: 'Browser storage nearly full',
        message: `${usage.percent}% used locally. Export a backup in Export Center.`,
        kind: 'warning',
      });
    }
  }, [notify]);

  // Cmd+K / Ctrl+K global search
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen((prev) => !prev);
      } else if (e.key === 'Escape') {
        setSearchOpen(false);
        setCreateOpen(false);
        setExportOpen(false);
        setAssistantOpen(false);
        setLiveVoiceOpen(false);
        setMobileMenuOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const openWorkspace = (targetView: AppView, label?: string) => {
    setView(targetView);
    setMobileMenuOpen(false);
    if (targetView !== 'dashboard' && targetView !== 'projects' && targetView !== 'history' && targetView !== 'plans' && targetView !== 'notifications' && targetView !== 'support' && targetView !== 'settings') {
      const ws = WORKSPACE_SUITES.find((w) => w.id === targetView);
      const display = label || (targetView === 'pro-editor' ? 'Pro Editor' : ws?.label || targetView);
      recordRecent({ key: targetView, label: display, view: targetView });
    }
  };

  const navigateToSection = (sectionId: StudioSectionId, toolId?: string) => {
    setView(sectionId);
    const tools = getToolsBySection(sectionId);
    const nextTool = toolId || tools[0]?.id || 'script-writer';
    const meta = getToolById(nextTool);
    setSelectedToolId(nextTool);
    setProjectDraft(null);
    setMobileMenuOpen(false);
    recordRecent({
      key: `tool-${nextTool}`,
      label: meta?.name || nextTool,
      view: sectionId,
      section: sectionId,
      toolId: nextTool,
    });
  };

  const handleNavigateAny = (targetView: AppView, section?: StudioSectionId, toolId?: string) => {
    if (section) {
      navigateToSection(section, toolId);
    } else {
      openWorkspace(targetView);
    }
  };

  const handleLaunchWorkflow = (wf: WorkflowPreset) => {
    setMobileMenuOpen(false);
    if (wf.section) {
      setView(wf.section);
      setSelectedToolId(wf.toolId || 'storyboard-generator');
      setProjectDraft(wf.seedPrompt ? { prompt: wf.seedPrompt, content: '' } : null);
      recordRecent({
        key: `wf-${wf.id}`,
        label: wf.title,
        view: wf.section,
        section: wf.section,
        toolId: wf.toolId,
      });
    } else {
      openWorkspace(wf.targetView, wf.title);
    }
    notify({
      title: `Started: ${wf.title}`,
      message: wf.steps[0],
      kind: 'info',
    });
  };

  const handleExecuteAssistantCommand = (cmd: AssistantCommand): boolean => {
    setMobileMenuOpen(false);
    switch (cmd.type) {
      case 'navigate': {
        const target = cmd.target as AppView;
        const isSection = ['video', 'image', 'audio', 'editor', 'animation', 'social', 'writing', 'advanced'].includes(target);
        if (isSection) {
          const sec = target as StudioSectionId;
          const tools = getToolsBySection(sec);
          const chosenTool = cmd.toolId && tools.some((t) => t.id === cmd.toolId) ? cmd.toolId : tools[0]?.id || 'script-writer';
          setView(sec);
          setSelectedToolId(chosenTool);
          setProjectDraft(cmd.seedPrompt ? { prompt: cmd.seedPrompt, content: '' } : null);
          recordRecent({
            key: `tool-${chosenTool}`,
            label: getToolById(chosenTool)?.name || chosenTool,
            view: sec,
            section: sec,
            toolId: chosenTool,
          });
        } else {
          openWorkspace(target);
        }
        notify({ title: cmd.label, message: cmd.seedPrompt ? 'Prompt ready — press Generate to run.' : 'Workspace opened.', kind: 'success' });
        return true;
      }
      case 'open_modal': {
        if (cmd.target === 'create') setCreateOpen(true);
        else if (cmd.target === 'export') setExportOpen(true);
        else if (cmd.target === 'search') setSearchOpen(true);
        else return false;
        notify({ title: cmd.label, kind: 'info' });
        return true;
      }
      case 'set_mode': {
        if (cmd.target !== 'simple' && cmd.target !== 'advanced') return false;
        setMode(cmd.target);
        notify({ title: `Mode: ${cmd.target === 'simple' ? 'Simple (Beginner)' : 'Advanced (Pro)'}`, kind: 'success' });
        return true;
      }
      case 'pin_favorite': {
        if (!favorites.includes(cmd.target)) {
          toggleFavorite(cmd.target);
        }
        notify({ title: 'Pinned to Favorites', message: cmd.target, kind: 'success' });
        return true;
      }
      default:
        return false;
    }
  };

  const handleOpenProject = (project: StudioProject) => {
    if (project.toolId === 'vision-pro-editor') {
      setCloudProProject({ id: project.id, content: project.content });
      openWorkspace('pro-editor', 'Pro Editor');
      return;
    }
    setView(project.section);
    setSelectedToolId(project.toolId);
    setProjectDraft({ prompt: project.prompt, content: project.content });
    setMobileMenuOpen(false);
  };

  const handleOpenTemplateInProEditor = (proj: ProEditorProject) => {
    setExternalProProject({ id: `${proj.id}_${Date.now()}`, project: proj });
    openWorkspace('pro-editor', 'Pro Editor');
  };

  const currentSectionMeta = STUDIO_SECTIONS.find((s) => s.id === view);
  const sectionTools = currentSectionMeta ? getToolsBySection(currentSectionMeta.id) : [];
  const activeTool = getToolById(selectedToolId) || sectionTools[0] || STUDIO_TOOLS[0];

  const pageTitle = (() => {
    if (view === 'dashboard') return 'Studio Dashboard';
    if (view === 'pro-editor') return 'VISION AI PRO EDITOR';
    if (currentSectionMeta) return currentSectionMeta.title;
    const labels: Record<string, string> = {
      'template-center': 'Template Center & Creator',
      'photo-studio': 'Photo Editing & Color Studio',
      'design-studio': 'Graphic Design & Typography Studio',
      'studio-3d': '3D Creation Studio',
      'animation-studio': '2D Animation & Motion Studio',
      'audio-lab': 'Audio Production & Beat Lab',
      'document-studio': 'Document, Presentation & PDF Designer',
      'export-center': 'Export Center, Calendar & Backup',
      projects: 'Project Library',
      history: 'Generation History',
      plans: 'Plans & Credits',
      notifications: 'Notifications',
      support: 'Help & Support',
      settings: 'Profile & Settings',
    };
    return labels[view] || 'Studio';
  })();

  const sidebarContent = (
    <div className="flex h-full flex-col bg-[#0C0E18] border-r border-white/[0.07]">
      {/* Brand Lockup */}
      <div className="flex items-center justify-between px-5 py-5">
        <button
          type="button"
          onClick={() => {
            setView('dashboard');
            setMobileMenuOpen(false);
          }}
          className="flex items-center gap-2.5 text-left"
        >
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-violet-500 via-indigo-500 to-sky-400 shadow-lg shadow-violet-900/40">
            <Sparkles className="h-4 w-4 text-white" />
          </div>
          <span className="font-display text-base font-bold tracking-tight text-white whitespace-nowrap shrink-0">
            VISION AI STUDIO
          </span>
        </button>
        <button
          type="button"
          onClick={() => setMobileMenuOpen(false)}
          className="rounded-lg p-1.5 text-[#717994] hover:bg-white/5 hover:text-white lg:hidden"
          aria-label="Close navigation menu"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      {/* Scrollable Navigation */}
      <div className="flex-1 overflow-y-auto vision-subtle-scroll px-3 pb-4">
        <button
          type="button"
          onClick={() => {
            setView('dashboard');
            setMobileMenuOpen(false);
          }}
          className={`mb-1.5 flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition ${
            view === 'dashboard'
              ? 'bg-violet-500/15 text-white border border-violet-400/25'
              : 'text-[#A1A8C0] hover:bg-white/[0.04] hover:text-white border border-transparent'
          }`}
        >
          <Home className="h-4 w-4 shrink-0" />
          <span>Overview</span>
        </button>

        <button
          type="button"
          onClick={() => openWorkspace('pro-editor', 'Pro Editor')}
          className={`mb-2 flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-sm font-medium transition ${
            view === 'pro-editor'
              ? 'bg-gradient-to-r from-violet-600/30 to-sky-500/20 text-white border border-violet-400/40'
              : 'bg-[#11131E] text-violet-100 hover:border-violet-400/35 hover:text-white border border-violet-500/20'
          }`}
        >
          <span className="flex items-center gap-3 min-w-0">
            <SlidersHorizontal className="h-4 w-4 shrink-0 text-sky-300" />
            <span className="truncate">Pro Editor</span>
          </span>
          <span className="font-mono text-[10px] text-sky-300">PRO</span>
        </button>

        {/* Simple / Advanced Experience Mode Switch */}
        <div className="mb-3 grid grid-cols-2 gap-1 rounded-xl border border-white/[0.06] bg-[#09090F] p-1">
          <button
            type="button"
            onClick={() => setMode('simple')}
            className={`rounded-lg py-1.5 text-[11px] font-medium transition ${
              mode === 'simple' ? 'bg-violet-600 text-white' : 'text-[#717994] hover:text-white'
            }`}
          >
            Simple Mode
          </button>
          <button
            type="button"
            onClick={() => setMode('advanced')}
            className={`rounded-lg py-1.5 text-[11px] font-medium transition ${
              mode === 'advanced' ? 'bg-sky-600 text-white' : 'text-[#717994] hover:text-white'
            }`}
          >
            Advanced
          </button>
        </div>

        <p className="mb-1.5 px-3 pt-1 text-[11px] font-medium text-[#5B637E]">Production Workspaces</p>
        <nav className="mb-3 space-y-0.5">
          {WORKSPACE_SUITES.map((ws) => {
            const Icon = ws.icon;
            const active = view === ws.id;
            return (
              <button
                key={ws.id}
                type="button"
                onClick={() => openWorkspace(ws.id, ws.label)}
                className={`flex w-full items-center justify-between rounded-xl px-3 py-2 text-sm transition ${
                  active
                    ? 'bg-sky-500/15 font-medium text-white border border-sky-400/30'
                    : 'text-[#A1A8C0] hover:bg-white/[0.04] hover:text-white border border-transparent'
                }`}
              >
                <span className="flex items-center gap-3 min-w-0">
                  <Icon className={`h-4 w-4 shrink-0 ${active ? 'text-sky-300' : 'text-[#717994]'}`} />
                  <span className="truncate">{ws.label}</span>
                </span>
                <span className="font-mono text-[10px] text-[#5B637E]">{ws.badge}</span>
              </button>
            );
          })}
        </nav>

        <p className="mb-1.5 px-3 pt-2 text-[11px] font-medium text-[#5B637E]">Creative AI Studios</p>
        <nav className="space-y-0.5">
          {STUDIO_SECTIONS.map((sec) => {
            const Icon = SECTION_ICONS[sec.id];
            const active = view === sec.id;
            return (
              <button
                key={sec.id}
                type="button"
                onClick={() => navigateToSection(sec.id)}
                className={`flex w-full items-center justify-between rounded-xl px-3 py-2 text-sm transition ${
                  active
                    ? 'bg-violet-500/15 font-medium text-white border border-violet-400/25'
                    : 'text-[#A1A8C0] hover:bg-white/[0.04] hover:text-white border border-transparent'
                }`}
              >
                <span className="flex items-center gap-3 min-w-0">
                  <Icon className={`h-4 w-4 shrink-0 ${active ? 'text-violet-300' : 'text-[#717994]'}`} />
                  <span className="truncate">{sec.shortTitle}</span>
                </span>
                <span className="font-mono text-[10px] text-[#5B637E]">{sec.index}</span>
              </button>
            );
          })}
        </nav>

        <p className="mb-1.5 px-3 pt-5 text-[11px] font-medium text-[#5B637E]">Workspace</p>
        <nav className="space-y-0.5">
          {[
            { id: 'projects' as const, label: 'Project Library', icon: FolderKanban },
            { id: 'history' as const, label: 'Generation History', icon: History },
            { id: 'plans' as const, label: 'Plans & Credits', icon: CreditCard },
            { id: 'notifications' as const, label: 'Notifications', icon: Bell, badge: unreadCount },
            { id: 'support' as const, label: 'Help & Support', icon: HelpCircle },
            { id: 'settings' as const, label: 'Settings', icon: Settings },
          ].map((item) => {
            const Icon = item.icon;
            const active = view === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setView(item.id);
                  setMobileMenuOpen(false);
                }}
                className={`flex w-full items-center justify-between rounded-xl px-3 py-2 text-sm transition ${
                  active
                    ? 'bg-violet-500/15 font-medium text-white border border-violet-400/25'
                    : 'text-[#A1A8C0] hover:bg-white/[0.04] hover:text-white border border-transparent'
                }`}
              >
                <span className="flex items-center gap-3 min-w-0">
                  <Icon className={`h-4 w-4 shrink-0 ${active ? 'text-violet-300' : 'text-[#717994]'}`} />
                  <span className="truncate">{item.label}</span>
                </span>
                {item.badge ? (
                  <span className="font-mono text-[11px] tabular-nums text-sky-300">{item.badge}</span>
                ) : null}
              </button>
            );
          })}
        </nav>
      </div>

      {/* Bottom Credits Compact Strip */}
      <div className="border-t border-white/[0.07] p-4">
        <button
          type="button"
          onClick={() => {
            setView('plans');
            setMobileMenuOpen(false);
          }}
          className="w-full rounded-xl border border-white/[0.08] bg-[#11131E] p-3 text-left transition hover:border-violet-400/35"
        >
          <div className="flex items-center justify-between text-xs">
            <span className="text-[#A1A8C0]">{profile ? `${profile.plan} plan` : 'Guest Preview'}</span>
            <span className="font-mono tabular-nums font-medium text-violet-300">
              {profile ? `${profile.credits} cr` : 'Free'}
            </span>
          </div>
          <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-white/[0.08]">
            <div
              className="h-full rounded-full bg-gradient-to-r from-violet-500 to-sky-400"
              style={{
                width: `${profile ? Math.min(100, (profile.credits / Math.max(1, profile.monthlyQuota)) * 100) : 100}%`,
              }}
            />
          </div>
        </button>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-[#09090F] text-[#F4F5FA]">
      {/* Desktop Sidebar (Collapsible) */}
      {!sidebarCollapsed && (
        <aside className="hidden lg:fixed lg:inset-y-0 lg:left-0 lg:z-30 lg:block lg:w-64">
          {sidebarContent}
        </aside>
      )}

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-50 flex lg:hidden"
          onClick={() => setMobileMenuOpen(false)}
        >
          <div className="fixed inset-0 bg-black/70 backdrop-blur-sm" />
          <div className="relative z-10 h-full w-72 max-w-[82vw]" onClick={(e) => e.stopPropagation()}>
            {sidebarContent}
          </div>
        </div>
      )}

      {/* Main Content Area */}
      <div className={`flex flex-1 flex-col min-w-0 transition-[padding] duration-200 ${sidebarCollapsed ? '' : 'lg:pl-64'}`}>
        {/* Top Bar */}
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between gap-2 border-b border-white/[0.07] bg-[#09090F]/85 px-3 backdrop-blur-xl sm:gap-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-2 sm:gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="rounded-lg border border-white/10 p-2 text-[#A1A8C0] hover:text-white lg:hidden shrink-0"
              aria-label="Open menu"
            >
              <Menu className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => setSidebarCollapsed((c) => !c)}
              className="hidden lg:inline-flex rounded-lg border border-white/10 p-2 text-[#A1A8C0] hover:text-white shrink-0"
              aria-label={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              title={sidebarCollapsed ? 'Show Sidebar' : 'Hide Sidebar'}
            >
              {sidebarCollapsed ? <PanelLeftOpen className="h-4 w-4" /> : <PanelLeftClose className="h-4 w-4" />}
            </button>
            {view !== 'dashboard' && (
              <button
                type="button"
                onClick={() => setView('dashboard')}
                className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-[#11131E] px-2.5 py-1.5 text-xs font-medium text-[#E2E6F5] transition hover:border-violet-400/40 hover:text-white shrink-0"
                aria-label="Back to Dashboard"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Dashboard</span>
              </button>
            )}
            <h1 className="truncate font-display text-sm font-semibold text-white sm:text-lg">
              {pageTitle}
            </h1>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => setCreateOpen(true)}
              aria-label="Create new project"
              className="vision-gradient-btn inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-white whitespace-nowrap shrink-0 sm:px-3"
            >
              <Plus className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Create</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setSelectedTemplateId(null);
                openWorkspace('template-center', 'Template Center');
              }}
              aria-label="Open Templates"
              className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition whitespace-nowrap shrink-0 sm:px-3 ${
                view === 'template-center'
                  ? 'border-fuchsia-400/50 bg-fuchsia-500/20 text-fuchsia-100'
                  : 'border-white/10 bg-[#11131E] text-[#CBD5E1] hover:border-fuchsia-400/40 hover:text-white'
              }`}
            >
              <LayoutTemplate className="h-3.5 w-3.5 text-fuchsia-300" />
              <span className="hidden sm:inline">Templates</span>
            </button>

            <button
              type="button"
              onClick={() => setExportOpen(true)}
              className="hidden sm:inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-[#11131E] px-3 py-1.5 text-xs text-[#CBD5E1] transition hover:border-sky-400/40 hover:text-white whitespace-nowrap shrink-0"
            >
              <Download className="h-3.5 w-3.5" />
              <span>Export</span>
            </button>

            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              aria-label="Search tools"
              className="inline-flex items-center gap-2 rounded-lg border border-white/10 bg-[#11131E] px-2.5 py-1.5 text-xs text-[#A1A8C0] transition hover:border-violet-400/40 hover:text-white whitespace-nowrap shrink-0"
            >
              <Search className="h-3.5 w-3.5" />
              <span className="hidden md:inline font-mono text-[10px] text-[#5B637E]">⌘K</span>
            </button>

            <button
              type="button"
              onClick={() => setView('notifications')}
              aria-label="Notifications"
              className="relative rounded-lg border border-white/10 bg-[#11131E] p-2 text-[#A1A8C0] transition hover:text-white"
            >
              <Bell className="h-4 w-4" />
              {unreadCount > 0 && (
                <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-violet-600 px-1 font-mono text-[10px] text-white">
                  {unreadCount}
                </span>
              )}
            </button>

            {user ? (
              <button
                type="button"
                onClick={() => setView('settings')}
                className="flex items-center gap-2 rounded-lg border border-white/10 bg-[#11131E] py-1 pl-1 pr-3 text-xs font-medium text-white hover:border-violet-400/40 whitespace-nowrap shrink-0"
              >
                <span className="flex h-6 w-6 items-center justify-center overflow-hidden rounded-md bg-gradient-to-br from-violet-600 to-sky-500 font-display text-[11px] font-bold">
                  {user.photoURL ? (
                    <img src={user.photoURL} alt="" className="h-full w-full object-cover" referrerPolicy="no-referrer" />
                  ) : (
                    (user.displayName || 'C')[0]
                  )}
                </span>
                <span className="hidden sm:inline max-w-[100px] truncate">{profile?.displayName || user.displayName}</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={signInWithGoogle}
                disabled={signingIn}
                className="vision-gradient-btn rounded-lg px-4 py-2 text-xs font-semibold text-white whitespace-nowrap shrink-0 disabled:opacity-60"
              >
                {signingIn ? 'Signing in...' : 'Sign In'}
              </button>
            )}
          </div>
        </header>

        {/* Auth error banner */}
        {authError && (
          <div className="mx-4 mt-4 flex items-center justify-between gap-3 rounded-xl border border-rose-500/25 bg-rose-500/10 px-4 py-3 text-xs text-rose-100 sm:mx-6 lg:mx-8">
            <span>{authError}</span>
            <button type="button" onClick={clearAuthError} className="text-rose-200 hover:text-white">
              Dismiss
            </button>
          </div>
        )}

        {/* Active View Body */}
        <main
          className={
            view === 'pro-editor' || view === 'studio-3d'
              ? 'w-full flex-1 px-2 py-3 sm:px-4 sm:py-4'
              : 'mx-auto w-full max-w-[1360px] flex-1 px-4 py-6 sm:px-6 lg:px-8 lg:py-8'
          }
        >
          <Suspense fallback={<WorkspaceLoader />}>
            {view === 'pro-editor' && (
              <ProEditorWorkspace
                initialCloudProject={cloudProProject}
                initialExternalProject={externalProProject}
                onBackToDashboard={() => setView('dashboard')}
                onOpenTemplateCenter={() => {
                  setSelectedTemplateId(null);
                  openWorkspace('template-center', 'Template Center');
                }}
              />
            )}
            {view === 'template-center' && (
              <TemplateCenterWorkspace
                initialTemplateId={selectedTemplateId}
                initialSearchQuery={templateSearchSeed}
                onOpenInProEditor={handleOpenTemplateInProEditor}
                onBackToDashboard={() => setView('dashboard')}
              />
            )}
            {view === 'photo-studio' && <PhotoEditorWorkspace />}
            {view === 'design-studio' && <GraphicDesignStudio />}
            {view === 'studio-3d' && <Studio3DWorkspace />}
            {view === 'animation-studio' && <AnimationStudioWorkspace />}
            {view === 'audio-lab' && <AudioProductionStudio />}
            {view === 'document-studio' && <DocumentStudioWorkspace />}
            {view === 'export-center' && <ExportCenterWorkspace />}
          </Suspense>

          {view === 'dashboard' && (
            <div className="space-y-8">
              <CapCutHomeShowcase
                onNewProject={() => openWorkspace('pro-editor', 'Pro Editor')}
                onOpenTemplatesWithQuery={(q, tplId) => {
                  setSelectedTemplateId(tplId || null);
                  setTemplateSearchSeed(typeof q === 'string' ? q : null);
                  openWorkspace('template-center', 'Template Center');
                }}
                onOpenAiTool={(targetView, section, toolId) => {
                  if (section) navigateToSection(section, toolId);
                  else openWorkspace(targetView);
                }}
              />

              <ToolsDashboard
                favorites={favorites}
                recents={recents}
                onToggleFavorite={(id) => {
                  const wasPinned = favorites.includes(id);
                  toggleFavorite(id);
                  notify({
                    title: wasPinned ? 'Removed from favorites' : 'Pinned to favorites',
                    kind: 'info',
                  });
                }}
                onMoveFavorite={moveFavorite}
                onOpenTool={(targetView, section, toolId, label) => {
                  if (section) navigateToSection(section, toolId);
                  else {
                    if (targetView === 'template-center') setSelectedTemplateId(null);
                    openWorkspace(targetView, label);
                  }
                }}
                onOpenTemplates={(templateId) => {
                  setSelectedTemplateId(templateId || null);
                  openWorkspace('template-center', 'Template Center');
                }}
                onOpenCreate={() => setCreateOpen(true)}
                onOpenAssistant={() => setAssistantOpen(true)}
                onOpenLiveVoice={() => setLiveVoiceOpen(true)}
                projectCount={projects.length}
              />

              {/* One-Click Workflows (compact) */}
              <section>
                <div className="mb-3 flex flex-wrap items-end justify-between gap-2">
                  <div>
                    <h3 className="font-display text-lg font-bold text-white">One-Click Workflows</h3>
                    <p className="text-xs text-[#A1A8C0]">
                      Ready-made step-by-step paths to finish projects faster.
                    </p>
                  </div>
                </div>
                <WorkflowsHub onLaunch={handleLaunchWorkflow} compact={mode === 'simple'} />
              </section>
            </div>
          )}

          {/* Section Workspaces */}
          {currentSectionMeta && (
            <div className="space-y-6">
              <div>
                <p className="text-xs text-[#818CF8]">
                  {currentSectionMeta.index}. {currentSectionMeta.shortTitle}
                </p>
                <p className="mt-1 max-w-2xl text-sm text-[#A1A8C0]">{currentSectionMeta.description}</p>
              </div>

              {/* Tool selector tabs when section has multiple tools */}
              {sectionTools.length > 1 && (
                <div className="flex flex-wrap gap-2 border-b border-white/[0.07] pb-4">
                  {sectionTools.map((tool) => {
                    const isActive = tool.id === activeTool.id;
                    return (
                      <button
                        key={tool.id}
                        type="button"
                        onClick={() => {
                          setSelectedToolId(tool.id);
                          setProjectDraft(null);
                        }}
                        className={`rounded-xl px-3.5 py-2 text-xs font-medium transition whitespace-nowrap shrink-0 ${
                          isActive
                            ? 'vision-gradient-btn text-white'
                            : 'border border-white/10 bg-[#11131E] text-[#A1A8C0] hover:border-violet-400/35 hover:text-white'
                        }`}
                      >
                        {tool.name}
                      </button>
                    );
                  })}
                </div>
              )}

              {/* Specialized Interactive Studios vs Unified Workbench */}
              <Suspense fallback={<WorkspaceLoader />}>
                {view === 'editor' ? (
                  <VideoEditorWorkspace />
                ) : view === 'social' ? (
                  <SocialCreatorWorkspace />
                ) : view === 'image' ? (
                  <ImageStudioWorkspace
                    mode={activeTool.id as ImageMode}
                    initialHeadline={thumbnailSeedHeadline}
                  />
                ) : view === 'audio' && (activeTool.id === 'voice-changer' || activeTool.id === 'voice-cloning') ? (
                  <VoiceChangerStudio mode={activeTool.id} />
                ) : view === 'advanced' && activeTool.id === 'screen-recorder' ? (
                  <ScreenRecorderWorkspace />
                ) : view === 'advanced' && activeTool.id === 'video-quality-enhancer' ? (
                  <div className="space-y-6">
                    <StudioWorkbench tool={activeTool} />
                    <VideoEditorWorkspace />
                  </div>
                ) : (
                  <StudioWorkbench
                    tool={activeTool}
                    initialPrompt={projectDraft?.prompt}
                    initialContent={projectDraft?.content}
                    onOpenEditor={() => navigateToSection('editor')}
                    onOpenThumbnailCanvas={(headline) => {
                      setThumbnailSeedHeadline(headline);
                      navigateToSection('image', 'thumbnail-maker');
                    }}
                  />
                )}
              </Suspense>
            </div>
          )}

          {/* Account & Support Views */}
          {view === 'projects' && <ProjectsPage onOpenProject={handleOpenProject} />}
          {view === 'history' && <HistoryPage />}
          {view === 'plans' && <PlansPage />}
          {view === 'notifications' && <NotificationsPage />}
          {view === 'support' && (
            <div className="space-y-8">
              <LearningCenter
                onNavigate={handleNavigateAny}
                onOpenAssistant={() => setAssistantOpen(true)}
              />
              <SupportPage />
            </div>
          )}
          {view === 'settings' && <SettingsPage />}
        </main>

        <footer className="border-t border-white/[0.06] px-4 pb-24 pt-5 text-center text-xs text-[#5B637E] sm:px-8 lg:pb-5">
          VISION AI STUDIO — Everything Made Easy. Creativity Without Limits.
        </footer>

        {/* Responsive Android Mobile Bottom Navigation Bar */}
        <nav
          aria-label="Primary mobile navigation"
          className="fixed inset-x-0 bottom-0 z-40 flex items-center justify-around border-t border-white/10 bg-[#0b0d17]/95 px-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] pt-2 backdrop-blur-xl lg:hidden"
        >
          <button
            type="button"
            onClick={() => openWorkspace('dashboard', 'Home')}
            className={`flex min-w-[56px] flex-col items-center gap-0.5 rounded-xl px-2 py-1 text-[10px] font-semibold transition ${
              view === 'dashboard' ? 'text-emerald-300' : 'text-[#94A3B8]'
            }`}
          >
            <Home className="h-5 w-5" />
            <span>Home</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setSelectedTemplateId(null);
              openWorkspace('template-center', 'Templates');
            }}
            className={`flex min-w-[56px] flex-col items-center gap-0.5 rounded-xl px-2 py-1 text-[10px] font-semibold transition ${
              view === 'template-center' ? 'text-emerald-300' : 'text-[#94A3B8]'
            }`}
          >
            <LayoutTemplate className="h-5 w-5" />
            <span>Templates</span>
          </button>
          <button
            type="button"
            onClick={() => setCreateOpen(true)}
            aria-label="Create new project"
            className="-mt-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-emerald-400 to-teal-500 text-[#041310] shadow-lg shadow-emerald-950/70 ring-4 ring-[#0b0d17] transition active:scale-95"
          >
            <Plus className="h-6 w-6 stroke-[3]" />
          </button>
          <button
            type="button"
            onClick={() => openWorkspace('projects', 'Projects')}
            className={`flex min-w-[56px] flex-col items-center gap-0.5 rounded-xl px-2 py-1 text-[10px] font-semibold transition ${
              view === 'projects' ? 'text-emerald-300' : 'text-[#94A3B8]'
            }`}
          >
            <FolderKanban className="h-5 w-5" />
            <span>Projects</span>
          </button>
          <button
            type="button"
            onClick={() => openWorkspace('settings', 'Profile')}
            className={`flex min-w-[56px] flex-col items-center gap-0.5 rounded-xl px-2 py-1 text-[10px] font-semibold transition ${
              view === 'settings' ? 'text-emerald-300' : 'text-[#94A3B8]'
            }`}
          >
            <Settings className="h-5 w-5" />
            <span>Profile</span>
          </button>
        </nav>
      </div>

      <SearchModal
        open={searchOpen}
        onClose={() => setSearchOpen(false)}
        onSelectTool={(section, toolId) => navigateToSection(section, toolId)}
        onOpenProEditor={() => openWorkspace('pro-editor', 'Pro Editor')}
        onOpenWorkspace={(targetView) => openWorkspace(targetView)}
      />

      <CreateModal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        onSelect={handleNavigateAny}
      />

      <QuickExportModal
        open={exportOpen}
        onClose={() => setExportOpen(false)}
        onNavigate={(v) => openWorkspace(v)}
      />

      <SmartAssistantDrawer
        open={assistantOpen}
        liveVoiceOpen={liveVoiceOpen}
        onSetLiveVoiceOpen={setLiveVoiceOpen}
        onToggle={() => setAssistantOpen((o) => !o)}
        onClose={() => setAssistantOpen(false)}
        onNavigate={handleNavigateAny}
        onExecuteCommand={handleExecuteAssistantCommand}
        activeView={view}
        projectTitles={projects.map((p) => p.title)}
        initialLangCode={voiceLangCode}
        onLangCodeChange={setVoiceLangCode}
        pendingQuery={pendingAssistantQuery}
      />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <ToastProvider>
        <AuthProvider>
          <StudioShell />
        </AuthProvider>
      </ToastProvider>
    </ErrorBoundary>
  );
}
