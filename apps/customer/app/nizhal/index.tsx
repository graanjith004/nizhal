// Nizhal: today's check-in with your parent, and anything waiting for your tap.
// For the demo the family member types what the parent said; in the full
// product the words come from Nizhal's daily voice call.

import {
  colors,
  decideNizhalApproval,
  NIZHAL_DEMO_CIRCLE_ID,
  NIZHAL_DEMO_PARENT_ID,
  radius,
  runNizhalCheckIn,
  spacing,
  subscribeToNizhalApprovals,
  subscribeToNizhalDay,
  todayInIndia,
  typography,
  type NizhalApproval,
  type NizhalDay,
  type NizhalStatus,
} from "@care-connect/shared";
import { Stack } from "expo-router";
import { useEffect, useState } from "react";
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import Button from "@/components/ui/Button";
import { ErrorState } from "@/components/ui/States";

const STATUS_STYLE: Record<NizhalStatus, { label: string; text: string; bg: string }> = {
  green: { label: "All good today", text: colors.success, bg: colors.successSoft },
  amber: { label: "Worth a look", text: colors.warning, bg: colors.warningSoft },
  red: { label: "Needs you now", text: colors.error, bg: colors.errorSoft },
};

export default function NizhalScreen() {
  const parentId = NIZHAL_DEMO_PARENT_ID;
  const [day, setDay] = useState<NizhalDay | null>(null);
  const [approvals, setApprovals] = useState<NizhalApproval[]>([]);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [message, setMessage] = useState("");
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState<string | null>(null);
  const [deciding, setDeciding] = useState<string | null>(null);

  useEffect(() => {
    const date = todayInIndia();
    const fail = () => setLoadError("We couldn't load today's check-in. Check your connection and try again.");
    const offDay = subscribeToNizhalDay(parentId, date, setDay, fail);
    const offApprovals = subscribeToNizhalApprovals(NIZHAL_DEMO_CIRCLE_ID, setApprovals, fail);
    return () => {
      offDay();
      offApprovals();
    };
  }, [parentId]);

  const send = async () => {
    setSending(true);
    setSendError(null);
    try {
      await runNizhalCheckIn(parentId, message);
      setMessage("");
    } catch (e) {
      setSendError(e instanceof Error ? e.message : "Nizhal couldn't take that check-in. Try again.");
    } finally {
      setSending(false);
    }
  };

  const decide = async (id: string, decision: "approved" | "declined") => {
    setDeciding(id);
    try {
      await decideNizhalApproval(id, decision);
    } catch {
      setSendError("That didn't go through. Try again.");
    } finally {
      setDeciding(null);
    }
  };

  const status = STATUS_STYLE[day?.status ?? "green"];

  return (
    <KeyboardAvoidingView style={styles.container} behavior={Platform.OS === "ios" ? "padding" : undefined}>
      <Stack.Screen options={{ title: "Nizhal" }} />
      <ScrollView contentContainerStyle={styles.content}>
        {loadError ? <ErrorState message={loadError} /> : null}

        <View
          style={[styles.statusCard, { backgroundColor: status.bg }]}
          accessible
          accessibilityRole="summary"
          accessibilityLabel={`Today's status: ${status.label}. ${day?.summary ?? "No check-in yet today."}`}
        >
          <Text style={[styles.statusLabel, { color: status.text }]}>{status.label}</Text>
          <Text style={styles.statusSummary}>{day?.summary ?? "No check-in yet today."}</Text>
        </View>

        {approvals.map((a) => (
          <View key={a.id} style={styles.approval} accessible={false}>
            <Text style={styles.approvalText}>
              {a.tool === "bookCaregiverVisit" ? "Book a caregiver visit?" : "Change the care plan?"}
              {a.costInr !== null ? ` ₹${a.costInr.toLocaleString("en-IN")}` : ""}
            </Text>
            <Text style={styles.approvalReason}>{a.reason}</Text>
            <View style={styles.row}>
              <Button
                label="Approve"
                onPress={() => decide(a.id, "approved")}
                loading={deciding === a.id}
                accessibilityLabel={`Approve: ${a.reason}`}
                style={styles.rowButton}
              />
              <Button
                label="Not now"
                variant="secondary"
                onPress={() => decide(a.id, "declined")}
                disabled={deciding === a.id}
                accessibilityLabel={`Not now: ${a.reason}`}
                style={styles.rowButton}
              />
            </View>
          </View>
        ))}

        <Text style={styles.sectionLabel}>{"Today's conversation"}</Text>
        {(day?.turns ?? []).map((t, i) => (
          <View
            key={`${t.at}-${i}`}
            style={[styles.bubble, t.from === "parent" ? styles.parentBubble : styles.nizhalBubble]}
            accessible
            accessibilityLabel={`${t.from === "parent" ? "Parent" : "Nizhal"} said: ${t.text}`}
          >
            <Text style={styles.bubbleText}>{t.text}</Text>
          </View>
        ))}
      </ScrollView>

      <View style={styles.composer}>
        {sendError ? <Text style={styles.error} accessibilityLiveRegion="polite">{sendError}</Text> : null}
        <TextInput
          value={message}
          onChangeText={setMessage}
          placeholder="What did your parent say? (Tamil or English)"
          placeholderTextColor={colors.textSecondary}
          style={styles.input}
          multiline
          maxLength={1000}
          accessibilityLabel="What your parent said"
        />
        <Button label="Send to Nizhal" onPress={send} loading={sending} disabled={!message.trim()} />
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.canvas },
  content: { padding: spacing.gutter, paddingBottom: spacing.xxl },
  statusCard: { borderRadius: radius.md, padding: spacing.lg, marginBottom: spacing.lg },
  statusLabel: { ...typography.label, marginBottom: spacing.xs },
  statusSummary: { ...typography.section, color: colors.text },
  approval: { backgroundColor: colors.surface, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, padding: spacing.lg, marginBottom: spacing.lg },
  approvalText: { ...typography.section, color: colors.text },
  approvalReason: { ...typography.supporting, color: colors.textSecondary, marginTop: spacing.xs },
  row: { flexDirection: "row", gap: spacing.md, marginTop: spacing.md },
  rowButton: { flex: 1 },
  sectionLabel: { ...typography.label, color: colors.textSecondary, marginBottom: spacing.sm },
  bubble: { borderRadius: radius.md, padding: spacing.md, marginBottom: spacing.sm, maxWidth: "85%" },
  parentBubble: { backgroundColor: colors.surface, alignSelf: "flex-start", borderWidth: 1, borderColor: colors.border },
  nizhalBubble: { backgroundColor: colors.primarySoft, alignSelf: "flex-end" },
  // Parent-facing text at 18pt or larger.
  bubbleText: { fontSize: 18, lineHeight: 26, color: colors.text },
  composer: { padding: spacing.gutter, borderTopWidth: 1, borderTopColor: colors.border, backgroundColor: colors.surface, gap: spacing.sm },
  input: { minHeight: 56, fontSize: 18, lineHeight: 24, color: colors.text, borderWidth: 1, borderColor: colors.border, borderRadius: radius.sm, padding: spacing.md },
  error: { ...typography.supporting, color: colors.error },
});
