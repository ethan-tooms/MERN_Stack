/** Shot logger: log each shot after walking to the ball. */
import { Ionicons } from '@expo/vector-icons'
import { Redirect, router } from 'expo-router'
import { useState } from 'react'
import { Alert, Pressable, ScrollView, StyleSheet, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import type { Club, Shot, ShotResult } from '@/api'
import { HoleMap } from '@/components/HoleMap'
import { Button, Chip, Label, T } from '@/components/ui'
import { useApp } from '@/state/app-state'
import { colors, radius, shadow } from '@/theme'

const results: ShotResult[] = ['Pure', 'Fade', 'Draw', 'Fat', 'Thin']

export default function Shots() {
  const { active, hole, user, courses, logShot, deleteShot, saveHole, pendingVideo, setPendingVideo, waitingVideos } = useApp()
  const insets = useSafeAreaInsets()
  const bag = user?.bag ?? []
  const [club, setClub] = useState<Club>(bag.includes('7i') ? '7i' : bag[0])
  const [result, setResult] = useState<ShotResult>('Fade')
  const h = active?.score[hole]
  const [putts, setPutts] = useState(h?.putts ?? 0)

  if (!active || !h) return <Redirect href="/courses" />

  const shots = h.shots
  const next = shots.length + 1
  const course = courses.find((c) => c._id === active.courseId)
  const yards = course?.holes[hole]?.yards
  // GeoJSON is [lng, lat]: where the map looks before there's a GPS fix or a pin
  const courseSpot = course ? { lat: course.location.coordinates[1], lng: course.location.coordinates[0] } : undefined

  function log() {
    // #10 api.logShot. The app state adds the phone's GPS position (where this shot finished).
    logShot({ club, result })
  }

  // #10b Remove a shot logged by mistake (asks first: its swing video goes too)
  function confirmDelete(shot: Shot) {
    Alert.alert(
      `Delete shot ${shot.shotNumber}?`,
      `${shot.club} · ${shot.result}${shot.videoUrl ? ', and its swing video' : ''}. The shots after it move up one.`,
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Delete', style: 'destructive', onPress: () => deleteShot(h!.holeNumber, shot._id) },
      ],
    )
  }

  function update() {
    // #9 api.saveHole — strokes = shots logged + putts
    saveHole(shots.length + putts, putts)
    router.back()
  }

  return (
    <View style={{ flex: 1, backgroundColor: colors.pale }}>
      <ScrollView contentContainerStyle={{ paddingBottom: insets.bottom + 24 }} bounces={false}>
        {/* Live map: you, and a pin where each earlier shot on this hole finished */}
        <HoleMap shots={shots} fallback={courseSpot} controlsTop={insets.top + 70} style={[s.map, { paddingTop: insets.top + 10 }]}>
          <View style={s.mapTop}>
            <Pressable accessibilityRole="button" accessibilityLabel="Back to scoring" onPress={() => router.back()} style={s.mapBtn}>
              <Ionicons name="chevron-back" size={26} color={colors.white} />
            </Pressable>
            <View style={s.pill}>
              <T weight="bold" style={{ color: colors.white }}>
                Hole {hole + 1} · Par {h.par}
                {yards ? ` · ${yards} yds` : ''}
              </T>
            </View>
            <View style={{ width: 48 }} />
          </View>
          <View style={s.mapHelper} pointerEvents="none">
            <T weight="bold" style={{ color: colors.white, fontSize: 12 }}>
              {shots.length ? 'Pins show where each shot finished' : 'Log this shot here, at your ball'}
            </T>
          </View>
        </HoleMap>

        <View style={s.sheet}>
          <View style={s.handle} />
          <View style={s.heading}>
            <View style={{ flex: 1 }}>
              <T weight="heading" style={{ fontSize: 22 }}>
                Shot {next} · Log at your ball
              </T>
              <T style={{ color: '#526159', fontSize: 14, marginTop: 2 }}>
                Reached your ball? Pick the club and result for shot {next}.
              </T>
            </View>
            <View style={s.count}>
              <T weight="bold" style={{ color: colors.green, fontSize: 13 }}>
                {shots.length} logged
              </T>
            </View>
          </View>

          <Label style={{ marginTop: 14 }}>CLUB</Label>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 12 }}>
            {bag.map((c) => (
              <Chip key={c} label={c} active={club === c} onPress={() => setClub(c)} />
            ))}
          </ScrollView>

          <Label>RESULT</Label>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', rowGap: 6 }}>
            {results.map((r) => (
              <Chip key={r} label={r} active={result === r} onPress={() => setResult(r)} />
            ))}
          </View>

          <View style={s.putts}>
            <View style={{ flex: 1 }}>
              <T weight="bold" style={{ color: '#596761', fontSize: 12, letterSpacing: 1 }}>
                PUTTS
              </T>
              <T style={{ color: colors.faint, fontSize: 11, marginTop: 2 }}>Included in the recorded stroke total</T>
            </View>
            <Pressable accessibilityRole="button" accessibilityLabel="One less putt" onPress={() => setPutts(Math.max(0, putts - 1))} style={s.step}>
              <T weight="bold" style={{ fontSize: 20, color: colors.green }}>−</T>
            </Pressable>
            <T weight="heading" style={{ width: 34, textAlign: 'center', fontSize: 20 }}>
              {putts}
            </T>
            <Pressable accessibilityRole="button" accessibilityLabel="One more putt" onPress={() => setPutts(Math.min(9, putts + 1))} style={s.step}>
              <T weight="bold" style={{ fontSize: 20, color: colors.green }}>+</T>
            </Pressable>
          </View>

          <View style={{ flexDirection: 'row', gap: 9, marginTop: 12 }}>
            <Button title={`Log shot ${next}`} icon="locate-outline" onPress={log} style={{ flex: 1 }} />
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={pendingVideo ? 'Retake swing video' : 'Record swing video'}
              onPress={() => router.push('/record')}
              style={[s.video, pendingVideo && { backgroundColor: colors.green }]}>
              <Ionicons name={pendingVideo ? 'videocam' : 'videocam-outline'} size={24} color={pendingVideo ? colors.white : colors.green} />
            </Pressable>
          </View>

          {pendingVideo && (
            <View style={s.pending}>
              <Ionicons name="checkmark-circle" size={20} color={colors.green} />
              <T style={{ flex: 1, color: '#33423a' }}>Swing video ready · it saves with shot {next}.</T>
              <Pressable accessibilityRole="button" onPress={() => setPendingVideo(null)} hitSlop={8}>
                <T weight="bold" style={{ color: colors.green }}>
                  Remove
                </T>
              </Pressable>
            </View>
          )}

          <View style={s.list}>
            {shots.length ? (
              shots.map((shot) => {
                // A video still on the phone (waiting to upload) plays from there
                const waiting = waitingVideos[shot._id]
                const video = waiting ?? shot.videoUrl
                const saving = shot._id.startsWith('temp-')
                return (
                  <View key={shot._id} style={s.shotRow}>
                    <View style={s.index}>
                      <T weight="bold" style={{ color: colors.green }}>
                        {shot.shotNumber}
                      </T>
                    </View>
                    <View style={{ flex: 1 }}>
                      <T weight="bold" style={{ fontSize: 16 }}>
                        {shot.club}
                      </T>
                      <T style={{ color: '#606c66' }}>
                        {shot.result}
                        {waiting ? ' · video waiting to upload' : ''}
                      </T>
                    </View>
                    {video ? (
                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel={`Watch swing video for shot ${shot.shotNumber}`}
                        onPress={() =>
                          router.push({ pathname: '/video', params: { url: video, title: `Shot ${shot.shotNumber} · ${shot.club}` } })
                        }
                        hitSlop={8}
                        style={[s.watch, waiting && { backgroundColor: '#8a6d1f' }]}>
                        <Ionicons name={waiting ? 'cloud-upload-outline' : 'play'} size={14} color={colors.white} />
                        <T weight="bold" style={{ color: colors.white, fontSize: 12 }}>
                          Swing
                        </T>
                      </Pressable>
                    ) : (
                      <T weight="bold" style={{ color: saving ? colors.faint : colors.green, fontSize: 12 }}>
                        {saving ? 'Saving…' : 'Saved'}
                      </T>
                    )}
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={`Delete shot ${shot.shotNumber}`}
                      disabled={saving}
                      onPress={() => confirmDelete(shot)}
                      hitSlop={8}
                      style={[s.remove, saving && { opacity: 0.3 }]}>
                      <Ionicons name="trash-outline" size={18} color="#b3261e" />
                    </Pressable>
                  </View>
                )
              })
            ) : (
              <T style={{ textAlign: 'center', color: '#6b7771', paddingVertical: 18 }}>No shots logged for this hole yet.</T>
            )}
          </View>

          <Button
            title={`Update scorecard · ${shots.length ? shots.length + putts : '–'} ${shots.length + putts === 1 ? 'stroke' : 'strokes'} →`}
            disabled={!shots.length}
            onPress={update}
            style={{ marginTop: 14 }}
          />
        </View>
      </ScrollView>
    </View>
  )
}

const s = StyleSheet.create({
  map: { height: 360, overflow: 'hidden', backgroundColor: colors.rough },
  mapTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 18 },
  mapBtn: { width: 48, height: 48, borderRadius: 15, backgroundColor: '#102d20dc', alignItems: 'center', justifyContent: 'center' },
  pill: { paddingVertical: 9, paddingHorizontal: 15, borderRadius: 16, backgroundColor: '#102d20e8' },
  mapHelper: { position: 'absolute', bottom: 34, alignSelf: 'center', paddingVertical: 8, paddingHorizontal: 13, borderRadius: 13, backgroundColor: '#102d20dc' },
  sheet: { marginTop: -16, padding: 18, paddingTop: 10, borderTopLeftRadius: radius.xl, borderTopRightRadius: radius.xl, backgroundColor: colors.pale },
  handle: { alignSelf: 'center', width: 44, height: 5, borderRadius: 3, backgroundColor: '#c8d1cb', marginBottom: 12 },
  heading: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  count: { paddingVertical: 8, paddingHorizontal: 12, borderRadius: 18, backgroundColor: colors.chip },
  putts: { minHeight: 62, flexDirection: 'row', alignItems: 'center', marginTop: 12, paddingLeft: 14, paddingRight: 12, borderWidth: 1, borderColor: colors.line, borderRadius: 16, backgroundColor: colors.white },
  pending: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 10, padding: 12, borderRadius: 14, backgroundColor: colors.chip },
  watch: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingVertical: 6, paddingHorizontal: 10, borderRadius: 12, backgroundColor: colors.green },
  step: { width: 38, height: 38, borderRadius: 11, backgroundColor: '#edf1ed', alignItems: 'center', justifyContent: 'center' },
  video: { width: 58, minHeight: 56, borderRadius: 16, borderWidth: 1, borderColor: colors.green, backgroundColor: colors.white, alignItems: 'center', justifyContent: 'center' },
  list: { marginTop: 16, borderRadius: 20, backgroundColor: colors.white, paddingHorizontal: 15, ...shadow },
  shotRow: { minHeight: 62, flexDirection: 'row', alignItems: 'center', gap: 10, borderBottomWidth: 1, borderBottomColor: '#e4e8e4' },
  remove: { width: 34, height: 34, borderRadius: 10, backgroundColor: '#fbeceb', alignItems: 'center', justifyContent: 'center' },
  index: { width: 28, height: 28, borderRadius: 14, backgroundColor: '#e8f1ea', alignItems: 'center', justifyContent: 'center' },
})
