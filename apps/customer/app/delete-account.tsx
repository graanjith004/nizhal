import { useRef, useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { useDispatch, useSelector } from "react-redux";
import { router } from "expo-router";
import { RootState } from "@/store";
import { clearUser } from "@/store/userSlice";
import { setRequestsFromFirestore } from "@/store/requestSlice";
import { deleteAddress } from "@/store/addressSlice";
import { authErrorMessage, deleteCustomerAccount, sendPasswordResetToCurrentUser } from "@care-connect/shared";

export default function DeleteAccount() {
  const dispatch = useDispatch();
  const userId = useSelector((state: RootState) => state.user.id);
  const addresses = useSelector((state: RootState) => state.addresses.items);
  const [password, setPassword] = useState("");
  const [confirming, setConfirming] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [resettingPassword, setResettingPassword] = useState(false);
  const [error, setError] = useState("");
  const [resetMessage, setResetMessage] = useState("");
  const resetInProgress = useRef(false);

  async function handlePasswordReset() {
    if (resetInProgress.current || deleting) return;
    resetInProgress.current = true;
    setResettingPassword(true);
    setError("");
    setResetMessage("");
    try {
      await sendPasswordResetToCurrentUser();
      setResetMessage("We've emailed you a link to reset your password. Reset it, then come back here to delete your account.");
    } catch (err) {
      console.log("Password reset email failed", err);
      setError(authErrorMessage(err));
    } finally {
      resetInProgress.current = false;
      setResettingPassword(false);
    }
  }

  async function handleDelete() {
    if (deleting) return;
    if (!password) {
      setError("Enter your password to continue.");
      return;
    }
    setDeleting(true);
    setError("");
    try {
      await deleteCustomerAccount(password);
      dispatch(setRequestsFromFirestore({ ownerId: userId, requests: [] }));
      for (const address of addresses) {
        if (address.ownerId === userId) dispatch(deleteAddress(address.id));
      }
      dispatch(clearUser());
      router.replace("/");
    } catch (err) {
      console.log("Delete customer account failed", err);
      setError(err instanceof Error && !(err as Error & { code?: string }).code ? err.message : authErrorMessage(err));
    } finally {
      setDeleting(false);
    }
  }

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <Pressable accessibilityRole="button" onPress={() => router.back()} style={styles.backLink}>
        <Text style={styles.linkText}>← Back</Text>
      </Pressable>
      <Text style={styles.heading}>Delete my account</Text>
      <Text style={styles.body}>This permanently deletes your profile, your login, and any bookings that were never accepted. Completed bookings stay in the caregiver&apos;s job history, but your name, phone number, address, map pin and notes are removed from them. Ratings stay, without your name. You can&apos;t delete your account while a booking is accepted or in progress.</Text>
      <Text style={styles.label}>Confirm with your password</Text>
      <TextInput
        style={styles.input}
        value={password}
        onChangeText={(value) => { setPassword(value); setError(""); }}
        placeholder="Password"
        secureTextEntry
        autoCapitalize="none"
        autoComplete="current-password"
        editable={!deleting}
      />
      <Pressable accessibilityRole="button" onPress={handlePasswordReset} disabled={deleting || resettingPassword} style={styles.forgotPassword}>
        <Text style={styles.linkText}>{resettingPassword ? "Sending reset link..." : "Forgot your password?"}</Text>
      </Pressable>
      {resetMessage ? <Text accessibilityRole="alert" style={styles.success}>{resetMessage}</Text> : null}
      {error ? <Text accessibilityRole="alert" style={styles.error}>{error}</Text> : null}
      {confirming ? (
        <View style={styles.confirmBox}>
          <Text style={styles.confirmText}>This action cannot be undone. Delete your account now?</Text>
          <Pressable accessibilityRole="button" style={[styles.deleteButton, deleting && styles.disabled]} onPress={handleDelete} disabled={deleting}>
            {deleting ? <ActivityIndicator color="#FFFFFF" /> : <Text style={styles.deleteText}>Confirm account deletion</Text>}
          </Pressable>
          <Pressable accessibilityRole="button" style={styles.cancelButton} onPress={() => setConfirming(false)} disabled={deleting}>
            <Text style={styles.linkText}>Go back</Text>
          </Pressable>
        </View>
      ) : (
        <Pressable accessibilityRole="button" style={styles.deleteButton} onPress={() => { setError(""); setConfirming(true); }}>
          <Text style={styles.deleteText}>Continue to delete account</Text>
        </Pressable>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flexGrow: 1, padding: 24, paddingTop: 56, backgroundColor: "#FAF7F1" },
  backLink: { marginBottom: 18, minHeight: 48, justifyContent: "center" },
  linkText: { color: "#203333", fontSize: 14, fontWeight: "600" },
  heading: { color: "#203333", fontSize: 24, fontWeight: "700", marginBottom: 16 },
  body: { color: "#526463", fontSize: 14, lineHeight: 21, marginBottom: 12 },
  label: { color: "#203333", fontSize: 13, fontWeight: "600", marginTop: 14, marginBottom: 7 },
  input: { backgroundColor: "#FFFFFF", borderColor: "#D9E2DE", borderWidth: 1, borderRadius: 8, padding: 12, fontSize: 15 },
  forgotPassword: { alignSelf: "flex-start", paddingVertical: 10 },
  success: { color: "#237A57", fontSize: 13, marginTop: 4 },
  error: { color: "#B3261E", fontSize: 13, marginTop: 10 },
  confirmBox: { marginTop: 22, padding: 14, backgroundColor: "#FFF4E0", borderRadius: 8 },
  confirmText: { color: "#5A3B12", fontSize: 14, lineHeight: 20, marginBottom: 12 },
  deleteButton: { backgroundColor: "#B3261E", paddingVertical: 14, paddingHorizontal: 16, borderRadius: 8, alignItems: "center", marginTop: 22 },
  disabled: { opacity: 0.6 },
  deleteText: { color: "#FFFFFF", fontSize: 14, fontWeight: "700" },
  cancelButton: { alignItems: "center", padding: 12, marginTop: 4 },
});
