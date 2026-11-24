/**
 * Record a swing video for the next shot (opened from the shot logger).
 *
 * The camera records straight to the final file: HEVC 1080p at about 4 Mbps, at most
 * 10 s (src/lib/video.ts). There's no second compression pass, so nothing is lost to
 * re-encoding. "Use video" keeps it as the pending video; it uploads with the next
 * logged shot (#10, then #15).
 */
import { Ionicons } from '@expo/vector-icons'
import { CameraView, useCameraPermissions, useMicrophonePermissions } from 'expo-camera'
import { router } from 'expo-router'
import { useVideoPlayer, VideoView } from 'expo-video'
import { useEffect, useRef, useState } from 'react'
import { Linking, Pressable, StyleSheet, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import { Button, T } from '@/components/ui'
import { setPlaybackRate, SLOW_MOTION, SWING_VIDEO } from '@/lib/video'
import { useApp } from '@/state/app-state'
import { colors } from '@/theme'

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

  const close = () => router.back()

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
        onUse={() => {
          setPendingVideo(clip)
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
          facing="back"
          videoQuality={SWING_VIDEO.quality}
          videoBitrate={SWING_VIDEO.bitrate}
          videoStabilizationMode="auto"
          onCameraReady={() => setReady(true)}
          onMountError={() => setUnavailable("The camera isn't available on this device.")}
          onRecordingProgress={(p) => setSeconds(p.duration)}
        />
      )}

      <CloseButton onPress={close} top={insets.top} disabled={recording} />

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
        <T style={[s.body, { marginBottom: 18 }]}>
          {recording ? 'Recording · stops by itself at 10 seconds' : 'Frame your whole swing, then tap to record'}
        </T>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={recording ? 'Stop recording' : 'Start recording'}
          disabled={!ready || !!unavailable}
          onPress={() => (recording ? camera.current?.stopRecording() : start())}
          style={[s.shutter, (!ready || !!unavailable) && { opacity: 0.4 }]}>
          <View style={recording ? s.stopSquare : s.recordDot} />
        </Pressable>
      </View>
    </View>
  )
}

/** Plays the recorded clip on a loop, with a slow-motion toggle, before keeping it. */
function Review({ uri, onRetake, onUse, onClose }: { uri: string; onRetake: () => void; onUse: () => void; onClose: () => void }) {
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
        <Button title="Use video" icon="checkmark" onPress={onUse} style={{ flex: 1.4 }} />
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
  problem: { alignSelf: 'stretch', marginBottom: 6, padding: 12, borderRadius: 14, backgroundColor: '#b3261ecc' },
  dot: { width: 10, height: 10, borderRadius: 5, backgroundColor: '#ffffff88' },
  bottom: { position: 'absolute', left: 18, right: 18, bottom: 0, alignItems: 'center' },
  shutter: { width: 80, height: 80, borderRadius: 40, borderWidth: 5, borderColor: colors.white, alignItems: 'center', justifyContent: 'center' },
  recordDot: { width: 58, height: 58, borderRadius: 29, backgroundColor: '#e5483b' },
  stopSquare: { width: 30, height: 30, borderRadius: 7, backgroundColor: '#e5483b' },
})
