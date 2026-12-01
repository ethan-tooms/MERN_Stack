/**
 * Remembers the login token between launches ("Keep me signed in").
 * iPhone: the Keychain via expo-secure-store. Browser preview: localStorage.
 */
import * as SecureStore from 'expo-secure-store'
import { Platform } from 'react-native'

const KEY = 'pinpoint.token'

export async function loadToken(): Promise<string | null> {
  try {
    if (Platform.OS === 'web') return globalThis.localStorage?.getItem(KEY) ?? null
    return await SecureStore.getItemAsync(KEY)
  } catch {
    return null
  }
}

export async function saveToken(token: string) {
  try {
    if (Platform.OS === 'web') globalThis.localStorage?.setItem(KEY, token)
    else await SecureStore.setItemAsync(KEY, token)
  } catch {
    // Not fatal: the user just signs in again next launch.
  }
}

export async function clearToken() {
  try {
    if (Platform.OS === 'web') globalThis.localStorage?.removeItem(KEY)
    else await SecureStore.deleteItemAsync(KEY)
  } catch {
    // ignore
  }
}

const USER_KEY = 'pinpoint.user'

/**
 * The signed-in user's profile, saved with the token so the app can open with no signal
 * (on the course) and check the sign-in once it's back online.
 */
export async function loadSavedUser<T>(): Promise<T | null> {
  try {
    const raw = Platform.OS === 'web' ? globalThis.localStorage?.getItem(USER_KEY) : await SecureStore.getItemAsync(USER_KEY)
    return raw ? (JSON.parse(raw) as T) : null
  } catch {
    return null
  }
}

export async function saveUser(user: unknown) {
  try {
    const raw = JSON.stringify(user)
    if (Platform.OS === 'web') globalThis.localStorage?.setItem(USER_KEY, raw)
    else await SecureStore.setItemAsync(USER_KEY, raw)
  } catch {
    // ignore
  }
}

export async function clearSavedUser() {
  try {
    if (Platform.OS === 'web') globalThis.localStorage?.removeItem(USER_KEY)
    else await SecureStore.deleteItemAsync(USER_KEY)
  } catch {
    // ignore
  }
}
