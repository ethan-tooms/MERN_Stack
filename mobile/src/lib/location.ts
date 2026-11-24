/**
 * The phone's GPS for live scoring: where each shot finished, and distances on the hole.
 * Location permission is asked for on the Courses screen (nearby courses); nothing here asks.
 */
import * as Location from 'expo-location'

import type { GeoLocation } from '@/api'

export type LatLng = { lat: number; lng: number }

const YARDS_PER_METER = 1 / 0.9144
const EARTH_RADIUS_M = 6371000

/** undefined if the promise takes longer than `ms` */
const within = <T>(promise: Promise<T>, ms: number) =>
  Promise.race([promise, new Promise<undefined>((resolve) => setTimeout(() => resolve(undefined), ms))])

/**
 * Where the golfer is standing, for the shot being logged (shots are logged at the ball).
 * Uses a fix from the last 20 s if it's within 30 m, otherwise asks for a fresh one and gives up
 * after 4 s. undefined when location is off or too slow: the shot is then saved without one.
 */
export async function shotLocation(): Promise<GeoLocation | undefined> {
  try {
    if (!(await Location.getForegroundPermissionsAsync()).granted) return undefined
    const pos =
      (await Location.getLastKnownPositionAsync({ maxAge: 20_000, requiredAccuracy: 30 })) ??
      (await within(Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High }), 4000))
    if (!pos) return undefined
    const { latitude, longitude, accuracy } = pos.coords
    return { lat: latitude, lng: longitude, accuracy: accuracy == null ? 0 : Math.round(accuracy) }
  } catch {
    return undefined
  }
}

/** Straight-line distance in yards (haversine), e.g. how far a shot went. */
export function yardsBetween(a: LatLng, b: LatLng) {
  const rad = (deg: number) => (deg * Math.PI) / 180
  const h =
    Math.sin(rad(b.lat - a.lat) / 2) ** 2 +
    Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(rad(b.lng - a.lng) / 2) ** 2
  return Math.round(2 * EARTH_RADIUS_M * Math.asin(Math.sqrt(h)) * YARDS_PER_METER)
}
