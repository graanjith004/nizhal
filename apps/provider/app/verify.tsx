import { Alert, Pressable, ScrollView, StyleSheet, Text } from "react-native";
import { router } from "expo-router";
import VerificationUploads, { useVerificationProgress } from "@/components/VerificationUploads";

// Signup step 2 of 2. Every new caregiver must upload a live selfie, a
// 1-minute intro video and a government ID before reaching Home. There is
// no skip: signup.tsx routes here whenever any of the three is missing.
export default function Verify() {
  const { complete, done } = useVerificationProgress();
  // TEMPORARY testing bypass (dev builds only). Remove before release.
  const canFinish = complete || __DEV__;

  function handleFinish() {
    if (!canFinish) {
      Alert.alert("Almost there", `Please upload all 3 documents to continue (${done} of 3 done).`);
      return;
    }
    router.replace("/home");
  }

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <Text style={styles.step}>Step 2 of 2</Text>
      <Text style={styles.heading}>Verify your identity</Text>
      <Text style={styles.intro}>
        Families trust us with their parents. Every caregiver uploads a photo, a short intro video and a government ID. Our team reviews them before you can accept jobs.
      </Text>

      <VerificationUploads />

      <Pressable accessibilityRole="button" style={[styles.button, !canFinish && styles.buttonDisabled]} onPress={handleFinish}>
        <Text style={styles.buttonText}>{canFinish ? "Finish sign-up" : `Upload all 3 to continue (${done}/3)`}</Text>
      </Pressable>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flexGrow: 1, padding: 24, paddingTop: 40, backgroundColor: "#FAF7F1" },
  step: { fontSize: 13, fontWeight: "700", color: "#126B68", textTransform: "uppercase", marginBottom: 6 },
  heading: { fontSize: 24, fontWeight: "700", color: "#203333", marginBottom: 10 },
  intro: { fontSize: 13, color: "#526463", lineHeight: 19, marginBottom: 8 },
  button: { backgroundColor: "#126B68", paddingVertical: 14, borderRadius: 8, alignItems: "center", marginTop: 28, marginBottom: 40 },
  buttonDisabled: { opacity: 0.5 },
  buttonText: { color: "#FFFFFF", fontSize: 16, fontWeight: "600" },
});
