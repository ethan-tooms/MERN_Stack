import { DMSans_400Regular, DMSans_500Medium, DMSans_700Bold } from '@expo-google-fonts/dm-sans'
import { Manrope_800ExtraBold } from '@expo-google-fonts/manrope'
import { Stack } from 'expo-router'
import { useFonts } from 'expo-font'
import * as SplashScreen from 'expo-splash-screen'
import { StatusBar } from 'expo-status-bar'
import { useEffect } from 'react'
import { View } from 'react-native'
import { SafeAreaProvider } from 'react-native-safe-area-context'

import { Toast } from '@/components/ui'
import { AppStateProvider, useApp } from '@/state/app-state'
import { colors } from '@/theme'

SplashScreen.preventAutoHideAsync()

/** Keep the splash screen up until a saved sign-in has been checked. */
function HideSplashWhenReady() {
  const { ready } = useApp()
  useEffect(() => {
    if (ready) SplashScreen.hideAsync()
  }, [ready])
  return null
}

export default function RootLayout() {
  const [loaded] = useFonts({ DMSans_400Regular, DMSans_500Medium, DMSans_700Bold, Manrope_800ExtraBold })

  if (!loaded) return null

  return (
    <SafeAreaProvider>
      <AppStateProvider>
        <HideSplashWhenReady />
        <View style={{ flex: 1, backgroundColor: colors.pale }}>
          <StatusBar style="dark" />
          <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.pale } }}>
            <Stack.Screen name="index" />
            <Stack.Screen name="register" />
            {/* Email codes: finish signing up, or reset a forgotten password */}
            <Stack.Screen name="verify" />
            <Stack.Screen name="forgot" />
            {/* Tab screens swap without a slide, like a tab bar */}
            <Stack.Screen name="courses" options={{ animation: 'none', gestureEnabled: false }} />
            <Stack.Screen name="rounds" options={{ animation: 'none', gestureEnabled: false }} />
            <Stack.Screen name="stats" options={{ animation: 'none', gestureEnabled: false }} />
            <Stack.Screen name="profile" options={{ animation: 'none', gestureEnabled: false }} />
            <Stack.Screen name="scoring" options={{ gestureEnabled: false }} />
            <Stack.Screen name="shots" />
            <Stack.Screen name="round/[id]" />
            {/* Swing videos: record one for the next shot, or watch a saved one */}
            <Stack.Screen name="record" options={{ presentation: 'fullScreenModal', contentStyle: { backgroundColor: '#000' } }} />
            <Stack.Screen name="video" options={{ presentation: 'fullScreenModal', contentStyle: { backgroundColor: '#000' } }} />
          </Stack>
          <Toast />
        </View>
      </AppStateProvider>
    </SafeAreaProvider>
  )
}
