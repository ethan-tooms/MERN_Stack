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
