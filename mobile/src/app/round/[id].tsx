/** Round detail (#14 api.getRound): totals, scorecard, shots by hole, delete. */
import { Ionicons } from '@expo/vector-icons'
import { Redirect, router, useLocalSearchParams } from 'expo-router'
import { Pressable, ScrollView, StyleSheet, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import { Button, Card, confirm, ScoreTable, T } from '@/components/ui'
import { plural, relText, roundTotals, shortDate } from '@/lib/golf'
import { useApp } from '@/state/app-state'
import { colors, shadow } from '@/theme'

export default function RoundDetail() {
  const { id } = useLocalSearchParams<{ id: string }>()
  const { rounds, deleteRound } = useApp()
  const insets = useSafeAreaInsets()
  const round = rounds.find((r) => r._id === id)
  if (!round) return <Redirect href="/rounds" />
  const t = roundTotals(round)

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.pale }}
      contentContainerStyle={{ paddingTop: insets.top + 14, paddingHorizontal: 18, paddingBottom: insets.bottom + 30 }}>
      <View style={s.header}>
        <Pressable accessibilityRole="button" accessibilityLabel="Back to rounds" onPress={() => router.back()} style={s.back}>
          <Ionicons name="chevron-back" size={26} color={colors.green} />
        </Pressable>
        <View style={{ flex: 1 }}>
          <T weight="heading" style={{ fontSize: 22 }}>
            {round.courseName}
          </T>
          <T style={{ color: colors.muted, marginTop: 2 }}>
            {shortDate(round.startedAt)} · {plural(t.played, 'hole')}
          </T>
        </View>
      </View>

      <View style={{ flexDirection: 'row', gap: 9 }}>
        <Tile label="SCORE" value={t.total} strong />
        <Tile label="VS PAR" value={relText(t.rel)} />
        <Tile label="PUTTS" value={t.putts} />
      </View>

      <Card style={{ marginTop: 11, padding: 14 }}>
        <ScoreTable score={round.score} />
      </Card>

      <Card style={{ marginTop: 11, padding: 14 }}>
        <T weight="heading" style={{ fontSize: 17, marginBottom: 6 }}>
          Shots by hole
        </T>
        {round.score
          .filter((h) => h.strokes != null)
          .map((h, k) => (
            <View key={h.holeNumber} style={[{ paddingVertical: 10 }, k > 0 && { borderTopWidth: 1, borderTopColor: '#eef1ee' }]}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                <T weight="bold">Hole {h.holeNumber}</T>
                <T style={{ color: colors.muted, fontSize: 12 }}>
                  Par {h.par} · {plural(h.strokes ?? 0, 'stroke')} · {plural(h.putts ?? 0, 'putt')}
                </T>
              </View>
              {h.shots.length ? (
                <View style={s.chips}>
                  {h.shots.map((shot) =>
                    shot.videoUrl ? (
                      // A shot with a swing video: tap to watch it
                      <Pressable
                        key={shot._id}
                        accessibilityRole="button"
                        accessibilityLabel={`Watch swing video for hole ${h.holeNumber}, shot ${shot.shotNumber}`}
                        onPress={() =>
                          router.push({
                            pathname: '/video',
                            params: { url: shot.videoUrl!, title: `Hole ${h.holeNumber} · Shot ${shot.shotNumber} · ${shot.club}` },
                          })
                        }
                        style={[s.chip, s.videoChip]}>
                        <Ionicons name="play" size={12} color={colors.white} />
                        <T weight="bold" style={{ fontSize: 12, color: colors.white }}>
                          {shot.shotNumber}. {shot.club} · {shot.result}
                        </T>
                      </Pressable>
                    ) : (
                      <View key={shot._id} style={s.chip}>
                        <T weight="bold" style={{ fontSize: 12, color: colors.chipText }}>
                          {shot.shotNumber}. {shot.club} · {shot.result}
                        </T>
                      </View>
                    ),
                  )}
                </View>
              ) : (
                <T style={{ color: '#87928c', fontSize: 12, marginTop: 4 }}>No shots logged</T>
              )}
            </View>
          ))}
      </Card>

      <Button
        title="Delete round"
        variant="danger"
        style={{ marginTop: 14 }}
        onPress={() =>
          confirm('Delete this round?', "This can't be undone.", 'Delete', async () => {
            // #12 api.deleteRound
            if (await deleteRound(round._id)) router.back()
          }, true)
        }
      />
    </ScrollView>
  )
}

function Tile({ label, value, strong }: { label: string; value: string | number; strong?: boolean }) {
  const fg = strong ? colors.white : colors.text
  return (
    <View style={[s.tile, strong && { backgroundColor: colors.green }]}>
      <T weight="bold" style={{ fontSize: 11, letterSpacing: 0.8, color: fg, opacity: 0.75 }}>
        {label}
      </T>
      <T weight="heading" style={{ fontSize: 26, color: fg }}>
        {value}
      </T>
    </View>
  )
}

const s = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 16 },
  back: { width: 44, height: 44, borderRadius: 14, backgroundColor: colors.white, alignItems: 'center', justifyContent: 'center', ...shadow },
  tile: { flex: 1, padding: 13, borderRadius: 18, backgroundColor: colors.white, ...shadow },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 7 },
  chip: { paddingVertical: 5, paddingHorizontal: 10, borderRadius: 12, backgroundColor: '#eef4ef' },
  videoChip: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: colors.green },
})
