/**
 * Courses ("Where are you playing?") — the Play tab.
 * - Nearby: the phone's location → #5 api.nearbyCourses (10 closest, from the server).
 * - Search: 2+ letters → #6 api.searchCourses after a 300 ms pause in typing
 *   (the server also looks the name up in OpenStreetMap).
 */
import { Ionicons } from '@expo/vector-icons'
import * as Location from 'expo-location'
import { router } from 'expo-router'
import { useEffect, useMemo, useState } from 'react'
import { ActivityIndicator, Linking, Pressable, StyleSheet, TextInput, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import { api, ApiError, courseHistory } from '@/api'
import type { Course } from '@/api'
import { Button, T, TabScreen } from '@/components/ui'
import { milesText, shortDate } from '@/lib/golf'
import { useApp } from '@/state/app-state'
import { colors, fonts, shadow } from '@/theme'

const sorts = ['Distance', 'Your average', 'Name'] as const
type Sort = (typeof sorts)[number]

const artColors = ['#2f7a50', '#3d8a5d', '#286a47', '#4a9468']

type Where = { lat: number; lng: number }
type Load = 'loading' | 'ready' | 'error'
type Nearby = Load | 'locating' | 'no-permission'

const errorText = (e: unknown, fallback: string) =>
  e instanceof ApiError ? e.message : fallback

export default function Courses() {
  const { user, rounds, active, hole, startRound, notify } = useApp()
  const [starting, setStarting] = useState(false)
  const insets = useSafeAreaInsets()
  const [query, setQuery] = useState('')
  const [sort, setSort] = useState<Sort>('Distance')
  const [picked, setPicked] = useState<Course | null>(null)

  // #5 Nearby: ask for location, then the 10 closest courses. `retry` runs it again.
  const [where, setWhere] = useState<Where | null>(null)
  const [nearby, setNearby] = useState<Course[]>([])
  const [nearbyState, setNearbyState] = useState<Nearby>('locating')
  const [nearbyError, setNearbyError] = useState('')
  const [nearbyTry, setNearbyTry] = useState(0)

  useEffect(() => {
    let cancelled = false
    ;(async () => {
      setNearbyState('locating')
      try {
        const perm = await Location.requestForegroundPermissionsAsync()
        if (!perm.granted) {
          if (!cancelled) setNearbyState('no-permission')
          return
        }
        // A fix from the last 5 minutes is instant; otherwise wait for a fresh one.
        const pos =
          (await Location.getLastKnownPositionAsync({ maxAge: 5 * 60_000 })) ??
          (await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced }))
        const here = { lat: pos.coords.latitude, lng: pos.coords.longitude }
        if (cancelled) return
        setWhere(here)
        setNearbyState('loading')
        const list = await api.nearbyCourses(here.lat, here.lng)
        if (cancelled) return
        setNearby(list)
        setNearbyState('ready')
      } catch (e) {
        if (cancelled) return
        setNearbyError(errorText(e, "We couldn't find your location. Check that Location Services are on."))
        setNearbyState('error')
      }
    })()
    return () => {
      cancelled = true
    }
  }, [nearbyTry])

  // #6 Search: 2+ letters, sent after a 300 ms pause in typing. Near the phone when we know where it is.
  const q = query.trim()
  const searching = q.length >= 2
  // The last finished search, and the text it was for: while `q` differs, a search is on its way.
  const [search, setSearch] = useState<{ q: string; list: Course[]; error?: string } | null>(null)
  const [searchTry, setSearchTry] = useState(0)

  useEffect(() => {
    if (!searching) return
    let cancelled = false
    const timer = setTimeout(async () => {
      try {
        const list = await api.searchCourses(q, where ?? undefined)
        if (!cancelled) setSearch({ q, list })
      } catch (e) {
        if (!cancelled)
          setSearch({ q, list: [], error: errorText(e, "Search isn't working right now. Check your connection.") })
      }
    }, 300)
    return () => {
      cancelled = true
      clearTimeout(timer)
    }
  }, [q, searching, where, searchTry])

  const searchState: Load = search?.q !== q ? 'loading' : search.error ? 'error' : 'ready'
  const history = useMemo(() => courseHistory(rounds), [rounds])

  const shown = useMemo(() => {
    const list = searching ? (search?.list ?? []) : nearby
    return [...list].sort((a, b) => {
      if (sort === 'Name') return a.courseName.localeCompare(b.courseName)
      if (sort === 'Your average')
        return (history.get(a._id)?.average ?? 999) - (history.get(b._id)?.average ?? 999)
      return (a.distanceMeters ?? 0) - (b.distanceMeters ?? 0)
    })
  }, [searching, search, nearby, sort, history])

  const selected = picked ?? shown[0]
  const busy = searching ? searchState === 'loading' : nearbyState === 'locating' || nearbyState === 'loading'
  const hour = new Date().getHours()
  const greeting = hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening'
  const initials = `${user?.firstName?.[0] ?? ''}${user?.lastName?.[0] ?? ''}` || 'P'

  async function start(course: Course) {
    // Starting always begins a fresh round (#8 api.startRound), saved on the server.
    // The first start at a course can take a few seconds: the server loads its holes.
    setStarting(true)
    try {
      await startRound(course)
      router.push('/scoring')
    } catch (e) {
      notify(errorText(e, "Couldn't start the round. Please try again."))
    } finally {
      setStarting(false)
    }
  }

  return (
    <TabScreen
      active="play"
      footer={
        // A round already going (or picked back up after sign-in) comes first: starting
        // another here would split it in two. End it from the scoring screen's menu.
        active ? (
          <View style={[s.sticky, { bottom: 78 + Math.max(insets.bottom, 10) - 10 }]}>
            <Button
              title={`Continue round · Hole ${active.score[hole]?.holeNumber ?? 1}`}
              icon="play"
              onPress={() => router.push('/scoring')}
            />
          </View>
        ) : selected && (
          <View style={[s.sticky, { bottom: 78 + Math.max(insets.bottom, 10) - 10 }]}>
            <Button
              title={`Start round at ${selected.courseName.replace(/ (Golf Club|Golf Course|Country Club( Golf Course)?)$/, '')}`}
              icon="play"
              busy={starting}
              disabled={starting}
              onPress={() => start(selected)}
            />
          </View>
        )
      }>
      <View style={s.header}>
        <View style={{ flex: 1 }}>
          <T weight="medium" style={{ color: colors.muted, fontSize: 16 }}>
            {greeting}, {user?.firstName ?? "golfer"}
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
          autoCapitalize="none"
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
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flexShrink: 1 }}>
          <T weight="bold" numberOfLines={1} style={[s.listTitleText, { flexShrink: 1 }]}>
            {searching
              ? `RESULTS FOR '${q.toUpperCase()}'`
              : nearbyState === 'ready'
                ? `${shown.length} COURSES NEARBY`
                : 'COURSES NEARBY'}
          </T>
          {busy && <ActivityIndicator size="small" color={colors.green} />}
        </View>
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
              onPress={() => setPicked(c)}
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
      ) : searching ? (
        searchState === 'loading' ? (
          <Status title="Searching courses…" spinner />
        ) : searchState === 'error' ? (
          <Status
            title={search?.error ?? ''}
            action="Try again"
            onAction={() => {
              setSearch(null)
              setSearchTry((n) => n + 1)
            }}
          />
        ) : (
          <Status title={`No golf courses named '${q}'${where ? ' near you' : ''}.`} body="Try another search." />
        )
      ) : nearbyState === 'locating' ? (
        <Status title="Finding your location…" spinner />
      ) : nearbyState === 'loading' ? (
        <Status title="Finding courses near you…" spinner />
      ) : nearbyState === 'no-permission' ? (
        <Status
          title="Location is off for PinPoint"
          body="Turn it on in Settings to see courses near you, or search by name above."
          action="Open Settings"
          onAction={() => Linking.openSettings()}
          second="Try again"
          onSecond={() => setNearbyTry((n) => n + 1)}
        />
      ) : nearbyState === 'error' ? (
        <Status title={nearbyError} action="Try again" onAction={() => setNearbyTry((n) => n + 1)} />
      ) : (
        <Status title="No golf courses within 50 miles." body="Search for a course by name above." />
      )}

      <T style={s.credit}>Course data © OpenStreetMap contributors</T>
    </TabScreen>
  )
}

/** The box shown in place of the list while loading, or when there's nothing to show. */
function Status({
  title,
  body,
  spinner,
  action,
  onAction,
  second,
  onSecond,
}: {
  title: string
  body?: string
  spinner?: boolean
  action?: string
  onAction?: () => void
  second?: string
  onSecond?: () => void
}) {
  return (
    <View style={s.empty}>
      {spinner && <ActivityIndicator color={colors.green} style={{ marginBottom: 10 }} />}
      <T weight="bold" style={{ textAlign: 'center' }}>
        {title}
      </T>
      {!!body && <T style={{ color: colors.muted, marginTop: 5, textAlign: 'center' }}>{body}</T>}
      {!!action && <Button title={action} onPress={onAction} style={{ marginTop: 14, alignSelf: 'stretch' }} />}
      {!!second && (
        <Button title={second} variant="secondary" onPress={onSecond} style={{ marginTop: 8, alignSelf: 'stretch' }} />
      )}
    </View>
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
