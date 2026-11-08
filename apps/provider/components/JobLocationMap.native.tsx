import { StyleSheet, Text, View } from "react-native";
import MapView, { Marker, type LatLng } from "react-native-maps";

type Props = { address: string; location: LatLng | null };

export default function JobLocationMap({ location }: Props) {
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
  card: { marginTop: 16, borderRadius: 10, overflow: "hidden", borderWidth: 1, borderColor: "#E5E8EB" },
  map: { height: 150, width: "100%" },
  noLocation: { fontSize: 12, color: "#8A93A0", marginTop: 12 },
});
