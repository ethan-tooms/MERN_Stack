/**
 * Forgot password, in two steps:
 * 1. Username → the server emails a 6-digit reset code (#2b).
 * 2. Code + new password → saved (#2c); the golfer then signs in with it.
 * Param: login (prefilled from the sign-in screen).
 */
import { Ionicons } from '@expo/vector-icons'
import { router, useLocalSearchParams } from 'expo-router'
import { useState } from 'react'
import { Pressable } from 'react-native'

import { api, ApiError } from '@/api'
import { Alert, AuthScreen, CodeField, RESEND_WAIT, TextLink, useCooldown } from '@/components/auth'
import { Button, Field } from '@/components/ui'
import { useApp } from '@/state/app-state'

const errorText = (e: unknown) => (e instanceof ApiError ? e.message : 'Something went wrong. Please try again.')

export default function Forgot() {
  const params = useLocalSearchParams<{ login?: string }>()
  const { notify } = useApp()
  const [step, setStep] = useState<'request' | 'reset'>('request')
  const [login, setLogin] = useState(params.login ?? '')
  const [code, setCode] = useState('')
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [show, setShow] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [info, setInfo] = useState('')
  const [wait, setWait] = useCooldown(0)

  async function sendCode() {
    if (!login.trim()) return setError('Enter your username.')
    setBusy(true)
    setError('')
    try {
      setInfo(await api.forgotPassword(login))
      setStep('reset')
      setWait(RESEND_WAIT)
    } catch (e) {
      setError(errorText(e))
    } finally {
      setBusy(false)
    }
  }

  async function reset() {
    if (code.length !== 6) return setError('Enter all 6 digits of the code from the email.')
    if (password.length < 6) return setError('Your new password must be at least 6 characters.')
    if (password !== confirm) return setError("Passwords don't match.")
    setBusy(true)
    setError('')
    try {
      notify(await api.resetPassword(login, code, password))
      router.replace({ pathname: '/', params: { login: login.trim() } })
    } catch (e) {
      setError(errorText(e))
      setBusy(false)
    }
  }

  const eye = (
    <Pressable accessibilityRole="button" accessibilityLabel={show ? 'Hide passwords' : 'Show passwords'} onPress={() => setShow(!show)} hitSlop={8}>
      <Ionicons name={show ? 'eye-off-outline' : 'eye-outline'} size={22} color="#5a6861" />
    </Pressable>
  )

  if (step === 'request') {
    return (
      <AuthScreen title="Reset your password" subtitle="Enter your username and we'll email you a 6-digit code.">
        <Field
          label="Username"
          icon="person-outline"
          value={login}
          onChangeText={(v) => {
            setLogin(v)
            setError('')
          }}
          autoCapitalize="none"
          textContentType="username"
          onSubmitEditing={sendCode}
        />
        {!!error && <Alert text={error} />}
        <Button title="Email me a code  →" onPress={sendCode} busy={busy} disabled={!login.trim()} />
      </AuthScreen>
    )
  }

  return (
    <AuthScreen title="Choose a new password" subtitle="Enter the code from the email and your new password.">
      {!!info && <Alert text={info} tone="info" />}
      <CodeField
        value={code}
        onChange={(v) => {
          setCode(v)
          setError('')
        }}
      />
      <Field
        label="New password"
        icon="lock-closed-outline"
        value={password}
        onChangeText={(v) => {
          setPassword(v)
          setError('')
        }}
        secureTextEntry={!show}
        autoCapitalize="none"
        textContentType="newPassword"
        right={eye}
      />
      <Field
        label="Confirm new password"
        icon="lock-closed-outline"
        value={confirm}
        onChangeText={(v) => {
          setConfirm(v)
          setError('')
        }}
        secureTextEntry={!show}
        autoCapitalize="none"
        textContentType="newPassword"
        onSubmitEditing={reset}
      />
      {!!error && <Alert text={error} />}
      <Button title="Save new password  →" onPress={reset} busy={busy} disabled={code.length !== 6 || !password || !confirm} />
      <TextLink title={wait > 0 ? `Send a new code in ${wait}s` : 'Send a new code'} onPress={sendCode} disabled={busy || wait > 0} />
      <TextLink
        title="Use a different username"
        onPress={() => {
          setStep('request')
          setCode('')
          setInfo('')
          setError('')
        }}
      />
    </AuthScreen>
  )
}
