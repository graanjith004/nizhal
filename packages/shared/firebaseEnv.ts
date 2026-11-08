// Which Firebase project a build talks to. Picked at bundle time from
// EXPO_PUBLIC_APP_ENV, which each EAS build profile (apps/*/eas.json) and
// the npm "…:prod" scripts set -- anything other than "production" means
// the testing project, so a forgotten variable can never point a dev build
// at real customer data.
export type AppEnv = "test" | "production";

export const APP_ENV: AppEnv =
  process.env.EXPO_PUBLIC_APP_ENV === "production" ? "production" : "test";

// Firebase web config is not a secret (it ships inside every app binary);
// security comes from Auth + firestore.rules, not from hiding these values.
const FIREBASE_CONFIGS: Record<AppEnv, {
  apiKey: string;
  authDomain: string;
  projectId: string;
  storageBucket: string;
  messagingSenderId: string;
  appId: string;
}> = {
  // Testing project -- dummy data, safe to break.
  test: {
    apiKey: "AIzaSyDe5wjthTXIQrstS8Rz89VvdFk3gJ3FTYQ",
    authDomain: "care-app-bd8e4.firebaseapp.com",
    projectId: "care-app-bd8e4",
    storageBucket: "care-app-bd8e4.firebasestorage.app",
    messagingSenderId: "1052123011590",
    appId: "1:1052123011590:web:f8e7497467874c59110187",
  },
  // LIVE project (display name careconnect-prod, ID careconnect-prod-ed63b).
  // Values come from Firebase Console -> careconnect-prod -> Project
  // settings -> General -> Your apps -> "CareConnect apps (prod)" -> Config.
  production: {
    apiKey: "AIzaSyC-uKJjNF2Gsl_szpBNPh9Ay8ZQkDzlF9Q",
    authDomain: "careconnect-prod-ed63b.firebaseapp.com",
    projectId: "careconnect-prod-ed63b",
    storageBucket: "careconnect-prod-ed63b.firebasestorage.app",
    messagingSenderId: "254476543812",
    appId: "1:254476543812:web:64951b1a27b6eb45021911",
  },
};

export const firebaseOptions = FIREBASE_CONFIGS[APP_ENV];

if (Object.values(firebaseOptions).some((v) => v.startsWith("PASTE_"))) {
  throw new Error(
    `Firebase config for "${APP_ENV}" still has placeholder values -- fill them in packages/shared/firebaseEnv.ts.`,
  );
}
