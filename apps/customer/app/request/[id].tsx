import {
  deleteRequestFromFirestore,
  cancelRequestInFirestore,
  extendRequestInFirestore,
  EXTENDABLE_STATUSES,
  EXTRA_HOUR_RATE,
  calculateExtensionCost,
  averageRating,
  submitRating,
  subscribeToRatingsFor,
  subscribeToCaregiverReviews,
  type Rating,
  type CareRequestStatus,
} from "@care-connect/shared";
import { RootState } from "@/store";
import { cancelRequest, deleteRequest } from "@/store/requestSlice";
import { computeEndDateTime, formatDateDisplay, formatTimeDisplay } from "@/utils/date";
import { Link, router, useLocalSearchParams } from "expo-router";
import { useEffect, useMemo, useState } from "react";
import { Alert, Linking, Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { useDispatch, useSelector } from "react-redux";
import RequestLocationMap from "@/components/RequestLocationMap";


const STATUS_LABELS: Record<CareRequestStatus, string> = {
  pending: "Pending",
  accepted: "Accepted",
  on_the_way: "Caregiver on the way",
  arrived: "Caregiver arrived",
  in_progress: "Care in progress",
  completed: "Completed",
  cancelled: "Cancelled",
};

export default function RequestDetail() {
  const { id } = useLocalSearchParams();
  const dispatch = useDispatch();
  const request = useSelector((state: RootState) =>
    state.requests.items.find((r) => r.id === id),
  );
  const userId = useSelector((state: RootState) => state.user.id);
  const [extendHours, setExtendHours] = useState(1);
  const [extending, setExtending] = useState(false);
  const [userRatings, setUserRatings] = useState<Rating[]>([]);
  const [caregiverRatings, setCaregiverRatings] = useState<{ userId: string; ratings: Rating[] }>({ userId: "", ratings: [] });
  const [stars, setStars] = useState(0);
  const [comment, setComment] = useState("");
  const [ratingSaving, setRatingSaving] = useState(false);

  useEffect(() => {
    if (!userId) return;
    return subscribeToRatingsFor(userId, setUserRatings);
  }, [userId]);

  useEffect(() => {
    const caregiverId = request?.caregiverId;
    if (!caregiverId) return;
    return subscribeToCaregiverReviews(caregiverId, (ratings) => setCaregiverRatings({ userId: caregiverId, ratings }));
  }, [request?.caregiverId]);

  const ownRating = useMemo(
    () => userRatings.find((rating) => rating.requestId === request?.id && rating.role === "customer"),
    [request?.id, userRatings],
  );
  const caregiverRatingAverage = averageRating(
    caregiverRatings.userId === request?.caregiverId
      ? caregiverRatings.ratings.filter((rating) => rating.toId === request?.caregiverId && rating.role === "customer")
      : [],
  );

  if (!request) {
    return (
      <View style={styles.container}>
        <Text>Request not found.</Text>
      </View>
    );
  }

  function handleCancel() {
    console.log("CANCEL BUTTON TAPPED");
    Alert.alert("Cancel request?", "This can't be undone.", [
      { text: "No", style: "cancel" },
      {
        text: "Yes, cancel it",
        style: "destructive",
        onPress: () => {
          console.log("CONFIRM CANCEL PRESSED, id =", request!.id);
          dispatch(cancelRequest(request!.id));
         cancelRequestInFirestore(request!.id)
            .then(() => console.log("FIRESTORE CANCEL SUCCESS"))
            .catch((err) => console.log("FIRESTORE CANCEL FAILED:", err));
          router.back();
        },
      },
    ]);
  }

  function handleDelete() {
    Alert.alert("Delete this request?", "This will remove it permanently.", [
      { text: "No", style: "cancel" },
      {
        text: "Yes, delete it",
        style: "destructive",
        onPress: () => {
          dispatch(deleteRequest(request!.id));
          deleteRequestFromFirestore(request!.id).catch((err) =>
            console.log("Firestore delete failed:", err),
          );
          router.replace("/home");
        },
      },
    ]);
  }

  async function handleSubmitRating() {
    if (stars < 1) {
      Alert.alert("Choose a rating", "Tap a star to rate your caregiver.");
      return;
    }
    const requestToRate = request;
    if (!requestToRate?.caregiverId) return;
    setRatingSaving(true);
    try {
      await submitRating({
        requestId: requestToRate.id,
        fromId: userId,
        toId: requestToRate.caregiverId,
        role: "customer",
        stars,
        comment,
      });
      Alert.alert("Thanks for your feedback", "Your rating has been saved.");
    } catch (err) {
      Alert.alert("Couldn't submit rating", err instanceof Error ? err.message : "Please try again.");
    } finally {
      setRatingSaving(false);
    }
  }
  const canCancel = !["completed", "cancelled"].includes(request.status);
  const canDelete =
    request.status === "cancelled" || request.status === "completed";

  function handleExtend() {
    const addCost = calculateExtensionCost(extendHours);
    const newTotal = (request!.estimatedCustomerCost ?? 0) + addCost;
    const hoursLabel = `${extendHours} hour${extendHours > 1 ? "s" : ""}`;
    Alert.alert(
      "Add more time?",
      `Add ${hoursLabel} for ₹${addCost}. New total: ₹${newTotal.toLocaleString("en-IN")}.`,
      [
        { text: "No", style: "cancel" },
        {
          text: "Yes, add time",
          onPress: async () => {
            setExtending(true);
            try {
              await extendRequestInFirestore(request!.id, extendHours);
            } catch (err) {
              console.log("Extend request failed:", err);
              Alert.alert("Couldn't add time", err instanceof Error ? err.message : "Please try again.");
            } finally {
              setExtending(false);
            }
          },
        },
      ],
    );
  }

  const canExtend = EXTENDABLE_STATUSES.includes(request.status);
  const extraHours = request.extraHours ?? 0;
  const hasSchedule = !!(request.startDate && request.startTime);
  const { endDate, endTime } = hasSchedule
    ? computeEndDateTime(request.startDate, request.startTime, request.durationType, request.durationValue, extraHours)
    : { endDate: "", endTime: "" };

  return (
    <View style={styles.container}>
      <Text style={styles.heading}>{request.careType}</Text>
      <Text style={styles.status}>{STATUS_LABELS[request.status]}</Text>

      <View style={styles.card}>
        <Row
          label="Duration"
          value={`${request.durationValue} ${request.durationType.toLowerCase()}`}
        />
        {extraHours > 0 && (
          <Row label="Added time" value={`+${extraHours} hour${extraHours > 1 ? "s" : ""}`} />
        )}
        {hasSchedule && (
          <>
            <Row
              label="Start"
              value={`${formatDateDisplay(request.startDate)} at ${formatTimeDisplay(request.startTime)}`}
            />
            <Row
              label="End (estimated)"
              value={`${formatDateDisplay(endDate)} at ${formatTimeDisplay(endTime)}`}
            />
          </>
        )}
        <Row label="Repeats" value={request.repeatWeekly ? "Every week" : "One-time"} />
        <Row label="Address" value={request.address} />
        {request.area ? <Row label="Area" value={request.area} /> : null}
        {request.notes ? <Row label="Notes" value={request.notes} /> : null}
        {request.status === "cancelled" && request.cancellationReason ? (
          <Row label="Cancellation reason" value={request.cancellationReason} />
        ) : null}
      </View>

      <RequestLocationMap address={request.address} location={request.location ?? null} />

      {request.caregiverId && (
        <View style={styles.caregiverCard}>
          <Text style={styles.caregiverLabel}>Your caregiver</Text>
          <Text style={styles.caregiverName}>{request.caregiverName || "Assigned"}</Text>
          <Text style={styles.ratingSummary}>
            {caregiverRatingAverage === null
              ? "No ratings yet"
              : `★ ${caregiverRatingAverage.toFixed(1)} average rating`}
          </Text>
          {request.caregiverPhone ? (
            <Pressable
              style={styles.callButton}
              onPress={() => Linking.openURL(`tel:${request.caregiverPhone}`)}
            >
              <Text style={styles.callButtonText}>Call {request.caregiverName || "Caregiver"}</Text>
            </Pressable>
          ) : (
            <Text style={styles.caregiverSubtext}>No phone number on file yet</Text>
          )}
        </View>
      )}

      {request.status === "completed" && request.caregiverId && (
        <View style={styles.ratingCard}>
          <Text style={styles.caregiverLabel}>Rate your caregiver</Text>
          {ownRating ? (
            <Text style={styles.ratingSummary}>You rated this caregiver {"★".repeat(ownRating.stars)}</Text>
          ) : (
            <>
              <View style={styles.starsRow}>
                {[1, 2, 3, 4, 5].map((value) => (
                  <Pressable key={value} accessibilityRole="button" accessibilityLabel={`${value} stars`} onPress={() => setStars(value)}>
                    <Text style={styles.star}>{value <= stars ? "★" : "☆"}</Text>
                  </Pressable>
                ))}
              </View>
              <TextInput
                style={styles.commentInput}
                placeholder="Optional comment"
                value={comment}
                onChangeText={(value) => setComment(value.slice(0, 300))}
                maxLength={300}
                multiline
              />
              <Pressable style={[styles.submitRatingButton, ratingSaving && styles.disabledButton]} onPress={handleSubmitRating} disabled={ratingSaving}>
                <Text style={styles.submitRatingText}>{ratingSaving ? "Submitting..." : "Submit rating"}</Text>
              </Pressable>
            </>
          )}
        </View>
      )}

      {request.status === "pending" && (
        <Link
          href={{ pathname: "/edit-request/[id]", params: { id: request.id } }}
          asChild
        >
          <Pressable style={styles.editButton}>
            <Text style={styles.editText}>Edit Request</Text>
          </Pressable>
        </Link>
      )}
      {canExtend && (
        <View style={styles.extendCard}>
          <Text style={styles.extendTitle}>Need more time?</Text>
          <Text style={styles.extendHint}>
            ₹{EXTRA_HOUR_RATE} per extra hour. You can add time during or after the job.
          </Text>
          <View style={styles.extendChips}>
            {[1, 2, 3, 4].map((hours) => (
              <Pressable
                key={hours}
                style={[styles.extendChip, extendHours === hours && styles.extendChipActive]}
                onPress={() => setExtendHours(hours)}
              >
                <Text style={[styles.extendChipText, extendHours === hours && styles.extendChipTextActive]}>
                  {hours} hr
                </Text>
              </Pressable>
            ))}
          </View>
          <Pressable style={[styles.extendButton, extending && styles.extendButtonDisabled]} onPress={handleExtend} disabled={extending}>
            <Text style={styles.extendButtonText}>
              {extending ? "Adding..." : `Add ${extendHours} hour${extendHours > 1 ? "s" : ""} (+₹${calculateExtensionCost(extendHours)})`}
            </Text>
          </Pressable>
        </View>
      )}
      {canCancel && (
        <Pressable style={styles.cancelButton} onPress={handleCancel}>
          <Text style={styles.cancelText}>Cancel Request</Text>
        </Pressable>
      )}
      {canDelete && (
        <Pressable style={styles.deleteButton} onPress={handleDelete}>
          <Text style={styles.deleteText}>Delete Request</Text>
        </Pressable>
      )}
      <Row
        label="Estimated cost"
        value={`₹${(request.estimatedCustomerCost ?? 0).toLocaleString("en-IN")}`}
      />
    </View>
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
  container: { flex: 1, padding: 24, backgroundColor: "#F7F5F2" },
  heading: { fontSize: 22, fontWeight: "700", color: "#1D3D47" },
  status: {
    fontSize: 12,
    color: "#B8860B",
    fontWeight: "600",
    marginBottom: 20,
    marginTop: 4,
  },
  card: {
    backgroundColor: "#FFFFFF",
    borderRadius: 10,
    padding: 16,
    borderWidth: 1,
    borderColor: "#E5E8EB",
  },
  caregiverCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 10,
    padding: 16,
    marginTop: 16,
    borderWidth: 1,
    borderColor: "#E5E8EB",
  },
  caregiverLabel: { fontSize: 12, color: "#8A93A0" },
  caregiverName: { fontSize: 16, fontWeight: "700", color: "#1D3D47", marginTop: 4, marginBottom: 10 },
  ratingCard: { backgroundColor: "#FFFFFF", borderRadius: 10, padding: 16, marginTop: 16, borderWidth: 1, borderColor: "#E5E8EB" },
  ratingSummary: { fontSize: 13, color: "#5A6672", marginTop: 6 },
  starsRow: { flexDirection: "row", gap: 8, marginVertical: 10 },
  star: { fontSize: 30, color: "#B8860B" },
  commentInput: { borderWidth: 1, borderColor: "#D8DCE1", borderRadius: 8, padding: 10, minHeight: 64, backgroundColor: "#FFFFFF", textAlignVertical: "top" },
  submitRatingButton: { backgroundColor: "#1D3D47", paddingVertical: 12, borderRadius: 8, alignItems: "center", marginTop: 12 },
  submitRatingText: { color: "#FFFFFF", fontSize: 14, fontWeight: "600" },
  disabledButton: { opacity: 0.6 },
  caregiverSubtext: { fontSize: 12, color: "#8A93A0" },
  callButton: { backgroundColor: "#2E7D32", paddingVertical: 10, borderRadius: 8, alignItems: "center" },
  callButtonText: { color: "#FFFFFF", fontSize: 14, fontWeight: "600" },
  row: { marginBottom: 14 },
  rowLabel: { fontSize: 12, color: "#8A93A0", marginBottom: 3 },
  rowValue: { fontSize: 15, color: "#1D3D47" },
  cancelButton: {
    borderWidth: 1,
    borderColor: "#C0392B",
    paddingVertical: 14,
    borderRadius: 8,
    alignItems: "center",
    marginTop: 28,
  },
  editButton: {
    backgroundColor: "#1D3D47",
    paddingVertical: 14,
    borderRadius: 8,
    alignItems: "center",
    marginTop: 28,
  },
  editText: { color: "#FFFFFF", fontSize: 15, fontWeight: "600" },
  cancelText: { color: "#C0392B", fontSize: 15, fontWeight: "600" },
  deleteText: { color: "#dcdbdb", fontSize: 15, fontWeight: "600" },
  extendCard: { backgroundColor: "#FFFFFF", borderRadius: 10, padding: 16, marginTop: 24, borderWidth: 1, borderColor: "#E5E8EB" },
  extendTitle: { fontSize: 15, fontWeight: "700", color: "#1D3D47" },
  extendHint: { fontSize: 12, color: "#8A93A0", marginTop: 4 },
  extendChips: { flexDirection: "row", gap: 8, marginTop: 12 },
  extendChip: { borderWidth: 1, borderColor: "#D8DCE1", borderRadius: 20, paddingVertical: 8, paddingHorizontal: 14, backgroundColor: "#FFFFFF" },
  extendChipActive: { backgroundColor: "#1D3D47", borderColor: "#1D3D47" },
  extendChipText: { fontSize: 13, color: "#5A6672" },
  extendChipTextActive: { color: "#FFFFFF", fontWeight: "600" },
  extendButton: { backgroundColor: "#2E7D32", paddingVertical: 12, borderRadius: 8, alignItems: "center", marginTop: 14 },
  extendButtonDisabled: { opacity: 0.6 },
  extendButtonText: { color: "#FFFFFF", fontSize: 14, fontWeight: "600" },
  deleteButton: {
    backgroundColor: "#C0392B",
    paddingVertical: 14,
    borderRadius: 8,
    alignItems: "center",
    marginTop: 12,
  },
});
