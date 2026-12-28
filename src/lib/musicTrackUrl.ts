/** Returns the HTTP-accessible WAV audio URL for any built-in Smart Music Library track. */
export function getMusicTrackUrl(trackId: string): string {
  return `/api/music/${encodeURIComponent(trackId)}.wav`;
}
