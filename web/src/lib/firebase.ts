import { getApp, getApps, initializeApp } from 'firebase/app'
import { getAuth } from 'firebase/auth'
import { getFirestore } from 'firebase/firestore'

const env = (typeof process !== 'undefined' && (process as any).env) || {}

const firebaseConfig = {
  apiKey: env.FIREBASE_API_KEY || env.REDWOOD_ENV_FIREBASE_API_KEY || 'AIzaSyDYnRI8_bf2Cv6bi8J5myvUKyGguqmbKLQ',
  authDomain: env.FIREBASE_AUTH_DOMAIN || env.REDWOOD_ENV_FIREBASE_AUTH_DOMAIN || 'liorabase-e6d34.firebaseapp.com',
  projectId: env.FIREBASE_PROJECT_ID || env.REDWOOD_ENV_FIREBASE_PROJECT_ID || 'liorabase-e6d34',
  storageBucket: env.FIREBASE_STORAGE_BUCKET || env.REDWOOD_ENV_FIREBASE_STORAGE_BUCKET || 'liorabase-e6d34.firebasestorage.app',
  messagingSenderId: env.FIREBASE_MESSAGING_SENDER_ID || env.REDWOOD_ENV_FIREBASE_MESSAGING_SENDER_ID || '220038964800',
  appId: env.FIREBASE_APP_ID || env.REDWOOD_ENV_FIREBASE_APP_ID || '1:220038964800:web:0e5ad8213a7c8b2ae321a5',
  measurementId: env.FIREBASE_MEASUREMENT_ID || env.REDWOOD_ENV_FIREBASE_MEASUREMENT_ID || 'G-TCY8QCSHV1',
}

const app = getApps().length ? getApp() : initializeApp(firebaseConfig)

export const auth = getAuth(app)
export const db = getFirestore(app)
export default app
