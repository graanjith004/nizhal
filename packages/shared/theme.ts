// CareConnect design tokens, shared by both apps (handoff/chatgpt/ux-guide.md).
// Every text/background pair used in the apps passes WCAG AA (4.5:1) on
// `canvas` and `surface`. Use these instead of hard-coded hex values.

export const colors = {
  primary: "#126B68",
  primaryPressed: "#0E5653",
  onPrimary: "#FFFFFF",
  customerAccent: "#D97757", // decorative only (fails AA for small text)
  customerAccentText: "#A9472A", // AA-safe text version of the coral
  providerAccent: "#D6A04A", // decorative only
  providerAccentText: "#8A5A00", // AA-safe text version of the saffron
  canvas: "#FAF7F1",
  surface: "#FFFFFF",
  surfaceMuted: "#F1EEE7",
  primarySoft: "#E3F0EE",
  text: "#203333",
  textSecondary: "#526463",
  border: "#D9E2DE",
  success: "#237A57",
  successSoft: "#E4F2EA",
  warning: "#9A5B00",
  warningSoft: "#FFF4E0",
  error: "#B3261E",
  errorSoft: "#FBE9E7",
} as const;

export const spacing = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32, xxxl: 40, gutter: 20 } as const;

export const radius = { sm: 10, md: 16, lg: 24, pill: 999 } as const;

// Font sizes in sp; React Native Text scales them with the system font size
// (allowFontScaling defaults to true, so don't turn it off).
export const typography = {
  display: { fontSize: 30, lineHeight: 36, fontWeight: "700" },
  title: { fontSize: 26, lineHeight: 32, fontWeight: "700" },
  section: { fontSize: 20, lineHeight: 26, fontWeight: "600" },
  body: { fontSize: 17, lineHeight: 24, fontWeight: "400" },
  supporting: { fontSize: 15, lineHeight: 21, fontWeight: "400" },
  label: { fontSize: 14, lineHeight: 18, fontWeight: "600" },
  helper: { fontSize: 13, lineHeight: 18, fontWeight: "400" },
} as const;

export const MIN_TOUCH_TARGET = 48;

export const shadow = {
  card: { shadowColor: "#000000", shadowOpacity: 0.08, shadowRadius: 12, shadowOffset: { width: 0, height: 2 }, elevation: 2 },
} as const;

export const theme = { colors, spacing, radius, typography, shadow, MIN_TOUCH_TARGET } as const;
