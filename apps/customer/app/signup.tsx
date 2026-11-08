import { useState } from "react";
import { View, Text, TextInput, StyleSheet, Pressable, Alert, Keyboard } from "react-native";
import { router } from "expo-router";
import { setUser } from "@/store/userSlice";
import { useDispatch } from "react-redux";
import { Platform } from "react-native";
import * as Notifications from "expo-notifications";
import Constants from "expo-constants";
import {
  sanitizeFreeText,
  FIELD_LIMITS,
  signUpWithEmail,
  signInWithEmail,
  signOutUser,
  authErrorMessage,
  saveUserProfile,
  getUserProfile,
  savePushToken,
} from "@care-connect/shared";

type Mode = "signup" | "signin";

export default function SignUp() {
  const [mode, setMode] = useState<Mode>("signup");
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const dispatch = useDispatch();

  async function handleContinue() {
    const cleanName = sanitizeFreeText(name, FIELD_LIMITS.name);
    const trimmedPhone = phone.trim();

    if (!email.trim() || !password) {
      Alert.alert("Missing info", "Please enter your email and password.");
      return;
    }
    if (mode === "signup" && (!cleanName || !trimmedPhone)) {
      Alert.alert("Missing info", "Please enter your name and phone number.");
      return;
    }

    Keyboard.dismiss();
    setSubmitting(true);
    try {
      // The Firebase Auth uid is the customer's id everywhere: users/{uid}
      // and every request's ownerId -- the value firestore.rules checks.
      if (mode === "signup") {
        const id = await signUpWithEmail(email, password);
        await saveUserProfile(id, { name: cleanName, phone: trimmedPhone });
        dispatch(setUser({ id, name: cleanName, phone: trimmedPhone }));
        await registerPushToken();
      } else {
        const id = await signInWithEmail(email, password);
        const profile = await getUserProfile(id);
        if (!profile) {
          // A caregiver account (or a half-finished signup) has no customer
          // profile -- don't let it into the customer app half-initialized.
          await signOutUser();
          Alert.alert("No customer account", "This email isn't registered as a customer. Please sign up.");
          return;
        }
        dispatch(setUser({ id, name: profile.name, phone: profile.phone }));
      }
      router.replace("/home");
    } catch (err) {
      console.log("Customer auth failed:", err);
      Alert.alert(mode === "signup" ? "Couldn't create account" : "Couldn't sign in", authErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <View style={styles.container}>
      <Text style={styles.heading}>{mode === "signup" ? "Create your account" : "Welcome back"}</Text>

      {mode === "signup" && (
        <>
          <Text style={styles.label}>Your name</Text>
          <TextInput style={styles.input} placeholder="e.g. Raanjith" value={name} onChangeText={setName} />

          <Text style={styles.label}>Phone number</Text>
          <TextInput style={styles.input} placeholder="e.g. 9876543210" value={phone} onChangeText={setPhone} keyboardType="phone-pad" />
        </>
      )}

      <Text style={styles.label}>Email</Text>
      <TextInput
        style={styles.input}
        placeholder="you@example.com"
        value={email}
        onChangeText={setEmail}
        keyboardType="email-address"
        autoCapitalize="none"
        autoComplete="email"
      />

      <Text style={styles.label}>Password</Text>
      <TextInput
        style={styles.input}
        placeholder="At least 6 characters"
        value={password}
        onChangeText={setPassword}
        secureTextEntry
        autoCapitalize="none"
      />

      <Pressable style={[styles.button, submitting && styles.buttonDisabled]} onPress={handleContinue} disabled={submitting}>
        <Text style={styles.buttonText}>
          {submitting ? "Please wait..." : mode === "signup" ? "Create account" : "Sign in"}
        </Text>
      </Pressable>

      <Pressable style={styles.switchMode} onPress={() => setMode(mode === "signup" ? "signin" : "signup")}>
        <Text style={styles.switchModeText}>
          {mode === "signup" ? "Already have an account? Sign in" : "New here? Create an account"}
        </Text>
      </Pressable>
    </View>
  );
}

async function registerPushToken() {
  try {
    if (Platform.OS === "android") {
      await Notifications.setNotificationChannelAsync("default", {
        name: "Default",
        importance: Notifications.AndroidImportance.DEFAULT,
      });
    }
    const { status: existingStatus } = await Notifications.getPermissionsAsync();
    const { status } = existingStatus === "granted"
      ? { status: existingStatus }
      : await Notifications.requestPermissionsAsync();
    if (status !== "granted") return;

    const projectId = Constants.easConfig?.projectId ?? Constants.expoConfig?.extra?.eas?.projectId;
    if (!projectId) throw new Error("EAS project ID is missing from app configuration.");
    const token = (await Notifications.getExpoPushTokenAsync({ projectId })).data;
    await savePushToken("customer", token);
  } catch (error) {
    // Push setup is optional and must not interrupt a successful signup.
    console.warn("Could not register customer push notifications:", error);
  }
}

const styles = StyleSheet.create({
  container: { flex: 1, padding: 24, justifyContent: "center", backgroundColor: "#F7F5F2" },
  heading: { fontSize: 24, fontWeight: "700", color: "#1D3D47", marginBottom: 24 },
  label: { fontSize: 13, color: "#5A6672", marginBottom: 6, marginTop: 14 },
  input: { borderWidth: 1, borderColor: "#D8DCE1", borderRadius: 8, paddingVertical: 10, paddingHorizontal: 12, fontSize: 15, backgroundColor: "#FFFFFF" },
  button: { backgroundColor: "#1D3D47", paddingVertical: 14, borderRadius: 8, alignItems: "center", marginTop: 28 },
  buttonDisabled: { opacity: 0.6 },
  buttonText: { color: "#FFFFFF", fontSize: 16, fontWeight: "600" },
  switchMode: { marginTop: 18, alignItems: "center" },
  switchModeText: { color: "#1D3D47", fontSize: 13, textDecorationLine: "underline" },
});
