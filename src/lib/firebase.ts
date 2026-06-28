import { initializeApp, getApps, getApp } from "firebase/app";
import { getAuth, GoogleAuthProvider } from "firebase/auth";
import { getFirestore } from "firebase/firestore";

const firebaseConfig = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
  storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
  measurementId: process.env.NEXT_PUBLIC_FIREBASE_MEASUREMENT_ID,
};

// Prevent Next.js from initializing Firebase multiple times during hot-reloads
const app = !getApps().length ? initializeApp(firebaseConfig) : getApp();

const auth = getAuth(app);
const db = getFirestore(app);
const googleProvider = new GoogleAuthProvider();
// Request permission to read and edit the user's Google Calendar
googleProvider.addScope("https://www.googleapis.com/auth/calendar");
// Request permission to send emails on behalf of the user
googleProvider.addScope("https://www.googleapis.com/auth/gmail.send");
// Request permission to create and edit Google Docs
googleProvider.addScope("https://www.googleapis.com/auth/documents");
// Request permission to read and manage Google Drive files
googleProvider.addScope("https://www.googleapis.com/auth/drive");

export { app, auth, db, googleProvider };
