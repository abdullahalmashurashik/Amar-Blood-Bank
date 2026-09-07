import { initializeApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider, setPersistence, browserLocalPersistence, browserPopupRedirectResolver } from 'firebase/auth';
import { initializeFirestore, memoryLocalCache } from 'firebase/firestore';
import { getStorage } from 'firebase/storage';
import firebaseConfig from '../../firebase-applet-config.json';

const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);

// Use browserLocalPersistence to keep users logged in on their devices
setPersistence(auth, browserLocalPersistence).catch((err) => {
  console.warn("Failed to set persistent auth:", err);
});

export { browserPopupRedirectResolver };

// Using initializeFirestore with memory cache to prevent indexedDB issues in iframe
export const db = initializeFirestore(app, {
  localCache: memoryLocalCache(),
  experimentalForceLongPolling: true,
  ...({ useFetchStreams: false } as any),
}, firebaseConfig.firestoreDatabaseId); 
export const storage = getStorage(app);
export const provider = new GoogleAuthProvider();

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
  }
}

let connectionErrorListener: ((errorMsg: string) => void) | null = null;

export function registerConnectionErrorListener(listener: (errorMsg: string) => void) {
  connectionErrorListener = listener;
}

export function unregisterConnectionErrorListener() {
  connectionErrorListener = null;
}

export function handleFirestoreError(error: unknown, operationType: OperationType, path: string | null): never {
  const errorStr = error instanceof Error ? error.message : String(error);
  
  const errInfo: FirestoreErrorInfo = {
    error: errorStr,
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
    },
    operationType,
    path
  };

  console.error('Firestore Error Details:', JSON.stringify(errInfo));
  
  if (connectionErrorListener) {
    connectionErrorListener(errorStr);
  }

  throw new Error(JSON.stringify(errInfo));
}
