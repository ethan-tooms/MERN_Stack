/** Register (#1). The server emails a 6-digit code; the Verify screen finishes signing up. */
import { Ionicons } from '@expo/vector-icons'
import { router } from 'expo-router'
import { useState } from 'react'
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import { ApiError } from '@/api'
import { Brand, Button, Field, T } from '@/components/ui'
import { useApp } from '@/state/app-state'
import { colors, shadow } from '@/theme'

type Form = { firstName: string; lastName: string; username: string; email: string; password: string; confirm: string }

export default function Register() {
  const { register } = useApp()
  const insets = useSafeAreaInsets()
  const [form, setForm] = useState<Form>({ firstName: '', lastName: '', username: '', email: '', password: '', confirm: '' })
  const [errors, setErrors] = useState<Partial<Record<keyof Form, string>>>({})
  const [show, setShow] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const set = (key: keyof Form) => (v: string) => {
    setForm((f) => ({ ...f, [key]: v }))
    setErrors((e) => ({ ...e, [key]: undefined }))
    setError('')
  }

  async function submit() {
    if (busy) return
    const e: Partial<Record<keyof Form, string>> = {}
    if (!form.firstName.trim()) e.firstName = 'Required'
    if (!form.lastName.trim()) e.lastName = 'Required'
    if (!form.username.trim()) e.username = 'Choose a username.'
    if (!form.email.includes('@')) e.email = 'Enter a valid email address.'
    if (form.password.length < 6) e.password = 'Use at least 6 characters.'
    if (form.confirm !== form.password) e.confirm = "Passwords don't match."
    setErrors(e)
    if (Object.keys(e).length) return
    setBusy(true)
    setError('')
    try {
      // #1 POST /api/auth/register — creates the user and emails a code to verify the address
      await register({
        firstName: form.firstName.trim(),
        lastName: form.lastName.trim(),
        login: form.username.trim(),
        email: form.email.trim(),
        password: form.password,
      })
      router.replace({ pathname: '/verify', params: { login: form.username.trim(), email: form.email.trim() } })
    } catch (err) {
      if (err instanceof ApiError && err.status === 409) setErrors({ username: 'That username is taken. Try another.' })
      else setError(err instanceof ApiError ? err.message : 'Something went wrong. Please try again.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView style={{ flex: 1, backgroundColor: colors.pale }} keyboardShouldPersistTaps="handled">
        <View style={[s.header, { paddingTop: insets.top + 14 }]}>
          <Pressable accessibilityRole="button" accessibilityLabel="Back to sign in" onPress={() => router.back()} style={s.back}>
            <Ionicons name="arrow-back" size={20} color={colors.white} />
          </Pressable>
          <View style={{ marginTop: 18 }}>
            <Brand />
          </View>
          <T weight="heading" style={s.title}>
            Create your account
          </T>
          <T style={{ color: '#edf4ee', fontSize: 16 }}>Start logging rounds in under a minute.</T>
        </View>

        <View style={s.card}>
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <View style={{ flex: 1 }}>
              <Field label="First name" icon="person-outline" value={form.firstName} onChangeText={set('firstName')} error={errors.firstName} textContentType="givenName" />
            </View>
            <View style={{ flex: 1 }}>
              <Field label="Last name" icon="person-outline" value={form.lastName} onChangeText={set('lastName')} error={errors.lastName} textContentType="familyName" />
            </View>
          </View>
          <Field label="Username" icon="person-outline" value={form.username} onChangeText={set('username')} error={errors.username} autoCapitalize="none" textContentType="username" />
          <Field label="Email" icon="mail-outline" value={form.email} onChangeText={set('email')} error={errors.email} autoCapitalize="none" keyboardType="email-address" textContentType="emailAddress" />
          <Field label="Password" icon="lock-closed-outline" value={form.password} onChangeText={set('password')} error={errors.password} secureTextEntry={!show} autoCapitalize="none" textContentType="newPassword" />
          <Field label="Confirm password" icon="lock-closed-outline" value={form.confirm} onChangeText={set('confirm')} error={errors.confirm} secureTextEntry={!show} autoCapitalize="none" textContentType="newPassword" />
          <Pressable style={s.check} onPress={() => setShow(!show)} accessibilityRole="checkbox" accessibilityState={{ checked: show }}>
            <View style={[s.box, show && s.boxOn]}>{show && <Ionicons name="checkmark" size={16} color={colors.white} />}</View>
            <T style={{ fontSize: 16 }}>Show passwords</T>
          </Pressable>
          {!!error && (
            <View style={s.alert} accessibilityRole="alert">
              <Ionicons name="alert-circle-outline" size={18} color={colors.error} />
              <T style={{ color: colors.error, flex: 1 }}>{error}</T>
            </View>
          )}
          <Button title="Create account  →" onPress={submit} busy={busy} />
        </View>

        <View style={[s.footer, { paddingBottom: insets.bottom + 24 }]}>
          <T style={{ color: '#5c6963' }}>Already have an account? </T>
          <Pressable accessibilityRole="button" onPress={() => router.back()}>
            <T weight="bold" style={{ color: colors.green }}>
              Sign in
            </T>
          </Pressable>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  )
}

const s = StyleSheet.create({
  header: { backgroundColor: colors.green, paddingHorizontal: 30, paddingBottom: 62 },
  back: { width: 38, height: 38, borderRadius: 12, backgroundColor: '#ffffff1f', alignItems: 'center', justifyContent: 'center', marginLeft: -12 },
  title: { color: colors.white, fontSize: 32, letterSpacing: -1.2, marginTop: 24, marginBottom: 8 },
  card: { marginTop: -34, marginHorizontal: 18, padding: 22, borderRadius: 27, backgroundColor: colors.white, ...shadow },
  check: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 16 },
  box: { width: 24, height: 24, borderRadius: 7, borderWidth: 1, borderColor: '#c9d1cb', alignItems: 'center', justifyContent: 'center' },
  boxOn: { backgroundColor: colors.green, borderColor: colors.green },
  footer: { flexDirection: 'row', justifyContent: 'center', marginTop: 27 },
  alert: { flexDirection: 'row', alignItems: 'center', gap: 8, padding: 12, marginBottom: 14, borderRadius: 14, backgroundColor: '#fbecea' },
})
