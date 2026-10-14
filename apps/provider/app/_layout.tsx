import { store } from "@/store";
import { Stack } from "expo-router";
import { Provider } from "react-redux";
import { useSyncJobs } from "@/hooks/useSyncJobs";

// Mounted once, inside the Provider (needs Redux context), for the lifetime
// of the app. Renders nothing — it exists purely to run the onSnapshot
// subscribe/unsubscribe lifecycle in useSyncJobs.
function JobsSync() {
  useSyncJobs();
  return null;
}

export default function RootLayout() {
  return (
    <Provider store={store}>
      <JobsSync />
      <Stack />
    </Provider>
  );
}
