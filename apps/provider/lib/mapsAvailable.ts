import Constants, { ExecutionEnvironment } from "expo-constants";
import { Platform } from "react-native";

export function mapsAvailable(): boolean {
  return Platform.OS !== "android"
    || Constants.executionEnvironment === ExecutionEnvironment.StoreClient
    || Constants.expoConfig?.extra?.mapsKeyConfigured === true;
}
