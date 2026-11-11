/** Shared building blocks matching the Figma design. */
import { Ionicons } from '@expo/vector-icons'
import { router } from 'expo-router'
import { useEffect, useRef, type ComponentProps, type ReactNode } from 'react'
import {
  ActivityIndicator,
  Alert,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  type StyleProp,
  type TextInputProps,
  type TextStyle,
  type ViewStyle,
} from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import type { HoleScore } from '@/api'
import { useApp } from '@/state/app-state'
import { colors, fonts, radius, shadow } from '@/theme'

export type IconName = ComponentProps<typeof Ionicons>['name']

/* ---------- Text ---------- */

export function T({
  style,
  children,
  weight = 'regular',
  numberOfLines,
}: {
  style?: StyleProp<TextStyle>
  children: ReactNode
  weight?: keyof typeof fonts
  numberOfLines?: number
}) {
  return (
    <Text numberOfLines={numberOfLines} style={[{ fontFamily: fonts[weight], color: colors.text }, style]}>
      {children}
    </Text>
  )
}

export const Label = ({ children, style }: { children: ReactNode; style?: StyleProp<TextStyle> }) => (
  <T weight="bold" style={[ui.label, style]}>
    {children}
  </T>
)

/* ---------- Buttons ---------- */

export function Button({
  title,
  onPress,
  variant = 'primary',
  disabled,
  busy,
  icon,
  style,
}: {
  title: string
  onPress?: () => void
  variant?: 'primary' | 'secondary' | 'danger'
  disabled?: boolean
  busy?: boolean
  icon?: IconName
  style?: StyleProp<ViewStyle>
}) {
  const fg = variant === 'primary' ? colors.white : variant === 'danger' ? colors.danger : colors.green
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={title}
      disabled={disabled || busy}
      onPress={onPress}
      style={({ pressed }) => [
        ui.button,
        variant === 'primary' && { backgroundColor: colors.green, borderColor: colors.green },
        variant === 'danger' && { borderColor: colors.dangerLine },
        (disabled || busy) && { opacity: 0.45 },
        pressed && { opacity: 0.8 },
        style,
      ]}>
      {busy ? (
        <ActivityIndicator color={fg} />
      ) : (
        <View style={ui.row}>
          {icon && <Ionicons name={icon} size={20} color={fg} style={{ marginRight: 8 }} />}
          <T weight="bold" style={{ color: fg, fontSize: 17 }}>
            {title}
          </T>
        </View>
      )}
    </Pressable>
  )
}

export function Chip({ label, active, onPress }: { label: string; active?: boolean; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: !!active }}
      onPress={onPress}
      style={[ui.chip, active && { backgroundColor: colors.green, borderColor: colors.green }]}>
      <T weight="bold" style={{ fontSize: 14, color: active ? colors.white : colors.text }}>
        {label}
      </T>
    </Pressable>
  )
}

/* ---------- Inputs ---------- */

export function Field({
  label,
  labelRight,
  icon,
  error,
  right,
  ...input
}: TextInputProps & { label: string; labelRight?: ReactNode; icon?: IconName; error?: string; right?: ReactNode }) {
  return (
    <View style={{ marginBottom: 14 }}>
      <View style={[ui.row, { justifyContent: 'space-between' }]}>
        <T weight="bold" style={ui.fieldLabel}>
          {label}
        </T>
        {labelRight}
      </View>
      <View style={[ui.field, !!error && { borderColor: colors.error }]}>
        {icon && <Ionicons name={icon} size={20} color="#5a6861" />}
        <TextInput
          accessibilityLabel={label}
          placeholderTextColor="#9aa59f"
          style={ui.input}
          autoCorrect={false}
          {...input}
        />
        {right}
      </View>
      {!!error && <T style={ui.error}>{error}</T>}
    </View>
  )
}

/** Pinpoint logo + name (white, for the green headers). */
export function Brand() {
  return (
    <View style={[ui.row, { gap: 11 }]}>
      <View style={ui.brandMark}>
        <Ionicons name="flag-outline" size={24} color={colors.green} />
      </View>
      <T weight="heading" style={{ color: colors.white, fontSize: 23 }}>
        Pinpoint
      </T>
    </View>
  )
}

/* ---------- Layout ---------- */

export function Card({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[ui.card, style]}>{children}</View>
}

/** Scrolling tab screen with the bottom tab bar. */
export function TabScreen({
  active,
  children,
  footer,
}: {
  active: 'play' | 'rounds' | 'stats' | 'profile'
  children: ReactNode
  footer?: ReactNode
}) {
  const insets = useSafeAreaInsets()
  return (
    <View style={{ flex: 1, backgroundColor: colors.pale }}>
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ paddingTop: insets.top + 18, paddingHorizontal: 18, paddingBottom: 140 }}>
        {children}
      </ScrollView>
      {footer}
      <BottomNav active={active} />
    </View>
  )
}

const tabs = [
  { key: 'play', label: 'Play', icon: 'flag-outline', href: '/courses' },
  { key: 'rounds', label: 'Rounds', icon: 'document-text-outline', href: '/rounds' },
  { key: 'stats', label: 'Stats', icon: 'stats-chart-outline', href: '/stats' },
  { key: 'profile', label: 'Profile', icon: 'person-outline', href: '/profile' },
] as const

export function BottomNav({ active }: { active: string }) {
  const insets = useSafeAreaInsets()
  return (
    <View style={[ui.nav, { paddingBottom: Math.max(insets.bottom, 10) }]}>
      {tabs.map((t) => {
        const on = t.key === active
        return (
          <Pressable
            key={t.key}
            accessibilityRole="tab"
            accessibilityState={{ selected: on }}
            onPress={() => !on && router.replace(t.href)}
            style={ui.navItem}>
            <Ionicons name={t.icon} size={24} color={on ? colors.green : '#56645e'} />
            <T weight={on ? 'bold' : 'medium'} style={{ fontSize: 12, color: on ? colors.green : '#56645e' }}>
              {t.label}
            </T>
          </Pressable>
        )
      })}
    </View>
  )
}

/* ---------- Sheet (bottom modal) ---------- */

export function Sheet({
  visible,
  title,
  onClose,
  children,
}: {
  visible: boolean
  title: string
  onClose: () => void
  children: ReactNode
}) {
  const insets = useSafeAreaInsets()
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={ui.backdrop} onPress={onClose} accessibilityLabel="Close" />
      <View style={[ui.sheet, { paddingBottom: insets.bottom + 20 }]}>
        <View style={ui.handle} />
        <View style={[ui.row, { justifyContent: 'space-between', marginBottom: 14 }]}>
          <T weight="heading" style={{ fontSize: 23 }}>
            {title}
          </T>
          <Pressable accessibilityRole="button" accessibilityLabel="Close" onPress={onClose} style={ui.closeBtn}>
            <Ionicons name="close" size={24} color={colors.text} />
          </Pressable>
        </View>
        <ScrollView>{children}</ScrollView>
      </View>
    </Modal>
  )
}

/* ---------- Toast (pop-up message, closes itself) ---------- */

export function Toast() {
  const { notice, clearNotice } = useApp()
  const insets = useSafeAreaInsets()
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  useEffect(() => {
    if (!notice) return
    timer.current = setTimeout(clearNotice, 2600)
    return () => clearTimeout(timer.current)
  }, [notice, clearNotice])
  if (!notice) return null
  return (
    <Pressable
      accessibilityRole="alert"
      onPress={clearNotice}
      style={[ui.toast, { bottom: insets.bottom + 92 }]}>
      <T weight="medium" style={{ color: colors.white, textAlign: 'center' }}>
        {notice}
      </T>
    </Pressable>
  )
}

/** Yes / no question. Uses the native alert on iPhone, the browser's on web preview. */
export function confirm(title: string, message: string, ok: string, onOk: () => void, destructive = false) {
  if (Platform.OS === 'web') {
    if (window.confirm(`${title}\n\n${message}`)) onOk()
    return
  }
  Alert.alert(title, message, [
    { text: 'Cancel', style: 'cancel' },
    { text: ok, style: destructive ? 'destructive' : 'default', onPress: onOk },
  ])
}

/* ---------- Scorecard table (front / back nine) ---------- */

export function ScoreTable({
  score,
  current,
  onPick,
}: {
  score: HoleScore[]
  current?: number
  onPick?: (index: number) => void
}) {
  const nines = Array.from({ length: Math.ceil(score.length / 9) }, (_, n) =>
    score.slice(n * 9, n * 9 + 9).map((h, k) => ({ h, i: n * 9 + k })),
  )
  const sum = (items: { h: HoleScore }[], f: (h: HoleScore) => number | null) =>
    items.reduce((t, { h }) => t + (f(h) ?? 0), 0)
  return (
    <View style={{ gap: 12 }}>
      {nines.map((nine, n) => {
        const played = nine.some(({ h }) => h.strokes != null)
        return (
          <View key={n} style={ui.table}>
            <View style={[ui.tRow, { backgroundColor: colors.green }]}>
              <T weight="bold" style={[ui.tHead, ui.tFirst, { color: '#cedcd3' }]}>
                {n ? 'Back' : 'Front'}
              </T>
              {nine.map(({ i }) => (
                <Pressable accessibilityRole="button"
                  key={i}
                  disabled={!onPick}
                  onPress={() => onPick?.(i)}
                  style={[ui.tCell, current === i && { backgroundColor: '#ffffff2e', borderRadius: 8 }]}>
                  <T weight="bold" style={ui.tHead}>
                    {i + 1}
                  </T>
                </Pressable>
              ))}
              <T weight="bold" style={[ui.tHead, ui.tLast, { color: '#cedcd3', backgroundColor: 'transparent' }]}>
                {n ? 'IN' : 'OUT'}
              </T>
            </View>
            {(
              [
                ['Par', (h: HoleScore) => h.par],
                ['Score', (h: HoleScore) => h.strokes],
                ['Putts', (h: HoleScore) => (h.strokes != null ? (h.putts ?? 0) : null)],
              ] as const
            ).map(([name, f]) => (
              <View key={name} style={[ui.tRow, { borderTopWidth: 1, borderTopColor: '#eef1ee' }]}>
                <T weight="bold" style={[ui.tFirst, { fontSize: 12, color: colors.muted }]}>
                  {name}
                </T>
                {nine.map(({ h, i }) => (
                  <T key={i} weight={name === 'Score' ? 'bold' : 'regular'} style={ui.tCellText}>
                    {f(h) ?? '–'}
                  </T>
                ))}
                <T weight="bold" style={[ui.tCellText, ui.tLast]}>
                  {name === 'Par' || played ? sum(nine, f) : '–'}
                </T>
              </View>
            ))}
          </View>
        )
      })}
    </View>
  )
}

/** A simple drawn hole. PLACEHOLDER for the real OpenStreetMap hole layout later. */
export function HoleArt({ style }: { style?: StyleProp<ViewStyle> }) {
  return (
    <View style={[{ backgroundColor: colors.rough, overflow: 'hidden' }, style]} pointerEvents="none">
      <View style={[art.fairway, { left: '6%', top: '42%', width: '58%', transform: [{ rotate: '-8deg' }] }]} />
      <View style={[art.fairway, { left: '46%', top: '32%', width: '40%', transform: [{ rotate: '-18deg' }] }]} />
      <View style={[art.bunker, { left: '30%', top: '22%' }]} />
      <View style={[art.bunker, { left: '68%', top: '62%' }]} />
      <View style={[art.tee, { left: '6%', top: '50%' }]} />
      <View style={[art.green, { left: '80%', top: '26%' }]} />
      <View style={[art.flagPole, { left: '87%', top: '14%' }]} />
      <View style={[art.flag, { left: '87.5%', top: '14%' }]} />
    </View>
  )
}

const art = StyleSheet.create({
  fairway: { position: 'absolute', height: 46, borderRadius: 23, backgroundColor: colors.fairway },
  bunker: { position: 'absolute', width: 32, height: 18, borderRadius: 9, backgroundColor: colors.sand },
  tee: { position: 'absolute', width: 22, height: 16, borderRadius: 5, backgroundColor: '#a9d68c' },
  green: { position: 'absolute', width: 54, height: 40, borderRadius: 20, backgroundColor: colors.greenSurface },
  flagPole: { position: 'absolute', width: 2, height: 30, backgroundColor: colors.white },
  flag: { position: 'absolute', width: 14, height: 10, backgroundColor: colors.gold },
})

export const ui = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center' },
  brandMark: { width: 44, height: 44, borderRadius: 13, backgroundColor: colors.white, alignItems: 'center', justifyContent: 'center' },
  label: { color: '#64716b', fontSize: 12, letterSpacing: 1, marginBottom: 6 },
  button: {
    minHeight: 56,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.white,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 18,
  },
  chip: {
    height: 38,
    paddingHorizontal: 14,
    borderRadius: 19,
    borderWidth: 1,
    borderColor: '#d2d9d3',
    backgroundColor: colors.white,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 6,
  },
  fieldLabel: { color: '#3f4d46', marginBottom: 7, fontSize: 15 },
  field: {
    height: 56,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderWidth: 1,
    borderColor: '#d2d8d2',
    borderRadius: 17,
    paddingHorizontal: 14,
    backgroundColor: colors.white,
  },
  input: { flex: 1, minWidth: 0, fontSize: 17, fontFamily: fonts.regular, color: colors.text, height: '100%' },
  error: { color: colors.error, marginTop: 5, fontSize: 13 },
  card: { backgroundColor: colors.white, borderRadius: radius.lg, padding: 16, ...shadow },
  nav: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    flexDirection: 'row',
    paddingTop: 10,
    backgroundColor: colors.white,
    borderTopWidth: 1,
    borderTopColor: colors.lineSoft,
  },
  navItem: { flex: 1, alignItems: 'center', gap: 3 },
  backdrop: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: '#07160e88' },
  sheet: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    maxHeight: '85%',
    backgroundColor: colors.white,
    borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
    paddingHorizontal: 20,
    paddingTop: 10,
  },
  handle: { alignSelf: 'center', width: 44, height: 5, borderRadius: 3, backgroundColor: '#c8d1cb', marginBottom: 10 },
  closeBtn: { width: 44, height: 44, borderRadius: 22, backgroundColor: '#f0f3ef', alignItems: 'center', justifyContent: 'center' },
  toast: {
    position: 'absolute',
    left: 20,
    right: 20,
    padding: 14,
    borderRadius: 14,
    backgroundColor: colors.ink,
    ...shadow,
  },
  table: { borderWidth: 1, borderColor: '#e3e8e3', borderRadius: 16, overflow: 'hidden' },
  tRow: { flexDirection: 'row', alignItems: 'center', minHeight: 32 },
  tFirst: { width: 46, paddingLeft: 8 },
  tLast: { width: 34, textAlign: 'center', backgroundColor: colors.pale, alignSelf: 'stretch', paddingTop: 7 },
  tCell: { flex: 1, alignItems: 'center', paddingVertical: 6 },
  tHead: { color: colors.white, fontSize: 13, textAlign: 'center' },
  tCellText: { flex: 1, textAlign: 'center', fontSize: 13 },
})
