import { useState } from "react";
import { View, Text, TextInput, StyleSheet, Pressable, Alert, Keyboard } from "react-native";
import { router } from "expo-router";
import { setUser } from "@/store/userSlice";
import { useDispatch } from "react-redux";
import { sanitizeFreeText, FIELD_LIMITS, ensureAuthenticatedUid } from "@care-connect/shared";

export default function SignUp() {
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const dispatch = useDispatch();

  async function handleContinue() {
    const cleanName = sanitizeFreeText(name, FIELD_LIMITS.name);
    const trimmedPhone = phone.trim();

    if (!cleanName || !trimmedPhone) {
      Alert.alert("Missing info", "Please enter your name and phone number.");
      return;
    }

    Keyboard.dismiss();
    setSubmitting(true);
    try {
      // A real, Firebase-verified identity (replaces the old name+phone
      // hash, which had nothing behind it security rules could check) --
      // name/phone are now just profile info, not identity material.
      const id = await ensureAuthenticatedUid();
      dispatch(setUser({ id, name: cleanName, phone: trimmedPhone }));
      router.replace("/home");
    } catch (err) {
      console.log("Signup failed to authenticate:", err);
      Alert.alert("Something went wrong", "Please check your connection and try again.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <View style={styles.container}>
      <Text style={styles.heading}>Create your account</Text>

      <Text style={styles.label}>Your name</Text>
      <TextInput style={styles.input} placeholder="e.g. Raanjith" value={name} onChangeText={setName} />

      <Text style={styles.label}>Phone number</Text>
      <TextInput style={styles.input} placeholder="e.g. 9876543210" value={phone} onChangeText={setPhone} keyboardType="phone-pad" />

      <Pressable style={[styles.button, submitting && styles.buttonDisabled]} onPress={handleContinue} disabled={submitting}>
        <Text style={styles.buttonText}>{submitting ? "Creating..." : "Continue"}</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, padding: 24, justifyContent: "center", backgroundColor: "#F7F5F2" },
  heading: { fontSize: 24, fontWeight: "700", color: "#1D3D47", marginBottom: 24 },
  label: { fontSize: 13, color: "#5A6672", marginBottom: 6, marginTop: 14 },
  input: { borderWidth: 1, borderColor: "#D8DCE1", borderRadius: 8, paddingVertical: 10, paddingHorizontal: 12, fontSize: 15, backgroundColor: "#FFFFFF" },
  button: { backgroundColor: "#1D3D47", paddingVertical: 14, borderRadius: 8, alignItems: "center", marginTop: 28 },
  buttonDisabled: { opacity: 0.6 },
  buttonText: { color: "#FFFFFF", fontSize: 16, fontWeight: "600" },
});