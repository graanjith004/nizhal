import { useEffect, useState } from "react";
import { Animated, StyleSheet, Text, View } from "react-native";
import { colors, radius, spacing, typography } from "@care-connect/shared";
import Button from "./Button";

// Pulsing grey card placeholders shown while the first data arrives.
export function SkeletonList({ count = 3, height = 96 }: { count?: number; height?: number }) {
  const [opacity] = useState(() => new Animated.Value(0.45));
  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(opacity, { toValue: 1, duration: 700, useNativeDriver: true }),
        Animated.timing(opacity, { toValue: 0.45, duration: 700, useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [opacity]);
  return (
    <View accessible accessibilityLabel="Loading" accessibilityRole="progressbar">
      {Array.from({ length: count }, (_, i) => (
        <Animated.View key={i} style={[styles.skeleton, { height, opacity }]} />
      ))}
    </View>
  );
}

export function EmptyState({ title, message, actionLabel, onAction }: {
  title: string; message?: string; actionLabel?: string; onAction?: () => void;
}) {
  return (
    <View style={styles.box}>
      <Text style={styles.title}>{title}</Text>
      {message ? <Text style={styles.message}>{message}</Text> : null}
      {actionLabel && onAction ? <Button label={actionLabel} onPress={onAction} style={styles.action} /> : null}
    </View>
  );
}

export function ErrorState({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <View style={[styles.box, styles.errorBox]} accessibilityRole="alert">
      <Text style={[styles.message, styles.errorText]}>{message}</Text>
      {onRetry ? <Button label="Try again" variant="secondary" onPress={onRetry} style={styles.action} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  skeleton: { backgroundColor: colors.surfaceMuted, borderRadius: radius.md, marginBottom: spacing.md },
  box: {
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.xl,
    alignItems: "center",
    marginVertical: spacing.md,
  },
  errorBox: { backgroundColor: colors.errorSoft, borderColor: colors.errorSoft },
  title: { ...typography.section, color: colors.text, textAlign: "center" },
  message: { ...typography.supporting, color: colors.textSecondary, textAlign: "center", marginTop: spacing.sm },
  errorText: { color: colors.error },
  action: { marginTop: spacing.lg, alignSelf: "stretch" },
});
