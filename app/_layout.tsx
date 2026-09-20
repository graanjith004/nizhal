import { store } from "@/store";
import { Stack } from "expo-router";
import { Provider } from "react-redux";
import { useSyncRequests } from "@/hooks/useSyncRequests";

// Mounted once, inside the Provider (needs Redux context), for the lifetime
// of the app. Renders nothing — it exists purely to run the onSnapshot
// subscribe/unsubscribe lifecycle in useSyncRequests.
function RequestsSync() {
  useSyncRequests();
  return null;
}

export default function RootLayout() {
  return (
    <Provider store={store}>
      <RequestsSync />
      <Stack />
    </Provider>
  );
}
