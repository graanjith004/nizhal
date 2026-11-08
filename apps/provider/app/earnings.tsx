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
      <Pressable accessibilityRole="button" style={styles.backLink} onPress={() => router.back()}>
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
        ListEmptyComponent={<Text style={styles.empty}>Completed jobs and earnings will appear here.</Text>}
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
        Earnings shown are estimates. The customer pays you directly by cash or UPI; CareConnect does not collect or pay out money, and charges no commission during early access.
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
  container: { flex: 1, padding: 24, paddingTop: 60, backgroundColor: "#FAF7F1" },
  backLink: { marginBottom: 12, minHeight: 48, justifyContent: "center" },
  backLinkText: { color: "#203333", fontSize: 14, fontWeight: "600" },
  heading: { fontSize: 22, fontWeight: "700", color: "#203333", marginBottom: 16 },
  ratingCard: { backgroundColor: "#FFFFFF", borderRadius: 10, padding: 14, marginBottom: 16, borderWidth: 1, borderColor: "#D9E2DE" },
  ratingLabel: { fontSize: 13, color: "#526463" },
  ratingValue: { fontSize: 18, fontWeight: "700", color: "#9A5B00", marginTop: 4 },
  activeCard: { backgroundColor: "#126B68", borderRadius: 10, padding: 16, marginBottom: 16 },
  activeLabel: { fontSize: 13, color: "#D9E2DE" },
  activeAmount: { fontSize: 26, fontWeight: "700", color: "#FFFFFF", marginTop: 4 },
  activeSubtext: { fontSize: 13, color: "#D9E2DE", marginTop: 4 },
  summaryGrid: { flexDirection: "row", flexWrap: "wrap", gap: 10, marginBottom: 20 },
  tile: { flexBasis: "47%", backgroundColor: "#FFFFFF", borderRadius: 10, padding: 14, borderWidth: 1, borderColor: "#D9E2DE" },
  tileLabel: { fontSize: 13, color: "#526463" },
  tileAmount: { fontSize: 20, fontWeight: "700", color: "#203333", marginTop: 4 },
  sectionLabel: { fontSize: 13, color: "#526463", marginBottom: 10, textTransform: "uppercase" },
  empty: { color: "#526463", fontSize: 13 },
  historyRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    backgroundColor: "#FFFFFF",
    borderRadius: 10,
    padding: 14,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: "#D9E2DE",
  },
  historyTitle: { fontSize: 14, fontWeight: "600", color: "#203333" },
  historyDate: { fontSize: 13, color: "#526463", marginTop: 2 },
  historyAmount: { fontSize: 15, fontWeight: "700", color: "#237A57" },
  disclaimer: { fontSize: 13, color: "#526463", marginTop: 12, fontStyle: "italic" },
});
