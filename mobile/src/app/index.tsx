/** Login (the first screen). */
import { Ionicons } from '@expo/vector-icons'
import { router } from 'expo-router'
import { useState } from 'react'
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import { Brand, Button, Field, T } from '@/components/ui'
import { useApp } from '@/state/app-state'
import { colors, shadow } from '@/theme'

export default function Login() {
  const { signIn, notify } = useApp()
  const insets = useSafeAreaInsets()
  const [username, setUsername] = useState('alexmorgan')
  const [password, setPassword] = useState('pinpoint24')
  const [show, setShow] = useState(false)
  const [keep, setKeep] = useState(true)
  const [busy, setBusy] = useState(false)

  function submit() {
    if (!username.trim() || !password) return
    setBusy(true)
    // Sample data: later api.login(username, password) (#2), and save the token when "Keep me signed in" is on.
    setTimeout(() => {
      setBusy(false)
      signIn(username)
      router.replace('/courses')
    }, 700)
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView style={{ flex: 1, backgroundColor: colors.pale }} keyboardShouldPersistTaps="handled" bounces={false}>
        <View style={[s.hero, { paddingTop: insets.top + 40 }]}>
          <Brand />
          <T weight="heading" style={s.title}>
            Every shot,{'\n'}on the card.
          </T>
          <T style={s.subtitle}>Score live, tag your swings to the hole, and track your game.</T>
        </View>

        <View style={s.card}>
          <Field
            label="Username"
            icon="person-outline"
            value={username}
            onChangeText={setUsername}
            autoCapitalize="none"
            autoComplete="username"
            textContentType="username"
          />
          <Field
            label="Password"
            labelRight={
              <Pressable onPress={() => notify('Password reset link sent.')} hitSlop={8}>
                <T weight="bold" style={{ color: colors.green, marginBottom: 7 }}>
                  Forgot?
                </T>
              </Pressable>
            }
            icon="lock-closed-outline"
            value={password}
            onChangeText={setPassword}
            secureTextEntry={!show}
            autoCapitalize="none"
            textContentType="password"
            onSubmitEditing={submit}
            right={
              <Pressable accessibilityRole="button" accessibilityLabel="Show password" onPress={() => setShow(!show)} hitSlop={8}>
                <Ionicons name={show ? 'eye-off-outline' : 'eye-outline'} size={22} color="#5a6861" />
              </Pressable>
            }
          />
          <Pressable style={s.check} onPress={() => setKeep(!keep)} accessibilityRole="checkbox" accessibilityState={{ checked: keep }}>
            <View style={[s.box, keep && s.boxOn]}>{keep && <Ionicons name="checkmark" size={16} color={colors.white} />}</View>
            <T style={{ fontSize: 16 }}>Keep me signed in</T>
          </Pressable>
          <Button title="Sign in  →" onPress={submit} busy={busy} disabled={!username.trim() || !password} />
        </View>

        <View style={[s.footer, { paddingBottom: insets.bottom + 24 }]}>
          <T style={{ color: '#5c6963' }}>New to Pinpoint? </T>
          <Pressable onPress={() => router.push('/register')}>
            <T weight="bold" style={{ color: colors.green }}>
              Create an account
            </T>
          </Pressable>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  )
}

const s = StyleSheet.create({
  hero: { backgroundColor: colors.green, paddingHorizontal: 30, paddingBottom: 70 },
  title: { color: colors.white, fontSize: 42, lineHeight: 44, letterSpacing: -1.5, marginTop: 36, marginBottom: 12 },
  subtitle: { color: '#edf4ee', fontSize: 18, lineHeight: 26 },
  card: {
    marginTop: -34,
    marginHorizontal: 18,
    padding: 22,
    paddingTop: 26,
    borderRadius: 27,
    backgroundColor: colors.white,
    ...shadow,
  },
  check: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 16, marginTop: 2 },
  box: { width: 24, height: 24, borderRadius: 7, borderWidth: 1, borderColor: '#c9d1cb', alignItems: 'center', justifyContent: 'center' },
  boxOn: { backgroundColor: colors.green, borderColor: colors.green },
  footer: { flexDirection: 'row', justifyContent: 'center', marginTop: 27 },
})
