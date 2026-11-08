import { Platform } from "react-native";
import * as Notifications from "expo-notifications";
import Constants from "expo-constants";
import { savePushToken } from "@care-connect/shared";

const registeredUids = new Set<string>();

export async function registerPushToken(uid: string): Promise<void> {
  if (registeredUids.has(uid)) return;
  registeredUids.add(uid);

  try {
    if (Platform.OS === "android") {
      await Notifications.setNotificationChannelAsync("default", {
        name: "Default",
        importance: Notifications.AndroidImportance.DEFAULT,
      });
    }
    const { status: existingStatus } = await Notifications.getPermissionsAsync();
    const { status } = existingStatus === "granted"
      ? { status: existingStatus }
      : await Notifications.requestPermissionsAsync();
    if (status !== "granted") {
      console.warn("Could not register caregiver push notifications: permission was denied.");
      return;
    }

    const projectId = Constants.easConfig?.projectId ?? Constants.expoConfig?.extra?.eas?.projectId;
    if (!projectId) throw new Error("EAS project ID is missing from app configuration.");
    const token = (await Notifications.getExpoPushTokenAsync({ projectId })).data;
    await savePushToken("caregiver", token);
  } catch (error) {
    console.warn("Could not register caregiver push notifications:", error);
  }
}
