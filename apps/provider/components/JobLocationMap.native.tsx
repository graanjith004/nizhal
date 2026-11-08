import { Linking, Pressable, StyleSheet, Text, View } from "react-native";
import MapView, { Marker, type LatLng } from "react-native-maps";
import { mapsAvailable } from "@/lib/mapsAvailable";

type Props = { address: string; area?: string; location: LatLng | null };

export default function JobLocationMap({ address, area, location }: Props) {
  if (!mapsAvailable()) {
    const query = location ? `${location.latitude},${location.longitude}` : [address, area].filter(Boolean).join(", ");
    const mapsUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`;
    return (
      <View style={styles.fallback}>
        <Text style={styles.address}>{address}</Text>
        {area ? <Text style={styles.area}>{area}</Text> : null}
        <Pressable
          accessibilityRole="link"
          accessibilityLabel="Open this job location in Google Maps"
          style={styles.mapsButton}
          onPress={() => Linking.openURL(mapsUrl)}
        >
          <Text style={styles.mapsButtonText}>Open in Google Maps</Text>
        </Pressable>
      </View>
    );
  }
  if (!location) {
    return <Text style={styles.noLocation}>No exact location was pinned for this job — navigate using the address above.</Text>;
  }

  return (
    <View style={styles.card}>
      <MapView
        style={styles.map}
        region={{ latitude: location.latitude, longitude: location.longitude, latitudeDelta: 0.01, longitudeDelta: 0.01 }}
        scrollEnabled={false}
        zoomEnabled={false}
        pitchEnabled={false}
      >
        <Marker coordinate={location} />
      </MapView>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { marginTop: 16, borderRadius: 10, overflow: "hidden", borderWidth: 1, borderColor: "#D9E2DE" },
  map: { height: 150, width: "100%" },
  noLocation: { fontSize: 13, color: "#526463", marginTop: 12 },
  fallback: { marginTop: 16, borderRadius: 10, borderWidth: 1, borderColor: "#D9E2DE", backgroundColor: "#FFFFFF", padding: 14 },
  address: { fontSize: 14, color: "#203333" },
  area: { fontSize: 13, color: "#526463", marginTop: 4 },
  mapsButton: { minHeight: 48, justifyContent: "center", alignItems: "center", backgroundColor: "#126B68", borderRadius: 8, marginTop: 10, paddingHorizontal: 12 },
  mapsButtonText: { color: "#FFFFFF", fontSize: 14, fontWeight: "600" },
});
