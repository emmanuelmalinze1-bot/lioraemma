import { getApp, getApps, initializeApp } from 'firebase/app'
import { getAuth } from 'firebase/auth'
import { getFirestore } from 'firebase/firestore'

const env = (typeof process !== 'undefined' && (process as any).env) || {}
const firebaseConfig = {
  apiKey: env.FIREBASE_API_KEY || env.REDWOOD_ENV_FIREBASE_API_KEY,
  authDomain: env.FIREBASE_AUTH_DOMAIN || env.REDWOOD_ENV_FIREBASE_AUTH_DOMAIN,
  projectId: env.FIREBASE_PROJECT_ID || env.REDWOOD_ENV_FIREBASE_PROJECT_ID,
  storageBucket: env.FIREBASE_STORAGE_BUCKET || env.REDWOOD_ENV_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: env.FIREBASE_MESSAGING_SENDER_ID || env.REDWOOD_ENV_FIREBASE_MESSAGING_SENDER_ID,
  appId: env.FIREBASE_APP_ID || env.REDWOOD_ENV_FIREBASE_APP_ID,
  measurementId: env.FIREBASE_MEASUREMENT_ID || env.REDWOOD_ENV_FIREBASE_MEASUREMENT_ID,
}

const app = getApps().length ? getApp() : initializeApp(firebaseConfig)

export const auth = getAuth(app)
export const db = getFirestore(app)
export default app
