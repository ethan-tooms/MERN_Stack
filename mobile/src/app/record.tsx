/**
 * Record a swing video for the next shot (opened from the shot logger).
 *
 * The camera records straight to the final file: HEVC 1080p at about 4 Mbps, at most
 * 10 s (src/lib/video.ts). There's no second compression pass, so nothing is lost to
 * re-encoding. "Use video" keeps it as the pending video; it uploads with the next
 * logged shot (#10, then #15).
 *
 * A countdown (off, 5, 10 or 20 s) gives the golfer time to walk to the ball and set up after
 * propping the phone; the flip button switches between the back and front (selfie) cameras.
 */
import { Ionicons } from '@expo/vector-icons'
import { CameraView, type CameraType, useCameraPermissions, useMicrophonePermissions } from 'expo-camera'
import { router } from 'expo-router'
import { useVideoPlayer, VideoView } from 'expo-video'
import { useEffect, useRef, useState } from 'react'
import { Linking, Pressable, StyleSheet, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import { Button, T } from '@/components/ui'
import { keepClip } from '@/lib/uploads'
import { setPlaybackRate, SLOW_MOTION, SWING_VIDEO } from '@/lib/video'
import { useApp } from '@/state/app-state'
import { colors } from '@/theme'

/** Countdown choices before recording starts, in seconds (0 = start at once) */
const COUNTDOWNS = [0, 5, 10, 20] as const

export default function Record() {
  const { setPendingVideo, notify } = useApp()
  const insets = useSafeAreaInsets()
  const camera = useRef<CameraView>(null)
  const [cameraPerm, requestCamera] = useCameraPermissions()
  const [micPerm, requestMic] = useMicrophonePermissions()
  const [ready, setReady] = useState(false)
  const [unavailable, setUnavailable] = useState('')
  const [recording, setRecording] = useState(false)
  const [seconds, setSeconds] = useState(0)
  const [clip, setClip] = useState<string | null>(null)
  const [facing, setFacing] = useState<CameraType>('back')
  const [delay, setDelay] = useState<(typeof COUNTDOWNS)[number]>(0)
  /** Seconds left before recording starts, or null when not counting down */
  const [countdown, setCountdown] = useState<number | null>(null)
  const [saving, setSaving] = useState(false)
  // Shown on this screen: the app's notice bar sits behind full-screen modals
  const [problem, setProblem] = useState('')
  const allowed = !!cameraPerm?.granted && !!micPerm?.granted

  // A camera that can't start (no camera, or it's in use) doesn't always report an error,
  // so if it isn't ready after a few seconds, say so instead of waiting forever.
  useEffect(() => {
    if (!allowed || ready) return
    const timer = setTimeout(() => setUnavailable("The camera couldn't start on this device."), 5000)
    return () => clearTimeout(timer)
  }, [allowed, ready])

  // Count down once a second, then start recording
  useEffect(() => {
    if (countdown == null) return
    const timer = setTimeout(() => {
      if (countdown > 1) return setCountdown(countdown - 1)
      setCountdown(null)
      start()
    }, 1000)
    return () => clearTimeout(timer)
    // start() is re-created each render; only the countdown value should restart this
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [countdown])

  const close = () => router.back()
  const busy = recording || countdown != null

  // Permissions: ask once; if refused, send the user to Settings.
  if (!cameraPerm || !micPerm) return <View style={s.screen} />
  if (!cameraPerm.granted || !micPerm.granted) {
    const canAsk = cameraPerm.canAskAgain && micPerm.canAskAgain
    return (
      <View style={[s.screen, s.center, { paddingTop: insets.top }]}>
        <CloseButton onPress={close} top={insets.top} />
        <Ionicons name="videocam-outline" size={44} color={colors.white} />
        <T weight="heading" style={s.title}>
          Record your swing
        </T>
        <T style={s.body}>PinPoint needs the camera and microphone to record a short video of your swing.</T>
        <Button
          title={canAsk ? 'Allow camera and microphone' : 'Open Settings'}
          onPress={async () => {
            if (!canAsk) return Linking.openSettings()
            if (!cameraPerm.granted) await requestCamera()
            if (!micPerm.granted) await requestMic()
          }}
          style={{ alignSelf: 'stretch', marginTop: 20 }}
        />
      </View>
    )
  }

  if (clip) {
    return (
      <Review
        uri={clip}
        onRetake={() => {
          setClip(null)
          setSeconds(0)
        }}
        saving={saving}
        onUse={async () => {
          // Out of the camera's cache, which iOS can empty, until it has uploaded
          setSaving(true)
          setPendingVideo(await keepClip(clip))
          notify('Swing video ready · it saves with your next logged shot')
          close()
        }}
        onClose={close}
      />
    )
  }

  async function start() {
    if (!camera.current || recording) return
    setRecording(true)
    setSeconds(0)
    setProblem('')
    try {
      // Resolves when stopped, or at the 10 s / 15 MB limit
      const result = await camera.current.recordAsync({
        codec: SWING_VIDEO.codec,
        maxDuration: SWING_VIDEO.maxSeconds,
        maxFileSize: SWING_VIDEO.maxBytes,
        progressUpdateInterval: 0.25,
      })
      if (result?.uri) setClip(result.uri)
      else setProblem("The video couldn't be recorded. Please try again.")
    } catch {
      setProblem("The video couldn't be recorded. Please try again.")
    } finally {
      setRecording(false)
    }
  }

  return (
    <View style={s.screen}>
      {unavailable ? (
        <View style={[StyleSheet.absoluteFill, s.center]}>
          <T style={s.body}>{unavailable}</T>
        </View>
      ) : (
        <CameraView
          ref={camera}
          style={StyleSheet.absoluteFill}
          mode="video"
          facing={facing}
          videoQuality={SWING_VIDEO.quality}
          videoBitrate={SWING_VIDEO.bitrate}
          videoStabilizationMode="auto"
          onCameraReady={() => setReady(true)}
          onMountError={() => setUnavailable("The camera isn't available on this device.")}
          onRecordingProgress={(p) => setSeconds(p.duration)}
        />
      )}

      <CloseButton onPress={close} top={insets.top} disabled={recording} />

      <Pressable
        accessibilityRole="button"
        accessibilityLabel={facing === 'back' ? 'Switch to the front camera' : 'Switch to the back camera'}
        onPress={() => setFacing(facing === 'back' ? 'front' : 'back')}
        disabled={busy || !!unavailable}
        style={[s.close, s.flip, { top: insets.top + 10 }, (busy || !!unavailable) && { opacity: 0.4 }]}>
        <Ionicons name="camera-reverse-outline" size={26} color={colors.white} />
      </Pressable>

      {countdown != null && (
        <View style={[StyleSheet.absoluteFill, s.center]} pointerEvents="none">
          <T weight="heading" style={s.countdown}>
            {countdown}
          </T>
          <T weight="bold" style={[s.body, { marginTop: 0 }]}>
            Get set · recording starts soon
          </T>
        </View>
      )}

      <View style={[s.timer, { top: insets.top + 14 }]}>
        <View style={[s.dot, recording && { backgroundColor: '#e5483b' }]} />
        <T weight="bold" style={{ color: colors.white }}>
          {`0:${String(Math.floor(seconds)).padStart(2, '0')} / 0:${SWING_VIDEO.maxSeconds}`}
        </T>
      </View>

      <View style={[s.bottom, { paddingBottom: insets.bottom + 24 }]}>
        {!!problem && (
          <View style={s.problem}>
            <T weight="bold" style={{ color: colors.white, textAlign: 'center' }}>
              {problem}
            </T>
          </View>
        )}
        {!busy && (
          <View style={s.delays} accessibilityRole="radiogroup" accessibilityLabel="Countdown before recording">
            <Ionicons name="timer-outline" size={18} color={colors.white} style={{ marginHorizontal: 6 }} />
            {COUNTDOWNS.map((d) => (
              <Pressable
                key={d}
                accessibilityRole="radio"
                accessibilityState={{ selected: delay === d }}
                accessibilityLabel={d ? `${d} second countdown` : 'No countdown'}
                onPress={() => setDelay(d)}
                style={[s.delay, delay === d && s.delayOn]}>
                <T weight="bold" style={{ color: delay === d ? '#000' : colors.white, fontSize: 13 }}>
                  {d ? `${d}s` : 'Off'}
                </T>
              </Pressable>
            ))}
          </View>
        )}
        <T style={[s.body, { marginBottom: 18 }]}>
          {recording
            ? 'Recording · stops by itself at 10 seconds'
            : countdown != null
              ? 'Tap to cancel the countdown'
              : delay
                ? `Tap, then you have ${delay} seconds to set up`
                : 'Frame your whole swing, then tap to record'}
        </T>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={recording ? 'Stop recording' : countdown != null ? 'Cancel countdown' : 'Start recording'}
          disabled={!ready || !!unavailable}
          onPress={() =>
            recording
              ? camera.current?.stopRecording()
              : countdown != null
                ? setCountdown(null)
                : delay
                  ? setCountdown(delay)
                  : start()
          }
          style={[s.shutter, (!ready || !!unavailable) && { opacity: 0.4 }]}>
          <View style={recording || countdown != null ? s.stopSquare : s.recordDot} />
        </Pressable>
      </View>
    </View>
  )
}

/** Plays the recorded clip on a loop, with a slow-motion toggle, before keeping it. */
function Review({
  uri,
  saving,
  onRetake,
  onUse,
  onClose,
}: {
  uri: string
  saving: boolean
  onRetake: () => void
  onUse: () => void
  onClose: () => void
}) {
  const insets = useSafeAreaInsets()
  const [slow, setSlow] = useState(false)
  const player = useVideoPlayer(uri, (p) => {
    p.loop = true
    p.muted = true
    p.play()
  })

  function toggleSlow() {
    setPlaybackRate(player, slow ? 1 : SLOW_MOTION)
    setSlow(!slow)
  }

  return (
    <View style={s.screen}>
      <VideoView player={player} style={StyleSheet.absoluteFill} contentFit="contain" nativeControls={false} />
      <CloseButton onPress={onClose} top={insets.top} />
      <Pressable accessibilityRole="button" onPress={toggleSlow} style={[s.timer, { top: insets.top + 14 }]}>
        <Ionicons name={slow ? 'speedometer' : 'speedometer-outline'} size={18} color={colors.white} />
        <T weight="bold" style={{ color: colors.white }}>
          {slow ? 'Slow motion · tap for normal' : 'Tap for slow motion'}
        </T>
      </Pressable>
      <View style={[s.bottom, { flexDirection: 'row', gap: 10, paddingBottom: insets.bottom + 24 }]}>
        <Button title="Retake" variant="secondary" onPress={onRetake} style={{ flex: 1 }} />
        <Button title="Use video" icon="checkmark" onPress={onUse} disabled={saving} style={{ flex: 1.4 }} />
      </View>
    </View>
  )
}

function CloseButton({ onPress, top, disabled }: { onPress: () => void; top: number; disabled?: boolean }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Close"
      onPress={onPress}
      disabled={disabled}
      style={[s.close, { top: top + 10 }, disabled && { opacity: 0.4 }]}>
      <Ionicons name="close" size={26} color={colors.white} />
    </Pressable>
  )
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#000' },
  center: { alignItems: 'center', justifyContent: 'center', padding: 28 },
  title: { color: colors.white, fontSize: 24, marginTop: 14, textAlign: 'center' },
  body: { color: '#e4ebe6', fontSize: 15, marginTop: 8, textAlign: 'center' },
  close: { position: 'absolute', left: 18, width: 46, height: 46, borderRadius: 23, backgroundColor: '#0009', alignItems: 'center', justifyContent: 'center' },
  timer: { position: 'absolute', alignSelf: 'center', flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 9, paddingHorizontal: 14, borderRadius: 18, backgroundColor: '#0009' },
  flip: { left: undefined, right: 18 },
  countdown: { color: colors.white, fontSize: 120, lineHeight: 132, textShadowColor: '#000a', textShadowRadius: 12 },
  delays: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 12, padding: 5, borderRadius: 20, backgroundColor: '#0009' },
  delay: { minWidth: 46, paddingVertical: 7, paddingHorizontal: 10, borderRadius: 15, alignItems: 'center' },
  delayOn: { backgroundColor: colors.white },
  problem: { alignSelf: 'stretch', marginBottom: 6, padding: 12, borderRadius: 14, backgroundColor: '#b3261ecc' },
  dot: { width: 10, height: 10, borderRadius: 5, backgroundColor: '#ffffff88' },
  bottom: { position: 'absolute', left: 18, right: 18, bottom: 0, alignItems: 'center' },
  shutter: { width: 80, height: 80, borderRadius: 40, borderWidth: 5, borderColor: colors.white, alignItems: 'center', justifyContent: 'center' },
  recordDot: { width: 58, height: 58, borderRadius: 29, backgroundColor: '#e5483b' },
  stopSquare: { width: 30, height: 30, borderRadius: 7, backgroundColor: '#e5483b' },
})
