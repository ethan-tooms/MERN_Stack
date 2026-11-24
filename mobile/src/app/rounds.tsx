/** Rounds tab: finished rounds, newest first (#13 api.listRounds). */
import { router } from 'expo-router'
import { Pressable, StyleSheet, View } from 'react-native'

import { T, TabScreen } from '@/components/ui'
import { plural, relText, roundTotals, shortDate } from '@/lib/golf'
import { useApp } from '@/state/app-state'
import { colors, shadow } from '@/theme'

export default function Rounds() {
  const { rounds } = useApp()
  return (
    <TabScreen active="rounds">
      <View style={s.header}>
        <T weight="heading" style={{ fontSize: 28 }}>
          Your rounds
        </T>
        <T weight="bold" style={{ color: colors.muted }}>
          {plural(rounds.length, 'round')}
        </T>
      </View>
      {rounds.length ? (
        <View style={s.list}>
          {rounds.map((r, i) => {
            const t = roundTotals(r)
            return (
              <Pressable
                key={r._id}
                onPress={() => router.push({ pathname: '/round/[id]', params: { id: r._id } })}
                style={[s.row, i > 0 && s.rowLine]}
                accessibilityRole="button">
                <View style={{ flex: 1 }}>
                  <T weight="bold" numberOfLines={1} style={{ fontSize: 15 }}>
                    {r.courseName}
                  </T>
                  <T style={{ color: '#657069', fontSize: 13, marginTop: 2 }}>
                    {shortDate(r.startedAt)} · {plural(t.played, 'hole')} · {plural(t.putts, 'putt')}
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
      ) : (
        <View style={s.empty}>
          <T weight="bold">No rounds yet</T>
          <T style={{ color: colors.muted, marginTop: 5 }}>Start a round from the Play tab.</T>
        </View>
      )}
    </TabScreen>
  )
}

const s = StyleSheet.create({
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 10, marginBottom: 18, marginHorizontal: 4 },
  list: { paddingHorizontal: 17, paddingVertical: 4, borderRadius: 22, backgroundColor: colors.white, ...shadow },
  row: { minHeight: 64, flexDirection: 'row', alignItems: 'center' },
  rowLine: { borderTopWidth: 1, borderTopColor: colors.lineSoft },
  empty: { alignItems: 'center', padding: 35, backgroundColor: colors.white, borderRadius: 20 },
})
