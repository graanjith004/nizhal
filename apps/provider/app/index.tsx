import { View, Text, StyleSheet, Pressable } from "react-native";
import { Link } from "expo-router";

export default function Welcome() {
  return (
    <View style={styles.container}>
      <Text style={styles.title}>CareConnect Provider</Text>
      <Text style={styles.subtitle}>Find caregiving jobs near you and get paid for the care you give.</Text>

      <Link href="/signup" asChild>
        <Pressable style={styles.button}>
          <Text style={styles.buttonText}>Get Started</Text>
        </Pressable>
      </Link>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, justifyContent: "center", alignItems: "center", padding: 24, backgroundColor: "#F7F5F2" },
  title: { fontSize: 30, fontWeight: "700", color: "#1D3D47", marginBottom: 8, textAlign: "center" },
  subtitle: { fontSize: 15, color: "#5A6672", textAlign: "center", marginBottom: 32 },
  button: { backgroundColor: "#1D3D47", paddingVertical: 14, paddingHorizontal: 40, borderRadius: 8 },
  buttonText: { color: "#FFFFFF", fontSize: 16, fontWeight: "600" },
});
