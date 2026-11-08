import { useMemo, useState } from "react";
import { ActivityIndicator, Alert, FlatList, Pressable, StyleSheet, Switch, Text, View } from "react-native";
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
    } catch (err) {
      console.log("Home: failed to toggle online status", err);
    } finally {
      setTogglingOnline(false);
    }
  }

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>Welcome, {name}</Text>
        <View style={styles.headerLinks}>
          <Link href="/earnings" asChild>
            <Pressable><Text style={styles.headerLink}>Earnings</Text></Pressable>
          </Link>
          <Link href="/settings" asChild>
            <Pressable><Text style={styles.headerLink}>Settings</Text></Pressable>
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
          <Switch value={isOnline} onValueChange={handleToggleOnline} />
        )}
      </View>

      <View style={styles.tabs}>
        <Pressable style={[styles.tab, tab === "available" && styles.tabActive]} onPress={() => setTab("available")}>
          <Text style={[styles.tabText, tab === "available" && styles.tabTextActive]}>Available Jobs</Text>
        </Pressable>
        <Pressable style={[styles.tab, tab === "mine" && styles.tabActive]} onPress={() => setTab("mine")}>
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
          <Text style={styles.offlineNoticeText}>You are offline. Go online above to see available jobs.</Text>
        </View>
      ) : (
        <FlatList
          data={list}
          keyExtractor={(item) => item.id}
          style={{ width: "100%" }}
          contentContainerStyle={{ paddingHorizontal: 24, paddingBottom: 24 }}
          ListEmptyComponent={
            <Text style={styles.empty}>
              {tab === "available" ? "No jobs available right now." : "Nothing here yet."}
            </Text>
          }
          renderItem={({ item }: { item: CareRequest }) => {
            const km = currentLocation && item.location ? distanceKm(currentLocation, item.location) : null;
            const earnings = calculateCaregiverEarnings(item.estimatedCustomerCost);
            return (
              <Link href={{ pathname: "/job/[id]", params: { id: item.id } }} asChild>
                <Pressable style={styles.card}>
                  <View style={styles.cardTopRow}>
                    <Text style={styles.cardTitle}>{item.careType}</Text>
                    <Text style={styles.cardEarnings}>₹{earnings.toLocaleString("en-IN")}</Text>
                  </View>
                  <Text style={styles.cardMeta}>
                    {item.durationValue} {item.durationType.toLowerCase()} — {item.address || item.area}
                  </Text>
                  {km !== null && <Text style={styles.cardDistance}>{km < 1 ? "< 1 km away" : `${km.toFixed(1)} km away`}</Text>}
                  {!!(item.startDate && item.startTime) && (
                    <Text style={styles.cardSchedule}>
                      {formatDateDisplay(item.startDate)} {formatTimeDisplay(item.startTime)}
                      {item.repeatWeekly ? "  •  repeats weekly" : ""}
                    </Text>
                  )}
                  <Text style={styles.badge}>{STATUS_LABELS[item.status]}</Text>
                </Pressable>
              </Link>
            );
          }}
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
  container: { flex: 1, alignItems: "center", paddingTop: 60, backgroundColor: "#F7F5F2" },
  header: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", width: "100%", paddingHorizontal: 24, marginBottom: 8 },
  title: { fontSize: 22, fontWeight: "700", color: "#1D3D47" },
  headerLinks: { flexDirection: "row", gap: 14 },
  headerLink: { fontSize: 13, color: "#1D3D47", fontWeight: "600", textDecorationLine: "underline" },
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
    borderColor: "#E5E8EB",
  },
  onlineLabel: { fontSize: 14, fontWeight: "700", color: "#1D3D47" },
  onlineSubtext: { fontSize: 11, color: "#8A93A0", marginTop: 2 },
  tabs: { flexDirection: "row", marginBottom: 12, backgroundColor: "#E5E8EB", borderRadius: 8, padding: 3 },
  tab: { paddingVertical: 8, paddingHorizontal: 18, borderRadius: 6 },
  tabActive: { backgroundColor: "#FFFFFF" },
  tabText: { fontSize: 13, color: "#5A6672", fontWeight: "600" },
  tabTextActive: { color: "#1D3D47" },
  filterRow: { flexDirection: "row", gap: 8, marginBottom: 12 },
  filterChip: { borderWidth: 1, borderColor: "#D8DCE1", borderRadius: 20, paddingVertical: 6, paddingHorizontal: 14, backgroundColor: "#FFFFFF" },
  filterChipActive: { backgroundColor: "#1D3D47", borderColor: "#1D3D47" },
  filterChipText: { fontSize: 12, color: "#5A6672" },
  filterChipTextActive: { color: "#FFFFFF", fontWeight: "600" },
  offlineNotice: { paddingHorizontal: 24, paddingVertical: 30 },
  offlineNoticeText: { color: "#8A93A0", fontSize: 13, textAlign: "center" },
  empty: { color: "#8A93A0", fontSize: 13 },
  card: {
    backgroundColor: "#FFFFFF",
    borderRadius: 10,
    padding: 14,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: "#E5E8EB",
  },
  cardTopRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  cardTitle: { fontSize: 15, fontWeight: "600", color: "#1D3D47" },
  cardEarnings: { fontSize: 15, fontWeight: "700", color: "#2E7D32" },
  cardMeta: { fontSize: 13, color: "#5A6672", marginTop: 2 },
  cardDistance: { fontSize: 12, color: "#1D3D47", marginTop: 4, fontWeight: "600" },
  cardSchedule: { fontSize: 12, color: "#1D3D47", marginTop: 4, fontWeight: "600" },
  badge: { fontSize: 11, color: "#B8860B", marginTop: 6, textTransform: "uppercase", fontWeight: "600" },
  resetButton: { marginTop: 10, marginBottom: 20, padding: 10 },
  resetText: { color: "#B0B0B0", fontSize: 12, textDecorationLine: "underline" },
});
