import { Pressable, StyleSheet, Text, View } from "react-native";
import { addDaysISO, formatDateDisplay, todayISO } from "@/utils/date";

type Props = {
  value: string; // ISO date, YYYY-MM-DD
  onChange: (next: string) => void;
};

const QUICK_OPTIONS = [
  { label: "Today", offset: 0 },
  { label: "Tomorrow", offset: 1 },
  { label: "In 3 days", offset: 3 },
];

export default function DateStepper({ value, onChange }: Props) {
  const today = todayISO();
  const canGoBack = value > today;

  return (
    <View>
      <View style={styles.row}>
        <Pressable accessibilityRole="button"
          style={[styles.stepButton, !canGoBack && styles.stepButtonDisabled]}
          onPress={() => canGoBack && onChange(addDaysISO(value, -1))}
          disabled={!canGoBack}
        >
          <Text style={[styles.stepText, !canGoBack && styles.stepTextDisabled]}>‹</Text>
        </Pressable>

        <View style={styles.dateBox}>
          <Text style={styles.dateText}>{formatDateDisplay(value)}</Text>
        </View>

        <Pressable accessibilityRole="button" style={styles.stepButton} onPress={() => onChange(addDaysISO(value, 1))}>
          <Text style={styles.stepText}>›</Text>
        </Pressable>
      </View>

      <View style={styles.chipRow}>
        {QUICK_OPTIONS.map((opt) => {
          const optDate = addDaysISO(today, opt.offset);
          const active = optDate === value;
          return (
            <Pressable accessibilityRole="button"
              key={opt.label}
              style={[styles.chip, active && styles.chipActive]}
              onPress={() => onChange(optDate)}
            >
              <Text style={[styles.chipText, active && styles.chipTextActive]}>
                {opt.label}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", gap: 10 },
  stepButton: {
    width: 40,
    height: 40,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: "#D9E2DE",
    backgroundColor: "#FFFFFF",
    alignItems: "center",
    justifyContent: "center",
  },
  stepButtonDisabled: { opacity: 0.4 },
  stepText: { fontSize: 20, color: "#203333", fontWeight: "600" },
  stepTextDisabled: { color: "#526463" },
  dateBox: {
    flex: 1,
    borderWidth: 1,
    borderColor: "#D9E2DE",
    borderRadius: 8,
    paddingVertical: 10,
    paddingHorizontal: 12,
    backgroundColor: "#FFFFFF",
    alignItems: "center",
  },
  dateText: { fontSize: 15, color: "#203333", fontWeight: "600" },
  chipRow: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 10 },
  chip: {
    borderWidth: 1,
    borderColor: "#D9E2DE",
    borderRadius: 20,
    paddingVertical: 6,
    paddingHorizontal: 12,
    backgroundColor: "#FFFFFF",
  },
  chipActive: { backgroundColor: "#126B68", borderColor: "#203333" },
  chipText: { fontSize: 13, color: "#526463" },
  chipTextActive: { color: "#FFFFFF", fontWeight: "600" },
});
