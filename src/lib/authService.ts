import { 
  signInWithEmailAndPassword, 
  createUserWithEmailAndPassword, 
  signOut as fbSignOut, 
  sendPasswordResetEmail, 
  sendEmailVerification,
  signInWithPopup,
  onAuthStateChanged,
  User as FirebaseUser
} from "firebase/auth";
import { 
  doc, 
  setDoc, 
  getDoc, 
  updateDoc 
} from "firebase/firestore";
import { auth, db, googleProvider, isFirebaseConfigured } from "./firebase";

export interface UserProfile {
  uid: string;
  email: string;
  displayName: string;
  photoURL?: string;
  emailVerified: boolean;
  createdAt: string;
  xp: number;
  streak: number;
  dailyGoalMinutes: number;
  subjects: string[];
  level: number;
  role?: "student" | "admin";
}

export interface UserDataPayload {
  studyPlans: any[];
  explanations: any[];
  quizzes: any[];
  sessionLogs: any[];
  tasksState?: any; // any extra task states
}

const LOCAL_USERS_KEY = "study_buddy_fallback_users";
const CURRENT_USER_KEY = "study_buddy_current_user_uid";

// Get all users in local storage database
const getLocalUsers = (): Record<string, any> => {
  try {
    const raw = localStorage.getItem(LOCAL_USERS_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
};

// Save local users list
const saveLocalUsers = (users: Record<string, any>) => {
  localStorage.setItem(LOCAL_USERS_KEY, JSON.stringify(users));
};

/**
 * Authentication and Data persistence manager.
 * Bridges Firebase (if keys provided) and a local sandbox database (if keys missing).
 */
export const authService = {
  /**
   * Check if running in real Firebase or local sandbox
   */
  isFirebaseEnabled(): boolean {
    return isFirebaseConfigured && auth !== null;
  },

  /**
   * Monitor auth state changes
   */
  onAuthStateChange(callback: (user: UserProfile | null) => void) {
    if (this.isFirebaseEnabled()) {
      return onAuthStateChanged(auth, async (fbUser: FirebaseUser | null) => {
        if (fbUser) {
          // Fetch user profile from Firestore, create if not present
          const userDocRef = doc(db, "users", fbUser.uid);
          let profile: UserProfile;
          try {
            const docSnap = await getDoc(userDocRef);
            if (docSnap.exists()) {
              profile = docSnap.data() as UserProfile;
              // Sync updated state
              profile.emailVerified = fbUser.emailVerified;
            } else {
              profile = {
                uid: fbUser.uid,
                email: fbUser.email || "",
                displayName: fbUser.displayName || fbUser.email?.split("@")[0] || "Student",
                photoURL: fbUser.photoURL || `https://api.dicebear.com/7.x/adventurer/svg?seed=${fbUser.uid}`,
                emailVerified: fbUser.emailVerified,
                createdAt: new Date().toISOString(),
                xp: 100,
                streak: 1,
                dailyGoalMinutes: 30,
                subjects: ["Computer Science", "Mathematics"],
                level: 1,
              };
              await setDoc(userDocRef, profile);
            }
            callback(profile);
          } catch (err) {
            console.error("Error reading Firestore profile:", err);
            // Fallback to local profile sync
            const fallbackProfile = this.getLocalProfile(fbUser.uid, fbUser.email || "");
            callback(fallbackProfile);
          }
        } else {
          callback(null);
        }
      });
    } else {
      // Sandbox mode: monitor based on current uid in localStorage
      const checkLocalAuth = () => {
        const uid = localStorage.getItem(CURRENT_USER_KEY);
        if (uid) {
          const users = getLocalUsers();
          const userMeta = users[uid];
          if (userMeta) {
            const profile = this.getLocalProfile(uid, userMeta.email);
            callback(profile);
            return;
          }
        }
        callback(null);
      };

      // Run check immediately
      checkLocalAuth();

      // Listen to storage events to keep in sync across tabs
      const handler = (e: StorageEvent) => {
        if (e.key === CURRENT_USER_KEY || e.key === LOCAL_USERS_KEY) {
          checkLocalAuth();
        }
      };
      window.addEventListener("storage", handler);

      // Return cleanup function
      return () => {
        window.removeEventListener("storage", handler);
      };
    }
  },

  /**
   * Helper to retrieve or create a local storage profile
   */
  getLocalProfile(uid: string, email: string): UserProfile {
    const profileKey = `study_buddy_profile_${uid}`;
    try {
      const stored = localStorage.getItem(profileKey);
      if (stored) {
        return JSON.parse(stored);
      }
    } catch {}

    const newProfile: UserProfile = {
      uid,
      email,
      displayName: email.split("@")[0] || "Student",
      photoURL: `https://api.dicebear.com/7.x/adventurer/svg?seed=${uid}`,
      emailVerified: false,
      createdAt: new Date().toISOString(),
      xp: 100,
      streak: 1,
      dailyGoalMinutes: 30,
      subjects: ["Computer Science", "Mathematics"],
      level: 1,
    };
    localStorage.setItem(profileKey, JSON.stringify(newProfile));
    return newProfile;
  },

  /**
   * Sign In with Email & Password
   */
  async signIn(email: string, password: string): Promise<UserProfile> {
    if (this.isFirebaseEnabled()) {
      const userCredential = await signInWithEmailAndPassword(auth, email, password);
      const fbUser = userCredential.user;
      return this.getLocalProfile(fbUser.uid, fbUser.email || email);
    } else {
      const users = getLocalUsers();
      const matchedUid = Object.keys(users).find(
        (uid) => users[uid].email.toLowerCase() === email.toLowerCase() && users[uid].password === password
      );

      if (!matchedUid) {
        throw new Error("Invalid email or password. Please try again or create an account.");
      }

      localStorage.setItem(CURRENT_USER_KEY, matchedUid);
      return this.getLocalProfile(matchedUid, email);
    }
  },

  /**
   * Sign Up with Email & Password
   */
  async signUp(email: string, password: string, displayName: string): Promise<UserProfile> {
    if (this.isFirebaseEnabled()) {
      const userCredential = await createUserWithEmailAndPassword(auth, email, password);
      const fbUser = userCredential.user;
      
      const profile: UserProfile = {
        uid: fbUser.uid,
        email: fbUser.email || email,
        displayName: displayName || email.split("@")[0],
        photoURL: `https://api.dicebear.com/7.x/adventurer/svg?seed=${fbUser.uid}`,
        emailVerified: false,
        createdAt: new Date().toISOString(),
        xp: 100,
        streak: 1,
        dailyGoalMinutes: 30,
        subjects: ["Computer Science", "Mathematics"],
        level: 1,
      };

      await setDoc(doc(db, "users", fbUser.uid), profile);
      return profile;
    } else {
      const users = getLocalUsers();
      const exists = Object.values(users).some(
        (u: any) => u.email.toLowerCase() === email.toLowerCase()
      );

      if (exists) {
        throw new Error("An account with this email already exists.");
      }

      const uid = "user_" + Math.random().toString(36).substring(2, 11);
      users[uid] = { email, password, createdAt: new Date().toISOString() };
      saveLocalUsers(users);

      const profile: UserProfile = {
        uid,
        email,
        displayName: displayName || email.split("@")[0],
        photoURL: `https://api.dicebear.com/7.x/adventurer/svg?seed=${uid}`,
        emailVerified: false,
        createdAt: new Date().toISOString(),
        xp: 100,
        streak: 1,
        dailyGoalMinutes: 30,
        subjects: ["Computer Science", "Mathematics"],
        level: 1,
      };

      localStorage.setItem(`study_buddy_profile_${uid}`, JSON.stringify(profile));
      localStorage.setItem(CURRENT_USER_KEY, uid);
      return profile;
    }
  },

  /**
   * Sign In with Google
   */
  async signInWithGoogle(): Promise<UserProfile> {
    if (this.isFirebaseEnabled()) {
      const userCredential = await signInWithPopup(auth, googleProvider);
      const fbUser = userCredential.user;
      return this.getLocalProfile(fbUser.uid, fbUser.email || "");
    } else {
      // Simulate Google Auth
      const uid = "google_user_" + Math.random().toString(36).substring(2, 11);
      const email = "google.student@gmail.com";
      const users = getLocalUsers();
      if (!users[uid]) {
        users[uid] = { email, createdAt: new Date().toISOString() };
        saveLocalUsers(users);
      }

      const profile: UserProfile = {
        uid,
        email,
        displayName: "Google Scholar",
        photoURL: `https://api.dicebear.com/7.x/adventurer/svg?seed=${uid}`,
        emailVerified: true, // Google accounts are pre-verified
        createdAt: new Date().toISOString(),
        xp: 150,
        streak: 2,
        dailyGoalMinutes: 45,
        subjects: ["Computer Science", "Physics"],
        level: 1,
      };

      localStorage.setItem(`study_buddy_profile_${uid}`, JSON.stringify(profile));
      localStorage.setItem(CURRENT_USER_KEY, uid);
      return profile;
    }
  },

  /**
   * Forgot Password / Password Reset Email
   */
  async resetPassword(email: string): Promise<void> {
    if (this.isFirebaseEnabled()) {
      await sendPasswordResetEmail(auth, email);
    } else {
      const users = getLocalUsers();
      const exists = Object.values(users).some(
        (u: any) => u.email.toLowerCase() === email.toLowerCase()
      );

      if (!exists) {
        throw new Error("No user found with this email address.");
      }
      // Simulating successful email dispatch
      console.info(`Password reset email successfully simulated for ${email}`);
    }
  },

  /**
   * Send Email Verification Link
   */
  async sendVerificationEmail(): Promise<void> {
    if (this.isFirebaseEnabled() && auth.currentUser) {
      await sendEmailVerification(auth.currentUser);
    } else {
      console.info("Email verification link successfully simulated.");
    }
  },

  /**
   * Simulates setting email as verified (local sandbox mode)
   */
  async simulateEmailVerification(uid: string): Promise<UserProfile> {
    const profile = this.getLocalProfile(uid, "");
    profile.emailVerified = true;
    profile.xp += 50; // reward verification
    await this.updateProfile(uid, profile);
    return profile;
  },

  /**
   * Sign Out User
   */
  async signOut(): Promise<void> {
    if (this.isFirebaseEnabled()) {
      await fbSignOut(auth);
    } else {
      localStorage.removeItem(CURRENT_USER_KEY);
    }
  },

  /**
   * Update Profile Details
   */
  async updateProfile(uid: string, updatedProfile: Partial<UserProfile>): Promise<UserProfile> {
    if (this.isFirebaseEnabled()) {
      const userDocRef = doc(db, "users", uid);
      await updateDoc(userDocRef, updatedProfile);
      
      // Update local storage backup copy
      const cached = this.getLocalProfile(uid, "");
      const fresh = { ...cached, ...updatedProfile };
      localStorage.setItem(`study_buddy_profile_${uid}`, JSON.stringify(fresh));
      return fresh;
    } else {
      const cached = this.getLocalProfile(uid, "");
      const fresh = { ...cached, ...updatedProfile };
      localStorage.setItem(`study_buddy_profile_${uid}`, JSON.stringify(fresh));
      // Trigger a storage event to alert active tabs
      window.dispatchEvent(new Event("storage"));
      return fresh;
    }
  },

  /**
   * Sync All Progress Data (Plans, Quizzes, Session logs, Explanations) for the user
   */
  async saveUserProgressData(uid: string, data: UserDataPayload): Promise<void> {
    if (this.isFirebaseEnabled()) {
      try {
        const userDocRef = doc(db, "users", uid);
        await setDoc(doc(db, "user_data", uid), {
          uid,
          updatedAt: new Date().toISOString(),
          ...data
        });
      } catch (err) {
        console.error("Firestore progress sync failed, backing up to user storage:", err);
      }
    }
    
    // Always persist to local user keys for seamless offline-capability
    localStorage.setItem(`study_buddy_plans_${uid}`, JSON.stringify(data.studyPlans));
    localStorage.setItem(`study_buddy_explanations_${uid}`, JSON.stringify(data.explanations));
    localStorage.setItem(`study_buddy_quizzes_${uid}`, JSON.stringify(data.quizzes));
    localStorage.setItem(`study_buddy_session_logs_${uid}`, JSON.stringify(data.sessionLogs));
  },

  /**
   * Retrieve User Progress Data
   */
  async getUserProgressData(uid: string): Promise<UserDataPayload> {
    let cloudData: Partial<UserDataPayload> | null = null;

    if (this.isFirebaseEnabled()) {
      try {
        const docSnap = await getDoc(doc(db, "user_data", uid));
        if (docSnap.exists()) {
          cloudData = docSnap.data() as UserDataPayload;
        }
      } catch (err) {
        console.error("Failed to read cloud progress data:", err);
      }
    }

    // Load local storage arrays
    const loadLocalArray = (key: string): any[] => {
      try {
        const raw = localStorage.getItem(key);
        return raw ? JSON.parse(raw) : [];
      } catch {
        return [];
      }
    };

    const localPlans = loadLocalArray(`study_buddy_plans_${uid}`);
    const localExplanations = loadLocalArray(`study_buddy_explanations_${uid}`);
    const localQuizzes = loadLocalArray(`study_buddy_quizzes_${uid}`);
    const localSessionLogs = loadLocalArray(`study_buddy_session_logs_${uid}`);

    // Return the merge of Cloud or Local
    return {
      studyPlans: cloudData?.studyPlans || localPlans,
      explanations: cloudData?.explanations || localExplanations,
      quizzes: cloudData?.quizzes || localQuizzes,
      sessionLogs: cloudData?.sessionLogs || localSessionLogs,
    };
  }
};
