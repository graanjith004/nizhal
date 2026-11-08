import { useEffect, useState } from "react";
import { View, Text, StyleSheet, Pressable, ActivityIndicator } from "react-native";
import { Link, router } from "expo-router";
import { useDispatch } from "react-redux";
import { setCaregiver } from "@/store/caregiverSlice";
import { waitForAuthReady, getCaregiverFromFirestore, hasAllVerificationDocuments } from "@care-connect/shared";
import { registerPushToken } from "@/lib/pushRegistration";

export default function Welcome() {
  const dispatch = useDispatch();
  const [checking, setChecking] = useState(true);

  // Firebase keeps the caregiver signed in across restarts, but Redux
  // doesn't persist -- so on launch, reload the profile for a restored
  // session and skip ahead. The rest of the profile (online status,
  // verification) arrives via useSyncJobs' live profile listener.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const user = await waitForAuthReady();
        const profile = user ? await getCaregiverFromFirestore(user.uid) : null;
        if (!cancelled && profile) {
          if (user) void registerPushToken(user.uid);
          dispatch(setCaregiver({
            id: profile.id,
            name: profile.name,
            phone: profile.phone,
            careTypesOffered: profile.careTypesOffered,
          }));
          router.replace(hasAllVerificationDocuments(profile) ? "/home" : "/verify");
          return;
        }
      } catch (err) {
        console.log("Welcome: session restore failed", err);
      }
      if (!cancelled) setChecking(false);
    })();
    return () => {
      cancelled = true;
    };
  }, [dispatch]);

  return (
    <View style={styles.container}>
      <Text style={styles.title}>CareConnect Provider</Text>
      <Text style={styles.subtitle}>Find caregiving jobs near you and get paid for the care you give.</Text>

      {checking ? (
        <ActivityIndicator />
      ) : (
        <Link href="/signup" asChild>
          <Pressable accessibilityRole="button" style={styles.button}>
            <Text style={styles.buttonText}>Get Started</Text>
          </Pressable>
        </Link>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, justifyContent: "center", alignItems: "center", padding: 24, backgroundColor: "#FAF7F1" },
  title: { fontSize: 30, fontWeight: "700", color: "#203333", marginBottom: 8, textAlign: "center" },
  subtitle: { fontSize: 15, color: "#526463", textAlign: "center", marginBottom: 32 },
  button: { backgroundColor: "#126B68", paddingVertical: 14, paddingHorizontal: 40, borderRadius: 8 },
  buttonText: { color: "#FFFFFF", fontSize: 16, fontWeight: "600" },
});
