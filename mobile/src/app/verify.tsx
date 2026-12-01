/**
 * Verify email: after creating an account (or signing in before verifying), the golfer types
 * the 6-digit code that was emailed to them. The right code signs them in (#1b).
 * Params: login, email (shown, and means a code was just sent), notice (why they're here).
 */
import { router, useLocalSearchParams } from 'expo-router'
import { useState } from 'react'
import { Pressable, View } from 'react-native'

import { api, ApiError } from '@/api'
import { Alert, AuthScreen, CodeField, RESEND_WAIT, TextLink, useCooldown } from '@/components/auth'
import { Button, Field, T } from '@/components/ui'
import { useApp } from '@/state/app-state'
import { colors } from '@/theme'

export default function Verify() {
  const params = useLocalSearchParams<{ login?: string; email?: string; notice?: string }>()
  const { verifyEmail, notify } = useApp()
  const [login, setLogin] = useState(params.login ?? '')
  const [code, setCode] = useState('')
  const [busy, setBusy] = useState(false)
  const [sending, setSending] = useState(false)
  const [error, setError] = useState('')
  const [info, setInfo] = useState(
    params.notice ?? (params.email ? `We sent a 6-digit code to ${params.email}. It works for 15 minutes.` : ''),
  )
  // A code was just sent when signing up: wait before offering another
  const [wait, setWait] = useCooldown(params.email ? RESEND_WAIT : 0)

  async function submit(value = code) {
    if (busy) return
    if (!login.trim()) return setError('Enter your username.')
    if (value.length !== 6) return setError('Enter all 6 digits of the code.')
    setBusy(true)
    setError('')
    try {
      await verifyEmail(login, value)
      notify('Email verified. Welcome to Pinpoint!')
      router.replace('/courses')
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'Something went wrong. Please try again.')
      setBusy(false)
    }
  }

  async function resend() {
    if (!login.trim()) return setError('Enter your username first.')
    setSending(true)
    setError('')
    try {
      setInfo(await api.resendCode(login))
      setCode('')
      setWait(RESEND_WAIT)
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'Something went wrong. Please try again.')
    } finally {
      setSending(false)
    }
  }

  return (
    <AuthScreen
      title="Check your email"
      subtitle="Enter the code we emailed you to finish creating your account."
      footer={
        <>
          <T style={{ color: '#5c6963' }}>Already verified? </T>
          <Pressable accessibilityRole="button" onPress={() => router.replace('/')}>
            <T weight="bold" style={{ color: colors.green }}>
              Sign in
            </T>
          </Pressable>
        </>
      }>
      {!!info && <Alert text={info} tone="info" />}
      {!params.login && (
        <Field label="Username" icon="person-outline" value={login} onChangeText={setLogin} autoCapitalize="none" textContentType="username" />
      )}
      <CodeField
        value={code}
        onChange={(v) => {
          setCode(v)
          setError('')
        }}
        onComplete={(v) => submit(v)}
      />
      {!!error && <Alert text={error} />}
      <Button title="Verify and sign in  →" onPress={() => submit()} busy={busy} disabled={code.length !== 6} />
      <View>
        <TextLink
          title={sending ? 'Sending…' : wait > 0 ? `Send a new code in ${wait}s` : "Didn't get it? Send a new code"}
          onPress={resend}
          disabled={sending || wait > 0}
        />
      </View>
    </AuthScreen>
  )
}
