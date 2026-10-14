import { useState } from "react";
import { Text, TextInput, StyleSheet, Pressable, Alert, Keyboard, ScrollView } from "react-native";
import { router } from "expo-router";
import { useDispatch } from "react-redux";
import { setCaregiver, setCaregiverProfile } from "@/store/caregiverSlice";
import { sanitizeFreeText, FIELD_LIMITS, CARE_TYPE_DESCRIPTIONS, CAREGIVER_ROLE_DETAILS, saveCaregiverToFirestore, getCaregiverFromFirestore, hasAllVerificationDocuments } from "@care-connect/shared";

const CARE_TYPES = Object.keys(CARE_TYPE_DESCRIPTIONS);

function hashString(str: string): string {
  let hash = 5381;
  for (let i = 0; i < str.length; i++) {
    hash = (hash * 33) ^ str.charCodeAt(i);
  }
  return (hash >>> 0).toString(36);
}

// Prefixed "cg-" (rather than the Customer app's "local-") so a caregiver
// and a customer signing up with the same name/phone on the same device
// never collide on the same dummy id — they're stored in separate
// Firestore collections ("caregivers" vs implied by "requests".ownerId),
// but keeping the id spaces distinct avoids any future confusion too.
function generateDummyId(name: string, phone: string) {
  return `cg-${hashString(name.trim().toLowerCase() + "|" + phone.trim())}`;
}

export default function SignUp() {
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [careTypesOffered, setCareTypesOffered] = useState<string[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const dispatch = useDispatch();

  function toggleCareType(careType: string) {
    setCareTypesOffered((prev) =>
      prev.includes(careType) ? prev.filter((c) => c !== careType) : [...prev, careType],
    );
  }

  async function handleContinue() {
    const cleanName = sanitizeFreeText(name, FIELD_LIMITS.name);
    const trimmedPhone = phone.trim();

    if (!cleanName || !trimmedPhone) {
      Alert.alert("Missing info", "Please enter your name and phone number.");
      return;
    }
    if (careTypesOffered.length === 0) {
      Alert.alert("Pick at least one", "Select at least one type of care you can offer.");
      return;
    }

    Keyboard.dismiss();
    const id = generateDummyId(cleanName, trimmedPhone);

    setSubmitting(true);
    try {
      await saveCaregiverToFirestore(id, { name: cleanName, phone: trimmedPhone, careTypesOffered });
      dispatch(setCaregiver({ id, name: cleanName, phone: trimmedPhone, careTypesOffered }));

      // saveCaregiverToFirestore uses merge:true, so a returning caregiver
      // (same name+phone -> same deterministic id) keeps whatever they'd
      // already set before -- online status, KYC id number, emergency
      // contact, verification status. Redux only knows this signup form's
      // fields though, so read the real profile back and merge it in
      // rather than leaving those at this slice's hardcoded defaults.
      const profile = await getCaregiverFromFirestore(id);
      if (profile) {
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
      // Step 2 of 2: photo, 1-minute video and government ID are mandatory
      // for every new caregiver. A returning caregiver who already uploaded
      // all three goes straight to Home.
      router.replace(hasAllVerificationDocuments(profile) ? "/home" : "/verify");
    } catch (err) {
      console.log("Caregiver signup failed:", err);
      Alert.alert("Something went wrong", "Please check your connection and try again.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <Text style={styles.step}>Step 1 of 2</Text>
      <Text style={styles.heading}>Create your caregiver account</Text>

      <Text style={styles.label}>Your name</Text>
      <TextInput style={styles.input} placeholder="e.g. Priya" value={name} onChangeText={setName} />

      <Text style={styles.label}>Phone number</Text>
      <TextInput style={styles.input} placeholder="e.g. 9876543210" value={phone} onChangeText={setPhone} keyboardType="phone-pad" />

      <Text style={styles.label}>What kind of care can you offer?</Text>
      {CARE_TYPES.map((careType) => {
        const selected = careTypesOffered.includes(careType);
        const details = CAREGIVER_ROLE_DETAILS[careType];
        return (
          <Pressable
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

      <Pressable style={[styles.button, submitting && styles.buttonDisabled]} onPress={handleContinue} disabled={submitting}>
        <Text style={styles.buttonText}>{submitting ? "Creating..." : "Continue to verification"}</Text>
      </Pressable>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flexGrow: 1, padding: 24, justifyContent: "center", backgroundColor: "#F7F5F2" },
  step: { fontSize: 12, fontWeight: "700", color: "#2E7D6B", textTransform: "uppercase", marginBottom: 6 },
  heading: { fontSize: 24, fontWeight: "700", color: "#1D3D47", marginBottom: 24 },
  label: { fontSize: 13, color: "#5A6672", marginBottom: 6, marginTop: 14 },
  input: { borderWidth: 1, borderColor: "#D8DCE1", borderRadius: 8, paddingVertical: 10, paddingHorizontal: 12, fontSize: 15, backgroundColor: "#FFFFFF" },
  checkRow: { borderWidth: 1, borderColor: "#D8DCE1", borderRadius: 8, paddingVertical: 12, paddingHorizontal: 14, marginTop: 8, backgroundColor: "#FFFFFF" },
  checkRowSelected: { borderColor: "#1D3D47", backgroundColor: "#EAF0F2" },
  checkLabel: { fontSize: 14, color: "#1D3D47" },
  checkLabelSelected: { fontWeight: "600" },
  taglineText: { fontSize: 15, fontWeight: "700", color: "#2E7D6B", marginTop: 4 },
  roleText: { fontSize: 13, color: "#1D3D47", marginTop: 6, lineHeight: 18 },
  dutyText: { fontSize: 12, color: "#5A6672", marginTop: 3, lineHeight: 17, paddingLeft: 4 },
  requirementText: { fontSize: 12, color: "#8A5A00", fontStyle: "italic", marginTop: 6, lineHeight: 17 },
  button: { backgroundColor: "#1D3D47", paddingVertical: 14, borderRadius: 8, alignItems: "center", marginTop: 28 },
  buttonDisabled: { opacity: 0.6 },
  buttonText: { color: "#FFFFFF", fontSize: 16, fontWeight: "600" },
});
