import { useState } from "react";
import { Text, TextInput, StyleSheet, Pressable, Alert, Keyboard, ScrollView } from "react-native";
import { router } from "expo-router";
import { useDispatch } from "react-redux";
import { setCaregiver, setCaregiverProfile } from "@/store/caregiverSlice";
import {
  sanitizeFreeText,
  FIELD_LIMITS,
  CARE_TYPE_DESCRIPTIONS,
  CAREGIVER_ROLE_DETAILS,
  saveCaregiverToFirestore,
  getCaregiverFromFirestore,
  hasAllVerificationDocuments,
  signUpWithEmail,
  signInWithEmail,
  signOutUser,
  authErrorMessage,
  type Caregiver,
} from "@care-connect/shared";
import { registerPushToken } from "@/lib/pushRegistration";

const CARE_TYPES = Object.keys(CARE_TYPE_DESCRIPTIONS);

type Mode = "signup" | "signin";

export default function SignUp() {
  const [mode, setMode] = useState<Mode>("signup");
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [careTypesOffered, setCareTypesOffered] = useState<string[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const dispatch = useDispatch();

  function toggleCareType(careType: string) {
    setCareTypesOffered((prev) =>
      prev.includes(careType) ? prev.filter((c) => c !== careType) : [...prev, careType],
    );
  }

  // Redux only knows the signup form's fields, so merge in the real profile
  // (online status, KYC, verification status) read back from Firestore.
  function loadProfile(profile: Caregiver) {
    dispatch(setCaregiver({
      id: profile.id,
      name: profile.name,
      phone: profile.phone,
      careTypesOffered: profile.careTypesOffered,
    }));
    dispatch(setCaregiverProfile({
      isOnline: profile.isOnline ?? false,
      currentLocation: profile.currentLocation ?? null,
      verificationStatus: profile.verificationStatus,
      idNumber: profile.idNumber ?? null,
      emergencyContactPhone: profile.emergencyContactPhone ?? null,
      photoUrl: profile.photoUrl ?? null,
      videoUrl: profile.videoUrl ?? null,
      governmentProofUrl: profile.governmentProofUrl ?? null,
    }));
  }

  async function handleContinue() {
    const cleanName = sanitizeFreeText(name, FIELD_LIMITS.name);
    const trimmedPhone = phone.trim();

    if (!email.trim() || !password) {
      Alert.alert("Missing info", "Please enter your email and password.");
      return;
    }
    if (mode === "signup") {
      if (!cleanName || !trimmedPhone) {
        Alert.alert("Missing info", "Please enter your name and phone number.");
        return;
      }
      if (careTypesOffered.length === 0) {
        Alert.alert("Pick at least one", "Select at least one type of care you can offer.");
        return;
      }
    }

    Keyboard.dismiss();
    setSubmitting(true);
    try {
      // The Firebase Auth uid is the caregiver's id everywhere:
      // caregivers/{uid} and requests' caregiverId -- the value
      // firestore.rules checks.
      let id: string;
      if (mode === "signup") {
        id = await signUpWithEmail(email, password);
        await saveCaregiverToFirestore(id, { name: cleanName, phone: trimmedPhone, careTypesOffered });
      } else {
        id = await signInWithEmail(email, password);
      }

      const profile = await getCaregiverFromFirestore(id);
      if (!profile) {
        // A customer account has no caregiver profile -- keep it out.
        await signOutUser();
        Alert.alert("No caregiver account", "This email isn't registered as a caregiver. Please sign up.");
        return;
      }
      void registerPushToken(id);
      loadProfile(profile);
      // Step 2 of 2: photo, 1-minute video and government ID are mandatory
      // for every new caregiver. A returning caregiver who already uploaded
      // all three goes straight to Home.
      router.replace(hasAllVerificationDocuments(profile) ? "/home" : "/verify");
    } catch (err) {
      console.log("Caregiver auth failed:", err);
      Alert.alert(mode === "signup" ? "Couldn't create account" : "Couldn't sign in", authErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <ScrollView contentContainerStyle={styles.container}>
      {mode === "signup" && <Text style={styles.step}>Step 1 of 2</Text>}
      <Text style={styles.heading}>{mode === "signup" ? "Create your caregiver account" : "Welcome back"}</Text>

      {mode === "signup" && (
        <>
          <Text style={styles.label}>Your name</Text>
          <TextInput style={styles.input} placeholder="e.g. Priya" value={name} onChangeText={setName} />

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

      {mode === "signup" && (
        <>
          <Text style={styles.label}>What kind of care can you offer?</Text>
          {CARE_TYPES.map((careType) => {
            const selected = careTypesOffered.includes(careType);
            const details = CAREGIVER_ROLE_DETAILS[careType];
            return (
              <Pressable accessibilityRole="button"
                key={careType}
                style={[styles.checkRow, selected && styles.checkRowSelected]}
                onPress={() => toggleCareType(careType)}
              >
                <Text style={[styles.checkLabel, selected && styles.checkLabelSelected]}>
                  {selected ? "✓ " : ""}{careType}
                </Text>
                {details ? (
                  <>
                    <Text style={styles.taglineText}>{details.tagline}</Text>
                    <Text style={styles.roleText}>{details.role}</Text>
                    {details.duties.map((duty) => (
                      <Text key={duty} style={styles.dutyText}>• {duty}</Text>
                    ))}
                    <Text style={styles.requirementText}>{details.requirement}</Text>
                  </>
                ) : null}
              </Pressable>
            );
          })}
        </>
      )}

      <Pressable accessibilityRole="button" style={[styles.button, submitting && styles.buttonDisabled]} onPress={handleContinue} disabled={submitting}>
        <Text style={styles.buttonText}>
          {submitting ? "Please wait..." : mode === "signup" ? "Continue to verification" : "Sign in"}
        </Text>
      </Pressable>

      <Pressable accessibilityRole="button" style={styles.switchMode} onPress={() => setMode(mode === "signup" ? "signin" : "signup")}>
        <Text style={styles.switchModeText}>
          {mode === "signup" ? "Already have an account? Sign in" : "New caregiver? Create an account"}
        </Text>
      </Pressable>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flexGrow: 1, padding: 24, justifyContent: "center", backgroundColor: "#FAF7F1" },
  step: { fontSize: 13, fontWeight: "700", color: "#126B68", textTransform: "uppercase", marginBottom: 6 },
  heading: { fontSize: 24, fontWeight: "700", color: "#203333", marginBottom: 24 },
  label: { fontSize: 13, color: "#526463", marginBottom: 6, marginTop: 14 },
  input: { borderWidth: 1, borderColor: "#D9E2DE", borderRadius: 8, paddingVertical: 10, paddingHorizontal: 12, fontSize: 15, backgroundColor: "#FFFFFF" },
  checkRow: { borderWidth: 1, borderColor: "#D9E2DE", borderRadius: 8, paddingVertical: 12, paddingHorizontal: 14, marginTop: 8, backgroundColor: "#FFFFFF" },
  checkRowSelected: { borderColor: "#203333", backgroundColor: "#E3F0EE" },
  checkLabel: { fontSize: 14, color: "#203333" },
  checkLabelSelected: { fontWeight: "600" },
  taglineText: { fontSize: 15, fontWeight: "700", color: "#126B68", marginTop: 4 },
  roleText: { fontSize: 13, color: "#203333", marginTop: 6, lineHeight: 18 },
  dutyText: { fontSize: 13, color: "#526463", marginTop: 3, lineHeight: 17, paddingLeft: 4 },
  requirementText: { fontSize: 13, color: "#8A5A00", fontStyle: "italic", marginTop: 6, lineHeight: 17 },
  button: { backgroundColor: "#126B68", paddingVertical: 14, borderRadius: 8, alignItems: "center", marginTop: 28 },
  buttonDisabled: { opacity: 0.6 },
  buttonText: { color: "#FFFFFF", fontSize: 16, fontWeight: "600" },
  switchMode: { marginTop: 18, alignItems: "center" },
  switchModeText: { color: "#203333", fontSize: 13, textDecorationLine: "underline" },
});
