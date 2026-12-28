export interface BrowserCapabilityReport {
  webgl2: boolean;
  isSoftwareGl: boolean;
  webgpu: boolean;
  mediaRecorder: boolean;
  videoMp4: boolean;
  videoWebmVp9: boolean;
  videoWebmVp8: boolean;
  videoMov: boolean;
  audioOfflineRender: boolean;
  maxCanvasSide: number;
  supports8kCanvas: boolean;
  supports4kCanvas: boolean;
  deviceMemoryGb: number | null;
}

export function detectSoftwareWebGL(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

export function probeBrowserCapabilities(): BrowserCapabilityReport {
  const hasWindow = typeof window !== 'undefined';
  if (!hasWindow) {
    return {
      webgl2: false,
      isSoftwareGl: true,
      webgpu: false,
      mediaRecorder: false,
      videoMp4: false,
      videoWebmVp9: false,
      videoWebmVp8: false,
      videoMov: false,
      audioOfflineRender: false,
      maxCanvasSide: 4096,
      supports8kCanvas: false,
      supports4kCanvas: true,
      deviceMemoryGb: null,
    };
  }

  let webgl2 = false;
  let maxTexture = 4096;
  try {
    const c = document.createElement('canvas');
    const gl = c.getContext('webgl2');
    if (gl) {
      webgl2 = true;
      const tex = Number(gl.getParameter(gl.MAX_TEXTURE_SIZE));
      if (Number.isFinite(tex) && tex > 0) maxTexture = tex;
      gl.getExtension('WEBGL_lose_context')?.loseContext();
    }
  } catch {
    webgl2 = false;
  }

  const isSoftwareGl = detectSoftwareWebGL();
  const webgpu = typeof navigator !== 'undefined' && 'gpu' in navigator;

  const hasMR = typeof MediaRecorder !== 'undefined';
  const checkMime = (mime: string) => {
    try {
      return hasMR && MediaRecorder.isTypeSupported(mime);
    } catch {
      return false;
    }
  };

  const videoMp4 =
    checkMime('video/mp4;codecs=avc1.42E01E,mp4a.40.2') ||
    checkMime('video/mp4;codecs=avc1') ||
    checkMime('video/mp4');
  const videoWebmVp9 = checkMime('video/webm;codecs=vp9,opus') || checkMime('video/webm;codecs=vp9');
  const videoWebmVp8 = checkMime('video/webm;codecs=vp8,opus') || checkMime('video/webm');
  const videoMov = checkMime('video/quicktime');

  const audioOfflineRender =
    typeof OfflineAudioContext !== 'undefined' ||
    typeof (window as unknown as { webkitOfflineAudioContext?: unknown }).webkitOfflineAudioContext !== 'undefined';

  const navMem = (navigator as unknown as { deviceMemory?: number }).deviceMemory;
  const deviceMemoryGb = typeof navMem === 'number' ? navMem : null;
  const supports8kCanvas = maxTexture >= 8192 && (deviceMemoryGb === null || deviceMemoryGb >= 4);
  const supports4kCanvas = maxTexture >= 4096;

  return {
    webgl2,
    isSoftwareGl,
    webgpu,
    mediaRecorder: hasMR,
    videoMp4,
    videoWebmVp9,
    videoWebmVp8,
    videoMov,
    audioOfflineRender,
    maxCanvasSide: maxTexture,
    supports8kCanvas,
    supports4kCanvas,
    deviceMemoryGb,
  };
}

export function triggerBlobDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);
}
