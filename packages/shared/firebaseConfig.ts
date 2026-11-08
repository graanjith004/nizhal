import { initializeApp } from "firebase/app";
import { initializeFirestore } from "firebase/firestore";
import { getStorage } from "firebase/storage";
import { getAuth, initializeAuth } from "firebase/auth";
// Firebase's public types omit this React Native-only export, which Metro resolves for native builds.
// @ts-expect-error React Native Auth entry point exports this helper.
import { getReactNativePersistence } from "firebase/auth";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { Platform } from "react-native";
import { firebaseOptions } from "./firebaseEnv";

const app = initializeApp(firebaseOptions);
// Expo Go / many mobile networks break Firestore's default streaming transport
// ("WebChannel ... transport errored"), so force long-polling.
export const db = initializeFirestore(app, { experimentalForceLongPolling: true });
export const storage = getStorage(app);
// AsyncStorage persistence means a re-opened app restores the SAME signed-in
// user automatically (Firebase handles this, independent of Redux's own
// lack of persistence) -- without it, every app restart would sign the
// user out.
export const auth =
  Platform.OS === "web"
    ? getAuth(app)
    : initializeAuth(app, {
        persistence: getReactNativePersistence(AsyncStorage),
      });
