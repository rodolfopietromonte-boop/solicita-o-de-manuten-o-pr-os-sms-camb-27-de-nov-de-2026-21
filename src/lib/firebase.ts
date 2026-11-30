import { initializeApp } from 'firebase/app';
import {
  addDoc,
  collection,
  getFirestore,
  serverTimestamp,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import type { OrderStatus } from '../types/maintenance';

// Firebase is used ONLY for the status audit trail (Firestore).
// Authentication is handled entirely by Supabase (see src/lib/supabase.ts).
const app = initializeApp(firebaseConfig);
const firestoreDatabaseId =
  (firebaseConfig as { firestoreDatabaseId?: string }).firestoreDatabaseId ||
  'ai-studio-solicitaodemanut-6a626b92-4b07-49eb-8173-f6118ac75138';
export const db = getFirestore(app, firestoreDatabaseId);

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
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export async function recordStatusAudit(params: {
  uid: string;
  email: string;
  protocol: string;
  status: OrderStatus;
  assignedTechnician: string;
  note: string;
}): Promise<void> {
  if (!params.uid || !params.email) {
    return;
  }

  const path = 'status_audits';
  try {
    await addDoc(collection(db, path), {
      protocol: params.protocol.slice(0, 32),
      status: params.status,
      assignedTechnician: (params.assignedTechnician || 'Equipe Técnica').slice(
        0,
        120
      ),
      note: (params.note || `Status atualizado para "${params.status}".`).slice(
        0,
        500
      ),
      updatedByUid: params.uid,
      updatedByEmail: params.email.slice(0, 160),
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}