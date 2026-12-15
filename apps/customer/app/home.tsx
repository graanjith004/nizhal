import { RootState } from "@/store";
import { computeEndDateTime, formatDateDisplay, formatTimeDisplay } from "@/utils/date";
import {
  colors,
  formatDuration,
  radius,
  signOutUser,
  spacing,
  type CareRequest,
  type CareRequestStatus,
} from "@care-connect/shared";
import { FlatList, Linking, Platform, Pressable, StyleSheet, Text, View } from "react-native";
import { useDispatch, useSelector } from "react-redux";
import { router, Link, type Href } from "expo-router";
import { clearUser } from "@/store/userSlice";
import { retrySync } from "@/store/requestSlice";
import { memo, useCallback, useMemo } from "react";
import Button from "@/components/ui/Button";
import { EmptyState, ErrorState, SkeletonList } from "@/components/ui/States";
import { PRIVACY_URL, TERMS_URL } from "@/lib/links";

const STATUS_LABELS: Record<CareRequestStatus, string> = {
  pending: "Finding a caregiver",
  accepted: "Accepted",
  on_the_way: "Caregiver on the way",
  arrived: "Caregiver arrived",
  in_progress: "Care in progress",
  completed: "Completed",
  cancelled: "Cancelled",
};

const STATUS_COLORS: Record<CareRequestStatus, { text: string; bg: string }> = {
  pending: { text: colors.warning, bg: colors.warningSoft },
  accepted: { text: colors.primary, bg: colors.primarySoft },
  on_the_way: { text: colors.primary, bg: colors.primarySoft },
  arrived: { text: colors.primary, bg: colors.primarySoft },
  in_progress: { text: colors.primary, bg: colors.primarySoft },
  completed: { text: colors.success, bg: colors.successSoft },
  cancelled: { text: colors.error, bg: colors.errorSoft },
};

const RequestCard = memo(function RequestCard({ item }: { item: CareRequest }) {
  const hasSchedule = !!(item.startDate && item.startTime);
  const { endDate } = hasSchedule
    ? computeEndDateTime(item.startDate, item.startTime, item.durationType, item.durationValue, item.extraHours ?? 0)
    : { endDate: "" };
  const badge = STATUS_COLORS[item.status] ?? STATUS_COLORS.pending;
  return (
    <Link href={{ pathname: "/request/[id]", params: { id: item.id } }} asChild>
      <Pressable
        style={({ pressed }) => [styles.card, pressed && styles.cardPressed]}
        accessibilityRole="button"
        accessibilityLabel={`${item.careType}, ${STATUS_LABELS[item.status]}. Open details`}
      >
        <View style={styles.cardHeader}>
          <Text style={styles.cardTitle}>{item.careType}</Text>
          <Text style={[styles.badge, { color: badge.text, backgroundColor: badge.bg }]}>{STATUS_LABELS[item.status]}</Text>
        </View>
        <Text style={styles.cardMeta} numberOfLines={2}>
          {formatDuration(item.durationType, item.durationValue)} · {item.address}
        </Text>
        {hasSchedule && (
          <Text style={styles.cardSchedule}>
            {formatDateDisplay(item.startDate)} {formatTimeDisplay(item.startTime)} → {formatDateDisplay(endDate)}
          </Text>
        )}
      </Pressable>
    </Link>
  );
});

export default function Home() {
  const name = useSelector((state: RootState) => state.user.name);
  const userId = useSelector((state: RootState) => state.user.id);
  const items = useSelector((state: RootState) => state.requests.items);
  const syncStatus = useSelector((state: RootState) => state.requests.syncStatus);
  const dispatch = useDispatch();

  // Active bookings first, then finished ones; each group by start date,
  // latest first, so the booking the customer cares about is on top.
  const requests = useMemo(() => {
    const finished = (r: CareRequest) => r.status === "completed" || r.status === "cancelled";
    return items
      .filter((r) => r.ownerId === userId)
      .sort((a, b) => Number(finished(a)) - Number(finished(b)) || (b.startDate || "").localeCompare(a.startDate || ""));
  }, [items, userId]);

  const renderItem = useCallback(({ item }: { item: CareRequest }) => <RequestCard item={item} />, []);
  const keyExtractor = useCallback((item: CareRequest) => item.id, []);

  async function signOut() {
    await signOutUser().catch((err) => console.log("Sign out failed:", err));
    dispatch(clearUser());
    router.replace("/");
  }

  const loading = syncStatus === "loading" && requests.length === 0;
  const failed = syncStatus === "error";

  return (
    <View style={styles.container}>
      <FlatList
        data={loading || failed ? [] : requests}
        keyExtractor={keyExtractor}
        renderItem={renderItem}
        initialNumToRender={8}
        windowSize={7}
        removeClippedSubviews={Platform.OS === "android"}
        contentContainerStyle={styles.list}
        ListHeaderComponent={
          <View>
            <Text style={styles.greeting}>Welcome, {name}</Text>
            <Text style={styles.title}>Who needs care today?</Text>
            <Button label="Book care" onPress={() => router.push("/book")} style={styles.bookButton} />
            <Button
              label="Nizhal: today's check-in"
              variant="secondary"
              onPress={() => router.push("/nizhal")}
              accessibilityLabel="Open Nizhal, today's check-in with your parent"
              style={styles.bookButton}
            />
            <Text style={styles.sectionLabel}>Your bookings</Text>
            {loading ? <SkeletonList count={2} /> : null}
            {failed ? (
              <ErrorState
                message="We couldn't load your bookings. Check your connection and try again."
                onRetry={() => dispatch(retrySync())}
              />
            ) : null}
          </View>
        }
        ListEmptyComponent={
          loading || failed ? null : (
            <EmptyState title="No care booked yet" message="Choose a service to get started. Your bookings will show here." />
          )
        }
        ListFooterComponent={
          <View style={styles.footer}>
            <Button label="Sign out" variant="text" onPress={signOut} />
            <View style={styles.footerLinks}>
              <Pressable accessibilityRole="link" style={styles.footerLink} onPress={() => Linking.openURL(PRIVACY_URL)}>
                <Text style={styles.footerLinkText}>Privacy policy</Text>
              </Pressable>
              <Pressable accessibilityRole="link" style={styles.footerLink} onPress={() => Linking.openURL(TERMS_URL)}>
                <Text style={styles.footerLinkText}>Terms</Text>
              </Pressable>
              <Link href={"/delete-account" as Href} asChild>
                <Pressable accessibilityRole="link" style={styles.footerLink}>
                  <Text style={[styles.footerLinkText, styles.deleteLinkText]}>Delete my account</Text>
                </Pressable>
              </Link>
            </View>
          </View>
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.canvas },
  list: { padding: spacing.gutter, paddingTop: 56, paddingBottom: spacing.xxxl },
  greeting: { fontSize: 15, color: colors.textSecondary },
  title: { fontSize: 26, lineHeight: 32, fontWeight: "700", color: colors.text, marginTop: spacing.xs },
  bookButton: { marginTop: spacing.lg, marginBottom: spacing.xl },
  sectionLabel: { fontSize: 14, fontWeight: "600", color: colors.textSecondary, marginBottom: spacing.sm },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    padding: spacing.lg,
    marginBottom: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
  },
  cardPressed: { opacity: 0.85 },
  cardHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start", gap: spacing.sm },
  cardTitle: { flex: 1, fontSize: 17, fontWeight: "600", color: colors.text },
  badge: { fontSize: 13, fontWeight: "600", paddingHorizontal: spacing.sm, paddingVertical: 3, borderRadius: radius.pill, overflow: "hidden" },
  cardMeta: { fontSize: 15, color: colors.textSecondary, marginTop: spacing.xs },
  cardSchedule: { fontSize: 14, color: colors.text, marginTop: spacing.sm, fontWeight: "600" },
  footer: { marginTop: spacing.xl, alignItems: "center" },
  footerLinks: { flexDirection: "row", flexWrap: "wrap", justifyContent: "center", marginTop: spacing.sm },
  footerLink: { minHeight: 48, justifyContent: "center", paddingHorizontal: spacing.md },
  footerLinkText: { fontSize: 14, color: colors.textSecondary, textDecorationLine: "underline" },
  deleteLinkText: { color: colors.error },
});
