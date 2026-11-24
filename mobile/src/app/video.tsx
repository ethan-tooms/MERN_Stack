/**
 * Watch a shot's swing video, on a loop, with a slow-motion toggle.
 * Opened with router.push({ pathname: '/video', params: { url, title } }).
 */
import { Ionicons } from '@expo/vector-icons'
import { router, useLocalSearchParams } from 'expo-router'
import { useVideoPlayer, VideoView } from 'expo-video'
import { useState } from 'react'
import { Pressable, StyleSheet, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import { fileUrl } from '@/api'
import { T } from '@/components/ui'
import { setPlaybackRate, SLOW_MOTION } from '@/lib/video'
import { colors } from '@/theme'

export default function Video() {
  const { url, title } = useLocalSearchParams<{ url: string; title?: string }>()
  const insets = useSafeAreaInsets()
  const [slow, setSlow] = useState(false)
  const player = useVideoPlayer(fileUrl(url), (p) => {
    p.loop = true
    p.play()
  })

  function toggleSlow() {
    setPlaybackRate(player, slow ? 1 : SLOW_MOTION)
    setSlow(!slow)
  }

  return (
    <View style={s.screen}>
      <VideoView player={player} style={StyleSheet.absoluteFill} contentFit="contain" nativeControls />
      <View style={[s.top, { paddingTop: insets.top + 10 }]}>
        <Pressable accessibilityRole="button" accessibilityLabel="Close" onPress={() => router.back()} style={s.btn}>
          <Ionicons name="close" size={26} color={colors.white} />
        </Pressable>
        {!!title && (
          <T weight="bold" numberOfLines={1} style={s.title}>
            {title}
          </T>
        )}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={slow ? 'Normal speed' : 'Slow motion'}
          onPress={toggleSlow}
          style={[s.btn, slow && { backgroundColor: colors.green }]}>
          <Ionicons name="speedometer-outline" size={22} color={colors.white} />
        </Pressable>
      </View>
    </View>
  )
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#000' },
  top: { position: 'absolute', left: 0, right: 0, flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 18 },
  btn: { width: 46, height: 46, borderRadius: 23, backgroundColor: '#0009', alignItems: 'center', justifyContent: 'center' },
  title: { flex: 1, color: colors.white, textAlign: 'center' },
})
