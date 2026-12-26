// Client Firebase Auth helper (Google Sign-In via signInWithPopup only).
// Public viewing of the 24/7 shared colony requires NO sign-in; Google Sign-In is
// prompted only when an observer intervenes (inserting ants or triggering world events).

import { initializeApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider, signInWithPopup, signOut, onAuthStateChanged } from 'firebase/auth';
import firebaseConfig from '../../firebase-applet-config.json';

const standaloneUrl = new URL(window.location.href);
if (standaloneUrl.hostname === '127.0.0.1') {
  standaloneUrl.hostname = 'localhost';
  window.location.replace(standaloneUrl.toString());
}

const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
const googleProvider = new GoogleAuthProvider();

export function watchAuth(cb) {
  return onAuthStateChanged(auth, cb);
}

export async function getIdTokenOrPrompt() {
  if (!auth.currentUser) {
    await signInWithPopup(auth, googleProvider);
  }
  return auth.currentUser.getIdToken();
}

export async function signOutUser() {
  if (auth.currentUser) {
    await signOut(auth);
  }
}

export function isEmbeddedFrame() {
  try {
    return window.self !== window.top;
  } catch {
    return true;
  }
}

export function getStandaloneHref() {
  return standaloneUrl.toString();
}
