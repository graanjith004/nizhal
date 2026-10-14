import { useState } from "react";
import { Alert, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { useDispatch, useSelector } from "react-redux";
import { router } from "expo-router";
import { RootState } from "@/store";
import { setCaregiverProfile } from "@/store/caregiverSlice";
import {
  CARE_TYPE_DESCRIPTIONS,
  sanitizeFreeText,
  updateCaregiverProfile,
} from "@care-connect/shared";
import VerificationUploads from "@/components/VerificationUploads";

const CARE_TYPES = Object.keys(CARE_TYPE_DESCRIPTIONS);

const VERIFICATION_LABELS: Record<string, string> = {
  unverified: "Not submitted",
  pending: "Under review",
  verified: "✓ Approved",
};

export default function Settings() {
  const dispatch = useDispatch();
  const caregiverId = useSelector((state: RootState) => state.caregiver.id);
  const careTypesOffered = useSelector((state: RootState) => state.caregiver.careTypesOffered);
  const verificationStatus = useSelector((state: RootState) => state.caregiver.verificationStatus);
  const savedIdNumber = useSelector((state: RootState) => state.caregiver.idNumber);
  const savedEmergencyPhone = useSelector((state: RootState) => state.caregiver.emergencyContactPhone);

  const [selectedCareTypes, setSelectedCareTypes] = useState<string[]>(careTypesOffered);
  const [emergencyPhone, setEmergencyPhone] = useState(savedEmergencyPhone ?? "");
  const [idNumber, setIdNumber] = useState(savedIdNumber ?? "");
  const [saving, setSaving] = useState(false);

  function toggleCareType(careType: string) {
    setSelectedCareTypes((prev) =>
      prev.includes(careType) ? prev.filter((c) => c !== careType) : [...prev, careType],
    );
  }

  async function handleSave() {
    if (selectedCareTypes.length === 0) {
      Alert.alert("Pick at least one", "Select at least one type of care you can offer.");
      return;
    }
    setSaving(true);
    const cleanEmergencyPhone = emergencyPhone.trim();
    const cleanIdNumber = sanitizeFreeText(idNumber, 40);
    try {
      await updateCaregiverProfile(caregiverId, {
        careTypesOffered: selectedCareTypes,
        emergencyContactPhone: cleanEmergencyPhone || null,
        idNumber: cleanIdNumber || null,
      });
      dispatch(setCaregiverProfile({
        careTypesOffered: selectedCareTypes,
        emergencyContactPhone: cleanEmergencyPhone || null,
        idNumber: cleanIdNumber || null,
      }));
      router.back();
    } catch (err) {
      console.log("Settings: save failed", err);
      Alert.alert("Something went wrong", "Please try again.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <Pressable style={styles.backLink} onPress={() => router.back()}>
        <Text style={styles.backLinkText}>← Back</Text>
      </Pressable>
      <Text style={styles.heading}>Settings</Text>

      <Text style={styles.label}>Care types you offer</Text>
      {CARE_TYPES.map((careType) => {
        const selected = selectedCareTypes.includes(careType);
        return (
          <Pressable
            key={careType}
            style={[styles.checkRow, selected && styles.checkRowSelected]}
            onPress={() => toggleCareType(careType)}
          >
            <Text style={[styles.checkLabel, selected && styles.checkLabelSelected]}>
              {selected ? "✓ " : ""}{careType}
            </Text>
          </Pressable>
        );
      })}

      <Text style={styles.label}>Emergency contact number</Text>
      <Text style={styles.hint}>Used by the SOS button on an active job.</Text>
      <TextInput
        style={styles.input}
        placeholder="e.g. 9876543210"
        value={emergencyPhone}
        onChangeText={setEmergencyPhone}
        keyboardType="phone-pad"
      />

      <View style={styles.kycHeader}>
        <Text style={styles.label}>Verification documents</Text>
        <Text style={[styles.verificationBadge, verificationStatus === "verified" && styles.verificationBadgeVerified]}>
          {VERIFICATION_LABELS[verificationStatus] ?? verificationStatus}
        </Text>
      </View>
      <Text style={styles.hint}>
        Mandatory for every caregiver, for the security of the families you visit. Our team reviews them; Companion Care jobs unlock once you are approved.
      </Text>
      <VerificationUploads />

      <Text style={styles.label}>ID number (optional)</Text>
      <TextInput
        style={styles.input}
        placeholder="ID number (Aadhaar/PAN)"
        value={idNumber}
        onChangeText={setIdNumber}
      />
      <Text style={styles.hint}>Enter your ID number for reference</Text>

      <Pressable style={[styles.saveButton, saving && styles.buttonDisabled]} onPress={handleSave} disabled={saving}>
        <Text style={styles.saveText}>{saving ? "Saving..." : "Save Changes"}</Text>
      </Pressable>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flexGrow: 1, padding: 24, paddingTop: 60, backgroundColor: "#F7F5F2" },
  backLink: { marginBottom: 12 },
  backLinkText: { color: "#1D3D47", fontSize: 14, fontWeight: "600" },
  heading: { fontSize: 22, fontWeight: "700", color: "#1D3D47", marginBottom: 20 },
  label: { fontSize: 13, color: "#5A6672", marginBottom: 6, marginTop: 16, fontWeight: "600" },
  hint: { fontSize: 11, color: "#8A93A0", marginBottom: 8 },
  input: { borderWidth: 1, borderColor: "#D8DCE1", borderRadius: 8, paddingVertical: 10, paddingHorizontal: 12, fontSize: 15, backgroundColor: "#FFFFFF" },
  checkRow: { borderWidth: 1, borderColor: "#D8DCE1", borderRadius: 8, paddingVertical: 12, paddingHorizontal: 14, marginTop: 8, backgroundColor: "#FFFFFF" },
  checkRowSelected: { borderColor: "#1D3D47", backgroundColor: "#EAF0F2" },
  checkLabel: { fontSize: 14, color: "#1D3D47" },
  checkLabelSelected: { fontWeight: "600" },
  kycHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginTop: 16 },
  verificationBadge: {
    fontSize: 11,
    fontWeight: "700",
    color: "#B8860B",
    textTransform: "uppercase",
    backgroundColor: "#FFF6E5",
    paddingVertical: 3,
    paddingHorizontal: 8,
    borderRadius: 6,
  },
  verificationBadgeVerified: { color: "#2E7D32", backgroundColor: "#E8F5E9" },
  saveButton: { backgroundColor: "#1D3D47", paddingVertical: 14, borderRadius: 8, alignItems: "center", marginTop: 28, marginBottom: 40 },
  buttonDisabled: { opacity: 0.6 },
  saveText: { color: "#FFFFFF", fontSize: 16, fontWeight: "600" },
});
