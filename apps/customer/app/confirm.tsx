import { addRequest } from "@/store/requestSlice";
import { router, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { Alert, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useDispatch, useSelector } from "react-redux";
import { saveRequestToFirestore, newRequestId, sanitizeFreeText, isValidDurationValue, FIELD_LIMITS } from "@care-connect/shared";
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

   function handleConfirm() {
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
    const id = newRequestId();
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
    dispatch(
      addRequest({ id, ...requestData })
    );

    
       saveRequestToFirestore(id, requestData).catch((err) =>
      console.log("Firestore save failed:", err)
    );
    setShowToast(true);
    setTimeout(() => {
      router.push("/home");
    }, 1600);
  }

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={{ padding: 24 }}
    >
      <Text style={styles.heading}>Confirm your request</Text>
      <StepIndicator step={2} total={2} label="Review & confirm" />

      <View style={styles.card}>
        <Row label="Care type" value={careType as string} />
        <Row
          label="Duration"
          value={`${durationValue} ${(durationType as string)?.toLowerCase()}`}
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
        <Row label="Repeats" value={repeatWeekly === "true" ? "Every week" : "One-time"} />
        <Row label="Address" value={address as string} />
        <Row label="Area (shown to caregivers)" value={area as string} />
        <Row label="Pinned location" value={parsedLocation ? "Yes, a map pin was added" : "Not added"} />
        {notes ? <Row label="Notes" value={notes as string} /> : null}
      <Row label="Estimated cost" value={`₹${Number(estimatedCustomerCost).toLocaleString("en-IN")}`} />
      </View>

     <Pressable
        style={[styles.confirmButton, submitting && { opacity: 0.5 }]}
        onPress={handleConfirm}
        disabled={submitting}
      >
        <Text style={styles.confirmText}>Confirm Request</Text>
      </Pressable>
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
  heading: {
    fontSize: 22,
    fontWeight: "700",
    color: "#1D3D47",
    marginBottom: 20,
  },
  card: {
    backgroundColor: "#FFFFFF",
    borderRadius: 10,
    padding: 16,
    borderWidth: 1,
    borderColor: "#E5E8EB",
  },
  row: { marginBottom: 14 },
  rowLabel: { fontSize: 12, color: "#8A93A0", marginBottom: 3 },
  rowValue: { fontSize: 15, color: "#1D3D47" },
  confirmButton: {
    backgroundColor: "#1D3D47",
    paddingVertical: 14,
    borderRadius: 8,
    alignItems: "center",
    marginTop: 28,
    marginBottom: 40,
  },
  confirmText: { color: "#FFFFFF", fontSize: 16, fontWeight: "600" },
  toast: {
    position: "absolute",
    bottom: 30,
    left: 24,
    right: 24,
    backgroundColor: "#1D3D47",
    borderRadius: 10,
    padding: 14,
  },
  toastText: { color: "#FFFFFF", fontSize: 14, fontWeight: "700" },
  toastSubtext: { color: "#D8DCE1", fontSize: 12, marginTop: 3 },
});
