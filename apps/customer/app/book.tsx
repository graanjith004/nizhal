import { router } from "expo-router";
import { useEffect, useState } from "react";
import {
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from "react-native";
import { calculateEstimate, CARE_TYPE_DESCRIPTIONS, CARE_TYPE_SAFETY_ASSURANCE, sanitizeFreeText, isValidDurationValue, FIELD_LIMITS } from "@care-connect/shared";
import { useDispatch, useSelector } from "react-redux";
import { RootState } from "@/store";
import { addAddress } from "@/store/addressSlice";
import { selectSavedAddressesForCurrentUser } from "@/store/selectors";
import {
  todayISO,
  nowTime,
  computeEndDateTime,
  formatDateDisplay,
  formatTimeDisplay,
  MIN_BOOKING_HOURS,
  minDurationValue,
} from "@/utils/date";
import DateStepper from "@/components/DateStepper";
import TimeStepper from "@/components/TimeStepper";
import StepIndicator from "@/components/StepIndicator";
import AddressPicker from "@/components/AddressPicker";
import LocationPicker from "@/components/LocationPicker";
import type { LatLng } from "react-native-maps";

export default function Book() {
  const dispatch = useDispatch();
  const userId = useSelector((state: RootState) => state.user.id);
  const savedAddresses = useSelector(selectSavedAddressesForCurrentUser);
  const [careType, setCareType] = useState("Companion Care");
  const [durationType, setDurationType] = useState("Days");
  const [durationValue, setDurationValue] = useState("1");
  const [startDate, setStartDate] = useState(todayISO());
  const [startTime, setStartTime] = useState(nowTime());
  // Until the customer picks a time themselves, the arrival time follows the
  // clock, so it never shows a stale time from when the page was opened.
  const [timeChosen, setTimeChosen] = useState(false);
  useEffect(() => {
    if (timeChosen) return;
    const id = setInterval(() => setStartTime(nowTime()), 30_000);
    return () => clearInterval(id);
  }, [timeChosen]);
  function handleTimeChange(next: string) {
    setTimeChosen(true);
    setStartTime(next);
  }
  const [repeatWeekly, setRepeatWeekly] = useState(false);
  const [address, setAddress] = useState("");
  const [area, setArea] = useState("");
  const [location, setLocation] = useState<LatLng | null>(null);
  const [notes, setNotes] = useState("");
  const CARE_TYPES = ["Companion Care", "Medication Support", "Appointment Support"];
const DURATION_TYPES = ["Hours", "Days", "Weeks", "Months"];

  const estimate = calculateEstimate(careType, durationType, durationValue);
  const { endDate, endTime } = computeEndDateTime(startDate, startTime, durationType, durationValue);

  // The duration can never be below the minimum: switching unit raises a
  // smaller number to the minimum, and leaving the field does the same.
  function raiseToMinimum(type: string, value: string): string {
    const min = minDurationValue(type);
    return String(Math.max(parseInt(value, 10) || 0, min));
  }

  function selectDurationType(type: string) {
    setDurationType(type);
    setDurationValue((current) => raiseToMinimum(type, current));
  }

  function handleSubmit() {
    const duration = raiseToMinimum(durationType, durationValue);
    setDurationValue(duration);
    if (!isValidDurationValue(duration)) {
      Alert.alert(
        "Invalid duration",
        "Please enter a whole number between 1 and 999.",
      );
      return;
    }
    const cleanAddress = sanitizeFreeText(address, FIELD_LIMITS.address);
    if (!cleanAddress) {
      Alert.alert(
        "Missing info",
        "Please enter the address where care is needed.",
      );
      return;
    }
    const cleanArea = sanitizeFreeText(area, FIELD_LIMITS.area);
    if (!cleanArea) {
      Alert.alert(
        "Missing info",
        "Please enter your area or locality (e.g. Adyar).",
      );
      return;
    }
    const cleanNotes = sanitizeFreeText(notes, FIELD_LIMITS.notes);
    router.push({
      pathname: "/confirm",
     params: {
      careType,
      durationType,
      durationValue: duration,
      startDate,
      startTime,
      repeatWeekly: repeatWeekly.toString(),
      address: cleanAddress,
      area: cleanArea,
      location: location ? JSON.stringify(location) : "",
      notes: cleanNotes,
      estimatedCustomerCost: estimate.estimatedCustomerCost.toString(),},
    });
  }

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={{ padding: 24 }}
    >
      <Text style={styles.heading}>Book a Caregiver</Text>
      <StepIndicator step={1} total={2} label="Your request" />

      <Text style={styles.label}>What kind of care is needed?</Text>
      <View style={styles.chipRow}>
        {CARE_TYPES.map((type) => (
          <Pressable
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
          <Pressable
            key={type}
            style={[styles.chip, durationType === type && styles.chipActive]}
            onPress={() => selectDurationType(type)}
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
        onChangeText={(text) => setDurationValue(text.replace(/[^0-9]/g, "").slice(0, 3))}
        onBlur={() => setDurationValue((current) => raiseToMinimum(durationType, current))}
        keyboardType="number-pad"
        maxLength={3}
      />
      <Text style={styles.durationHint}>Minimum booking is {MIN_BOOKING_HOURS} hours.</Text>

      <Text style={styles.label}>When should care begin?</Text>
      <DateStepper value={startDate} onChange={setStartDate} />

      <Text style={styles.label}>What time should the caregiver arrive?</Text>
      <TimeStepper value={startTime} onChange={handleTimeChange} />

      <View style={styles.toggleRow}>
        <View style={{ flex: 1 }}>
          <Text style={styles.toggleLabel}>Repeat weekly</Text>
          <Text style={styles.toggleSubtext}>For ongoing care needs — we&apos;ll set this up as a recurring request</Text>
        </View>
        <Switch value={repeatWeekly} onValueChange={setRepeatWeekly} />
      </View>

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
        placeholder="Parent's home address"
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

      <Text style={styles.label}>Notes (optional)</Text>
      <TextInput
        style={[styles.input, { height: 70 }]}
        placeholder="Anything the caregiver should know"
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
  <Text style={styles.estimateLabel}>Estimated cost</Text>
  <Text style={styles.estimateAmount}>₹{estimate.estimatedCustomerCost.toLocaleString("en-IN")}</Text>
  {estimate.discountPercent > 0 && (
    <Text style={styles.estimateSavings}>
      {estimate.discountPercent}% off hourly rate — you save ₹{estimate.savings.toLocaleString("en-IN")}
    </Text>
  )}
  <Text style={styles.estimateNote}>Final price confirmed by your caregiver</Text>
</View>
      <Pressable style={styles.submitButton} onPress={handleSubmit}>
        <Text style={styles.submitText}>Review Request</Text>
      </Pressable>
    </ScrollView>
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
  label: { fontSize: 13, color: "#5A6672", marginBottom: 8, marginTop: 16 },
  chipRow: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  chip: {
    borderWidth: 1,
    borderColor: "#D8DCE1",
    borderRadius: 20,
    paddingVertical: 8,
    paddingHorizontal: 14,
    backgroundColor: "#FFFFFF",
  },
  chipActive: { backgroundColor: "#1D3D47", borderColor: "#1D3D47" },
  chipText: { fontSize: 13, color: "#5A6672" },
  chipTextActive: { color: "#FFFFFF", fontWeight: "600" },
  careTypeDescription: { fontSize: 12, color: "#8A93A0", marginTop: 6, fontStyle: "italic" },
  safetyAssurance: { fontSize: 12, color: "#2E7D6B", fontWeight: "600", marginTop: 8, padding: 10, borderRadius: 8, backgroundColor: "#E8F5F0", lineHeight: 17 },
  input: {
    borderWidth: 1,
    borderColor: "#D8DCE1",
    borderRadius: 8,
    paddingVertical: 10,
    paddingHorizontal: 12,
    fontSize: 15,
    backgroundColor: "#FFFFFF",
  },
  toggleRow: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#D8DCE1",
    borderRadius: 8,
    padding: 12,
    marginTop: 16,
    gap: 10,
  },
  toggleLabel: { fontSize: 14, color: "#1D3D47", fontWeight: "600" },
  toggleSubtext: { fontSize: 11, color: "#8A93A0", marginTop: 2 },
  submitButton: {
    backgroundColor: "#1D3D47",
    paddingVertical: 14,
    borderRadius: 8,
    alignItems: "center",
    marginTop: 28,
    marginBottom: 40,
  },
  submitText: { color: "#FFFFFF", fontSize: 16, fontWeight: "600" },
  durationHint: { fontSize: 11, color: "#8A93A0", marginTop: 6 },
windowBox: {
  backgroundColor: "#FFFFFF",
  borderRadius: 10,
  padding: 16,
  borderWidth: 1,
  borderColor: "#E5E8EB",
  marginTop: 24,
},
windowLabel: { fontSize: 12, color: "#8A93A0" },
windowText: { fontSize: 14, color: "#1D3D47", marginTop: 4, fontWeight: "600" },
estimateBox: {
  backgroundColor: "#FFFFFF",
  borderRadius: 10,
  padding: 16,
  borderWidth: 1,
  borderColor: "#E5E8EB",
  marginTop: 16,
},
estimateLabel: { fontSize: 12, color: "#8A93A0" },
estimateAmount: { fontSize: 24, fontWeight: "700", color: "#1D3D47", marginTop: 4 },
estimateSavings: { fontSize: 13, color: "#2E7D32", marginTop: 6, fontWeight: "600" },
estimateNote: { fontSize: 11, color: "#8A93A0", marginTop: 8 },
});
