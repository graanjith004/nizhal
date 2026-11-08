import { updateRequestInFirestore } from "@care-connect/shared";
import { RootState } from "@/store";
import { updateRequest } from "@/store/requestSlice";
import { router, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useDispatch, useSelector } from "react-redux";
import { calculateEstimate, CARE_TYPE_DESCRIPTIONS, CARE_TYPE_SAFETY_ASSURANCE, sanitizeFreeText, isValidDurationValue, FIELD_LIMITS } from "@care-connect/shared";
import { addAddress } from "@/store/addressSlice";
import { selectSavedAddressesForCurrentUser } from "@/store/selectors";
import {
  todayISO,
  defaultStartTime,
  computeEndDateTime,
  formatDateDisplay,
  formatTimeDisplay,
} from "@/utils/date";
import DateStepper from "@/components/DateStepper";
import TimeStepper from "@/components/TimeStepper";
import AddressPicker from "@/components/AddressPicker";
import LocationPicker from "@/components/LocationPicker";
type LatLng = { latitude: number; longitude: number };

const CARE_TYPES = [
  "Companion Care",
  "Medication Support",
  "Appointment Support",
];
const DURATION_TYPES = ["Hours", "Days", "Weeks", "Months"];

export default function EditRequest() {
  const { id } = useLocalSearchParams();
  const dispatch = useDispatch();
  const request = useSelector((state: RootState) =>
    state.requests.items.find((r) => r.id === id),
  );
  const userId = useSelector((state: RootState) => state.user.id);
  const savedAddresses = useSelector(selectSavedAddressesForCurrentUser);

  const [careType, setCareType] = useState(request?.careType ?? CARE_TYPES[0]);
  const [durationType, setDurationType] = useState(
    request?.durationType ?? DURATION_TYPES[1],
  );
  const [durationValue, setDurationValue] = useState(
    request?.durationValue ?? "1",
  );
  const [startDate, setStartDate] = useState(request?.startDate ?? todayISO());
  const [startTime, setStartTime] = useState(request?.startTime ?? defaultStartTime());
  const [repeatWeekly] = useState(request?.repeatWeekly ?? false);
  const [address, setAddress] = useState(request?.address ?? "");
  const [area, setArea] = useState(request?.area ?? "");
  const [location, setLocation] = useState<LatLng | null>(request?.location ?? null);
  const [notes, setNotes] = useState(request?.notes ?? "");
  const estimate = calculateEstimate(careType, durationType, durationValue);
  const { endDate, endTime } = computeEndDateTime(startDate, startTime, durationType, durationValue);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  if (!request) {
    return (
      <View style={styles.container}>
        <Text>Request not found.</Text>
      </View>
    );
  }

  function handleSave() {
    if (submitting) return;
    if (!isValidDurationValue(durationValue)) {
      setError("Please enter a whole number between 1 and 999 for the duration.");
      return;
    }
    const cleanAddress = sanitizeFreeText(address, FIELD_LIMITS.address);
    if (!cleanAddress) {
      setError("Please enter the address where care is needed.");
      return;
    }
    const cleanArea = sanitizeFreeText(area, FIELD_LIMITS.area);
    if (!cleanArea) {
      setError("Please enter your area or locality (e.g. Adyar).");
      return;
    }
    const cleanNotes = sanitizeFreeText(notes, FIELD_LIMITS.notes);
    setError("");
    setSubmitting(true);

    const changes = { careType, durationType, durationValue, startDate, startTime, repeatWeekly,
      address: cleanAddress, area: cleanArea, location, notes: cleanNotes,
    estimatedCustomerCost: estimate.estimatedCustomerCost, };

    dispatch(updateRequest({ id: request!.id, changes }));
    updateRequestInFirestore(request!.id, changes).catch((err) =>
      console.log("Firestore update failed:", err),
    );

    router.push("/home");
  }

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={{ padding: 24 }}
    >
      <Text style={styles.heading}>Edit Request</Text>

      <Text style={styles.label}>What kind of care is needed?</Text>
      <View style={styles.chipRow}>
        {CARE_TYPES.map((type) => (
          <Pressable accessibilityRole="button"
            key={type}
            style={[styles.chip, careType === type && styles.chipActive]}
            onPress={() => setCareType(type)}
          >
            <Text
              style={[
                styles.chipText,
                careType === type && styles.chipTextActive,
              ]}
            >
              {type}
            </Text>
          </Pressable>
        ))}
      </View>
      {CARE_TYPE_DESCRIPTIONS[careType] ? (
        <Text style={styles.careTypeDescription}>{CARE_TYPE_DESCRIPTIONS[careType]}</Text>
      ) : null}
      {CARE_TYPE_SAFETY_ASSURANCE[careType] ? (
        <Text style={styles.safetyAssurance}>{CARE_TYPE_SAFETY_ASSURANCE[careType]}</Text>
      ) : null}

      <Text style={styles.label}>Duration</Text>
      <View style={styles.chipRow}>
        {DURATION_TYPES.map((type) => (
          <Pressable accessibilityRole="button"
            key={type}
            style={[styles.chip, durationType === type && styles.chipActive]}
            onPress={() => setDurationType(type)}
          >
            <Text
              style={[
                styles.chipText,
                durationType === type && styles.chipTextActive,
              ]}
            >
              {type}
            </Text>
          </Pressable>
        ))}
      </View>

      <Text style={styles.label}>How many {durationType.toLowerCase()}?</Text>
      <TextInput
        style={styles.input}
        value={durationValue}
        onChangeText={setDurationValue}
        keyboardType="number-pad"
      />

      <Text style={styles.label}>When should care begin?</Text>
      <DateStepper value={startDate} onChange={setStartDate} />

      <Text style={styles.label}>What time should the caregiver arrive?</Text>
      <TimeStepper value={startTime} onChange={setStartTime} />

      <Text style={styles.label}>Address</Text>
      <AddressPicker
        addresses={savedAddresses}
        value={address}
        onSelect={setAddress}
        onSave={(label) =>
          dispatch(addAddress({
            id: Date.now().toString(),
            ownerId: userId,
            label,
            address: sanitizeFreeText(address, FIELD_LIMITS.address),
          }))
        }
      />
      <TextInput
        style={styles.input}
        value={address}
        onChangeText={setAddress}
        multiline
      />

      <Text style={styles.label}>Area / locality (caregivers see only this until they accept)</Text>
      <TextInput
        style={styles.input}
        placeholder="e.g. Adyar, Chennai"
        value={area}
        onChangeText={setArea}
      />

      <Text style={styles.label}>Pin the exact location (optional, but helps your caregiver find you)</Text>
      <LocationPicker value={location} onChange={setLocation} address={address} />
      {error ? <Text style={styles.errorText}> {error}</Text> : null}

      <Text style={styles.label}>Notes (optional)</Text>
      <TextInput
        style={[styles.input, { height: 70 }]}
        value={notes}
        onChangeText={setNotes}
        multiline
      />
      <View style={styles.windowBox}>
  <Text style={styles.windowLabel}>Care window</Text>
  <Text style={styles.windowText}>
    From {formatDateDisplay(startDate)} at {formatTimeDisplay(startTime)}
  </Text>
  <Text style={styles.windowText}>
    To {formatDateDisplay(endDate)} at {formatTimeDisplay(endTime)}
  </Text>
</View>
      <View style={styles.estimateBox}>
  <Text style={styles.estimateLabel}>Updated estimated cost</Text>
  <Text style={styles.estimateAmount}>₹{estimate.estimatedCustomerCost.toLocaleString("en-IN")}</Text>
  {estimate.discountPercent > 0 && (
    <Text style={styles.estimateSavings}>
      {estimate.discountPercent}% off hourly rate — you save ₹{estimate.savings.toLocaleString("en-IN")}
    </Text>
  )}
</View>
      <Pressable accessibilityRole="button"
        style={[styles.saveButton, submitting && { opacity: 0.5 }]}
        onPress={handleSave}
        disabled={submitting}
      >
        <Text style={styles.saveText}>Save Changes</Text>
      </Pressable>
    </ScrollView>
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
  label: { fontSize: 13, color: "#526463", marginBottom: 8, marginTop: 16 },
  chipRow: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  chip: {
    borderWidth: 1,
    borderColor: "#D9E2DE",
    borderRadius: 20,
    paddingVertical: 8,
    paddingHorizontal: 14,
    backgroundColor: "#FFFFFF",
  },
  chipActive: { backgroundColor: "#126B68", borderColor: "#203333" },
  chipText: { fontSize: 13, color: "#526463" },
  chipTextActive: { color: "#FFFFFF", fontWeight: "600" },
  careTypeDescription: { fontSize: 13, color: "#526463", marginTop: 6, fontStyle: "italic" },
  safetyAssurance: { fontSize: 13, color: "#126B68", fontWeight: "600", marginTop: 8, padding: 10, borderRadius: 8, backgroundColor: "#E3F0EE", lineHeight: 17 },
  input: {
    borderWidth: 1,
    borderColor: "#D9E2DE",
    borderRadius: 8,
    paddingVertical: 10,
    paddingHorizontal: 12,
    fontSize: 15,
    backgroundColor: "#FFFFFF",
  },
  saveButton: {
    backgroundColor: "#126B68",
    paddingVertical: 14,
    borderRadius: 8,
    alignItems: "center",
    marginTop: 28,
    marginBottom: 40,
  },
  errorText: { color: "#B3261E", fontSize: 13, marginTop: 6 },
  saveText: { color: "#FFFFFF", fontSize: 16, fontWeight: "600" },

windowBox: {
  backgroundColor: "#FFFFFF",
  borderRadius: 10,
  padding: 16,
  borderWidth: 1,
  borderColor: "#D9E2DE",
  marginTop: 24,
},
windowLabel: { fontSize: 13, color: "#526463" },
windowText: { fontSize: 14, color: "#203333", marginTop: 4, fontWeight: "600" },
estimateBox: {
  backgroundColor: "#FFFFFF",
  borderRadius: 10,
  padding: 16,
  borderWidth: 1,
  borderColor: "#D9E2DE",
  marginTop: 16,
},
estimateLabel: { fontSize: 13, color: "#526463" },
estimateAmount: { fontSize: 24, fontWeight: "700", color: "#203333", marginTop: 4 },
estimateSavings: { fontSize: 13, color: "#237A57", marginTop: 6, fontWeight: "600" },});
