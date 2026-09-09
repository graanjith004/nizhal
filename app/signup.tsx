import { useState } from "react";
import { View, Text, TextInput, StyleSheet, Pressable, Alert } from "react-native";
import { router } from "expo-router";
import { setUser } from "@/store/userSlice";
import { useDispatch } from "react-redux";

export default function SignUp() {
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
    const dispatch = useDispatch();
    
function generateDummyId() {
  return `local-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}
  function handleContinue() {
    if (!name.trim() || !phone.trim()) {
      Alert.alert("Missing info", "Please enter your name and phone number.");
      return;
    }
    dispatch(setUser({ id: generateDummyId(), name }));
    router.push("/home");
  }

  return (
    <View style={styles.container}>
      <Text style={styles.heading}>Create your account</Text>

      <Text style={styles.label}>Your name</Text>
      <TextInput style={styles.input} placeholder="e.g. Raanjith" value={name} onChangeText={setName} />

      <Text style={styles.label}>Phone number</Text>
      <TextInput style={styles.input} placeholder="e.g. 9876543210" value={phone} onChangeText={setPhone} keyboardType="phone-pad" />

      <Pressable style={styles.button} onPress={handleContinue}>
        <Text style={styles.buttonText}>Continue</Text>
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
  buttonText: { color: "#FFFFFF", fontSize: 16, fontWeight: "600" },
});