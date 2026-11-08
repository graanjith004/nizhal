import { addRequest } from "@/store/requestSlice";
import { router, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { Alert, ScrollView, StyleSheet, Text, View } from "react-native";
import { useDispatch, useSelector } from "react-redux";
import { saveRequestToFirestore, newRequestId, sanitizeFreeText, isValidDurationValue, FIELD_LIMITS, priceBreakdown, formatDuration, colors, spacing, radius } from "@care-connect/shared";
import Button, { fireHaptic } from "@/components/ui/Button";
import { RootState } from "@/store";
import { computeEndDateTime, formatDateDisplay, formatTimeDisplay } from "@/utils/date";
import StepIndicator from "@/components/StepIndicator";

export default function Confirm() {
  const { careType, durationType, durationValue, startDate, startTime, repeatWeekly, address, area, location, notes, estimatedCustomerCost } =
    useLocalSearchParams();

  // location arrives as a JSON string (route params must be strings) or ""
  // when the customer skipped it — parse defensively since a hand-edited
  // deep link could send anything here.
  let parsedLocation: { latitude: number; longitude: number } | null = null;
  if (typeof location === "string" && location) {
    try {
      const parsed = JSON.parse(location);
      if (typeof parsed?.latitude === "number" && typeof parsed?.longitude === "number") {
        parsedLocation = parsed;
      }
    } catch {
      parsedLocation = null;
    }
  }
  const dispatch = useDispatch();
  const [showToast, setShowToast] = useState(false);
   const [submitting, setSubmitting] = useState(false);
   const userId = useSelector((state: RootState) => state.user.id);
   const userName = useSelector((state: RootState) => state.user.name);
   const userPhone = useSelector((state: RootState) => state.user.phone);

   const { endDate, endTime } = (startDate && startTime)
     ? computeEndDateTime(startDate as string, startTime as string, durationType as string, durationValue as string)
     : { endDate: "", endTime: "" };

  const [saveError, setSaveError] = useState("");
  // The same id is reused on retry, so a retry after a timeout can't create
  // a duplicate booking.
  const [requestId] = useState(() => newRequestId());
  const breakdown = priceBreakdown(careType as string, durationType as string, durationValue as string);

  async function handleConfirm() {
    if (submitting) return;

    // This is the actual write boundary (Redux + Firestore), so it
    // re-validates rather than trusting whatever arrived via route params —
    // /confirm could in principle be reached directly (a deep link, a stale
    // back-navigation) without ever going through Book's own checks.
    const cleanAddress = sanitizeFreeText((address as string) || "", FIELD_LIMITS.address);
    const cleanArea = sanitizeFreeText((area as string) || "", FIELD_LIMITS.area);
    if (!cleanAddress || !cleanArea || !isValidDurationValue((durationValue as string) || "")) {
      Alert.alert("Something's missing", "Please go back and re-enter your request.");
      return;
    }

    setSubmitting(true);
    setSaveError("");
    const requestData = {
      ownerId: userId,
      careType: careType as string,
      durationType: durationType as string,
      durationValue: durationValue as string,
      startDate: startDate as string,
      startTime: startTime as string,
      repeatWeekly: repeatWeekly === "true",
      address: cleanAddress,
      area: cleanArea,
      location: parsedLocation,
      customerName: userName,
      customerPhone: userPhone,
      notes: sanitizeFreeText((notes as string) || "", FIELD_LIMITS.notes),
      estimatedCustomerCost: Number(estimatedCustomerCost) || 0,
    };

    // Wait for Firestore before saying "sent": previously a failed save was
    // only logged, so the customer saw success for a booking nobody received.
    try {
      // Firestore never rejects while offline (the write just waits), so give
      // up after 15 s and let the customer retry with the same id.
      await Promise.race([
        saveRequestToFirestore(requestId, requestData),
        new Promise((_, reject) => setTimeout(() => reject(new Error("timeout")), 15000)),
      ]);
    } catch (err) {
      console.log("Firestore save failed:", err);
      fireHaptic("warning");
      setSaveError("We couldn't send your request. Check your internet connection and try again. Nothing was booked yet.");
      setSubmitting(false);
      return;
    }

    dispatch(addRequest({ id: requestId, ...requestData }));
    fireHaptic("success");
    setShowToast(true);
    setTimeout(() => {
      router.push("/home");
    }, 1600);
  }

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={{ padding: 24, paddingBottom: 120 }}
    >
      <Text style={styles.heading}>Confirm your request</Text>
      <StepIndicator step={2} total={2} label="Review & confirm" />

      <View style={styles.card}>
        <Row label="Care type" value={careType as string} />
        <Row
          label="Duration"
          value={formatDuration(durationType as string, durationValue as string)}
        />
        {startDate ? (
          <Row
            label="Start"
            value={`${formatDateDisplay(startDate as string)} at ${formatTimeDisplay(startTime as string)}`}
          />
        ) : null}
        {endDate ? (
          <Row
            label="End (estimated)"
            value={`${formatDateDisplay(endDate)} at ${formatTimeDisplay(endTime)}`}
          />
        ) : null}
        <Row label="Address" value={address as string} />
        <Row label="Area (shown to caregivers)" value={area as string} />
        <Row label="Pinned location" value={parsedLocation ? "Yes, a map pin was added" : "Not added"} />
        {notes ? <Row label="Notes" value={notes as string} /> : null}
      </View>

      <View style={styles.priceCard} accessible accessibilityLabel={`Estimated total ${rupee(Number(estimatedCustomerCost) || breakdown.total)}`}>
        <Text style={styles.priceHeading}>Price estimate</Text>
        {breakdown.lines.map((line) => (
          <View key={line.label} style={styles.priceRow}>
            <Text style={styles.priceLabel}>{line.label}</Text>
            <Text style={[styles.priceAmount, line.kind === "discount" && styles.discount]}>
              {line.kind === "discount" ? "−" : ""}{rupee(line.amount)}
            </Text>
          </View>
        ))}
        <View style={[styles.priceRow, styles.totalRow]}>
          <Text style={styles.totalLabel}>Estimated total</Text>
          <Text style={styles.totalAmount}>{rupee(Number(estimatedCustomerCost) || breakdown.total)}</Text>
        </View>
        <Text style={styles.payNote}>
          Pay your caregiver directly by cash or UPI after care. CareConnect does not collect any payment.
        </Text>
      </View>

      {saveError ? <Text accessibilityRole="alert" style={styles.saveError}>{saveError}</Text> : null}
      <Button
        label={saveError ? "Try again" : "Confirm request"}
        onPress={handleConfirm}
        loading={submitting}
        disabled={showToast}
        haptic={false}
        style={styles.confirmButton}
      />
      <Button label="Edit booking" variant="text" onPress={() => router.back()} disabled={submitting || showToast} />
      {showToast && (
        <View style={styles.toast}>
          <Text style={styles.toastText}>Request sent</Text>
          <Text style={styles.toastSubtext}>
            We&apos;ll notify you once a caregiver accepts.
          </Text>
        </View>
      )}
    </ScrollView>
  );
}

const rupee = (n: number) => `₹${n.toLocaleString("en-IN")}`;

function Row({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.row}>
      <Text style={styles.rowLabel}>{label}</Text>
      <Text style={styles.rowValue}>{value}</Text>
      
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#FAF7F1" },
  heading: {
    fontSize: 22,
    fontWeight: "700",
    color: "#203333",
    marginBottom: 20,
  },
  card: {
    backgroundColor: "#FFFFFF",
    borderRadius: 10,
    padding: 16,
    borderWidth: 1,
    borderColor: "#D9E2DE",
  },
  row: { marginBottom: 14 },
  rowLabel: { fontSize: 13, color: "#526463", marginBottom: 3 },
  rowValue: { fontSize: 15, color: "#203333" },
  confirmButton: { marginTop: spacing.xl },
  priceCard: { backgroundColor: colors.surface, borderRadius: radius.md, padding: spacing.lg, borderWidth: 1, borderColor: colors.border, marginTop: spacing.lg },
  priceHeading: { fontSize: 17, fontWeight: "700", color: colors.text, marginBottom: spacing.md },
  priceRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start", marginBottom: spacing.sm, gap: spacing.md },
  priceLabel: { flex: 1, fontSize: 15, color: colors.textSecondary },
  priceAmount: { fontSize: 15, color: colors.text, fontWeight: "600" },
  discount: { color: colors.success },
  totalRow: { borderTopWidth: 1, borderTopColor: colors.border, paddingTop: spacing.md, marginTop: spacing.xs },
  totalLabel: { fontSize: 17, fontWeight: "700", color: colors.text },
  totalAmount: { fontSize: 20, fontWeight: "700", color: colors.primary },
  payNote: { fontSize: 14, lineHeight: 20, color: colors.text, backgroundColor: colors.primarySoft, borderRadius: radius.sm, padding: spacing.md, marginTop: spacing.md },
  saveError: { color: colors.error, backgroundColor: colors.errorSoft, borderRadius: radius.sm, padding: spacing.md, marginTop: spacing.lg, fontSize: 15 },
  toast: {
    position: "absolute",
    bottom: 30,
    left: 24,
    right: 24,
    backgroundColor: "#126B68",
    borderRadius: 10,
    padding: 14,
  },
  toastText: { color: "#FFFFFF", fontSize: 14, fontWeight: "700" },
  toastSubtext: { color: "#D9E2DE", fontSize: 13, marginTop: 3 },
});
