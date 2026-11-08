import { ActivityIndicator, Pressable, StyleSheet, Text, type StyleProp, type ViewStyle } from "react-native";
import * as Haptics from "expo-haptics";
import { colors, MIN_TOUCH_TARGET, radius, spacing } from "@care-connect/shared";

type Variant = "primary" | "secondary" | "danger" | "text";
type Haptic = "light" | "success" | "warning" | false;

type Props = {
  label: string;
  onPress: () => void;
  variant?: Variant;
  loading?: boolean;
  disabled?: boolean;
  haptic?: Haptic;
  accessibilityLabel?: string;
  style?: StyleProp<ViewStyle>;
};

export function fireHaptic(kind: Haptic) {
  try {
    if (kind === "light") void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    else if (kind === "success") void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    else if (kind === "warning") void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
  } catch {
    // Haptics are a nicety (unsupported on web / some devices).
  }
}

// One button for the whole app: 48dp minimum, disabled + spinner while an
// async action runs (so it can't be double-submitted), light haptic on press.
export default function Button({
  label, onPress, variant = "primary", loading = false, disabled = false, haptic, accessibilityLabel, style,
}: Props) {
  const inactive = disabled || loading;
  const feedback: Haptic = haptic ?? (variant === "text" ? false : "light");
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ disabled: inactive, busy: loading }}
      disabled={inactive}
      onPress={() => {
        fireHaptic(feedback);
        onPress();
      }}
      style={({ pressed }) => [
        styles.base,
        styles[variant],
        pressed && !inactive && styles.pressed,
        inactive && styles.inactive,
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={variant === "primary" || variant === "danger" ? colors.onPrimary : colors.primary} />
      ) : (
        <Text style={[styles.label, styles[`${variant}Label`]]}>{label}</Text>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    minHeight: MIN_TOUCH_TARGET,
    borderRadius: radius.sm,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    alignItems: "center",
    justifyContent: "center",
  },
  primary: { backgroundColor: colors.primary },
  secondary: { backgroundColor: colors.surface, borderWidth: 1.5, borderColor: colors.primary },
  danger: { backgroundColor: colors.error },
  text: { backgroundColor: "transparent", paddingHorizontal: spacing.sm },
  pressed: { opacity: 0.85 },
  inactive: { opacity: 0.5 },
  label: { fontSize: 16, fontWeight: "600" },
  primaryLabel: { color: colors.onPrimary },
  secondaryLabel: { color: colors.primary },
  dangerLabel: { color: colors.onPrimary },
  textLabel: { color: colors.primary, textDecorationLine: "underline" },
});
