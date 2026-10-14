import { deleteRequestFromFirestore, updateRequestInFirestore, type CareRequestStatus } from "@care-connect/shared";
import { RootState } from "@/store";
import { cancelRequest, deleteRequest } from "@/store/requestSlice";
import { computeEndDateTime, formatDateDisplay, formatTimeDisplay } from "@/utils/date";
import { Link, router, useLocalSearchParams } from "expo-router";
import { Alert, Linking, Pressable, StyleSheet, Text, View } from "react-native";
import { useDispatch, useSelector } from "react-redux";
import MapView, { Marker } from "react-native-maps";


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
         updateRequestInFirestore(request!.id, { status: "cancelled" })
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
  const canCancel = !["completed", "cancelled"].includes(request.status);
  const canDelete =
    request.status === "cancelled" || request.status === "completed";

  const hasSchedule = !!(request.startDate && request.startTime);
  const { endDate, endTime } = hasSchedule
    ? computeEndDateTime(request.startDate, request.startTime, request.durationType, request.durationValue)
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
        {request.notes ? <Row label="Notes" value={request.notes} /> : null}
        {request.status === "cancelled" && request.cancellationReason ? (
          <Row label="Cancellation reason" value={request.cancellationReason} />
        ) : null}
      </View>

      {request.location && (
        <View style={styles.mapCard}>
          <MapView
            style={styles.map}
            region={{
              latitude: request.location.latitude,
              longitude: request.location.longitude,
              latitudeDelta: 0.01,
              longitudeDelta: 0.01,
            }}
            scrollEnabled={false}
            zoomEnabled={false}
            pitchEnabled={false}
          >
            <Marker coordinate={request.location} />
          </MapView>
        </View>
      )}

      {request.caregiverId && (
        <View style={styles.caregiverCard}>
          <Text style={styles.caregiverLabel}>Your caregiver</Text>
          <Text style={styles.caregiverName}>{request.caregiverName || "Assigned"}</Text>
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
  mapCard: { marginTop: 16, borderRadius: 10, overflow: "hidden", borderWidth: 1, borderColor: "#E5E8EB" },
  map: { height: 150, width: "100%" },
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
  deleteButton: {
    backgroundColor: "#C0392B",
    paddingVertical: 14,
    borderRadius: 8,
    alignItems: "center",
    marginTop: 12,
  },
});
