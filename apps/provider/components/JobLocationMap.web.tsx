import { Linking, Pressable, StyleSheet, Text, View } from "react-native";
type LatLng = { latitude: number; longitude: number };

type Props = { address: string; area?: string; location: LatLng | null };

export default function JobLocationMap({ address, area, location }: Props) {
  const query = location ? `${location.latitude},${location.longitude}` : [address, area].filter(Boolean).join(", ").trim();
  const mapsUrl = query ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}` : null;

  return (
    <View style={styles.card}>
      <Text style={styles.label}>Customer address</Text>
      <Text style={styles.address}>{address}</Text>
      {area ? <Text style={styles.area}>{area}</Text> : null}
      {mapsUrl && <Pressable accessibilityRole="link" onPress={() => Linking.openURL(mapsUrl)}>
        <Text style={styles.link}>Open in Google Maps</Text>
      </Pressable>}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { marginTop: 16, borderRadius: 10, borderWidth: 1, borderColor: "#D9E2DE", backgroundColor: "#FFFFFF", padding: 14 },
  label: { fontSize: 13, color: "#526463" },
  address: { fontSize: 14, color: "#203333", marginTop: 4 },
  area: { fontSize: 13, color: "#526463", marginTop: 4 },
  link: { fontSize: 13, color: "#203333", fontWeight: "600", marginTop: 10 },
});
