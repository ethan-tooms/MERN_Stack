/** Live Scoring: one hole at a time. */
import { Ionicons } from '@expo/vector-icons'
import { Redirect, router } from 'expo-router'
import { useEffect, useState } from 'react'
import { Pressable, StyleSheet, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import { HoleMap } from '@/components/HoleMap'
import { Button, confirm, ScoreTable, Sheet, T } from '@/components/ui'
import { elapsed, holeResult, relText } from '@/lib/golf'
import { useApp } from '@/state/app-state'
import { colors, shadow } from '@/theme'

export default function Scoring() {
  const { active, hole, setHole, finishRound, discardRound, courses } = useApp()
  const insets = useSafeAreaInsets()
  const [menu, setMenu] = useState(false)
  const [card, setCard] = useState(false)
  // The strip shows the nine with the current hole, unless the user flipped it with ⇄.
  const [flipped, setFlipped] = useState<{ hole: number; nine: number } | null>(null)
  const nine = flipped?.hole === hole ? flipped.nine : hole < 9 ? 0 : 1
  const setNine = (n: number) => setFlipped({ hole, nine: n })
  const [now, setNow] = useState(() => Date.now())

  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 30000)
    return () => clearInterval(t)
  }, [])

  if (!active) return <Redirect href="/courses" />

  const h = active.score[hole]
  const last = active.score.length - 1
  const course = courses.find((c) => c._id === active.courseId)
  const yards = course?.holes[hole]?.yards
  // GeoJSON is [lng, lat]: where the map looks before there's a GPS fix or a pin
  const courseSpot = course ? { lat: course.location.coordinates[1], lng: course.location.coordinates[0] } : undefined
  const played = active.score.filter((x) => x.strokes != null)
  const rel = played.reduce((t, x) => t + (x.strokes ?? 0) - x.par, 0)
  const shotsHere = h.shots.length
  const nines = Math.ceil(active.score.length / 9)

  function back() {
    if (hole > 0) return setHole(hole - 1)
    confirm('Leave this round?', "Scores for this round won't be kept.", 'Leave', async () => {
      if (await discardRound()) router.replace('/courses')
    }, true)
  }

  async function end() {
    // Finish round / End round → #11 (or #12 when nothing is scored).
    // If the server can't be reached, stay here: the notice says why and the round is kept.
    if (await finishRound()) router.replace('/courses')
  }

  return (
    <View style={{ flex: 1, backgroundColor: colors.pale, paddingBottom: insets.bottom + 14 }}>
      <View style={[s.hero, { paddingTop: insets.top + 12 }]}>
        <View style={s.top}>
          <Pressable accessibilityRole="button" accessibilityLabel="Go back" onPress={back} style={s.topBtn}>
            <Ionicons name="chevron-back" size={24} color={colors.white} />
          </Pressable>
          <View style={{ flex: 1, alignItems: 'center' }}>
            <T weight="medium" numberOfLines={1} style={{ color: '#d6e5da', fontSize: 14 }}>
              {active.courseName}
            </T>
            <T weight="bold" style={{ color: colors.white, fontSize: 16 }}>
              Round in progress · {elapsed(active.startedAt, now)}
            </T>
          </View>
          <Pressable accessibilityRole="button" accessibilityLabel="Round options" onPress={() => setMenu(true)} style={s.topBtn}>
            <Ionicons name="ellipsis-horizontal" size={24} color={colors.white} />
          </Pressable>
        </View>

        <View style={s.holeRow}>
          <View>
            <T weight="bold" style={{ color: '#d6e5da', fontSize: 13 }}>
              HOLE
            </T>
            <T weight="heading" style={{ color: colors.white, fontSize: 64, lineHeight: 70 }}>
              {hole + 1}
            </T>
          </View>
          <View style={{ flexDirection: 'row', gap: 22 }}>
            <Stat label="PAR" value={`${h.par}${h.parEstimated ? '?' : ''}`} />
            {!!yards && <Stat label="YDS" value={String(yards)} />}
          </View>
        </View>

        <View style={s.summary}>
          <Mini label="RECORDED STROKES" value={h.strokes ?? (shotsHere ? '…' : '–')} />
          <View style={s.divider} />
          <Mini label="PUTTS" value={h.strokes != null ? (h.putts ?? 0) : '–'} />
          <View style={s.divider} />
          <T style={{ color: '#d6e5da', flex: 1, fontSize: 12 }}>
            {shotsHere ? `${shotsHere} shot${shotsHere === 1 ? '' : 's'} logged` : 'Tap Log shot to record a shot'}
          </T>
        </View>
      </View>

      <View style={s.strip}>
        <View style={s.stripHead}>
          <Pressable accessibilityRole="button" disabled={nines < 2} onPress={() => setNine(nine ? 0 : 1)} hitSlop={8}>
            <T weight="bold" style={{ color: '#5c6962', fontSize: 12, letterSpacing: 1 }}>
              {nine ? 'BACK 9' : 'FRONT 9'} {nines > 1 ? '⇄' : ''}
            </T>
          </Pressable>
          <T weight="bold" style={{ color: colors.green, fontSize: 13 }}>
            {relText(rel)} thru {played.length}
          </T>
        </View>
        <View style={{ flexDirection: 'row' }}>
          {active.score.slice(nine * 9, nine * 9 + 9).map((x, n) => {
            const i = nine * 9 + n
            const r = holeResult(x)
            const on = i === hole
            return (
              <Pressable key={i} onPress={() => setHole(i)} style={s.slot} accessibilityRole="button" accessibilityLabel={`Hole ${i + 1}`}>
                <T style={{ fontSize: 12, color: colors.muted }}>{i + 1}</T>
                <View
                  style={[
                    s.slotScore,
                    r === 'birdie' && { borderRadius: 16, borderWidth: 1.5, borderColor: colors.green },
                    (r === 'bogey' || r === 'double') && { borderWidth: 1.5, borderColor: colors.amber, borderRadius: 4 },
                    on && { backgroundColor: colors.green, borderColor: colors.green },
                  ]}>
                  <T weight="bold" style={{ color: on ? colors.white : colors.text }}>
                    {x.strokes ?? '–'}
                  </T>
                </View>
              </Pressable>
            )
          })}
        </View>
      </View>

      {/* Live map: you, and a pin where each shot on this hole finished */}
      <HoleMap shots={h.shots} fallback={courseSpot} style={s.preview}>
        <View style={s.previewLabel} pointerEvents="none">
          <T weight="bold" style={{ color: colors.white, fontSize: 12 }}>
            Hole {hole + 1} · Par {h.par}
            {yards ? ` · ${yards} yds` : ''}
          </T>
          <T style={{ color: '#cedcd3', fontSize: 12 }}>
            {h.shots.some((x) => x.location) ? 'Pins show where each shot finished' : 'Log shots at your ball to pin them'}
          </T>
        </View>
      </HoleMap>

      <View style={s.actions}>
        <Button
          title={shotsHere ? `${shotsHere} shot${shotsHere === 1 ? '' : 's'} logged` : 'Log shot'}
          icon="videocam-outline"
          variant="secondary"
          onPress={() => router.push('/shots')}
          style={{ flex: 1 }}
        />
        <Button
          title={hole === last ? 'Finish round' : `Next · Hole ${hole + 2} →`}
          onPress={() => (hole === last ? end() : setHole(hole + 1))}
          style={{ flex: 1.25 }}
        />
      </View>

      <Sheet visible={menu} title="Round options" onClose={() => setMenu(false)}>
        <MenuItem
          label="View full scorecard"
          onPress={() => {
            setMenu(false)
            setCard(true)
          }}
        />
        <MenuItem
          label="End round"
          onPress={() =>
            confirm(
              'End round?',
              played.length
                ? `Save it with ${played.length} of ${active.score.length} holes scored.`
                : 'No holes are scored yet, so nothing will be saved.',
              'End round',
              () => {
                setMenu(false)
                end()
              },
            )
          }
        />
        <MenuItem
          label="Discard round"
          danger
          onPress={() =>
            confirm('Discard this round?', 'All scores and shots will be deleted.', 'Discard', async () => {
              setMenu(false)
              if (await discardRound()) router.replace('/courses')
            }, true)
          }
        />
      </Sheet>

      <Sheet visible={card} title="Scorecard" onClose={() => setCard(false)}>
        <ScoreTable
          score={active.score}
          current={hole}
          onPick={(i) => {
            setHole(i)
            setCard(false)
          }}
        />
        <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 12, marginTop: 14 }}>
          <T weight="bold" style={{ color: colors.muted }}>
            Total
          </T>
          <T weight="heading" style={{ fontSize: 26 }}>
            {played.length ? played.reduce((t, x) => t + (x.strokes ?? 0), 0) : '–'}
          </T>
          <T weight="bold" style={{ color: colors.muted }}>
            {played.length ? `${relText(rel)} thru ${played.length}` : 'No holes scored'}
          </T>
        </View>
      </Sheet>
    </View>
  )
}

const Stat = ({ label, value }: { label: string; value: string }) => (
  <View style={{ alignItems: 'center' }}>
    <T weight="bold" style={{ color: '#d6e5da', fontSize: 13 }}>
      {label}
    </T>
    <T weight="heading" style={{ color: colors.white, fontSize: 26 }}>
      {value}
    </T>
  </View>
)

const Mini = ({ label, value }: { label: string; value: string | number }) => (
  <View style={{ width: 74 }}>
    <T weight="bold" style={{ color: '#d6e5da', fontSize: 9, letterSpacing: 0.5 }}>
      {label}
    </T>
    <T weight="heading" style={{ color: colors.white, fontSize: 22 }}>
      {value}
    </T>
  </View>
)

function MenuItem({ label, onPress, danger }: { label: string; onPress: () => void; danger?: boolean }) {
  return (
    <Pressable onPress={onPress} style={s.menuItem} accessibilityRole="button">
      <T weight="medium" style={{ fontSize: 17, color: danger ? colors.danger : colors.text }}>
        {label}
      </T>
      <T style={{ fontSize: 20, color: danger ? colors.danger : colors.muted }}>›</T>
    </Pressable>
  )
}

const s = StyleSheet.create({
  hero: { backgroundColor: colors.green, paddingHorizontal: 22, paddingBottom: 22, borderBottomLeftRadius: 28, borderBottomRightRadius: 28 },
  top: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  topBtn: { width: 48, height: 48, borderRadius: 15, backgroundColor: '#ffffff1f', alignItems: 'center', justifyContent: 'center' },
  holeRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end', marginTop: 18, marginBottom: 14 },
  summary: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: '#00000024', borderRadius: 18, padding: 14 },
  divider: { width: 1, alignSelf: 'stretch', backgroundColor: '#ffffff29' },
  strip: { marginTop: 15, marginHorizontal: 18, padding: 14, paddingHorizontal: 16, borderRadius: 22, backgroundColor: colors.white, ...shadow },
  stripHead: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 10 },
  slot: { flex: 1, alignItems: 'center', gap: 6 },
  slotScore: { width: 30, height: 30, alignItems: 'center', justifyContent: 'center', borderRadius: 8 },
  preview: { flex: 1, minHeight: 150, marginTop: 14, marginHorizontal: 18, borderRadius: 18, overflow: 'hidden' },
  previewLabel: {
    position: 'absolute',
    left: 10,
    right: 10,
    bottom: 10,
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 7,
    paddingHorizontal: 11,
    borderRadius: 11,
    backgroundColor: '#123f2bd9',
  },
  actions: { flexDirection: 'row', gap: 10, marginTop: 14, marginHorizontal: 18 },
  menuItem: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', minHeight: 54, borderBottomWidth: 1, borderBottomColor: colors.lineSoft },
})
