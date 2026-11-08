import { useEffect, useMemo, useState } from "react";
import { FlatList, Pressable, StyleSheet, Text, View } from "react-native";
import { useSelector } from "react-redux";
import { router } from "expo-router";
import { RootState } from "@/store";
import { formatDateDisplay, todayISO, addDaysISO } from "@/utils/date";
import { averageRating, calculateCaregiverEarnings, subscribeToRatingsFor, type CareRequest, type Rating } from "@care-connect/shared";

export default function Earnings() {
  const mine = useSelector((state: RootState) => state.jobs.mine);
  const caregiverId = useSelector((state: RootState) => state.caregiver.id);
  const [ratings, setRatings] = useState<Rating[]>([]);

  useEffect(() => {
    if (!caregiverId) return;
    return subscribeToRatingsFor(caregiverId, setRatings);
  }, [caregiverId]);
  const receivedRatingAverage = averageRating(
    ratings.filter((rating) => rating.toId === caregiverId && rating.role === "customer"),
  );

  const completed = useMemo(
    () => mine.filter((r) => r.status === "completed").sort((a, b) => (a.startDate < b.startDate ? 1 : -1)),
    [mine],
  );

  const activeJob = useMemo(
    () => mine.find((r) => r.status === "in_progress"),
    [mine],
  );

  const { today, week, month, total } = useMemo(() => {
    const todayIso = todayISO();
    const weekAgo = addDaysISO(todayIso, -7);
    const monthAgo = addDaysISO(todayIso, -30);

    let today = 0, week = 0, month = 0, total = 0;
    for (const job of completed) {
      const amount = calculateCaregiverEarnings(job.estimatedCustomerCost);
      total += amount;
      if (job.startDate >= monthAgo) month += amount;
      if (job.startDate >= weekAgo) week += amount;
      if (job.startDate === todayIso) today += amount;
    }
    return { today, week, month, total };
  }, [completed]);

  return (
    <View style={styles.container}>
      <Pressable style={styles.backLink} onPress={() => router.back()}>
        <Text style={styles.backLinkText}>← Back</Text>
      </Pressable>
      <Text style={styles.heading}>Earnings</Text>
      <View style={styles.ratingCard}>
        <Text style={styles.ratingLabel}>Your average rating</Text>
        <Text style={styles.ratingValue}>
          {receivedRatingAverage === null ? "No ratings yet" : `★ ${receivedRatingAverage.toFixed(1)} / 5`}
        </Text>
      </View>

      {activeJob && (
        <View style={styles.activeCard}>
          <Text style={styles.activeLabel}>Current job in progress</Text>
          <Text style={styles.activeAmount}>₹{calculateCaregiverEarnings(activeJob.estimatedCustomerCost).toLocaleString("en-IN")}</Text>
          <Text style={styles.activeSubtext}>{activeJob.careType}</Text>
        </View>
      )}

      <View style={styles.summaryGrid}>
        <SummaryTile label="Today" amount={today} />
        <SummaryTile label="Last 7 days" amount={week} />
        <SummaryTile label="Last 30 days" amount={month} />
        <SummaryTile label="All time" amount={total} />
      </View>

      <Text style={styles.sectionLabel}>History</Text>
      <FlatList
        data={completed}
        keyExtractor={(item) => item.id}
        contentContainerStyle={{ paddingBottom: 24 }}
        ListEmptyComponent={<Text style={styles.empty}>No completed jobs yet.</Text>}
        renderItem={({ item }: { item: CareRequest }) => (
          <View style={styles.historyRow}>
            <View style={{ flex: 1 }}>
              <Text style={styles.historyTitle}>{item.careType}</Text>
              <Text style={styles.historyDate}>{item.startDate ? formatDateDisplay(item.startDate) : "—"}</Text>
            </View>
            <Text style={styles.historyAmount}>₹{calculateCaregiverEarnings(item.estimatedCustomerCost).toLocaleString("en-IN")}</Text>
          </View>
        )}
      />

      <Text style={styles.disclaimer}>
        Earnings shown are estimates based on the current commission split. Real payouts are not processed yet — no payment method is connected.
      </Text>
    </View>
  );
}

function SummaryTile({ label, amount }: { label: string; amount: number }) {
  return (
    <View style={styles.tile}>
      <Text style={styles.tileLabel}>{label}</Text>
      <Text style={styles.tileAmount}>₹{amount.toLocaleString("en-IN")}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, padding: 24, paddingTop: 60, backgroundColor: "#F7F5F2" },
  backLink: { marginBottom: 12 },
  backLinkText: { color: "#1D3D47", fontSize: 14, fontWeight: "600" },
  heading: { fontSize: 22, fontWeight: "700", color: "#1D3D47", marginBottom: 16 },
  ratingCard: { backgroundColor: "#FFFFFF", borderRadius: 10, padding: 14, marginBottom: 16, borderWidth: 1, borderColor: "#E5E8EB" },
  ratingLabel: { fontSize: 12, color: "#8A93A0" },
  ratingValue: { fontSize: 18, fontWeight: "700", color: "#B8860B", marginTop: 4 },
  activeCard: { backgroundColor: "#1D3D47", borderRadius: 10, padding: 16, marginBottom: 16 },
  activeLabel: { fontSize: 12, color: "#D8DCE1" },
  activeAmount: { fontSize: 26, fontWeight: "700", color: "#FFFFFF", marginTop: 4 },
  activeSubtext: { fontSize: 12, color: "#D8DCE1", marginTop: 4 },
  summaryGrid: { flexDirection: "row", flexWrap: "wrap", gap: 10, marginBottom: 20 },
  tile: { flexBasis: "47%", backgroundColor: "#FFFFFF", borderRadius: 10, padding: 14, borderWidth: 1, borderColor: "#E5E8EB" },
  tileLabel: { fontSize: 12, color: "#8A93A0" },
  tileAmount: { fontSize: 20, fontWeight: "700", color: "#1D3D47", marginTop: 4 },
  sectionLabel: { fontSize: 13, color: "#5A6672", marginBottom: 10, textTransform: "uppercase" },
  empty: { color: "#8A93A0", fontSize: 13 },
  historyRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    backgroundColor: "#FFFFFF",
    borderRadius: 10,
    padding: 14,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: "#E5E8EB",
  },
  historyTitle: { fontSize: 14, fontWeight: "600", color: "#1D3D47" },
  historyDate: { fontSize: 12, color: "#8A93A0", marginTop: 2 },
  historyAmount: { fontSize: 15, fontWeight: "700", color: "#2E7D32" },
  disclaimer: { fontSize: 11, color: "#8A93A0", marginTop: 12, fontStyle: "italic" },
});
