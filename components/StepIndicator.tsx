import { StyleSheet, Text, View } from "react-native";

type Props = {
  step: number; // 1-based
  total: number;
  label?: string;
};

export default function StepIndicator({ step, total, label }: Props) {
  return (
    <View style={styles.container}>
      <Text style={styles.text}>
        Step {step} of {total}
        {label ? ` — ${label}` : ""}
      </Text>
      <View style={styles.track}>
        {Array.from({ length: total }, (_, i) => (
          <View
            key={i}
            style={[styles.segment, i < step && styles.segmentActive]}
          />
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { marginBottom: 20 },
  text: { fontSize: 12, color: "#5A6672", marginBottom: 8, fontWeight: "600" },
  track: { flexDirection: "row", gap: 6 },
  segment: {
    flex: 1,
    height: 4,
    borderRadius: 2,
    backgroundColor: "#E5E8EB",
  },
  segmentActive: { backgroundColor: "#1D3D47" },
});
