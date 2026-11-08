import { Linking, Pressable, StyleSheet, Text, View } from "react-native";
import type { LatLng } from "react-native-maps";

type Props = { address: string; location: LatLng | null };

export default function JobLocationMap({ address, location }: Props) {
  const query = location ? `${location.latitude},${location.longitude}` : address.trim();
  const mapsUrl = query ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}` : null;

  return (
    <View style={styles.card}>
      <Text style={styles.label}>Customer address</Text>
      <Text style={styles.address}>{address}</Text>
      {mapsUrl && <Pressable accessibilityRole="link" onPress={() => Linking.openURL(mapsUrl)}>
        <Text style={styles.link}>Open in Google Maps</Text>
      </Pressable>}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { marginTop: 16, borderRadius: 10, borderWidth: 1, borderColor: "#E5E8EB", backgroundColor: "#FFFFFF", padding: 14 },
  label: { fontSize: 11, color: "#8A93A0" },
  address: { fontSize: 14, color: "#1D3D47", marginTop: 4 },
  link: { fontSize: 13, color: "#1D3D47", fontWeight: "600", marginTop: 10 },
});
