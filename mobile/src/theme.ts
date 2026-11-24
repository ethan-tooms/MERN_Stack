/** Colors, fonts and sizes from the Figma design ("PinPoint Mobile Design"). */

export const colors = {
  green: '#1d613e',
  deep: '#123f2b',
  darkPanel: '#102d20',
  pale: '#f4f6f1',
  white: '#ffffff',
  ink: '#102019',
  text: '#132019',
  muted: '#56645e',
  faint: '#7a857f',
  line: '#d9ded8',
  lineSoft: '#e6e9e6',
  chip: '#e6f2e9',
  chipText: '#23402f',
  gold: '#f4bd28',
  sand: '#e9dcae',
  fairway: '#8fc275',
  rough: '#5f9a64',
  greenSurface: '#b9e394',
  water: '#6fa8dc',
  danger: '#a43b2f',
  dangerLine: '#e3c1bc',
  error: '#b73c2f',
  up: '#238051',
  amber: '#a86c18',
} as const

export const fonts = {
  heading: 'Manrope_800ExtraBold',
  regular: 'DMSans_400Regular',
  medium: 'DMSans_500Medium',
  bold: 'DMSans_700Bold',
} as const

export const radius = { sm: 12, md: 16, lg: 22, xl: 28 } as const

export const shadow = {
  shadowColor: '#193925',
  shadowOpacity: 0.06,
  shadowRadius: 12,
  shadowOffset: { width: 0, height: 4 },
  elevation: 2,
} as const
