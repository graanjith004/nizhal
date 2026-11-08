import { useEffect, useState } from "react";
import { View, Text, StyleSheet, Pressable, ActivityIndicator } from "react-native";
import { Link, router } from "expo-router";
import { useDispatch } from "react-redux";
import { setUser } from "@/store/userSlice";
import { waitForAuthReady, getUserProfile } from "@care-connect/shared";
import { registerPushToken } from "@/lib/pushRegistration";

export default function Welcome() {
  const dispatch = useDispatch();
  const [checking, setChecking] = useState(true);

  // Firebase keeps the user signed in across restarts, but Redux doesn't
  // persist -- so on launch, reload the profile for a restored session and
  // skip straight to Home.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const user = await waitForAuthReady();
        const profile = user ? await getUserProfile(user.uid) : null;
        if (!cancelled && profile) {
          if (user) void registerPushToken(user.uid);
          dispatch(setUser({ id: profile.id, name: profile.name, phone: profile.phone }));
          router.replace("/home");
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
      <Text style={styles.title}>CareConnect</Text>
      <Text style={styles.subtitle}>Trusted care for your loved ones, wherever you are.</Text>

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
  title: { fontSize: 32, fontWeight: "700", color: "#203333", marginBottom: 8 },
  subtitle: { fontSize: 15, color: "#526463", textAlign: "center", marginBottom: 32 },
  button: { backgroundColor: "#126B68", paddingVertical: 14, paddingHorizontal: 40, borderRadius: 8 },
  buttonText: { color: "#FFFFFF", fontSize: 16, fontWeight: "600" },
});
