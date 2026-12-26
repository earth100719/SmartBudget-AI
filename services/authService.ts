import {
  User as FirebaseUser,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
} from 'firebase/auth';
import { doc, getDoc, serverTimestamp, setDoc } from 'firebase/firestore';
import { auth, db, googleProvider, handleFirestoreError, OperationType } from './firebase.ts';
import { clampString, isValidDocId, VALIDATION_LIMITS } from './validation.ts';
import { User } from '../types.ts';

const ADMIN_EMAILS = ['earthwork2541@gmail.com'];

const inFlightProfileEnsures = new Map<string, Promise<void>>();
const ensuredProfileUids = new Set<string>();

const mapFirebaseUser = (fbUser: FirebaseUser): User => {
  const email = fbUser.email || '';
  const isAdmin =
    fbUser.emailVerified === true && ADMIN_EMAILS.includes(email.toLowerCase());
  return {
    id: fbUser.uid,
    username: email ? email.split('@')[0] : fbUser.uid.slice(0, 8),
    fullName: clampString(
      fbUser.displayName || (email ? email.split('@')[0] : ''),
      'ผู้ใช้งาน SmartBudget',
      VALIDATION_LIMITS.FULL_NAME_MAX_LENGTH
    ),
    createdAt: fbUser.metadata?.creationTime || new Date().toISOString(),
    role: isAdmin ? 'admin' : 'user',
  };
};

async function ensureUserProfile(fbUser: FirebaseUser): Promise<void> {
  if (!isValidDocId(fbUser.uid)) return;
  if (ensuredProfileUids.has(fbUser.uid)) return;

  const existingPromise = inFlightProfileEnsures.get(fbUser.uid);
  if (existingPromise) {
    return existingPromise;
  }

  const task = (async () => {
    const profilePath = `profiles/${fbUser.uid}`;
    const profileRef = doc(db, 'profiles', fbUser.uid);

    let exists = false;
    try {
      const snap = await getDoc(profileRef);
      exists = snap.exists();
    } catch (error) {
      handleFirestoreError(error, OperationType.GET, profilePath);
    }

    if (exists) {
      ensuredProfileUids.add(fbUser.uid);
      return;
    }

    const fullName = clampString(
      fbUser.displayName || (fbUser.email ? fbUser.email.split('@')[0] : ''),
      'ผู้ใช้งาน SmartBudget',
      VALIDATION_LIMITS.FULL_NAME_MAX_LENGTH
    );

    try {
      await setDoc(profileRef, {
        id: fbUser.uid,
        fullName,
        salary: 0,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      ensuredProfileUids.add(fbUser.uid);
    } catch (error) {
      // Handle cross-tab race condition where another session created the profile
      // between our getDoc and setDoc (causing setDoc to hit allow update instead of allow create).
      try {
        const retrySnap = await getDoc(profileRef);
        if (retrySnap.exists()) {
          ensuredProfileUids.add(fbUser.uid);
          return;
        }
      } catch {
        // Fall through to report the original write error with full context.
      }
      handleFirestoreError(error, OperationType.CREATE, profilePath);
    }
  })().finally(() => {
    inFlightProfileEnsures.delete(fbUser.uid);
  });

  inFlightProfileEnsures.set(fbUser.uid, task);
  return task;
}

export const authService = {
  signInWithGoogle: async (): Promise<User> => {
    const credential = await signInWithPopup(auth, googleProvider);
    await ensureUserProfile(credential.user);
    return mapFirebaseUser(credential.user);
  },

  logout: async (): Promise<void> => {
    ensuredProfileUids.clear();
    inFlightProfileEnsures.clear();
    await signOut(auth);
  },

  onAuthChange: (callback: (user: User | null) => void): (() => void) => {
    return onAuthStateChanged(auth, async (fbUser) => {
      if (!fbUser) {
        callback(null);
        return;
      }
      try {
        await ensureUserProfile(fbUser);
      } catch (e) {
        console.warn('Could not verify user profile on startup:', e);
      }
      callback(mapFirebaseUser(fbUser));
    });
  },

  getCurrentUser: (): User | null => {
    const fbUser = auth.currentUser;
    if (!fbUser) return null;
    return mapFirebaseUser(fbUser);
  },
};
