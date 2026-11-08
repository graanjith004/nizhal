import { useState } from "react";
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from "react-native";
import * as Location from "expo-location";
import MapView, { Marker, type LatLng } from "react-native-maps";
import { mapsAvailable } from "@/lib/mapsAvailable";

type Props = {
  value: LatLng | null;
  onChange: (location: LatLng) => void;
  address?: string;
};

const FALLBACK_REGION = { latitude: 20.5937, longitude: 78.9629 };

export default function LocationPicker({ value, onChange }: Props) {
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

  const region = value ?? FALLBACK_REGION;

  return (
    <View>
      <Pressable accessibilityRole="button" style={styles.button} onPress={useCurrentLocation} disabled={loading}>
        {loading ? <ActivityIndicator color="#FFFFFF" /> : (
          <Text style={styles.buttonText}>{value ? "Update to my current location" : "Use my current location"}</Text>
        )}
      </Pressable>
      {permissionDenied && <Text style={styles.warning}>Location permission was denied — you can still book with just the typed address below, or enable location in your phone&apos;s settings and try again.</Text>}
      {!mapsAvailable() && <Text style={styles.hint}>Map preview isn&apos;t available in this version. Type the full address with a landmark; the caregiver will use it to find you.</Text>}
      {mapsAvailable() && value && <>
        <MapView
          style={styles.map}
          region={{ latitude: region.latitude, longitude: region.longitude, latitudeDelta: 0.01, longitudeDelta: 0.01 }}
        >
          <Marker coordinate={value} draggable onDragEnd={(e) => onChange(e.nativeEvent.coordinate)} />
        </MapView>
        <Text style={styles.hint}>Drag the pin to the exact spot if needed</Text>
      </>}
    </View>
  );
}

const styles = StyleSheet.create({
  button: { backgroundColor: "#126B68", paddingVertical: 12, borderRadius: 8, alignItems: "center" },
  buttonText: { color: "#FFFFFF", fontSize: 14, fontWeight: "600" },
  warning: { fontSize: 13, color: "#9A5B00", marginTop: 8 },
  map: { height: 180, borderRadius: 10, marginTop: 12, borderWidth: 1, borderColor: "#D9E2DE" },
  hint: { fontSize: 13, color: "#526463", marginTop: 6, textAlign: "center" },
});
