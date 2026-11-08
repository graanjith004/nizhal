import { memo, useCallback, useMemo, useState } from "react";
import { ActivityIndicator, Alert, FlatList, Platform, Pressable, StyleSheet, Switch, Text, View } from "react-native";
import { fireHaptic } from "@/components/ui/Button";
import { useSelector, useDispatch } from "react-redux";
import { router, Link } from "expo-router";
import * as Location from "expo-location";
import { RootState } from "@/store";
import { clearCaregiver, setOnlineStatus, setCurrentLocation } from "@/store/caregiverSlice";
import { formatDateDisplay, formatTimeDisplay } from "@/utils/date";
import {
  type CareRequest,
  type CareRequestStatus,
  setCaregiverOnlineStatus,
  signOutUser,
  openJobToPreview,
  distanceKm,
  calculateCaregiverEarnings,
  formatDuration,
} from "@care-connect/shared";

type Tab = "available" | "mine";
type HistoryFilter = "ongoing" | "completed" | "cancelled";

const ONGOING_STATUSES: CareRequestStatus[] = ["accepted", "on_the_way", "arrived", "in_progress"];

const STATUS_LABELS: Record<CareRequestStatus, string> = {
  pending: "Pending",
  accepted: "Accepted",
  on_the_way: "On the way",
  arrived: "Arrived",
  in_progress: "In progress",
  completed: "Completed",
  cancelled: "Cancelled",
};

const JobCard = memo(function JobCard({ item, currentLocation }: {
  item: CareRequest;
  currentLocation: { latitude: number; longitude: number } | null;
}) {
  const km = currentLocation && item.location ? distanceKm(currentLocation, item.location) : null;
  const earnings = calculateCaregiverEarnings(item.estimatedCustomerCost);
  const duration = formatDuration(item.durationType, item.durationValue);
  return (
    <Link href={{ pathname: "/job/[id]", params: { id: item.id } }} asChild>
      <Pressable
        style={({ pressed }) => [styles.card, pressed && { opacity: 0.85 }]}
        accessibilityRole="button"
        accessibilityLabel={`${item.careType}, ${duration}, estimated earnings ${earnings} rupees${km !== null ? `, ${km.toFixed(1)} kilometres away` : ""}. ${STATUS_LABELS[item.status]}. Open job`}
      >
        <View style={styles.cardTopRow}>
          <Text style={styles.cardTitle}>{item.careType}</Text>
          <View style={styles.earningsBox}>
            <Text style={styles.earningsLabel}>Estimated earnings</Text>
            <Text style={styles.cardEarnings}>₹{earnings.toLocaleString("en-IN")}</Text>
          </View>
        </View>
        <Text style={styles.cardFacts}>
          {duration}
          {km !== null ? ` · ${km < 1 ? "< 1 km away" : `${km.toFixed(1)} km away`}` : ""}
        </Text>
        {!!(item.startDate && item.startTime) && (
          <Text style={styles.cardSchedule}>
            Starts {formatDateDisplay(item.startDate)} {formatTimeDisplay(item.startTime)}
          </Text>
        )}
        <Text style={styles.cardMeta} numberOfLines={1}>{item.address || item.area}</Text>
        <Text style={styles.badge}>{STATUS_LABELS[item.status]}</Text>
      </Pressable>
    </Link>
  );
});

export default function Home() {
  const name = useSelector((state: RootState) => state.caregiver.name);
  const caregiverId = useSelector((state: RootState) => state.caregiver.id);
  const careTypesOffered = useSelector((state: RootState) => state.caregiver.careTypesOffered);
  const isOnline = useSelector((state: RootState) => state.caregiver.isOnline);
  const currentLocation = useSelector((state: RootState) => state.caregiver.currentLocation);
  const verificationStatus = useSelector((state: RootState) => state.caregiver.verificationStatus);
  const available = useSelector((state: RootState) => state.jobs.available);
  const mine = useSelector((state: RootState) => state.jobs.mine);
  const dispatch = useDispatch();
  const [tab, setTab] = useState<Tab>("available");
  const [historyFilter, setHistoryFilter] = useState<HistoryFilter>("ongoing");
  const [togglingOnline, setTogglingOnline] = useState(false);

  // Available Jobs is filtered to what this caregiver actually offers —
  // showing every pending job regardless of care type would just be noise
  // (and could invite someone to accept work they're not set up to do).
  const visibleAvailable = useMemo(
    () => available.filter((r) => careTypesOffered.includes(r.careType)).map(openJobToPreview),
    [available, careTypesOffered],
  );

  const historyList = useMemo(() => {
    if (historyFilter === "ongoing") return mine.filter((r) => ONGOING_STATUSES.includes(r.status));
    if (historyFilter === "completed") return mine.filter((r) => r.status === "completed");
    return mine.filter((r) => r.status === "cancelled");
  }, [mine, historyFilter]);

  const list = tab === "available" ? visibleAvailable : historyList;

  // Going online captures a fresh GPS fix (once, not continuously — this
  // app has no background-location setup) so "Available Jobs" cards can
  // show real distance/ETA. Going offline just flips the flag; the last
  // known location is left in place rather than cleared, since it's
  // harmless and re-fetching every toggle would be wasteful.
  async function handleToggleOnline(next: boolean) {
    if (!caregiverId?.trim()) {
      Alert.alert("Profile not ready", "Please complete your caregiver signup before going online.");
      return;
    }

    setTogglingOnline(true);
    try {
      let location = currentLocation;
      if (next) {
        // GPS fix is best-effort and must never block going online: on the
        // web build especially, the browser can reject or throw for many
        // reasons (permission blocked, no secure context, an embedded
        // preview pane with no geolocation at all) instead of cleanly
        // resolving to a "denied" status. Any failure here is swallowed on
        // its own -- distance just won't show on cards -- so it can never
        // stop the online-status write below from running.
        try {
          const { status } = await Location.requestForegroundPermissionsAsync();
          if (status === "granted") {
            const position = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
            location = { latitude: position.coords.latitude, longitude: position.coords.longitude };
            dispatch(setCurrentLocation(location));
          }
        } catch (locErr) {
          console.log("Home: GPS fix failed while going online", locErr);
        }
      }
      await setCaregiverOnlineStatus(caregiverId, next, location);
      dispatch(setOnlineStatus(next));
      fireHaptic(next ? "success" : "light");
    } catch (err) {
      console.log("Home: failed to toggle online status", err);
      fireHaptic("warning");
      Alert.alert(
        "Couldn't update your status",
        `You are still ${isOnline ? "online" : "offline"}. Check your internet connection and try again.`,
      );
    } finally {
      setTogglingOnline(false);
    }
  }

  const renderItem = useCallback(
    ({ item }: { item: CareRequest }) => <JobCard item={item} currentLocation={currentLocation} />,
    [currentLocation],
  );
  const keyExtractor = useCallback((item: CareRequest) => item.id, []);

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>Welcome, {name}</Text>
        <View style={styles.headerLinks}>
          <Link href="/earnings" asChild>
            <Pressable accessibilityRole="link" style={styles.headerLinkButton}><Text style={styles.headerLink}>Earnings</Text></Pressable>
          </Link>
          <Link href="/settings" asChild>
            <Pressable accessibilityRole="link" style={styles.headerLinkButton}><Text style={styles.headerLink}>Settings</Text></Pressable>
          </Link>
        </View>
      </View>

      <View style={styles.onlineRow}>
        <View style={{ flex: 1 }}>
          <Text style={styles.onlineLabel}>{isOnline ? "You're online" : "You're offline"}</Text>
          <Text style={styles.onlineSubtext}>
            {isOnline ? "Receiving new job requests" : "Go online to see and accept new jobs"}
          </Text>
        </View>
        {togglingOnline ? (
          <ActivityIndicator />
        ) : (
          <Switch
            value={isOnline}
            onValueChange={handleToggleOnline}
            accessibilityLabel={isOnline ? "You are online. Turn off to stop receiving jobs" : "You are offline. Turn on to receive jobs"}
          />
        )}
      </View>

      <View style={styles.tabs}>
        <Pressable accessibilityRole="button" style={[styles.tab, tab === "available" && styles.tabActive]} onPress={() => setTab("available")}>
          <Text style={[styles.tabText, tab === "available" && styles.tabTextActive]}>Available Jobs</Text>
        </Pressable>
        <Pressable accessibilityRole="button" style={[styles.tab, tab === "mine" && styles.tabActive]} onPress={() => setTab("mine")}>
          <Text style={[styles.tabText, tab === "mine" && styles.tabTextActive]}>My Jobs</Text>
        </Pressable>
      </View>

      {tab === "mine" && (
        <View style={styles.filterRow}>
          {(["ongoing", "completed", "cancelled"] as HistoryFilter[]).map((f) => (
            <Pressable
              key={f}
              style={[styles.filterChip, historyFilter === f && styles.filterChipActive]}
              onPress={() => setHistoryFilter(f)}
            >
              <Text style={[styles.filterChipText, historyFilter === f && styles.filterChipTextActive]}>
                {f === "ongoing" ? "Ongoing" : f === "completed" ? "Completed" : "Cancelled"}
              </Text>
            </Pressable>
          ))}
        </View>
      )}

      {tab === "available" && verificationStatus !== "verified" ? (
        <View style={styles.offlineNotice}>
          <Text style={styles.offlineNoticeText}>
            {verificationStatus === "pending"
              ? "Your documents are under review. Jobs will appear here once our team approves your profile."
              : "Upload your photo, intro video and government ID in Settings to get verified and start seeing jobs."}
          </Text>
        </View>
      ) : tab === "available" && !isOnline ? (
        <View style={styles.offlineNotice}>
          <Text style={styles.offlineNoticeText}>You&apos;re offline. Go online above to see jobs near you.</Text>
        </View>
      ) : (
        <FlatList
          data={list}
          keyExtractor={keyExtractor}
          renderItem={renderItem}
          initialNumToRender={8}
          windowSize={7}
          removeClippedSubviews={Platform.OS === "android"}
          style={{ width: "100%" }}
          contentContainerStyle={{ paddingHorizontal: 24, paddingBottom: 24 }}
          ListEmptyComponent={
            <Text style={styles.empty}>
              {tab === "available"
                ? "No jobs nearby yet. Stay online and we\u2019ll show new ones here."
                : historyFilter === "completed"
                  ? "Completed jobs will appear here."
                  : historyFilter === "cancelled"
                    ? "No cancelled jobs."
                    : "No ongoing jobs. Accepted jobs will appear here."}
            </Text>
          }
        />
      )}

      <Pressable
        style={styles.resetButton}
        onPress={async () => {
          await signOutUser().catch((err) => console.log("Sign out failed:", err));
          dispatch(clearCaregiver());
          router.replace("/");
        }}
      >
        <Text style={styles.resetText}>Sign out</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, alignItems: "center", paddingTop: 60, backgroundColor: "#FAF7F1" },
  header: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", width: "100%", paddingHorizontal: 24, marginBottom: 8 },
  title: { fontSize: 22, fontWeight: "700", color: "#203333" },
  headerLinks: { flexDirection: "row", gap: 14 },
  headerLink: { fontSize: 15, color: "#126B68", fontWeight: "600", textDecorationLine: "underline" },
  headerLinkButton: { minHeight: 48, justifyContent: "center", paddingHorizontal: 4 },
  onlineRow: {
    flexDirection: "row",
    alignItems: "center",
    width: "100%",
    marginHorizontal: 24,
    marginTop: 12,
    marginBottom: 16,
    backgroundColor: "#FFFFFF",
    borderRadius: 10,
    padding: 14,
    borderWidth: 1,
    borderColor: "#D9E2DE",
  },
  onlineLabel: { fontSize: 14, fontWeight: "700", color: "#203333" },
  onlineSubtext: { fontSize: 13, color: "#526463", marginTop: 2 },
  tabs: { flexDirection: "row", marginBottom: 12, backgroundColor: "#D9E2DE", borderRadius: 8, padding: 3 },
  tab: { minHeight: 44, justifyContent: "center", paddingHorizontal: 18, borderRadius: 6 },
  tabActive: { backgroundColor: "#FFFFFF" },
  tabText: { fontSize: 13, color: "#526463", fontWeight: "600" },
  tabTextActive: { color: "#203333" },
  filterRow: { flexDirection: "row", gap: 8, marginBottom: 12 },
  filterChip: { borderWidth: 1, borderColor: "#D9E2DE", borderRadius: 20, minHeight: 44, justifyContent: "center", paddingHorizontal: 14, backgroundColor: "#FFFFFF" },
  filterChipActive: { backgroundColor: "#126B68", borderColor: "#203333" },
  filterChipText: { fontSize: 13, color: "#526463" },
  filterChipTextActive: { color: "#FFFFFF", fontWeight: "600" },
  offlineNotice: { paddingHorizontal: 24, paddingVertical: 30 },
  offlineNoticeText: { color: "#526463", fontSize: 15, textAlign: "center" },
  empty: { color: "#526463", fontSize: 15, textAlign: "center", paddingVertical: 32, paddingHorizontal: 12 },
  card: {
    backgroundColor: "#FFFFFF",
    borderRadius: 10,
    padding: 14,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: "#D9E2DE",
  },
  cardTopRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  cardTitle: { fontSize: 15, fontWeight: "600", color: "#203333" },
  cardEarnings: { fontSize: 17, fontWeight: "700", color: "#237A57" },
  earningsBox: { alignItems: "flex-end" },
  earningsLabel: { fontSize: 13, color: "#526463" },
  cardFacts: { fontSize: 15, color: "#203333", marginTop: 6, fontWeight: "600" },
  cardMeta: { fontSize: 13, color: "#526463", marginTop: 2 },
  cardDistance: { fontSize: 13, color: "#203333", marginTop: 4, fontWeight: "600" },
  cardSchedule: { fontSize: 13, color: "#203333", marginTop: 4, fontWeight: "600" },
  badge: { fontSize: 13, color: "#9A5B00", marginTop: 6, textTransform: "uppercase", fontWeight: "600" },
  resetButton: { marginTop: 10, marginBottom: 20, minHeight: 48, justifyContent: "center", paddingHorizontal: 12 },
  resetText: { color: "#526463", fontSize: 13, textDecorationLine: "underline" },
});
