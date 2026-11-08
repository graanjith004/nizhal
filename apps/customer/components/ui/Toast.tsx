import { useCallback, useEffect, useRef, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { colors, radius, spacing } from "@care-connect/shared";

type Kind = "success" | "error" | "info";

// Lightweight in-screen toast: const toast = useToast(); toast.show("Saved");
// and render {toast.element} last inside the screen.
export function useToast() {
  const [state, setState] = useState<{ message: string; kind: Kind } | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const show = useCallback((message: string, kind: Kind = "success") => {
    if (timer.current) clearTimeout(timer.current);
    setState({ message, kind });
    timer.current = setTimeout(() => setState(null), 2500);
  }, []);

  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current);
  }, []);

  const element = state ? (
    <View
      pointerEvents="none"
      accessibilityLiveRegion="polite"
      style={[styles.toast, state.kind === "error" ? styles.error : state.kind === "info" ? styles.info : styles.success]}
    >
      <Text style={styles.text}>{state.message}</Text>
    </View>
  ) : null;

  return { show, element };
}

const styles = StyleSheet.create({
  toast: {
    position: "absolute",
    left: spacing.gutter,
    right: spacing.gutter,
    bottom: spacing.xxl,
    borderRadius: radius.sm,
    padding: spacing.lg,
  },
  success: { backgroundColor: colors.success },
  error: { backgroundColor: colors.error },
  info: { backgroundColor: colors.text },
  text: { color: colors.onPrimary, fontSize: 15, fontWeight: "600" },
});
