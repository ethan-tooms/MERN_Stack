/** Shared layout and pieces for the signed-out screens (verify email, forgot password). */
import { Ionicons } from '@expo/vector-icons'
import { router } from 'expo-router'
import { useEffect, useState, type ReactNode } from 'react'
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import { Brand, Field, T } from '@/components/ui'
import { colors, shadow } from '@/theme'

/** Green header with a back button, then a white card for the form. */
export function AuthScreen({ title, subtitle, children, footer }: { title: string; subtitle: string; children: ReactNode; footer?: ReactNode }) {
  const insets = useSafeAreaInsets()
  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView style={{ flex: 1, backgroundColor: colors.pale }} keyboardShouldPersistTaps="handled">
        <View style={[s.header, { paddingTop: insets.top + 14 }]}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Back"
            onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))}
            style={s.back}>
            <Ionicons name="arrow-back" size={20} color={colors.white} />
          </Pressable>
          <View style={{ marginTop: 18 }}>
            <Brand />
          </View>
          <T weight="heading" style={s.title}>
            {title}
          </T>
          <T style={{ color: '#edf4ee', fontSize: 16, lineHeight: 22 }}>{subtitle}</T>
        </View>
        <View style={s.card}>{children}</View>
        {footer && <View style={[s.footer, { paddingBottom: insets.bottom + 24 }]}>{footer}</View>}
      </ScrollView>
    </KeyboardAvoidingView>
  )
}

/** The 6-digit code from the email. iOS offers it above the keyboard when it arrives in Mail. */
export function CodeField({ value, onChange, error, onComplete }: { value: string; onChange: (v: string) => void; error?: string; onComplete?: (code: string) => void }) {
  return (
    <Field
      label="6-digit code"
      icon="mail-unread-outline"
      value={value}
      onChangeText={(v) => {
        const digits = v.replace(/\D/g, '').slice(0, 6)
        onChange(digits)
        if (digits.length === 6) onComplete?.(digits)
      }}
      error={error}
      keyboardType="number-pad"
      textContentType="oneTimeCode"
      autoComplete="one-time-code"
      maxLength={6}
      placeholder="123456"
    />
  )
}

export function Alert({ text, tone = 'error' }: { text: string; tone?: 'error' | 'info' }) {
  const info = tone === 'info'
  return (
    <View style={[s.alert, info && { backgroundColor: '#e8f1ea' }]} accessibilityRole="alert">
      <Ionicons name={info ? 'mail-outline' : 'alert-circle-outline'} size={18} color={info ? colors.green : colors.error} />
      <T style={{ color: info ? '#24452f' : colors.error, flex: 1 }}>{text}</T>
    </View>
  )
}

/** Seconds left before another code can be sent (so the inbox isn't flooded). */
export function useCooldown(start: number) {
  const [left, setLeft] = useState(start)
  useEffect(() => {
    if (left <= 0) return
    const t = setTimeout(() => setLeft(left - 1), 1000)
    return () => clearTimeout(t)
  }, [left])
  return [left, setLeft] as const
}

/** How long to wait before "Send a new code" works again */
export const RESEND_WAIT = 30

export function TextLink({ title, onPress, disabled }: { title: string; onPress: () => void; disabled?: boolean }) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} disabled={disabled} hitSlop={8} style={{ alignSelf: 'center', marginTop: 16 }}>
      <T weight="bold" style={{ color: disabled ? colors.faint : colors.green }}>
        {title}
      </T>
    </Pressable>
  )
}

const s = StyleSheet.create({
  header: { backgroundColor: colors.green, paddingHorizontal: 30, paddingBottom: 62 },
  back: { width: 38, height: 38, borderRadius: 12, backgroundColor: '#ffffff1f', alignItems: 'center', justifyContent: 'center', marginLeft: -12 },
  title: { color: colors.white, fontSize: 32, letterSpacing: -1.2, marginTop: 24, marginBottom: 8 },
  card: { marginTop: -34, marginHorizontal: 18, padding: 22, borderRadius: 27, backgroundColor: colors.white, ...shadow },
  footer: { flexDirection: 'row', justifyContent: 'center', marginTop: 27 },
  alert: { flexDirection: 'row', alignItems: 'center', gap: 8, padding: 12, marginBottom: 14, borderRadius: 14, backgroundColor: '#fbecea' },
})
