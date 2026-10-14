import { useState } from "react";
import { Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { SavedAddress } from "@/store/addressSlice";
import { sanitizeFreeText, FIELD_LIMITS } from "@care-connect/shared";

type Props = {
  addresses: SavedAddress[];
  value: string;
  onSelect: (address: string) => void;
  onSave: (label: string) => void; // saves the current address text under this label
};

export default function AddressPicker({ addresses, value, onSelect, onSave }: Props) {
  const [showSaveInput, setShowSaveInput] = useState(false);
  const [label, setLabel] = useState("");

  function handleSaveConfirm() {
    const cleanLabel = sanitizeFreeText(label, FIELD_LIMITS.addressLabel);
    if (!cleanLabel || !value.trim()) return;
    onSave(cleanLabel);
    setLabel("");
    setShowSaveInput(false);
  }

  // Compare trimmed on both sides — a saved address that itself has
  // leading/trailing whitespace (from before input was sanitized at the
  // source) would otherwise never match the current, trimmed input and the
  // "+ Save this address" link would wrongly offer to save it again.
  const alreadySaved = addresses.some((a) => a.address.trim() === value.trim());

  return (
    <View>
      {addresses.length > 0 && (
        <View style={styles.chipRow}>
          {addresses.map((a) => (
            <Pressable
              key={a.id}
              style={[styles.chip, value === a.address && styles.chipActive]}
              onPress={() => onSelect(a.address)}
            >
              <Text style={[styles.chipText, value === a.address && styles.chipTextActive]}>
                {a.label}
              </Text>
            </Pressable>
          ))}
        </View>
      )}

      {showSaveInput ? (
        <View style={styles.saveRow}>
          <TextInput
            style={styles.saveInput}
            placeholder="Label, e.g. Mom's home"
            value={label}
            onChangeText={setLabel}
          />
          <Pressable style={styles.saveButton} onPress={handleSaveConfirm}>
            <Text style={styles.saveButtonText}>Save</Text>
          </Pressable>
          <Pressable
            style={styles.cancelButton}
            onPress={() => {
              setShowSaveInput(false);
              setLabel("");
            }}
          >
            <Text style={styles.cancelButtonText}>Cancel</Text>
          </Pressable>
        </View>
      ) : (
        value.trim().length > 0 &&
        !alreadySaved && (
          <Pressable onPress={() => setShowSaveInput(true)}>
            <Text style={styles.saveLink}>+ Save this address</Text>
          </Pressable>
        )
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  chipRow: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginBottom: 8 },
  chip: {
    borderWidth: 1,
    borderColor: "#D8DCE1",
    borderRadius: 20,
    paddingVertical: 6,
    paddingHorizontal: 12,
    backgroundColor: "#FFFFFF",
  },
  chipActive: { backgroundColor: "#1D3D47", borderColor: "#1D3D47" },
  chipText: { fontSize: 12, color: "#5A6672" },
  chipTextActive: { color: "#FFFFFF", fontWeight: "600" },
  saveLink: { fontSize: 12, color: "#1D3D47", fontWeight: "600", marginTop: 6 },
  saveRow: { flexDirection: "row", alignItems: "center", gap: 8, marginTop: 8 },
  saveInput: {
    flex: 1,
    borderWidth: 1,
    borderColor: "#D8DCE1",
    borderRadius: 8,
    paddingVertical: 8,
    paddingHorizontal: 10,
    fontSize: 13,
    backgroundColor: "#FFFFFF",
  },
  saveButton: { backgroundColor: "#1D3D47", borderRadius: 8, paddingVertical: 8, paddingHorizontal: 12 },
  saveButtonText: { color: "#FFFFFF", fontSize: 12, fontWeight: "600" },
  cancelButton: { paddingVertical: 8, paddingHorizontal: 8 },
  cancelButtonText: { color: "#8A93A0", fontSize: 12 },
});
