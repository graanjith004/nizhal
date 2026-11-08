import { useRef, useState } from "react";
import { ActivityIndicator, Alert, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { useDispatch, useSelector } from "react-redux";
import { router } from "expo-router";
import { RootState } from "@/store";
import { clearCaregiver, setCaregiverProfile } from "@/store/caregiverSlice";
import { clearJobs } from "@/store/jobsSlice";
import {
  CARE_TYPE_DESCRIPTIONS,
  sanitizeFreeText,
  updateCaregiverProfile,
  authErrorMessage,
  deleteCaregiverAccount,
  sendPasswordResetToCurrentUser,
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
  const [deletePassword, setDeletePassword] = useState("");
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState("");
  const [resettingPassword, setResettingPassword] = useState(false);
  const [resetMessage, setResetMessage] = useState("");
  const resetInProgress = useRef(false);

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

  async function handleDeleteAccount() {
    if (deleting) return;
    if (!deletePassword) {
      setDeleteError("Enter your password to continue.");
      return;
    }
    setDeleting(true);
    setDeleteError("");
    try {
      await deleteCaregiverAccount(deletePassword);
      dispatch(clearJobs());
      dispatch(clearCaregiver());
      router.replace("/");
    } catch (err) {
      console.log("Delete caregiver account failed", err);
      setDeleteError(err instanceof Error && !(err as Error & { code?: string }).code ? err.message : authErrorMessage(err));
    } finally {
      setDeleting(false);
    }
  }

  async function handlePasswordReset() {
    if (resetInProgress.current || deleting) return;
    resetInProgress.current = true;
    setResettingPassword(true);
    setDeleteError("");
    setResetMessage("");
    try {
      await sendPasswordResetToCurrentUser();
      setResetMessage("We've emailed you a link to reset your password. Reset it, then come back here to delete your account.");
    } catch (err) {
      console.log("Password reset email failed", err);
      setDeleteError(authErrorMessage(err));
    } finally {
      resetInProgress.current = false;
      setResettingPassword(false);
    }
  }

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <Pressable accessibilityRole="button" style={styles.backLink} onPress={() => router.back()}>
        <Text style={styles.backLinkText}>← Back</Text>
      </Pressable>
      <Text style={styles.heading}>Settings</Text>

      <Text style={styles.label}>Care types you offer</Text>
      {CARE_TYPES.map((careType) => {
        const selected = selectedCareTypes.includes(careType);
        return (
          <Pressable accessibilityRole="button"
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

      <Pressable accessibilityRole="button" style={[styles.saveButton, saving && styles.buttonDisabled]} onPress={handleSave} disabled={saving}>
        <Text style={styles.saveText}>{saving ? "Saving..." : "Save Changes"}</Text>
      </Pressable>

      <View style={styles.deleteSection}>
        <Text style={styles.deleteHeading}>Delete my account</Text>
        <Text style={styles.deleteHint}>This permanently deletes your caregiver profile, your ID, selfie and intro video files, and your login. Jobs you completed stay in the customer&apos;s history, but your name and phone number are removed from them. Ratings stay, without your name. You can&apos;t delete your account while a job is active.</Text>
        <Text style={styles.label}>Confirm with your password</Text>
        <TextInput
          style={styles.input}
          placeholder="Password"
          value={deletePassword}
          onChangeText={(value) => { setDeletePassword(value); setDeleteError(""); }}
          secureTextEntry
          autoCapitalize="none"
          autoComplete="current-password"
          editable={!deleting}
        />
        <Pressable accessibilityRole="button" onPress={handlePasswordReset} disabled={deleting || resettingPassword} style={styles.forgotPassword}>
          <Text style={styles.cancelDeleteText}>{resettingPassword ? "Sending reset link..." : "Forgot your password?"}</Text>
        </Pressable>
        {resetMessage ? <Text accessibilityRole="alert" style={styles.resetSuccess}>{resetMessage}</Text> : null}
        {deleteError ? <Text accessibilityRole="alert" style={styles.deleteError}>{deleteError}</Text> : null}
        {confirmingDelete ? (
          <View style={styles.confirmBox}>
            <Text style={styles.deleteHint}>This action cannot be undone. Delete your account now?</Text>
            <Pressable accessibilityRole="button" style={[styles.deleteButton, deleting && styles.buttonDisabled]} onPress={handleDeleteAccount} disabled={deleting}>
              {deleting ? <ActivityIndicator color="#FFFFFF" /> : <Text style={styles.deleteButtonText}>Confirm account deletion</Text>}
            </Pressable>
            <Pressable accessibilityRole="button" style={styles.cancelDelete} onPress={() => setConfirmingDelete(false)} disabled={deleting}>
              <Text style={styles.cancelDeleteText}>Go back</Text>
            </Pressable>
          </View>
        ) : (
          <Pressable accessibilityRole="button" style={styles.deleteButton} onPress={() => { setDeleteError(""); setConfirmingDelete(true); }}>
            <Text style={styles.deleteButtonText}>Continue to delete account</Text>
          </Pressable>
        )}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flexGrow: 1, padding: 24, paddingTop: 60, backgroundColor: "#FAF7F1" },
  backLink: { marginBottom: 12, minHeight: 48, justifyContent: "center" },
  backLinkText: { color: "#203333", fontSize: 14, fontWeight: "600" },
  heading: { fontSize: 22, fontWeight: "700", color: "#203333", marginBottom: 20 },
  label: { fontSize: 13, color: "#526463", marginBottom: 6, marginTop: 16, fontWeight: "600" },
  hint: { fontSize: 13, color: "#526463", marginBottom: 8 },
  input: { borderWidth: 1, borderColor: "#D9E2DE", borderRadius: 8, paddingVertical: 10, paddingHorizontal: 12, fontSize: 15, backgroundColor: "#FFFFFF" },
  forgotPassword: { alignSelf: "flex-start", paddingVertical: 10 },
  resetSuccess: { color: "#237A57", fontSize: 13, marginTop: 4 },
  checkRow: { borderWidth: 1, borderColor: "#D9E2DE", borderRadius: 8, paddingVertical: 12, paddingHorizontal: 14, marginTop: 8, backgroundColor: "#FFFFFF" },
  checkRowSelected: { borderColor: "#203333", backgroundColor: "#E3F0EE" },
  checkLabel: { fontSize: 14, color: "#203333" },
  checkLabelSelected: { fontWeight: "600" },
  kycHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginTop: 16 },
  verificationBadge: {
    fontSize: 13,
    fontWeight: "700",
    color: "#9A5B00",
    textTransform: "uppercase",
    backgroundColor: "#FFF4E0",
    paddingVertical: 3,
    paddingHorizontal: 8,
    borderRadius: 6,
  },
  verificationBadgeVerified: { color: "#237A57", backgroundColor: "#E4F2EA" },
  saveButton: { backgroundColor: "#126B68", paddingVertical: 14, borderRadius: 8, alignItems: "center", marginTop: 28, marginBottom: 40 },
  buttonDisabled: { opacity: 0.6 },
  saveText: { color: "#FFFFFF", fontSize: 16, fontWeight: "600" },
  deleteSection: { borderTopWidth: 1, borderTopColor: "#D9E2DE", paddingTop: 20, marginTop: 8, marginBottom: 40 },
  deleteHeading: { fontSize: 17, color: "#8A2929", fontWeight: "700", marginBottom: 8 },
  deleteHint: { fontSize: 13, color: "#6B5B52", lineHeight: 18, marginBottom: 8 },
  deleteError: { color: "#B3261E", fontSize: 13, marginTop: 8 },
  confirmBox: { backgroundColor: "#FFF4E0", padding: 12, borderRadius: 8, marginTop: 12 },
  deleteButton: { backgroundColor: "#B3261E", paddingVertical: 13, borderRadius: 8, alignItems: "center", marginTop: 14 },
  deleteButtonText: { color: "#FFFFFF", fontSize: 14, fontWeight: "700" },
  cancelDelete: { alignItems: "center", padding: 12, marginTop: 2 },
  cancelDeleteText: { color: "#203333", fontSize: 14, fontWeight: "600" },
});
