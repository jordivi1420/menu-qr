import { initializeApp } from 'firebase/app'
import { connectAuthEmulator, getAuth } from 'firebase/auth'
import { connectFirestoreEmulator, getFirestore } from 'firebase/firestore'
import { connectFunctionsEmulator, getFunctions, httpsCallable } from 'firebase/functions'
import { connectStorageEmulator, getStorage } from 'firebase/storage'

const useEmulators = import.meta.env.MODE === 'saas' || import.meta.env.VITE_FIREBASE_EMULATORS === 'true'
const configuration = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
  measurementId: import.meta.env.VITE_FIREBASE_MEASUREMENT_ID,
}
export const firebaseEnabled = useEmulators || Boolean(configuration.projectId && configuration.apiKey && configuration.appId && configuration.storageBucket)
const app = firebaseEnabled ? initializeApp(useEmulators ? {
  apiKey: 'demo-cartaviva-local',
  appId: '1:000000000000:web:cartaviva',
  projectId: 'demo-cartaviva',
  storageBucket: 'demo-cartaviva.appspot.com',
} : configuration) : null

export const auth = app && getAuth(app)
export const db = app && getFirestore(app)
export const storage = app && getStorage(app)
const functions = app && getFunctions(app, 'southamerica-east1')

if (app && !useEmulators && configuration.measurementId) {
  import('firebase/analytics')
    .then(async ({ isSupported, getAnalytics }) => {
      if (await isSupported()) getAnalytics(app)
    })
    .catch(error => console.warn('Firebase Analytics no pudo inicializarse.', error))
}

if (useEmulators) {
  const host = import.meta.env.VITE_FIREBASE_EMULATOR_HOST || '127.0.0.1'
  connectAuthEmulator(auth, `http://${host}:9099`, { disableWarnings: true })
  connectFirestoreEmulator(db, host, 8080)
  connectStorageEmulator(storage, host, 9199)
  connectFunctionsEmulator(functions, host, 5001)
}

export async function invoke(name, data, options) {
  if (!functions) throw new Error('Firebase aún no está configurado.')
  return (await httpsCallable(functions, name, options)(data)).data
}
