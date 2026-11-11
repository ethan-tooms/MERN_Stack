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
import { AppStateProvider } from '@/state/app-state'
import { colors } from '@/theme'

SplashScreen.preventAutoHideAsync()

export default function RootLayout() {
  const [loaded] = useFonts({ DMSans_400Regular, DMSans_500Medium, DMSans_700Bold, Manrope_800ExtraBold })

  useEffect(() => {
    if (loaded) SplashScreen.hideAsync()
  }, [loaded])

  if (!loaded) return null

  return (
    <SafeAreaProvider>
      <AppStateProvider>
        <View style={{ flex: 1, backgroundColor: colors.pale }}>
          <StatusBar style="dark" />
          <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.pale } }}>
            <Stack.Screen name="index" />
            <Stack.Screen name="register" />
            {/* Tab screens swap without a slide, like a tab bar */}
            <Stack.Screen name="courses" options={{ animation: 'none', gestureEnabled: false }} />
            <Stack.Screen name="rounds" options={{ animation: 'none', gestureEnabled: false }} />
            <Stack.Screen name="stats" options={{ animation: 'none', gestureEnabled: false }} />
            <Stack.Screen name="profile" options={{ animation: 'none', gestureEnabled: false }} />
            <Stack.Screen name="scoring" options={{ gestureEnabled: false }} />
            <Stack.Screen name="shots" />
            <Stack.Screen name="round/[id]" />
          </Stack>
          <Toast />
        </View>
      </AppStateProvider>
    </SafeAreaProvider>
  )
}
