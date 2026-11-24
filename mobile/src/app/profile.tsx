/** Profile: account details (read-only until Edit profile), My bag, Log out. */
import { router } from 'expo-router'
import { useState } from 'react'
import { Pressable, StyleSheet, TextInput, View } from 'react-native'

import { ALL_CLUBS, ApiError } from '@/api'
import type { Club, User } from '@/api'
import { Button, Card, confirm, T, TabScreen } from '@/components/ui'
import { formatPhone } from '@/lib/golf'
import { useApp } from '@/state/app-state'
import { colors, fonts } from '@/theme'

type Form = Pick<User, 'firstName' | 'lastName' | 'email' | 'phone'>

export default function Profile() {
  const { user, updateProfile, signOut, notify } = useApp()
  const [editing, setEditing] = useState(false)
  const [form, setForm] = useState<Form | null>(null)
  const [errors, setErrors] = useState<{ email?: string; phone?: string }>({})
  const [saving, setSaving] = useState(false)

  if (!user) return null
  const current: Form = { firstName: user.firstName, lastName: user.lastName, email: user.email, phone: user.phone }
  const f = form ?? current
  const dirty = JSON.stringify(f) !== JSON.stringify(current)
  const initials = `${user.firstName[0] ?? ''}${user.lastName[0] ?? ''}` || user.login.slice(0, 2).toUpperCase()

  function startEdit() {
    setForm(current)
    setErrors({})
    setEditing(true)
  }

  function cancel() {
    setForm(null)
    setErrors({})
    setEditing(false)
  }

  function save() {
    const e: typeof errors = {}
    if (!f.email.includes('@')) e.email = 'Enter a valid email address.'
    if (f.phone && f.phone.replace(/\D/g, '').length !== 10) e.phone = 'Enter a 10-digit phone number.'
    setErrors(e)
    if (Object.keys(e).length) return
    send()
  }

  // #4 api.updateProfile with only the fields that changed. The form stays open if the
  // server refuses (e.g. "Please enter a valid email."), with its message shown.
  async function send() {
    const changes = Object.fromEntries(
      (Object.keys(f) as (keyof Form)[]).filter((k) => f[k] !== current[k]).map((k) => [k, f[k]]),
    ) as Partial<Form>
    setSaving(true)
    try {
      await updateProfile(changes)
      setForm(null)
      setEditing(false)
      notify('Profile saved')
    } catch (err) {
      notify(err instanceof ApiError ? err.message : "Couldn't save your profile. Please try again.")
    } finally {
      setSaving(false)
    }
  }

  // #4 api.updateProfile({ bag }). The bag changes at once and goes back if the server refuses.
  function toggleClub(club: Club) {
    const bag = user!.bag
    let next: Club[]
    if (bag.includes(club)) {
      if (bag.length === 1) return notify('Keep at least one club in your bag.')
      next = bag.filter((c) => c !== club)
    } else {
      if (bag.length >= 14) return notify('A bag holds 14 clubs at most.')
      next = ALL_CLUBS.filter((c) => c === club || bag.includes(c))
    }
    updateProfile({ bag: next }).catch((err) =>
      notify(err instanceof ApiError ? `Bag not saved. ${err.message}` : "Couldn't save your bag. Please try again."),
    )
  }

  const field = (key: keyof Form, label: string, opts: { keyboard?: 'email-address' | 'phone-pad'; half?: boolean } = {}) => (
    <View style={[{ marginBottom: 12 }, opts.half && { flex: 1 }]}>
      <T weight="bold" style={s.label}>
        {label}
      </T>
      {editing ? (
        <>
          <TextInput
            accessibilityLabel={label}
            value={key === 'phone' ? formatPhone(f.phone) : f[key]}
            onChangeText={(v) => {
              setForm({ ...f, [key]: key === 'phone' ? formatPhone(v) : v })
              if (key === 'email' || key === 'phone') setErrors((e) => ({ ...e, [key]: undefined }))
            }}
            placeholder={key === 'phone' ? '(555) 555-5555' : undefined}
            placeholderTextColor="#9aa59f"
            keyboardType={opts.keyboard}
            autoCapitalize={key === 'email' ? 'none' : 'words'}
            autoCorrect={false}
            style={[s.input, !!errors[key as 'email' | 'phone'] && { borderColor: colors.error }]}
          />
          {!!errors[key as 'email' | 'phone'] && <T style={s.error}>{errors[key as 'email' | 'phone']}</T>}
        </>
      ) : (
        <T weight="bold" style={s.value}>
          {(key === 'phone' ? formatPhone(user.phone) : user[key]) || 'Not set'}
        </T>
      )}
    </View>
  )

  return (
    <TabScreen active="profile">
      <View style={s.header}>
        <View style={s.avatar}>
          <T weight="heading" style={{ color: colors.white, fontSize: 22 }}>
            {initials}
          </T>
        </View>
        <View>
          <T weight="heading" style={{ fontSize: 24 }}>
            {user.firstName} {user.lastName}
          </T>
          <T style={{ color: colors.muted }}>@{user.login}</T>
        </View>
      </View>

      <Card>
        <View style={s.cardHead}>
          <T weight="heading" style={{ fontSize: 17 }}>
            Account
          </T>
          {!editing && (
            <Pressable accessibilityRole="button" onPress={startEdit} style={s.edit}>
              <T weight="bold" style={{ color: colors.green, fontSize: 13 }}>
                Edit profile
              </T>
            </Pressable>
          )}
        </View>
        <View style={{ flexDirection: 'row', gap: 10 }}>
          {field('firstName', 'First name', { half: true })}
          {field('lastName', 'Last name', { half: true })}
        </View>
        <View style={{ marginBottom: 12 }}>
          <T weight="bold" style={s.label}>
            Username
          </T>
          {editing ? (
            <TextInput value={user.login} editable={false} style={[s.input, { color: colors.faint, backgroundColor: colors.pale }]} />
          ) : (
            <T weight="bold" style={s.value}>
              @{user.login}
            </T>
          )}
        </View>
        {field('email', 'Email', { keyboard: 'email-address' })}
        {field('phone', 'Phone', { keyboard: 'phone-pad' })}
        {editing && (
          <View style={{ flexDirection: 'row', gap: 9, marginTop: 4 }}>
            <Button title="Cancel" variant="secondary" onPress={cancel} style={{ flex: 1 }} />
            <Button title="Save changes" onPress={save} disabled={!dirty || saving} busy={saving} style={{ flex: 1.4 }} />
          </View>
        )}
      </Card>

      <Card style={{ marginTop: 11 }}>
        <View style={s.cardHead}>
          <T weight="heading" style={{ fontSize: 17 }}>
            My bag
          </T>
          <T weight="bold" style={{ color: colors.muted, fontSize: 13 }}>
            {user.bag.length} / 14 clubs
          </T>
        </View>
        <T style={{ color: '#6b7771', fontSize: 13, marginBottom: 10 }}>Tap to add or remove. These clubs show in the shot logger.</T>
        <View style={s.bag}>
          {ALL_CLUBS.map((club) => {
            const on = user.bag.includes(club)
            return (
              <Pressable
                key={club}
                onPress={() => toggleClub(club)}
                accessibilityRole="button"
                accessibilityState={{ selected: on }}
                style={[s.club, on && { backgroundColor: colors.green, borderColor: colors.green }]}>
                <T weight="bold" style={{ fontSize: 13, color: on ? colors.white : colors.muted }}>
                  {club}
                </T>
              </Pressable>
            )
          })}
        </View>
      </Card>

      <Button
        title="Log out"
        variant="danger"
        style={{ marginTop: 14 }}
        onPress={() =>
          confirm('Log out of Pinpoint?', 'You can sign back in any time.', 'Log out', () => {
            signOut()
            notify('Logged out')
            router.replace('/')
          })
        }
      />
    </TabScreen>
  )
}

const s = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', gap: 14, marginTop: 10, marginBottom: 16, marginHorizontal: 2 },
  avatar: { width: 62, height: 62, borderRadius: 31, backgroundColor: colors.green, alignItems: 'center', justifyContent: 'center' },
  cardHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 },
  edit: { paddingVertical: 8, paddingHorizontal: 12, borderRadius: 12, backgroundColor: colors.chip },
  label: { color: colors.muted, fontSize: 12, letterSpacing: 0.5, marginBottom: 5, marginLeft: 2 },
  value: { fontSize: 16, marginLeft: 2 },
  input: { height: 46, paddingHorizontal: 13, borderWidth: 1, borderColor: '#d2d8d2', borderRadius: 14, backgroundColor: colors.white, fontSize: 16, fontFamily: fonts.regular, color: colors.text },
  error: { color: colors.error, fontSize: 13, marginTop: 4, marginLeft: 2 },
  bag: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  club: { width: '15%', flexGrow: 1, height: 40, borderRadius: 12, borderWidth: 1, borderColor: '#d2d9d3', backgroundColor: colors.white, alignItems: 'center', justifyContent: 'center' },
})
