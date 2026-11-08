import { useEffect, useState } from "react";
import { Alert, Linking, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import JobLocationMap from "@/components/JobLocationMap";
import { router, useLocalSearchParams } from "expo-router";
import { useSelector } from "react-redux";
import { RootState } from "@/store";
import { computeEndDateTime, formatDateDisplay, formatTimeDisplay } from "@/utils/date";
import { googleMapsDirectionsUrl, uberDropoffUrl } from "@/utils/navigation";
import {
  type CareRequestStatus,
  acceptRequest,
  startTravelToJob,
  markArrivedAtJob,
  startJob,
  completeRequest,
  cancelAcceptedJob,
  openJobToPreview,
  distanceKm,
  calculateCaregiverEarnings,
  submitRating,
  subscribeToRatingsFor,
  type Rating,
} from "@care-connect/shared";

const STATUS_LABELS: Record<CareRequestStatus, string> = {
  pending: "Pending",
  accepted: "Accepted",
  on_the_way: "On the way",
  arrived: "Arrived",
  in_progress: "In progress",
  completed: "Completed",
  cancelled: "Cancelled",
};

// The one active-job action shown at a time, driven purely by status --
// each step can only move to the next one, no skipping. "cancelled" and
// "completed" are terminal: neither shows a next-step button below.
const NEXT_STEP: Partial<Record<CareRequestStatus, { label: string; run: (id: string) => Promise<void> }>> = {
  accepted: { label: "Start Traveling", run: startTravelToJob },
  on_the_way: { label: "Mark Arrived", run: markArrivedAtJob },
  arrived: { label: "Start Job", run: startJob },
  in_progress: { label: "Mark Completed", run: completeRequest },
};

const CANCELLABLE_STATUSES: CareRequestStatus[] = ["accepted", "on_the_way", "arrived", "in_progress"];

export default function JobDetail() {
  const { id } = useLocalSearchParams();
  const caregiverId = useSelector((state: RootState) => state.caregiver.id);
  const emergencyContactPhone = useSelector((state: RootState) => state.caregiver.emergencyContactPhone);
  const currentLocation = useSelector((state: RootState) => state.caregiver.currentLocation);
  const available = useSelector((state: RootState) => state.jobs.available);
  const mine = useSelector((state: RootState) => state.jobs.mine);
  const [submitting, setSubmitting] = useState(false);
  const [showCancelForm, setShowCancelForm] = useState(false);
  const [cancelReason, setCancelReason] = useState("");
  const [myRatings, setMyRatings] = useState<Rating[]>([]);
  const [stars, setStars] = useState(0);
  const [comment, setComment] = useState("");

  useEffect(() => {
    if (!caregiverId) return;
    return subscribeToRatingsFor(caregiverId, setMyRatings);
  }, [caregiverId]);

  // An open job is only the redacted openJobs summary (area, no address,
  // notes or contact) until this caregiver accepts it and it moves to mine.
  const mineJob = mine.find((r) => r.id === id);
  const openJob = available.find((r) => r.id === id);
  const job = mineJob ?? (openJob ? openJobToPreview(openJob) : undefined);

  if (!job) {
    return (
      <View style={styles.container}>
        <Text>Job not found.</Text>
      </View>
    );
  }

  const isMine = job.caregiverId === caregiverId;
  const ownRating = myRatings.find((rating) => rating.requestId === job.id && rating.role === "caregiver");
  const canAccept = job.status === "pending" && !job.caregiverId;
  const nextStep = isMine ? NEXT_STEP[job.status] : undefined;
  const canCancel = isMine && CANCELLABLE_STATUSES.includes(job.status);
  // Exact location + directions are only for the caregiver who accepted the
  // job, and only while it is still active.
  const showMap = isMine && CANCELLABLE_STATUSES.includes(job.status);
  const km = currentLocation && job.location ? distanceKm(currentLocation, job.location) : null;
  const earnings = calculateCaregiverEarnings(job.estimatedCustomerCost);

  async function handleAccept() {
    if (!caregiverId?.trim()) {
      Alert.alert("Profile not ready", "Please complete your caregiver signup before accepting jobs.");
      return;
    }

    setSubmitting(true);
    try {
      await acceptRequest(job!.id, caregiverId);
      router.back();
    } catch (err: any) {
      // The transaction throws when another caregiver claimed this job
      // first (or it was cancelled/deleted) — this is the expected,
      // non-buggy outcome of two people racing to accept the same job.
      Alert.alert("Can't accept this job", err?.message ?? "Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleNextStep() {
    if (!nextStep) return;
    // Capture this *before* the await -- job.status in Redux won't reflect
    // the new value until the Firestore listener round-trips back, so
    // checking it after the write would still see the old status.
    const wasInProgress = job!.status === "in_progress";
    setSubmitting(true);
    try {
      await nextStep.run(job!.id);
      if (wasInProgress) {
        // Completing the job is the one step worth leaving the screen for
        // -- everything else (traveling/arrived) the caregiver stays on
        // this screen to see the button update to the next step.
        router.back();
      }
    } catch (err) {
      console.log("Job status update failed:", err);
      Alert.alert("Something went wrong", "Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleConfirmCancel() {
    const reason = cancelReason.trim();
    if (!reason) {
      Alert.alert("Reason needed", "Please briefly say why you're cancelling.");
      return;
    }
    setSubmitting(true);
    try {
      await cancelAcceptedJob(job!.id, reason);
      router.back();
    } catch (err) {
      console.log("Cancel job failed:", err);
      Alert.alert("Something went wrong", "Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleSubmitRating() {
    if (stars < 1) {
      Alert.alert("Choose a rating", "Tap a star to rate your customer.");
      return;
    }
    setSubmitting(true);
    try {
      await submitRating({ requestId: job!.id, fromId: caregiverId, toId: job!.ownerId, role: "caregiver", stars, comment });
      Alert.alert("Thanks for your feedback", "Your rating has been saved.");
    } catch (err) {
      Alert.alert("Couldn't submit rating", err instanceof Error ? err.message : "Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  function handleSOS() {
    if (!emergencyContactPhone) {
      Alert.alert(
        "No emergency contact set",
        "Add one in Settings so this button can call them directly. For now, you can still call local emergency services.",
        [
          { text: "Cancel", style: "cancel" },
          { text: "Call Emergency Services", onPress: () => Linking.openURL("tel:112") },
        ],
      );
      return;
    }
    Alert.alert("Contact emergency contact?", "This will call the number you saved in Settings.", [
      { text: "Cancel", style: "cancel" },
      { text: "Call now", style: "destructive", onPress: () => Linking.openURL(`tel:${emergencyContactPhone}`) },
    ]);
  }

  const hasSchedule = !!(job.startDate && job.startTime);
  const extraHours = job.extraHours ?? 0;
  const { endDate, endTime } = hasSchedule
    ? computeEndDateTime(job.startDate, job.startTime, job.durationType, job.durationValue, extraHours)
    : { endDate: "", endTime: "" };

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
    >
      <Text style={styles.heading}>{job.careType}</Text>
      <Text style={styles.status}>{STATUS_LABELS[job.status]}</Text>

      <View style={styles.card}>
        <Row label="Duration" value={`${job.durationValue} ${job.durationType.toLowerCase()}`} />
        {hasSchedule && (
          <>
            <Row label="Start" value={`${formatDateDisplay(job.startDate)} at ${formatTimeDisplay(job.startTime)}`} />
            <Row label="End (estimated)" value={`${formatDateDisplay(endDate)} at ${formatTimeDisplay(endTime)}`} />
          </>
        )}
        {extraHours > 0 && (
          <Row label="Added time" value={`+${extraHours} hour${extraHours > 1 ? "s" : ""} (customer extended)`} />
        )}
        <Row label="Repeats" value={job.repeatWeekly ? "Every week" : "One-time"} />
        {isMine ? <Row label="Address" value={job.address} /> : job.area ? <Row label="Area" value={job.area} /> : null}
        {km !== null && <Row label="Distance" value={km < 1 ? "< 1 km" : `${km.toFixed(1)} km`} />}
        <Row label="You'll earn" value={`₹${earnings.toLocaleString("en-IN")}`} />
        {job.notes ? <Row label="Notes" value={job.notes} /> : null}
        {job.status === "cancelled" && job.cancellationReason ? (
          <Row label="Cancellation reason" value={job.cancellationReason} />
        ) : null}
      </View>

      {canAccept && (
        <Text style={styles.mapLocked}>
          The address, notes, map and directions unlock once you accept this job.
        </Text>
      )}

      {showMap && (
        <View style={styles.addressBox}>
          <Text style={styles.addressLabel}>Customer address (tap and hold to copy)</Text>
          <Text style={styles.addressValue} selectable>{job.address}</Text>
        </View>
      )}

      {showMap && <JobLocationMap address={job.address} location={job.location ?? null} />}

      {showMap && (
        <View style={styles.navButtons}>
          <Pressable style={styles.navButton} onPress={() => Linking.openURL(googleMapsDirectionsUrl(job))}>
            <Text style={styles.navButtonText}>Google Maps</Text>
          </Pressable>
          <Pressable style={[styles.navButton, styles.navButtonUber]} onPress={() => Linking.openURL(uberDropoffUrl(job))}>
            <Text style={styles.navButtonText}>Uber</Text>
          </Pressable>
        </View>
      )}
      {showMap && (
        <Text style={styles.rapidoNote}>For Rapido, copy the address above and paste it into the Rapido app.</Text>
      )}

      {isMine && (
        <View style={styles.customerCard}>
          <Text style={styles.customerLabel}>Customer</Text>
          <Text style={styles.customerName}>{job.customerName || "Not shared"}</Text>
          {job.customerPhone ? (
            <Pressable
              style={styles.callButton}
              onPress={() => Linking.openURL(`tel:${job.customerPhone}`)}
            >
              <Text style={styles.callButtonText}>Call {job.customerName || "Customer"}</Text>
            </Pressable>
          ) : (
            <Text style={styles.customerSubtext}>No phone number on file for this request</Text>
          )}
        </View>
      )}

      {isMine && job.status === "completed" && (
        <View style={styles.ratingCard}>
          <Text style={styles.customerLabel}>Rate your customer</Text>
          {ownRating ? (
            <Text style={styles.ratingSummary}>You rated this customer {"★".repeat(ownRating.stars)}</Text>
          ) : (
            <>
              <View style={styles.starsRow}>
                {[1, 2, 3, 4, 5].map((value) => (
                  <Pressable key={value} accessibilityRole="button" accessibilityLabel={`${value} stars`} onPress={() => setStars(value)}>
                    <Text style={styles.star}>{value <= stars ? "★" : "☆"}</Text>
                  </Pressable>
                ))}
              </View>
              <TextInput style={styles.cancelInput} placeholder="Optional comment" value={comment} onChangeText={(value) => setComment(value.slice(0, 300))} maxLength={300} multiline />
              <Pressable style={[styles.acceptButton, submitting && styles.buttonDisabled]} onPress={handleSubmitRating} disabled={submitting}>
                <Text style={styles.acceptText}>{submitting ? "Submitting..." : "Submit rating"}</Text>
              </Pressable>
            </>
          )}
        </View>
      )}

      {canAccept && (
        <Pressable style={[styles.acceptButton, submitting && styles.buttonDisabled]} onPress={handleAccept} disabled={submitting}>
          <Text style={styles.acceptText}>{submitting ? "Accepting..." : "Accept Job"}</Text>
        </Pressable>
      )}

      {nextStep && !showCancelForm && (
        <Pressable
          style={[
            job.status === "in_progress" ? styles.completeButton : styles.acceptButton,
            submitting && styles.buttonDisabled,
          ]}
          onPress={handleNextStep}
          disabled={submitting}
        >
          <Text style={job.status === "in_progress" ? styles.completeText : styles.acceptText}>
            {submitting ? "Updating..." : nextStep.label}
          </Text>
        </Pressable>
      )}

      {canCancel && !showCancelForm && (
        <Pressable style={styles.cancelButton} onPress={() => setShowCancelForm(true)} disabled={submitting}>
          <Text style={styles.cancelText}>Cancel Job</Text>
        </Pressable>
      )}

      {showCancelForm && (
        <View style={styles.cancelForm}>
          <Text style={styles.cancelFormLabel}>Why are you cancelling?</Text>
          <TextInput
            style={styles.cancelInput}
            placeholder="e.g. Vehicle issue, personal emergency"
            value={cancelReason}
            onChangeText={setCancelReason}
            multiline
          />
          <View style={styles.cancelFormRow}>
            <Pressable style={styles.cancelFormBack} onPress={() => setShowCancelForm(false)}>
              <Text style={styles.cancelFormBackText}>Back</Text>
            </Pressable>
            <Pressable
              style={[styles.cancelFormConfirm, submitting && styles.buttonDisabled]}
              onPress={handleConfirmCancel}
              disabled={submitting}
            >
              <Text style={styles.cancelFormConfirmText}>{submitting ? "Cancelling..." : "Confirm Cancel"}</Text>
            </Pressable>
          </View>
        </View>
      )}

      {isMine && CANCELLABLE_STATUSES.includes(job.status) && (
        <Pressable style={styles.sosButton} onPress={handleSOS}>
          <Text style={styles.sosText}>SOS — Emergency</Text>
        </Pressable>
      )}
    </ScrollView>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.row}>
      <Text style={styles.rowLabel}>{label}</Text>
      <Text style={styles.rowValue}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#F7F5F2" },
  content: { padding: 24, paddingBottom: 40 },
  heading: { fontSize: 22, fontWeight: "700", color: "#1D3D47" },
  status: { fontSize: 12, color: "#B8860B", fontWeight: "600", marginBottom: 20, marginTop: 4 },
  card: { backgroundColor: "#FFFFFF", borderRadius: 10, padding: 16, borderWidth: 1, borderColor: "#E5E8EB" },
  addressBox: { marginTop: 16, backgroundColor: "#FFFFFF", borderRadius: 10, padding: 12, borderWidth: 1, borderColor: "#E5E8EB" },
  addressLabel: { fontSize: 12, color: "#8A93A0" },
  addressValue: { fontSize: 15, color: "#1D3D47", marginTop: 4 },
  navButtons: { flexDirection: "row", gap: 10, marginTop: 12 },
  navButton: { flex: 1, backgroundColor: "#1D3D47", paddingVertical: 12, borderRadius: 8, alignItems: "center" },
  navButtonUber: { backgroundColor: "#000000" },
  navButtonText: { color: "#FFFFFF", fontSize: 14, fontWeight: "600" },
  rapidoNote: { fontSize: 12, color: "#8A93A0", marginTop: 8, fontStyle: "italic" },
  mapLocked: { fontSize: 12, color: "#8A93A0", marginTop: 16, fontStyle: "italic", textAlign: "center" },
  noLocation: { fontSize: 12, color: "#8A93A0", marginTop: 16, fontStyle: "italic" },
  customerCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 10,
    padding: 16,
    marginTop: 16,
    borderWidth: 1,
    borderColor: "#E5E8EB",
  },
  customerLabel: { fontSize: 12, color: "#8A93A0" },
  customerName: { fontSize: 16, fontWeight: "700", color: "#1D3D47", marginTop: 4, marginBottom: 10 },
  ratingCard: { backgroundColor: "#FFFFFF", borderRadius: 10, padding: 16, marginTop: 16, borderWidth: 1, borderColor: "#E5E8EB" },
  ratingSummary: { fontSize: 13, color: "#5A6672", marginTop: 6 },
  starsRow: { flexDirection: "row", gap: 8, marginVertical: 10 },
  star: { fontSize: 30, color: "#B8860B" },
  customerSubtext: { fontSize: 12, color: "#8A93A0" },
  callButton: { backgroundColor: "#2E7D32", paddingVertical: 10, borderRadius: 8, alignItems: "center" },
  callButtonText: { color: "#FFFFFF", fontSize: 14, fontWeight: "600" },
  row: { marginBottom: 14 },
  rowLabel: { fontSize: 12, color: "#8A93A0", marginBottom: 3 },
  rowValue: { fontSize: 15, color: "#1D3D47" },
  acceptButton: { backgroundColor: "#1D3D47", paddingVertical: 14, borderRadius: 8, alignItems: "center", marginTop: 28 },
  acceptText: { color: "#FFFFFF", fontSize: 15, fontWeight: "600" },
  completeButton: { backgroundColor: "#2E7D32", paddingVertical: 14, borderRadius: 8, alignItems: "center", marginTop: 28 },
  completeText: { color: "#FFFFFF", fontSize: 15, fontWeight: "600" },
  cancelButton: { borderWidth: 1, borderColor: "#C0392B", paddingVertical: 14, borderRadius: 8, alignItems: "center", marginTop: 12 },
  cancelText: { color: "#C0392B", fontSize: 15, fontWeight: "600" },
  cancelForm: { backgroundColor: "#FFFFFF", borderRadius: 10, padding: 16, marginTop: 16, borderWidth: 1, borderColor: "#E5E8EB" },
  cancelFormLabel: { fontSize: 13, color: "#5A6672", marginBottom: 8 },
  cancelInput: { borderWidth: 1, borderColor: "#D8DCE1", borderRadius: 8, padding: 10, fontSize: 14, minHeight: 60, backgroundColor: "#F7F5F2" },
  cancelFormRow: { flexDirection: "row", gap: 10, marginTop: 12 },
  cancelFormBack: { flex: 1, paddingVertical: 12, borderRadius: 8, alignItems: "center", borderWidth: 1, borderColor: "#D8DCE1" },
  cancelFormBackText: { color: "#5A6672", fontSize: 14, fontWeight: "600" },
  cancelFormConfirm: { flex: 1, paddingVertical: 12, borderRadius: 8, alignItems: "center", backgroundColor: "#C0392B" },
  cancelFormConfirmText: { color: "#FFFFFF", fontSize: 14, fontWeight: "600" },
  sosButton: { marginTop: 20, paddingVertical: 12, borderRadius: 8, alignItems: "center", backgroundColor: "#B71C1C" },
  sosText: { color: "#FFFFFF", fontSize: 14, fontWeight: "700" },
  buttonDisabled: { opacity: 0.6 },
});
