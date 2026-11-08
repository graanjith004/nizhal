import { Pressable, StyleSheet, Text, View } from "react-native";
import { addMinutesToTime, formatTimeDisplay, nowTime } from "@/utils/date";

type Props = {
  value: string; // "HH:MM", 24-hour, local
  onChange: (next: string) => void;
};

const FIXED_OPTIONS = [
  { label: "Morning", time: "09:00" },
  { label: "Afternoon", time: "14:00" },
  { label: "Evening", time: "18:00" },
];

export default function TimeStepper({ value, onChange }: Props) {
  // Computed fresh each render (not module-level) since "Now" moves with the clock.
  const quickOptions = [{ label: "Now", time: nowTime() }, ...FIXED_OPTIONS];

  return (
    <View>
      <View style={styles.row}>
        <Pressable accessibilityRole="button" style={styles.stepButton} onPress={() => onChange(addMinutesToTime(value, -30))}>
          <Text style={styles.stepText}>‹</Text>
        </Pressable>

        <View style={styles.timeBox}>
          <Text style={styles.timeText}>{formatTimeDisplay(value)}</Text>
        </View>

        <Pressable accessibilityRole="button" style={styles.stepButton} onPress={() => onChange(addMinutesToTime(value, 30))}>
          <Text style={styles.stepText}>›</Text>
        </Pressable>
      </View>

      <View style={styles.chipRow}>
        {quickOptions.map((opt) => {
          const active = opt.time === value;
          return (
            <Pressable accessibilityRole="button"
              key={opt.label}
              style={[styles.chip, active && styles.chipActive]}
              onPress={() => onChange(opt.time)}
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
  stepText: { fontSize: 20, color: "#203333", fontWeight: "600" },
  timeBox: {
    flex: 1,
    borderWidth: 1,
    borderColor: "#D9E2DE",
    borderRadius: 8,
    paddingVertical: 10,
    paddingHorizontal: 12,
    backgroundColor: "#FFFFFF",
    alignItems: "center",
  },
  timeText: { fontSize: 15, color: "#203333", fontWeight: "600" },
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
