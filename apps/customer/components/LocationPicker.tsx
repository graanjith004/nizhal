import { useState } from "react";
import { ActivityIndicator, Platform, Pressable, StyleSheet, Text, View } from "react-native";
import * as Location from "expo-location";
// react-native-maps has no web support -- importing it unconditionally
// crashes the web bundle. Only load it on native platforms.
import MapView, { Marker, type LatLng } from "react-native-maps";

type Props = {
  value: LatLng | null;
  onChange: (location: LatLng) => void;
};

// Default map center before we have a real pin — central India, just so
// the map isn't pointed at the middle of the ocean (0,0) on first render.
const FALLBACK_REGION = { latitude: 20.5937, longitude: 78.9629 };

// Captures where care is needed as an actual lat/lng, not just typed text.
// Flow: tap "Use my current location" → request permission → get GPS fix →
// drop a marker there. The marker is then draggable, so the customer can
// nudge the pin to the exact gate/entrance rather than being stuck with
// whatever GPS accuracy gave them (important for apartment complexes,
// gated communities — common in Indian cities).
//
// Location is optional everywhere downstream (CareRequest.location is
// `| null`) — if permission is denied, booking still works with just the
// typed address, same as before this feature existed.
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
      const position = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      });
      onChange({
        latitude: position.coords.latitude,
        longitude: position.coords.longitude,
      });
    } catch (err) {
      console.log("LocationPicker: failed to get current location", err);
    } finally {
      setLoading(false);
    }
  }

  const region = value ?? FALLBACK_REGION;

  return (
    <View>
      <Pressable style={styles.button} onPress={useCurrentLocation} disabled={loading}>
        {loading ? (
          <ActivityIndicator color="#FFFFFF" />
        ) : (
          <Text style={styles.buttonText}>
            {value ? "Update to my current location" : "Use my current location"}
          </Text>
        )}
      </Pressable>

      {permissionDenied && (
        <Text style={styles.warning}>
          Location permission was denied — you can still book with just the typed address below, or enable location in your phone's settings and try again.
        </Text>
      )}

      {value && Platform.OS === "web" && (
        <Text style={styles.hint}>Map preview isn't available on web — open this app on your phone to see and adjust the pin.</Text>
      )}

      {value && Platform.OS !== "web" && (
        <>
          <MapView
            style={styles.map}
            region={{
              latitude: region.latitude,
              longitude: region.longitude,
              latitudeDelta: 0.01,
              longitudeDelta: 0.01,
            }}
          >
            <Marker
              coordinate={value}
              draggable
              onDragEnd={(e) => onChange(e.nativeEvent.coordinate)}
            />
          </MapView>
          <Text style={styles.hint}>Drag the pin to the exact spot if needed</Text>
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  button: {
    backgroundColor: "#1D3D47",
    paddingVertical: 12,
    borderRadius: 8,
    alignItems: "center",
  },
  buttonText: { color: "#FFFFFF", fontSize: 14, fontWeight: "600" },
  warning: { fontSize: 12, color: "#B8860B", marginTop: 8 },
  map: { height: 180, borderRadius: 10, marginTop: 12, borderWidth: 1, borderColor: "#E5E8EB" },
  hint: { fontSize: 11, color: "#8A93A0", marginTop: 6, textAlign: "center" },
});
