/** Stats ("Your game"): calculated on the phone from finished rounds (#13 api.listRounds). */
import { Ionicons } from '@expo/vector-icons'
import { router } from 'expo-router'
import { useMemo, useState } from 'react'
import { Pressable, StyleSheet, View } from 'react-native'

import { Card, Sheet, T, TabScreen } from '@/components/ui'
import { plural, relText, roundTotals, shortDate, statsFor } from '@/lib/golf'
import { useApp } from '@/state/app-state'
import { colors, shadow } from '@/theme'

const ranges = ['Last 5 rounds', 'Last 10 rounds', 'Last 20 rounds', 'This year', 'All time'] as const
type Range = (typeof ranges)[number]

export default function Stats() {
  const { rounds } = useApp()
  const [range, setRange] = useState<Range>('Last 20 rounds')
  const [picker, setPicker] = useState(false)
  const [tip, setTip] = useState<number | null>(null)

  const inRange = useMemo(() => {
    const done = rounds.filter((r) => r.status === 'completed')
    if (range === 'This year') return done.filter((r) => new Date(r.startedAt).getFullYear() === new Date().getFullYear())
    if (range === 'All time') return done
    return done.slice(0, Number(range.split(' ')[1]))
  }, [rounds, range])
  const st = useMemo(() => statsFor(inRange), [inRange])

  const scores = st.chart.map((r) => r.totalStrokes)
  const lo = Math.min(...scores, 999) - 3
  const hi = Math.max(...scores, 0) + 2

  return (
    <TabScreen active="stats">
      <View style={s.header}>
        <T weight="heading" style={{ fontSize: 28 }}>
          Your game
        </T>
        <Pressable style={s.range} onPress={() => setPicker(true)} accessibilityRole="button" accessibilityLabel={`Range: ${range}`}>
          <T weight="bold" style={{ fontSize: 14 }}>
            {range}
          </T>
          <Ionicons name="chevron-down" size={16} color={colors.muted} />
        </Pressable>
      </View>

      {!st.rounds.length ? (
        <Card style={{ alignItems: 'center', padding: 30 }}>
          <T weight="bold">No finished rounds yet</T>
          <T style={{ color: colors.muted, marginTop: 5 }}>Your stats appear after your first round.</T>
        </Card>
      ) : (
        <>
          <Card style={{ padding: 18 }}>
            <T weight="bold" style={s.cap}>
              AVG SCORE
            </T>
            <T weight="heading" style={{ fontSize: 43 }}>
              {st.avg?.toFixed(1)}
            </T>
            {st.best && (
              <T weight="bold" style={{ color: colors.muted, fontSize: 13 }}>
                Best {st.best.totalStrokes} · {st.best.courseName}
              </T>
            )}
          </Card>

          <Card style={{ marginTop: 11 }}>
            <View style={s.rowBetween}>
              <T weight="bold" style={s.cap}>
                LAST {st.chart.length} ROUNDS
              </T>
              <T style={{ color: colors.muted, fontSize: 12 }}>Lower is better</T>
            </View>
            <View style={s.chart}>
              {st.chart.map((r, i) => {
                const last = i === st.chart.length - 1
                return (
                  <Pressable accessibilityRole="button" key={r._id} onPress={() => setTip(tip === i ? null : i)} style={{ flex: 1, height: '100%', alignItems: 'center', justifyContent: 'flex-end' }}>
                    {tip === i && (
                      <View style={s.tip}>
                        <T weight="bold" style={{ color: colors.white, fontSize: 12 }}>
                          {r.totalStrokes}
                        </T>
                        <T style={{ color: '#cedcd3', fontSize: 10 }}>{shortDate(r.startedAt)}</T>
                      </View>
                    )}
                    <View
                      style={[
                        s.bar,
                        { height: `${Math.max(12, ((r.totalStrokes - lo) / Math.max(1, hi - lo)) * 100)}%` },
                        last && { backgroundColor: colors.green },
                      ]}
                    />
                  </Pressable>
                )
              })}
            </View>
            {st.chart.length > 0 && (
              <View style={s.rowBetween}>
                <T style={s.axis}>{shortDate(st.chart[0].startedAt)}</T>
                <T style={s.axis}>{shortDate(st.chart[st.chart.length - 1].startedAt)}</T>
              </View>
            )}
          </Card>

          <View style={{ flexDirection: 'row', gap: 9, marginTop: 11 }}>
            {/* PLACEHOLDER: Fairways % needs OpenStreetMap fairway outlines + shot GPS. */}
            <View style={[s.mini, s.soon]}>
              <T weight="bold" style={s.cap}>
                FAIRWAYS
              </T>
              <T weight="heading" style={{ fontSize: 26, color: '#9aa59f' }}>
                –
              </T>
              <T weight="bold" style={{ fontSize: 11, color: colors.faint }}>
                Coming soon
              </T>
            </View>
            <View style={s.mini}>
              <T weight="bold" style={s.cap}>
                GIR
              </T>
              <T weight="heading" style={{ fontSize: 26 }}>
                {st.gir == null ? '–' : `${Math.round(st.gir)}%`}
              </T>
              <T weight="bold" style={{ fontSize: 11, color: colors.muted }}>
                greens hit
              </T>
            </View>
            <View style={s.mini}>
              <T weight="bold" style={s.cap}>
                PUTTS / RD
              </T>
              <T weight="heading" style={{ fontSize: 26 }}>
                {st.puttsPerRound?.toFixed(1) ?? '–'}
              </T>
              <T weight="bold" style={{ fontSize: 11, color: colors.muted }}>
                per round
              </T>
            </View>
          </View>

          <Card style={{ marginTop: 11 }}>
            <View style={s.rowBetween}>
              <T weight="bold" style={s.cap}>
                SCORING BY PAR
              </T>
              <T style={{ color: colors.muted, fontSize: 12 }}>Avg strokes per hole</T>
            </View>
            <View style={{ flexDirection: 'row', gap: 8, marginTop: 12 }}>
              {st.byPar.map(({ par, average }) => {
                const diff = average == null ? null : average - par
                return (
                  <View key={par} style={s.par}>
                    <T weight="bold" style={{ fontSize: 11, color: colors.muted, letterSpacing: 0.8 }}>
                      PAR {par}s
                    </T>
                    <T weight="heading" style={{ fontSize: 26 }}>
                      {average == null ? '–' : average.toFixed(1)}
                    </T>
                    <T weight="bold" style={{ fontSize: 11, color: diff != null && diff > 0.5 ? colors.amber : colors.up }}>
                      {diff == null ? 'no holes' : `${diff >= 0 ? '+' : ''}${diff.toFixed(1)} vs par`}
                    </T>
                  </View>
                )
              })}
            </View>
          </Card>

          <View style={s.list}>
            {st.rounds.slice(0, 3).map((r, i) => {
              const t = roundTotals(r)
              return (
                <Pressable accessibilityRole="button"
                  key={r._id}
                  onPress={() => router.push({ pathname: '/round/[id]', params: { id: r._id } })}
                  style={[s.row, i > 0 && { borderTopWidth: 1, borderTopColor: colors.lineSoft }]}>
                  <View style={{ flex: 1 }}>
                    <T weight="bold" numberOfLines={1}>
                      {r.courseName}
                    </T>
                    <T style={{ color: '#657069', fontSize: 13 }}>
                      {shortDate(r.startedAt)} · {plural(t.played, 'hole')}
                    </T>
                  </View>
                  <T weight="heading" style={{ fontSize: 22, width: 46, textAlign: 'right' }}>
                    {t.total}
                  </T>
                  <T weight="bold" style={{ fontSize: 13, width: 40, textAlign: 'right', color: colors.green }}>
                    {relText(t.rel)}
                  </T>
                </Pressable>
              )
            })}
          </View>
        </>
      )}

      <Sheet visible={picker} title="Show stats for" onClose={() => setPicker(false)}>
        {ranges.map((r) => (
          <Pressable accessibilityRole="button"
            key={r}
            onPress={() => {
              setRange(r)
              setPicker(false)
              setTip(null)
            }}
            style={[s.option]}>
            <T weight={r === range ? 'bold' : 'regular'} style={{ fontSize: 17, color: r === range ? colors.green : colors.text }}>
              {r}
            </T>
            {r === range && <Ionicons name="checkmark" size={20} color={colors.green} />}
          </Pressable>
        ))}
      </Sheet>
    </TabScreen>
  )
}

const s = StyleSheet.create({
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 10, marginBottom: 18, marginHorizontal: 4 },
  range: { flexDirection: 'row', alignItems: 'center', gap: 6, height: 44, paddingHorizontal: 14, borderWidth: 1, borderColor: colors.line, borderRadius: 20, backgroundColor: colors.white },
  cap: { color: colors.muted, fontSize: 12, letterSpacing: 0.8 },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  chart: { height: 130, flexDirection: 'row', alignItems: 'flex-end', gap: 8, marginTop: 12, marginBottom: 6 },
  bar: { width: '100%', borderTopLeftRadius: 6, borderTopRightRadius: 6, backgroundColor: '#bcd4c2' },
  tip: { position: 'absolute', bottom: '100%', marginBottom: 4, paddingVertical: 4, paddingHorizontal: 7, borderRadius: 8, backgroundColor: colors.ink, alignItems: 'center', zIndex: 2, minWidth: 44 },
  axis: { color: colors.muted, fontSize: 11 },
  mini: { flex: 1, minHeight: 101, padding: 14, borderRadius: 21, backgroundColor: colors.white, ...shadow },
  soon: { backgroundColor: '#f7f9f6', borderWidth: 1, borderStyle: 'dashed', borderColor: '#cfd8d1', shadowOpacity: 0, elevation: 0 },
  par: { flex: 1, padding: 12, borderRadius: 16, backgroundColor: colors.pale },
  list: { marginTop: 11, paddingHorizontal: 17, paddingVertical: 4, borderRadius: 22, backgroundColor: colors.white, ...shadow },
  row: { minHeight: 63, flexDirection: 'row', alignItems: 'center' },
  option: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', minHeight: 52, borderBottomWidth: 1, borderBottomColor: colors.lineSoft },
})
