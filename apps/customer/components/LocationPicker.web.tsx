import { useState } from "react";
import { ActivityIndicator, Linking, Pressable, StyleSheet, Text, View } from "react-native";
import * as Location from "expo-location";
type LatLng = { latitude: number; longitude: number };

type Props = {
  value: LatLng | null;
  onChange: (location: LatLng) => void;
  address?: string;
};

export default function LocationPicker({ value, onChange, address = "" }: Props) {
  const [loading, setLoading] = useState(false);
  const [permissionDenied, setPermissionDenied] = useState(false);

  async function useCurrentLocation() {
    setLoading(true);
    setPermissionDenied(false);
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== "granted") {
        setPermissionDenied(true);
        return;
      }
      const position = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
      onChange({ latitude: position.coords.latitude, longitude: position.coords.longitude });
    } catch (err) {
      console.log("LocationPicker: failed to get current location", err);
    } finally {
      setLoading(false);
    }
  }

  const query = value ? `${value.latitude},${value.longitude}` : address.trim();
  const mapsUrl = query ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}` : null;

  return (
    <View>
      <Pressable accessibilityRole="button" style={styles.button} onPress={useCurrentLocation} disabled={loading}>
        {loading ? <ActivityIndicator color="#FFFFFF" /> : (
          <Text style={styles.buttonText}>{value ? "Update to my current location" : "Use my current location"}</Text>
        )}
      </Pressable>
      {permissionDenied && <Text style={styles.warning}>Location permission was denied — you can still book with just the typed address below.</Text>}
      <View style={styles.preview}>
        <Text style={styles.label}>Typed address</Text>
        <Text style={styles.address}>{address.trim() || "Enter an address above to continue."}</Text>
        {mapsUrl && (
          <Text accessibilityRole="link" style={styles.link} onPress={() => Linking.openURL(mapsUrl)}>
            Open in Google Maps
          </Text>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  button: { backgroundColor: "#126B68", paddingVertical: 12, borderRadius: 8, alignItems: "center" },
  buttonText: { color: "#FFFFFF", fontSize: 14, fontWeight: "600" },
  warning: { fontSize: 13, color: "#9A5B00", marginTop: 8 },
  preview: { marginTop: 12, padding: 12, borderWidth: 1, borderColor: "#D9E2DE", borderRadius: 10, backgroundColor: "#FFFFFF" },
  label: { fontSize: 13, color: "#526463" },
  address: { fontSize: 14, color: "#203333", marginTop: 4 },
  link: { fontSize: 13, color: "#203333", fontWeight: "600", marginTop: 10 },
});
