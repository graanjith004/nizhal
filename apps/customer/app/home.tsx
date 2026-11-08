import { RootState } from "@/store";
import { computeEndDateTime, formatDateDisplay, formatTimeDisplay } from "@/utils/date";
import { signOutUser, type CareRequestStatus } from "@care-connect/shared";

const STATUS_LABELS: Record<CareRequestStatus, string> = {
  pending: "Pending",
  accepted: "Accepted",
  on_the_way: "Caregiver on the way",
  arrived: "Caregiver arrived",
  in_progress: "Care in progress",
  completed: "Completed",
  cancelled: "Cancelled",
};
import { FlatList, Pressable, StyleSheet, Text, View } from "react-native";
import { useSelector,useDispatch } from "react-redux";
import { router,Link, type Href } from "expo-router";
import { clearUser } from "@/store/userSlice";
import { useMemo } from "react";


export default function Home() {  
   const name = useSelector((state: RootState) => state.user.name);
  const userId = useSelector((state: RootState) => state.user.id);
const items = useSelector((state: RootState) => state.requests.items);
const requests = useMemo(
  () => items.filter((r) => r.ownerId === userId),
  [items, userId]
);
 const dispatch = useDispatch(); 

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Welcome, {name}</Text>

      <Link href="/book" asChild>
        <Pressable style={styles.button}>
          <Text style={styles.buttonText}>Book a Caregiver</Text>
        </Pressable>
      </Link>

      <Link href={"/delete-account" as Href} asChild>
        <Pressable style={styles.accountLink}>
          <Text style={styles.accountLinkText}>Delete my account</Text>
        </Pressable>
      </Link>

      <Text style={styles.sectionLabel}>Your requests</Text>

      <FlatList
        data={requests}
        keyExtractor={(item) => item.id}
        style={{ width: "100%" }}
        contentContainerStyle={{ paddingHorizontal: 24 }}
        ListEmptyComponent={<Text style={styles.empty}>No requests yet.</Text>}
        renderItem={({ item }) => {
          const hasSchedule = !!(item.startDate && item.startTime);
          const { endDate } = hasSchedule
            ? computeEndDateTime(item.startDate, item.startTime, item.durationType, item.durationValue, item.extraHours ?? 0)
            : { endDate: "" };
          return (
          <Link href={{ pathname: "/request/[id]", params: { id: item.id } }} asChild>
    <Pressable style={styles.card}>
      <Text style={styles.cardTitle}>{item.careType}</Text>
      <Text style={styles.cardMeta}>
        {item.durationValue} {item.durationType.toLowerCase()} — {item.address}
      </Text>
      {hasSchedule && (
        <Text style={styles.cardSchedule}>
          {formatDateDisplay(item.startDate)} {formatTimeDisplay(item.startTime)} → {formatDateDisplay(endDate)}
          {item.repeatWeekly ? "  •  repeats weekly" : ""}
        </Text>
      )}
      <Text style={styles.badge}>{STATUS_LABELS[item.status]}</Text>
    </Pressable>
   
  </Link>
          );
        }}
      />
      <Pressable
        style={styles.resetButton}
        onPress={async () => {
          await signOutUser().catch((err) => console.log("Sign out failed:", err));
          dispatch(clearUser());
          router.replace("/");
        }}
      >
        <Text style={styles.resetText}>Sign out</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: "center",
    paddingTop: 60,
    backgroundColor: "#F7F5F2",
  },
  title: {
    fontSize: 22,
    fontWeight: "700",
    marginBottom: 20,
    color: "#1D3D47",
  },
  button: {
    backgroundColor: "#1D3D47",
    paddingVertical: 14,
    paddingHorizontal: 32,
    borderRadius: 8,
    marginBottom: 24,
  },
  buttonText: { color: "#FFFFFF", fontSize: 16, fontWeight: "600" },
  sectionLabel: {
    alignSelf: "flex-start",
    marginLeft: 24,
    fontSize: 13,
    color: "#5A6672",
    marginBottom: 10,
    textTransform: "uppercase",
  },
  empty: { color: "#8A93A0", fontSize: 13 },
  card: {
    backgroundColor: "#FFFFFF",
    borderRadius: 10,
    padding: 14,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: "#E5E8EB",
  },
  cardTitle: { fontSize: 15, fontWeight: "600", color: "#1D3D47" },
  cardMeta: { fontSize: 13, color: "#5A6672", marginTop: 2 },
  cardSchedule: { fontSize: 12, color: "#1D3D47", marginTop: 4, fontWeight: "600" },
  badge: {
    fontSize: 11,
    color: "#B8860B",
    marginTop: 6,
    textTransform: "uppercase",
    fontWeight: "600",
  },
    resetButton: { marginTop: 30, padding: 10 },
  resetText: { color: "#B0B0B0", fontSize: 12, textDecorationLine: "underline" },
  accountLink: { marginTop: 4, marginBottom: 4, padding: 8 },
  accountLinkText: { color: "#8A4B45", fontSize: 12, textDecorationLine: "underline" },
});
