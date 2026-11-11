/** Courses ("Where are you playing?") — the Play tab. */
import { Ionicons } from '@expo/vector-icons'
import { router } from 'expo-router'
import { useMemo, useState } from 'react'
import { Pressable, StyleSheet, TextInput, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import { courseHistory } from '@/api'
import type { Course } from '@/api'
import { Button, T, TabScreen } from '@/components/ui'
import { milesText, shortDate } from '@/lib/golf'
import { useApp } from '@/state/app-state'
import { colors, fonts, shadow } from '@/theme'

const sorts = ['Distance', 'Your average', 'Name'] as const
type Sort = (typeof sorts)[number]

const artColors = ['#2f7a50', '#3d8a5d', '#286a47', '#4a9468']

export default function Courses() {
  const { user, courses, rounds, startRound } = useApp()
  const insets = useSafeAreaInsets()
  const [query, setQuery] = useState('')
  const [sort, setSort] = useState<Sort>('Distance')
  const [selectedId, setSelectedId] = useState(courses[0]?._id)

  const history = useMemo(() => courseHistory(rounds), [rounds])

  // Sample data: filters the 10 nearby courses. Later: api.searchCourses(query, location) (#6),
  // called after a 300 ms pause in typing, returning courses from OpenStreetMap.
  const shown = useMemo(() => {
    const q = query.trim().toLowerCase()
    const list = q.length >= 2 ? courses.filter((c) => c.courseName.toLowerCase().includes(q)) : courses
    return [...list].sort((a, b) => {
      if (sort === 'Name') return a.courseName.localeCompare(b.courseName)
      if (sort === 'Your average')
        return (history.get(a._id)?.average ?? 999) - (history.get(b._id)?.average ?? 999)
      return (a.distanceMeters ?? 0) - (b.distanceMeters ?? 0)
    })
  }, [courses, query, sort, history])

  const selected = courses.find((c) => c._id === selectedId) ?? shown[0]
  const searching = query.trim().length >= 2
  const hour = new Date().getHours()
  const greeting = hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening'
  const initials = `${user?.firstName?.[0] ?? ''}${user?.lastName?.[0] ?? ''}` || 'P'

  function start(course: Course) {
    // Starting always begins a fresh round (#8 api.startRound).
    startRound(course)
    router.push('/scoring')
  }

  return (
    <TabScreen
      active="play"
      footer={
        selected && (
          <View style={[s.sticky, { bottom: 78 + Math.max(insets.bottom, 10) - 10 }]}>
            <Button
              title={`Start round at ${selected.courseName.replace(/ (Golf Club|Golf Course|Country Club( Golf Course)?)$/, '')}`}
              icon="play"
              onPress={() => start(selected)}
            />
          </View>
        )
      }>
      <View style={s.header}>
        <View style={{ flex: 1 }}>
          <T weight="medium" style={{ color: colors.muted, fontSize: 16 }}>
            {greeting}, {user?.firstName ?? 'golfer'}
          </T>
          <T weight="heading" style={s.h1}>
            Where are you playing?
          </T>
        </View>
        <Pressable accessibilityRole="button" accessibilityLabel="Profile" onPress={() => router.replace('/profile')} style={s.avatar}>
          <T weight="heading" style={{ color: colors.green, fontSize: 17 }}>
            {initials}
          </T>
        </Pressable>
      </View>

      <View style={s.search}>
        <Ionicons name="search" size={20} color="#53625b" />
        <TextInput
          placeholder="Search courses"
          placeholderTextColor="#9aa59f"
          value={query}
          onChangeText={setQuery}
          style={s.searchInput}
          autoCorrect={false}
          returnKeyType="search"
          accessibilityLabel="Search courses"
        />
        {!!query && (
          <Pressable accessibilityRole="button" accessibilityLabel="Clear search" onPress={() => setQuery('')} hitSlop={8}>
            <Ionicons name="close-circle" size={20} color="#9aa59f" />
          </Pressable>
        )}
      </View>

      <View style={s.listTitle}>
        <T weight="bold" style={s.listTitleText}>
          {searching ? `RESULTS FOR '${query.trim().toUpperCase()}'` : `${shown.length} COURSES NEARBY`}
        </T>
        <Pressable accessibilityRole="button" onPress={() => setSort(sorts[(sorts.indexOf(sort) + 1) % sorts.length])} hitSlop={8}>
          <T weight="bold" style={{ color: colors.green, fontSize: 13 }}>
            Sort: {sort}
          </T>
        </Pressable>
      </View>

      {shown.length ? (
        shown.map((c, i) => {
          const h = history.get(c._id)
          const on = selected?._id === c._id
          const facts = [milesText(c), c.numberOfHoles ? `${c.numberOfHoles} holes` : null, c.par ? `Par ${c.par}` : null]
            .filter(Boolean)
            .join('  ·  ')
          return (
            <Pressable
              key={c._id}
              onPress={() => setSelectedId(c._id)}
              accessibilityRole="button"
              accessibilityState={{ selected: on }}
              style={[s.courseCard, on && s.courseCardOn]}>
              <View style={[s.art, { backgroundColor: artColors[i % artColors.length] }]}>
                <View style={s.artHill} />
                <Ionicons name="flag" size={22} color={colors.gold} style={{ position: 'absolute', top: 10, left: 22 }} />
              </View>
              <View style={{ flex: 1, minWidth: 0 }}>
                <T weight="heading" numberOfLines={1} style={{ fontSize: 17 }}>
                  {c.courseName}
                </T>
                <T numberOfLines={1} style={{ color: colors.muted, fontSize: 13, marginTop: 2 }}>
                  {facts}
                </T>
                <T weight="medium" numberOfLines={1} style={{ color: colors.green, fontSize: 13, marginTop: 4 }}>
                  {h ? `Played ${h.played}× · Last: ${shortDate(h.last)}` : c.city ?? ''}
                </T>
              </View>
              {h ? (
                <View style={[s.badge, on && { backgroundColor: colors.green }]}>
                  <T weight="heading" style={{ fontSize: 26, color: on ? colors.white : colors.green }}>
                    {Math.round(h.average)}
                  </T>
                  <T weight="bold" style={{ fontSize: 9, color: on ? colors.white : colors.green }}>
                    YOUR AVG
                  </T>
                </View>
              ) : (
                <View style={s.newBadge}>
                  <T weight="bold" style={{ fontSize: 10, color: colors.muted, textAlign: 'center' }}>
                    NOT YET{'\n'}PLAYED
                  </T>
                </View>
              )}
            </Pressable>
          )
        })
      ) : (
        <View style={s.empty}>
          <T weight="bold">{`No golf courses named '${query.trim()}' near you.`}</T>
          <T style={{ color: colors.muted, marginTop: 5 }}>Try another search.</T>
        </View>
      )}

      <T style={s.credit}>Course data © OpenStreetMap contributors</T>
    </TabScreen>
  )
}

const s = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'flex-start', gap: 12, marginBottom: 18, marginTop: 10 },
  h1: { fontSize: 27, letterSpacing: -0.8, marginTop: 4 },
  avatar: { width: 50, height: 50, borderRadius: 25, backgroundColor: '#dfece2', alignItems: 'center', justifyContent: 'center' },
  search: {
    height: 53,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 16,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 16,
    backgroundColor: colors.white,
    marginBottom: 20,
  },
  searchInput: { flex: 1, fontSize: 17, fontFamily: fonts.regular, color: colors.text, height: '100%' },
  listTitle: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginHorizontal: 4, marginBottom: 10 },
  listTitleText: { color: '#54635c', fontSize: 13, letterSpacing: 1 },
  courseCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 13,
    padding: 14,
    marginBottom: 10,
    borderRadius: 22,
    borderWidth: 2,
    borderColor: 'transparent',
    backgroundColor: colors.white,
    ...shadow,
  },
  courseCardOn: { borderColor: colors.green },
  art: { width: 70, height: 70, borderRadius: 14, overflow: 'hidden' },
  artHill: { position: 'absolute', left: -10, right: -10, bottom: -18, height: 40, borderRadius: 30, backgroundColor: '#8fc275' },
  badge: { width: 72, height: 70, borderRadius: 14, backgroundColor: '#e6f2e9', alignItems: 'center', justifyContent: 'center' },
  newBadge: { width: 72, height: 70, borderRadius: 14, borderWidth: 1, borderStyle: 'dashed', borderColor: '#c9d1cb', alignItems: 'center', justifyContent: 'center' },
  empty: { alignItems: 'center', padding: 30, backgroundColor: colors.white, borderRadius: 20 },
  credit: { textAlign: 'center', color: colors.faint, fontSize: 11, marginTop: 6, marginBottom: 70 },
  sticky: { position: 'absolute', left: 18, right: 18 },
})
