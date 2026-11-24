/**
 * Live hole map for scoring: satellite view, the golfer's live position (blue dot), a numbered
 * pin for each shot logged on this hole (where the ball finished), and a line joining them.
 *
 * - Follows the golfer by default; the button switches to a free map you can pan, and back.
 * - The chip shows how far the golfer is from the last pinned shot, which is how far the
 *   current shot went once they're standing at the ball.
 * - Apple Maps needs iOS 17+. Elsewhere (and before a position or pin exists, with no course
 *   location) the drawn placeholder is shown instead.
 */
import { Ionicons } from '@expo/vector-icons'
import { requireOptionalNativeModule } from 'expo'
import * as Location from 'expo-location'
import type { AppleMaps as AppleMapsModule } from 'expo-maps'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Platform, Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native'

import type { Shot, ShotResult } from '@/api'
import { HoleArt, T } from '@/components/ui'
import { yardsBetween, type LatLng } from '@/lib/location'
import { colors } from '@/theme'

/** About one golf hole across a phone-width map */
const ZOOM = 17

/** Pin colors by result: good, curved, mishit */
const RESULT_COLOR: Record<ShotResult, string> = {
  Pure: '#1f9d55',
  Draw: '#2f80ed',
  Fade: '#2f80ed',
  Fat: '#d64545',
  Thin: '#d64545',
}

const IOS_17 = Platform.OS === 'ios' && parseInt(String(Platform.Version), 10) >= 17

// expo-maps is only loaded when the app was built with it (its native view looks itself up the
// moment it's imported). An install built before the map was added shows the placeholder
// instead of crashing, until the next native build.
// eslint-disable-next-line @typescript-eslint/no-require-imports
const AppleMaps: typeof AppleMapsModule | null = IOS_17 && requireOptionalNativeModule('ExpoAppleMaps') ? require('expo-maps').AppleMaps : null
const MAPS_SUPPORTED = AppleMaps != null

const toCoords = (p: LatLng) => ({ latitude: p.lat, longitude: p.lng })

export function HoleMap({
  shots,
  fallback,
  style,
  controlsTop = 10,
  children,
}: {
  /** This hole's shots; the ones with a location get pins */
  shots: Shot[]
  /** Where to look before there's a position or a pin (the course) */
  fallback?: LatLng
  style?: StyleProp<ViewStyle>
  /** How far down the follow button and distance chip sit (clear of other overlays) */
  controlsTop?: number
  /** Overlays drawn on top (labels, buttons) */
  children?: ReactNode
}) {
  const map = useRef<AppleMapsModule.MapView>(null)
  const [here, setHere] = useState<LatLng | null>(null)
  const [follow, setFollow] = useState(true)
  // The native map can't be moved until it has finished loading; its first camera event
  // (sent once when it appears) says it's ready.
  const [ready, setReady] = useState(false)

  // Live position while the map is on screen (permission is asked on the Courses screen)
  useEffect(() => {
    if (!MAPS_SUPPORTED) return
    let sub: Location.LocationSubscription | undefined
    let cancelled = false
    ;(async () => {
      if (!(await Location.getForegroundPermissionsAsync()).granted) return
      const s = await Location.watchPositionAsync(
        { accuracy: Location.Accuracy.High, distanceInterval: 3 },
        (pos) => setHere({ lat: pos.coords.latitude, lng: pos.coords.longitude }),
      )
      if (cancelled) s.remove()
      else sub = s
    })().catch(() => {})
    return () => {
      cancelled = true
      sub?.remove()
    }
  }, [])

  const pinned = shots.filter((s): s is Shot & { location: NonNullable<Shot['location']> } => !!s.location)
  const lastPin = pinned.at(-1)?.location
  const center = here ?? lastPin ?? fallback

  // While following: keep the golfer (or the latest pin) in the middle. Until the map is
  // ready its starting camera (cameraPosition below) does this. A move that lands as the
  // screen closes is ignored.
  const centerLat = center?.lat
  const centerLng = center?.lng
  useEffect(() => {
    if (!ready || !follow || centerLat == null || centerLng == null) return
    map.current
      ?.setCameraPosition({ coordinates: { latitude: centerLat, longitude: centerLng }, zoom: ZOOM })
      .catch(() => {})
  }, [ready, follow, centerLat, centerLng])

  if (!AppleMaps || !center) {
    return (
      <View style={style}>
        <HoleArt style={StyleSheet.absoluteFill} />
        {children}
      </View>
    )
  }

  const annotations: AppleMapsModule.Annotation[] = pinned.map((s) => ({
    id: s._id,
    coordinates: toCoords(s.location),
    title: `Shot ${s.shotNumber} · ${s.club} · ${s.result}`,
    text: String(s.shotNumber),
    textColor: colors.white,
    backgroundColor: RESULT_COLOR[s.result],
  }))
  const path = [...pinned.map((s) => toCoords(s.location)), ...(here ? [toCoords(here)] : [])]
  const fromLast = here && lastPin ? yardsBetween(lastPin, here) : null

  return (
    <View style={style}>
      <AppleMaps.View
        ref={map}
        style={StyleSheet.absoluteFill}
        cameraPosition={{ coordinates: toCoords(center), zoom: ZOOM }}
        annotations={annotations}
        polylines={path.length >= 2 ? [{ id: 'path', coordinates: path, color: '#ffffffcc', width: 3 }] : []}
        properties={{
          mapType: AppleMaps.MapType.IMAGERY,
          isMyLocationEnabled: true,
          selectionEnabled: false,
        }}
        uiSettings={{
          compassEnabled: false,
          myLocationButtonEnabled: false,
          scaleBarEnabled: false,
          togglePitchEnabled: false,
        }}
        onCameraMove={() => {
          if (!ready) setReady(true)
        }}
      />

      {children}

      <View style={[s.topRight, { top: controlsTop }]}>
        {fromLast != null && pinned.length > 0 && (
          <View style={s.chip}>
            <T weight="bold" style={{ color: colors.white, fontSize: 12 }}>
              {`From shot ${pinned.at(-1)!.shotNumber}: ${fromLast} yds`}
            </T>
          </View>
        )}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={follow ? 'Stop following your location' : 'Follow your location'}
          onPress={() => setFollow(!follow)}
          style={[s.follow, follow && { backgroundColor: colors.green }]}>
          <Ionicons name={follow ? 'navigate' : 'navigate-outline'} size={18} color={colors.white} />
        </Pressable>
      </View>
    </View>
  )
}

const s = StyleSheet.create({
  topRight: { position: 'absolute', right: 10, flexDirection: 'row', alignItems: 'center', gap: 8 },
  chip: { paddingVertical: 7, paddingHorizontal: 11, borderRadius: 14, backgroundColor: '#102d20dc' },
  follow: { width: 38, height: 38, borderRadius: 19, backgroundColor: '#102d20dc', alignItems: 'center', justifyContent: 'center' },
})
