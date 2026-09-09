import { initializeApp } from "firebase/app";
import { getFirestore } from "firebase/firestore";

const firebaseConfig = {
  apiKey: "AIzaSyDe5wjthTXIQrstS8Rz89VvdFk3gJ3FTYQ",
  authDomain: "care-app-bd8e4.firebaseapp.com",
  projectId: "care-app-bd8e4",
  storageBucket: "care-app-bd8e4.firebasestorage.app",
  messagingSenderId: "1052123011590",
  appId: "1:1052123011590:web:f8e7497467874c59110187",
};

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app);
