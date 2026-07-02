import { initializeApp, getApps, getApp } from "firebase/app";
import { 
  getAuth, 
  signInWithEmailAndPassword, 
  createUserWithEmailAndPassword, 
  signOut, 
  sendPasswordResetEmail, 
  sendEmailVerification,
  signInWithPopup,
  GoogleAuthProvider,
  User as FirebaseUser
} from "firebase/auth";
import { 
  getFirestore,
  doc, 
  setDoc, 
  getDoc, 
  updateDoc 
} from "firebase/firestore";

import firebaseConfigJson from "../../firebase-applet-config.json";

// Firebase configuration using client-side environment variables and json file
const firebaseConfig = {
  apiKey: firebaseConfigJson?.apiKey || (import.meta as any).env.VITE_FIREBASE_API_KEY,
  authDomain: firebaseConfigJson?.authDomain || (import.meta as any).env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: firebaseConfigJson?.projectId || (import.meta as any).env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: firebaseConfigJson?.storageBucket || (import.meta as any).env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: firebaseConfigJson?.messagingSenderId || (import.meta as any).env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: firebaseConfigJson?.appId || (import.meta as any).env.VITE_FIREBASE_APP_ID,
  databaseId: firebaseConfigJson?.firestoreDatabaseId || (import.meta as any).env.VITE_FIREBASE_DATABASE_ID,
};

// Check if all necessary keys are present for active Firebase mode
export const isFirebaseConfigured = !!(
  firebaseConfig.apiKey &&
  firebaseConfig.projectId &&
  firebaseConfig.authDomain
);

let app;
let auth: any = null;
let db: any = null;
let googleProvider: any = null;

if (isFirebaseConfigured) {
  try {
    app = getApps().length === 0 ? initializeApp(firebaseConfig) : getApp();
    auth = getAuth(app);
    
    if (firebaseConfig.databaseId) {
      db = getFirestore(app, firebaseConfig.databaseId);
    } else {
      db = getFirestore(app);
    }
    
    googleProvider = new GoogleAuthProvider();
  } catch (error) {
    console.error("Firebase initialization failed:", error);
  }
} else {
  console.info("Firebase is not fully configured yet. Utilizing robust local sandbox mode.");
}

export { auth, db, googleProvider };
