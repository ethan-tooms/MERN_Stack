import type { VideoPlayer } from 'expo-video'

/**
 * Swing video settings.
 *
 * The camera writes each clip once, already compressed by the iPhone's hardware encoder,
 * and that file is what gets uploaded. Nothing re-encodes it afterwards, so no quality
 * is lost to a second compression pass.
 *
 * HEVC (H.265) at 1080p and 4 Mbps keeps the club and ball sharp at about 5 MB for a
 * 10-second clip. The server refuses files over 15 MB and stores at most 500 MB per user
 * (backend/utils/videos.js).
 */
export const SWING_VIDEO = {
  quality: '1080p',
  /** bits per second; iOS only applies it when a codec is set (below) */
  bitrate: 4_000_000,
  codec: 'hvc1',
  maxSeconds: 10,
  maxBytes: 15 * 1024 * 1024,
  /** what the iPhone camera writes: a QuickTime (.mov) file */
  file: { name: 'swing.mov', type: 'video/quicktime' },
} as const

/** Playback speed for reviewing a swing in slow motion */
export const SLOW_MOTION = 0.25

/**
 * Sets how fast a video player plays (1 = normal, SLOW_MOTION = quarter speed).
 * The player from useVideoPlayer is a native object controlled by setting its
 * properties; doing it here keeps the React Compiler from treating it as React state.
 */
export function setPlaybackRate(player: VideoPlayer, rate: number) {
  player.playbackRate = rate
}
