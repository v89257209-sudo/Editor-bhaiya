import { useEffect, useState } from 'react';
import {
  Bell,
  Check,
  CreditCard,
  Download,
  ExternalLink,
  HelpCircle,
  LogOut,
  Save,
  Star,
  Trash2,
} from 'lucide-react';
import { PLANS, STUDIO_SECTIONS, STUDIO_TOOLS } from '../data/catalog';
import { useAuth } from '../contexts/AuthContext';
import { deleteGeneration, deleteProject, toggleProjectFavorite } from '../lib/firebaseStore';
import { downloadTextFile } from '../lib/studioApi';
import { StudioProject } from '../types/studio';

export function ProjectsPage({
  onOpenProject,
}: {
  onOpenProject: (project: StudioProject) => void;
}) {
  const { user, projects, refreshWorkspaceData, signInWithGoogle } = useAuth();
  const [filterSection, setFilterSection] = useState<string>('all');
  const [queryText, setQueryText] = useState('');
  const [actionError, setActionError] = useState<string | null>(null);

  if (!user) {
    return (
      <SignedOutPrompt
        title="Sign in to access your Personal Project Library"
        description="Save scripts, storyboards, video editing settings, social campaigns, and translated subtitles securely in the cloud."
        onSignIn={signInWithGoogle}
      />
    );
  }

  const filtered = projects.filter((p) => {
    const matchSection = filterSection === 'all' || p.section === filterSection;
    const matchQuery =
      !queryText.trim() ||
      p.title.toLowerCase().includes(queryText.toLowerCase()) ||
      p.prompt.toLowerCase().includes(queryText.toLowerCase());
    return matchSection && matchQuery;
  });

  return (
    <div className="space-y-6">
      {actionError && (
        <div className="rounded-xl border border-rose-500/25 bg-rose-500/10 px-4 py-3 text-xs text-rose-200">
          {actionError}
        </div>
      )}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <input
          value={queryText}
          onChange={(e) => setQueryText(e.target.value)}
          placeholder="Search saved projects..."
          className="w-full rounded-xl border border-white/10 bg-[#11131E] px-4 py-2.5 text-sm text-white placeholder-[#5B637E] outline-none focus:border-violet-500/60 sm:max-w-sm"
        />
        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() => setFilterSection('all')}
            className={`rounded-lg px-3 py-1.5 text-xs ${
              filterSection === 'all' ? 'bg-violet-600 text-white' : 'border border-white/10 text-[#A1A8C0]'
            }`}
          >
            All ({projects.length})
          </button>
          {STUDIO_SECTIONS.map((s) => (
            <button
              key={s.id}
              type="button"
              onClick={() => setFilterSection(s.id)}
              className={`rounded-lg px-3 py-1.5 text-xs whitespace-nowrap ${
                filterSection === s.id ? 'bg-violet-600 text-white' : 'border border-white/10 text-[#A1A8C0]'
              }`}
            >
              {s.shortTitle}
            </button>
          ))}
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-2xl border border-white/[0.08] bg-[#11131E] p-12 text-center">
          <p className="font-display text-lg font-medium text-white">No saved projects yet</p>
          <p className="mt-1 text-xs text-[#717994]">
            Create something in any studio and click Save Project to keep it here.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {filtered.map((proj) => (
            <div
              key={proj.id}
              className="flex flex-col justify-between rounded-2xl border border-white/[0.08] bg-[#11131E] p-5 transition hover:border-violet-400/35"
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-[11px] capitalize text-[#818CF8]">
                      {proj.section} · {proj.aspectRatio}
                    </p>
                    <h3 className="mt-1 truncate font-display text-base font-semibold text-white">
                      {proj.title}
                    </h3>
                  </div>
                  <button
                    type="button"
                    onClick={async () => {
                      setActionError(null);
                      try {
                        await toggleProjectFavorite(proj.id, !proj.favorite);
                        await refreshWorkspaceData();
                      } catch {
                        setActionError('Could not update favorite status. Please try again.');
                      }
                    }}
                    className={`p-1.5 ${proj.favorite ? 'text-amber-400' : 'text-[#5B637E] hover:text-white'}`}
                    aria-label="Toggle favorite"
                  >
                    <Star className="h-4 w-4" fill={proj.favorite ? 'currentColor' : 'none'} />
                  </button>
                </div>
                <p className="mt-2 line-clamp-3 text-xs leading-relaxed text-[#A1A8C0]">
                  {proj.prompt || proj.content}
                </p>
              </div>
              <div className="mt-4 flex items-center justify-between border-t border-white/[0.06] pt-3">
                <button
                  type="button"
                  onClick={() => onOpenProject(proj)}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-violet-300 hover:text-violet-200"
                >
                  <ExternalLink className="h-3.5 w-3.5" />
                  Open & Edit
                </button>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      const isPro = proj.toolId === 'vision-pro-editor';
                      downloadTextFile(
                        `${proj.title.slice(0, 28).replace(/[^a-zA-Z0-9_-]+/g, '-')}.${isPro ? 'json' : 'txt'}`,
                        proj.content || proj.prompt,
                        isPro ? 'application/json;charset=utf-8' : 'text/plain;charset=utf-8'
                      );
                    }}
                    className="rounded-md p-1.5 text-[#717994] hover:bg-white/5 hover:text-white"
                    aria-label="Download project"
                  >
                    <Download className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      setActionError(null);
                      try {
                        await deleteProject(proj.id);
                        await refreshWorkspaceData();
                      } catch {
                        setActionError('Could not delete this project. Please try again.');
                      }
                    }}
                    className="rounded-md p-1.5 text-[#717994] hover:bg-rose-500/10 hover:text-rose-300"
                    aria-label="Delete project"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export function HistoryPage() {
  const { user, generations, refreshWorkspaceData, signInWithGoogle } = useAuth();
  const [actionError, setActionError] = useState<string | null>(null);
  if (!user) {
    return (
      <SignedOutPrompt
        title="Sign in to review Generation History"
        description="Every script, storyboard, voiceover, presentation, and subtitle translation is recorded with its credit usage."
        onSignIn={signInWithGoogle}
      />
    );
  }

  return (
    <div className="rounded-2xl border border-white/[0.08] bg-[#11131E] overflow-hidden">
      <div className="border-b border-white/[0.08] px-5 py-4">
        <h3 className="font-display text-lg font-semibold text-white">Generation History</h3>
        <p className="text-xs text-[#717994]">Last 60 runs synced from your account.</p>
        {actionError && <p className="mt-2 text-xs text-rose-300">{actionError}</p>}
      </div>
      {generations.length === 0 ? (
        <div className="p-12 text-center text-xs text-[#717994]">No generation runs logged yet.</div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-white/[0.08] text-[#717994]">
              <tr>
                <th className="px-5 py-3 font-medium">Tool</th>
                <th className="px-4 py-3 font-medium">Model</th>
                <th className="px-4 py-3 font-medium">Prompt Summary</th>
                <th className="px-4 py-3 font-medium text-right">Credits</th>
                <th className="px-5 py-3 font-medium text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.05]">
              {generations.map((g) => (
                <tr key={g.id} className="hover:bg-white/[0.02]">
                  <td className="px-5 py-3 font-medium text-white whitespace-nowrap">{g.toolName}</td>
                  <td className="px-4 py-3 font-mono text-[11px] text-[#818CF8] whitespace-nowrap">{g.model}</td>
                  <td className="max-w-xs truncate px-4 py-3 text-[#A1A8C0]">{g.prompt}</td>
                  <td className="px-4 py-3 text-right font-mono tabular-nums text-white">{g.creditsUsed}</td>
                  <td className="px-5 py-3 text-right">
                    <button
                      type="button"
                      onClick={async () => {
                        setActionError(null);
                        try {
                          await deleteGeneration(g.id);
                          await refreshWorkspaceData();
                        } catch {
                          setActionError('Could not remove history entry.');
                        }
                      }}
                      className="text-[#717994] hover:text-rose-300"
                      aria-label="Delete history entry"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

export function PlansPage() {
  const { profile } = useAuth();
  const [notice, setNotice] = useState<string | null>(null);

  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-white/[0.08] bg-[#11131E] p-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-xs text-[#818CF8]">Credit Management</p>
            <h3 className="mt-1 font-display text-2xl font-bold text-white">
              <span className="tabular-nums">{profile?.credits ?? 250}</span>{' '}
              <span className="text-base font-normal text-[#717994]">
                / {profile?.monthlyQuota ?? 250} credits available
              </span>
            </h3>
          </div>
          <div className="text-right text-xs text-[#A1A8C0]">
            Current Plan: <span className="font-semibold capitalize text-white">{profile?.plan ?? 'free'}</span>
          </div>
        </div>
        <div className="mt-4 h-2 w-full overflow-hidden rounded-full bg-white/[0.07]">
          <div
            className="h-full rounded-full bg-gradient-to-r from-violet-500 to-sky-400"
            style={{
              width: `${Math.min(100, ((profile?.credits ?? 250) / Math.max(1, profile?.monthlyQuota ?? 250)) * 100)}%`,
            }}
          />
        </div>
      </div>

      {notice && (
        <div className="rounded-xl border border-indigo-400/25 bg-indigo-500/10 p-4 text-xs text-indigo-100">
          {notice}
        </div>
      )}

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        {PLANS.map((plan) => {
          const isCurrent = (profile?.plan ?? 'free') === plan.id;
          return (
            <div
              key={plan.id}
              className={`flex flex-col justify-between rounded-2xl border p-6 ${
                plan.id === 'creator'
                  ? 'border-violet-500/45 bg-gradient-to-b from-violet-950/35 to-[#11131E]'
                  : 'border-white/[0.08] bg-[#11131E]'
              }`}
            >
              <div>
                <h4 className="font-display text-xl font-semibold text-white">{plan.name}</h4>
                <p className="mt-1 text-xs text-[#717994]">{plan.tagline}</p>
                <div className="mt-5 flex items-baseline gap-1.5">
                  <span className="font-display text-3xl font-bold tabular-nums text-white">{plan.price}</span>
                  <span className="text-xs text-[#717994]">{plan.cadence}</span>
                </div>
                <p className="mt-2 font-mono text-xs tabular-nums text-violet-300">
                  {plan.credits.toLocaleString()} credits / mo
                </p>
                <ul className="mt-5 space-y-2.5 text-xs text-[#CBD5E1]">
                  {plan.features.map((feat) => (
                    <li key={feat} className="flex items-start gap-2">
                      <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-sky-400" />
                      <span>{feat}</span>
                    </li>
                  ))}
                </ul>
              </div>
              <button
                type="button"
                disabled={isCurrent}
                onClick={() =>
                  setNotice(
                    `Payment checkout for ${plan.name} is coming soon. Your Free Starter plan includes 250 cloud credits to test all active AI studios.`
                  )
                }
                className={`mt-6 flex w-full items-center justify-center gap-2 rounded-xl py-2.5 text-xs font-semibold transition ${
                  isCurrent
                    ? 'border border-white/10 bg-white/[0.04] text-[#717994]'
                    : 'vision-gradient-btn text-white'
                }`}
              >
                <CreditCard className="h-3.5 w-3.5" />
                {isCurrent ? 'Active Plan' : `Select ${plan.name}`}
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function NotificationsPage() {
  const { user, notifications, readNotification, signInWithGoogle } = useAuth();
  if (!user) {
    return (
      <SignedOutPrompt
        title="Sign in to view Notifications"
        description="Stay informed about saved projects, credit usage, and newly enabled studio capabilities."
        onSignIn={signInWithGoogle}
      />
    );
  }

  return (
    <div className="space-y-3">
      {notifications.length === 0 ? (
        <div className="rounded-2xl border border-white/[0.08] bg-[#11131E] p-12 text-center text-xs text-[#717994]">
          You are all caught up.
        </div>
      ) : (
        notifications.map((n) => (
          <div
            key={n.id}
            className={`flex items-start justify-between gap-4 rounded-2xl border p-5 ${
              n.read ? 'border-white/[0.06] bg-[#11131E]/70' : 'border-violet-500/35 bg-[#11131E]'
            }`}
          >
            <div className="flex items-start gap-3">
              <Bell className={`mt-0.5 h-4 w-4 shrink-0 ${n.read ? 'text-[#5B637E]' : 'text-violet-300'}`} />
              <div>
                <h4 className="text-sm font-medium text-white">{n.title}</h4>
                <p className="mt-1 text-xs leading-relaxed text-[#A1A8C0]">{n.message}</p>
              </div>
            </div>
            {!n.read && (
              <button
                type="button"
                onClick={() => readNotification(n.id)}
                className="shrink-0 whitespace-nowrap rounded-lg border border-white/10 px-3 py-1.5 text-xs text-white hover:bg-white/5"
              >
                Mark Read
              </button>
            )}
          </div>
        ))
      )}
    </div>
  );
}

export function SupportPage() {
  const liveCount = STUDIO_TOOLS.filter((t) => t.availability === 'live').length;
  const hybridCount = STUDIO_TOOLS.filter((t) => t.availability === 'hybrid').length;
  const soonCount = STUDIO_TOOLS.filter((t) => t.availability === 'coming_soon').length;

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
      <div className="rounded-2xl border border-white/[0.08] bg-[#11131E] p-6">
        <div className="flex items-center gap-2 text-white">
          <HelpCircle className="h-5 w-5 text-violet-300" />
          <h3 className="font-display text-lg font-semibold">Platform Status & Transparency</h3>
        </div>
        <p className="mt-2 text-xs leading-relaxed text-[#A1A8C0]">
          VISION AI STUDIO never displays fake generated images, videos, or music. Here is the live capability breakdown:
        </p>
        <div className="mt-5 grid grid-cols-3 gap-3 text-center">
          <div className="rounded-xl border border-white/[0.06] bg-[#0B0D16] p-4">
            <p className="font-display text-2xl font-bold tabular-nums text-emerald-400">{liveCount}</p>
            <p className="mt-1 text-[11px] text-[#717994]">Live Tools</p>
          </div>
          <div className="rounded-xl border border-white/[0.06] bg-[#0B0D16] p-4">
            <p className="font-display text-2xl font-bold tabular-nums text-sky-400">{hybridCount}</p>
            <p className="mt-1 text-[11px] text-[#717994]">AI Blueprint</p>
          </div>
          <div className="rounded-xl border border-white/[0.06] bg-[#0B0D16] p-4">
            <p className="font-display text-2xl font-bold tabular-nums text-indigo-300">{soonCount}</p>
            <p className="mt-1 text-[11px] text-[#717994]">Paid API / Soon</p>
          </div>
        </div>
      </div>

      <div className="space-y-3 rounded-2xl border border-white/[0.08] bg-[#11131E] p-6">
        <h3 className="font-display text-lg font-semibold text-white">Frequently Asked Questions</h3>
        <FaqItem
          q="How do I export edited videos and images?"
          a="The Professional Video Editor exports WebM via your browser's MediaRecorder. The Image Studio exports crisp PNG images directly with transparency support for Logo Maker and Background Remover."
        />
        <FaqItem
          q="Why do Text-to-Video and Text-to-Image show Coming Soon?"
          a="Direct AI video, image, and music audio synthesis require a billing-enabled paid API key. Until enabled, those tools honestly show Coming Soon while giving you live AI storyboarding, scripting, voiceover, and canvas tools."
        />
        <FaqItem
          q="Are my scripts and projects kept private?"
          a="Yes. Saved projects, generation history, notifications, and voice consent records are protected by strict owner-only database rules."
        />
      </div>
    </div>
  );
}

export function SettingsPage() {
  const { user, profile, savePreferences, logOut, signInWithGoogle } = useAuth();
  const [displayName, setDisplayName] = useState(profile?.displayName || '');
  const [aspect, setAspect] = useState<'16:9' | '9:16' | '1:1' | '4:5' | '4:3'>(
    profile?.preferredAspectRatio || '16:9'
  );
  const [quality, setQuality] = useState<'standard' | 'hd' | 'ultra'>(profile?.preferredQuality || 'hd');
  const [emailNotif, setEmailNotif] = useState(profile?.emailNotifications ?? true);
  const [saved, setSaved] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  useEffect(() => {
    if (profile) {
      setDisplayName(profile.displayName || '');
      setAspect(profile.preferredAspectRatio || '16:9');
      setQuality(profile.preferredQuality || 'hd');
      setEmailNotif(profile.emailNotifications ?? true);
    }
  }, [profile]);

  if (!user) {
    return (
      <SignedOutPrompt
        title="Sign in to customize your Profile & Settings"
        description="Sync default aspect ratios, quality presets, and account preferences across devices."
        onSignIn={signInWithGoogle}
      />
    );
  }

  return (
    <div className="max-w-2xl rounded-2xl border border-white/[0.08] bg-[#11131E] p-6">
      <div className="flex items-center justify-between border-b border-white/[0.08] pb-5">
        <div className="flex items-center gap-3">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-gradient-to-br from-violet-600 to-sky-500 font-display text-lg font-bold text-white overflow-hidden">
            {user.photoURL ? (
              <img src={user.photoURL} alt={user.displayName || 'User'} className="h-full w-full object-cover" referrerPolicy="no-referrer" />
            ) : (
              (user.displayName || 'V')[0]
            )}
          </div>
          <div>
            <p className="font-display text-base font-semibold text-white">{profile?.displayName || user.displayName}</p>
            <p className="text-xs text-[#717994]">{user.email}</p>
          </div>
        </div>
        <button
          type="button"
          onClick={logOut}
          className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 px-3 py-2 text-xs text-[#A1A8C0] hover:bg-white/5 hover:text-white"
        >
          <LogOut className="h-3.5 w-3.5" />
          Sign Out
        </button>
      </div>

      <div className="mt-5 space-y-4">
        <div>
          <label className="mb-1.5 block text-xs text-[#A1A8C0]">Display Name</label>
          <input
            value={displayName}
            onChange={(e) => setDisplayName(e.target.value)}
            className="w-full rounded-lg border border-white/10 bg-[#0B0D16] px-3.5 py-2.5 text-sm text-white outline-none focus:border-violet-500/60"
          />
        </div>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1.5 block text-xs text-[#A1A8C0]">Default Aspect Ratio</label>
            <select
              value={aspect}
              onChange={(e) => setAspect(e.target.value as '16:9' | '9:16' | '1:1' | '4:5' | '4:3')}
              className="w-full rounded-lg border border-white/10 bg-[#0B0D16] px-3 py-2.5 text-sm text-white outline-none focus:border-violet-500/60"
            >
              {['16:9', '9:16', '1:1', '4:5', '4:3'].map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="mb-1.5 block text-xs text-[#A1A8C0]">Default Quality Preset</label>
            <select
              value={quality}
              onChange={(e) => setQuality(e.target.value as 'standard' | 'hd' | 'ultra')}
              className="w-full rounded-lg border border-white/10 bg-[#0B0D16] px-3 py-2.5 text-sm text-white outline-none focus:border-violet-500/60"
            >
              <option value="standard">Standard (720p)</option>
              <option value="hd">HD (1080p)</option>
              <option value="ultra">Ultra (4K)</option>
            </select>
          </div>
        </div>
        <label className="flex items-center gap-2.5 text-xs text-[#CBD5E1]">
          <input
            type="checkbox"
            checked={emailNotif}
            onChange={(e) => setEmailNotif(e.target.checked)}
            className="accent-violet-500"
          />
          Receive studio feature and project notifications
        </label>

        <div className="flex flex-wrap items-center gap-3 pt-2">
          <button
            type="button"
            disabled={saving}
            onClick={async () => {
              setSaving(true);
              setSaveError(null);
              try {
                await savePreferences({
                  displayName: displayName || profile?.displayName || 'Creator',
                  preferredAspectRatio: aspect,
                  preferredQuality: quality,
                  emailNotifications: emailNotif,
                });
                setSaved(true);
                window.setTimeout(() => setSaved(false), 2500);
              } catch {
                setSaveError('Unable to save preferences right now. Please try again.');
              } finally {
                setSaving(false);
              }
            }}
            className="vision-gradient-btn inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-60"
          >
            <Save className="h-4 w-4" />
            {saving ? 'Saving...' : 'Save Preferences'}
          </button>
          {saved && <span className="text-xs text-emerald-300">Preferences saved</span>}
          {saveError && <span className="text-xs text-rose-300">{saveError}</span>}
        </div>
      </div>
    </div>
  );
}

function FaqItem({ q, a }: { q: string; a: string }) {
  return (
    <div className="rounded-xl border border-white/[0.06] bg-[#0B0D16] p-4">
      <p className="text-xs font-semibold text-white">{q}</p>
      <p className="mt-1.5 text-xs leading-relaxed text-[#A1A8C0]">{a}</p>
    </div>
  );
}

function SignedOutPrompt({
  title,
  description,
  onSignIn,
}: {
  title: string;
  description: string;
  onSignIn: () => Promise<void>;
}) {
  return (
    <div className="mx-auto max-w-lg rounded-2xl border border-white/[0.08] bg-[#11131E] p-10 text-center">
      <h3 className="font-display text-xl font-semibold text-white">{title}</h3>
      <p className="mt-2 text-xs leading-relaxed text-[#A1A8C0]">{description}</p>
      <button
        type="button"
        onClick={onSignIn}
        className="vision-gradient-btn mt-6 inline-flex items-center gap-2 rounded-xl px-6 py-3 text-sm font-semibold text-white"
      >
        Continue with Google
      </button>
    </div>
  );
}
