export type StudioSectionId =
  | 'video'
  | 'image'
  | 'audio'
  | 'editor'
  | 'animation'
  | 'social'
  | 'writing'
  | 'advanced';

export type AppView =
  | 'dashboard'
  | 'pro-editor'
  | 'photo-studio'
  | 'design-studio'
  | 'studio-3d'
  | 'animation-studio'
  | 'audio-lab'
  | 'document-studio'
  | 'template-center'
  | 'export-center'
  | StudioSectionId
  | 'projects'
  | 'history'
  | 'plans'
  | 'notifications'
  | 'support'
  | 'settings';

export type AvailabilityStatus = 'live' | 'hybrid' | 'coming_soon';

export interface ToolDefinition {
  id: string;
  name: string;
  shortDesc: string;
  section: StudioSectionId;
  availability: AvailabilityStatus;
  creditCost: number;
  engineLabel: string;
  statusNote?: string;
  defaultPrompt: string;
  placeholder: string;
  acceptsUpload?: 'image' | 'video' | 'audio' | 'media' | 'none';
  outputType: 'text' | 'audio' | 'canvas' | 'storyboard' | 'slides' | 'subtitles' | 'plan';
  styles?: string[];
  durations?: string[];
  aspectRatios?: string[];
  qualities?: string[];
}

export interface StudioSectionMeta {
  id: StudioSectionId;
  index: string;
  title: string;
  shortTitle: string;
  description: string;
  accentFrom: string;
  accentTo: string;
  heroImage?: string;
}

export interface UserProfile {
  uid: string;
  email: string;
  displayName: string;
  photoURL?: string;
  plan: 'free' | 'creator' | 'studio';
  credits: number;
  monthlyQuota: number;
  preferredAspectRatio: '16:9' | '9:16' | '1:1' | '4:5' | '4:3';
  preferredQuality: 'standard' | 'hd' | 'ultra';
  emailNotifications: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface StudioProject {
  id: string;
  ownerId: string;
  title: string;
  section: StudioSectionId;
  toolId: string;
  prompt: string;
  content: string;
  style: string;
  aspectRatio: string;
  duration: string;
  quality: string;
  status: 'draft' | 'saved' | 'completed';
  favorite: boolean;
  createdAt?: Date | null;
  updatedAt?: Date | null;
}

export interface GenerationRecord {
  id: string;
  ownerId: string;
  toolId: string;
  toolName: string;
  section: string;
  model: string;
  prompt: string;
  outputPreview: string;
  outputType: 'text' | 'audio' | 'canvas' | 'storyboard' | 'slides' | 'subtitles' | 'plan';
  creditsUsed: number;
  status: 'completed' | 'failed' | 'coming_soon';
  createdAt?: Date | null;
}

export interface UserNotification {
  id: string;
  ownerId: string;
  title: string;
  message: string;
  kind: 'info' | 'success' | 'warning' | 'plan';
  read: boolean;
  createdAt?: Date | null;
}

export interface VoiceConsentRecord {
  id: string;
  ownerId: string;
  voiceLabel: string;
  consentStatement: string;
  agreed: boolean;
  createdAt?: Date | null;
}

export interface StoryboardScene {
  sceneNumber: number;
  timecode: string;
  title: string;
  visualPrompt: string;
  cameraMove: string;
  narration: string;
  audioCue: string;
}

export interface PresentationSlide {
  slideNumber: number;
  title: string;
  subtitle: string;
  bullets: string[];
  visualDirection: string;
  speakerNotes: string;
}

export interface SubtitleCue {
  id: number;
  start: string;
  end: string;
  text: string;
}
