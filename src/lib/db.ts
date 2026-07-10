import { initializeApp, getApps, getApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider, signInWithPopup, signOut } from 'firebase/auth';
import { getFirestore, doc, collection, getDocs, setDoc, deleteDoc, writeBatch } from 'firebase/firestore';
import firebaseConfig from '../firebase-applet-config.json';
import { Invoice, RecapGroup } from '../types';

let app;
export let db: any = null;
export let auth: any = null;
export let isRealFirebase = false;

// Check if Firebase is running with active credentials
if (firebaseConfig && firebaseConfig.apiKey && firebaseConfig.apiKey !== "placeholder-api-key") {
  try {
    app = getApps().length === 0 ? initializeApp(firebaseConfig) : getApp();
    db = getFirestore(app);
    auth = getAuth(app);
    isRealFirebase = true;
  } catch (error) {
    console.error("Failed to initialize Firebase with real credentials, falling back to LocalStorage:", error);
  }
}

// Security error logger requirement from skill
enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
  };
}

function handleFirestoreError(error: unknown, operationType: OperationType, path: string | null): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth?.currentUser?.uid || null,
      email: auth?.currentUser?.email || null,
      emailVerified: auth?.currentUser?.emailVerified || null,
    },
    operationType,
    path
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

// Google Auth Handlers
export const loginWithGoogle = async () => {
  if (!isRealFirebase || !auth) {
    // Return mock local user session
    const mockUser = {
      uid: "local-user-id",
      displayName: "Apoteker Lokal",
      email: "local@apotek.com",
      photoURL: null,
    };
    localStorage.setItem("local-user", JSON.stringify(mockUser));
    return mockUser;
  }
  
  try {
    const provider = new GoogleAuthProvider();
    const result = await signInWithPopup(auth, provider);
    return result.user;
  } catch (error) {
    console.error("Authentication error:", error);
    throw error;
  }
};

export const logoutUser = async () => {
  if (!isRealFirebase || !auth) {
    localStorage.removeItem("local-user");
    return;
  }
  try {
    await signOut(auth);
  } catch (error) {
    console.error("Sign-out error:", error);
    throw error;
  }
};

// Database Methods with safe LocalStorage fallbacks
export const saveRecapGroup = async (group: RecapGroup, invoices: Invoice[]): Promise<void> => {
  const currentUserId = auth?.currentUser?.uid || "local-user-id";
  
  const finalizedGroup = {
    ...group,
    userId: currentUserId,
    updatedAt: new Date().toISOString()
  };

  const finalizedInvoices = invoices.map(inv => ({
    ...inv,
    userId: currentUserId,
    groupId: group.id
  }));

  if (isRealFirebase && db) {
    const groupPath = `recap_groups/${group.id}`;
    try {
      // Write group
      await setDoc(doc(db, "recap_groups", group.id), finalizedGroup);
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, groupPath);
    }

    // Batch write invoices to subcollection
    const batch = writeBatch(db);
    for (const invoice of finalizedInvoices) {
      const invRef = doc(db, "recap_groups", group.id, "invoices", invoice.id);
      batch.set(invRef, invoice);
    }
    
    try {
      await batch.commit();
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `recap_groups/${group.id}/invoices`);
    }
  } else {
    // Fallback: Save to LocalStorage
    // For groups list
    const existingGroupsJson = localStorage.getItem("local_recap_groups") || "[]";
    let existingGroups: RecapGroup[] = [];
    try {
      existingGroups = JSON.parse(existingGroupsJson);
    } catch (e) {
      console.error("Failed to parse local_recap_groups:", e);
      existingGroups = [];
    }
    const updatedGroups = [finalizedGroup, ...existingGroups.filter(g => g.id !== group.id)];
    localStorage.setItem("local_recap_groups", JSON.stringify(updatedGroups));

    // For all invoices
    const existingInvoicesJson = localStorage.getItem("local_invoices") || "[]";
    let existingInvoices: Invoice[] = [];
    try {
      existingInvoices = JSON.parse(existingInvoicesJson);
    } catch (e) {
      console.error("Failed to parse local_invoices:", e);
      existingInvoices = [];
    }
    const updatedInvoices = [
      ...finalizedInvoices,
      ...existingInvoices.filter(i => i.groupId !== group.id)
    ];
    localStorage.setItem("local_invoices", JSON.stringify(updatedInvoices));
  }
};

export const getRecapGroups = async (): Promise<RecapGroup[]> => {
  if (isRealFirebase && db) {
    const path = "recap_groups";
    try {
      const qSnap = await getDocs(collection(db, "recap_groups"));
      const list: RecapGroup[] = [];
      qSnap.forEach(dDoc => {
        list.push(dDoc.data() as RecapGroup);
      });
      // Sort by date descending
      return list.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, path);
    }
  } else {
    const localGroupsJson = localStorage.getItem("local_recap_groups") || "[]";
    let list: RecapGroup[] = [];
    try {
      list = JSON.parse(localGroupsJson);
    } catch (e) {
      console.error("Failed to parse local_recap_groups:", e);
      list = [];
    }
    return list.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }
};

export const getInvoicesForGroup = async (groupId: string): Promise<Invoice[]> => {
  if (isRealFirebase && db) {
    const invoicesPath = `recap_groups/${groupId}/invoices`;
    try {
      const qSnap = await getDocs(collection(db, "recap_groups", groupId, "invoices"));
      const list: Invoice[] = [];
      qSnap.forEach(dDoc => {
        list.push(dDoc.data() as Invoice);
      });
      return list;
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, invoicesPath);
    }
  } else {
    const localInvoicesJson = localStorage.getItem("local_invoices") || "[]";
    let list: Invoice[] = [];
    try {
      list = JSON.parse(localInvoicesJson);
    } catch (e) {
      console.error("Failed to parse local_invoices:", e);
      list = [];
    }
    return list.filter(inv => inv.groupId === groupId);
  }
};

export const deleteRecapGroup = async (groupId: string): Promise<void> => {
  if (isRealFirebase && db) {
    const groupPath = `recap_groups/${groupId}`;
    try {
      // In production/rules, a delete or cascading delete may be performed.
      // First delete invoices
      const invoices = await getInvoicesForGroup(groupId);
      const batch = writeBatch(db);
      for (const inv of invoices) {
        batch.delete(doc(db, "recap_groups", groupId, "invoices", inv.id));
      }
      await batch.commit();

      // Delete group document
      await deleteDoc(doc(db, "recap_groups", groupId));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, groupPath);
    }
  } else {
    // Delete local
    const existingGroupsJson = localStorage.getItem("local_recap_groups") || "[]";
    const existingGroups: RecapGroup[] = JSON.parse(existingGroupsJson);
    const updatedGroups = existingGroups.filter(g => g.id !== groupId);
    localStorage.setItem("local_recap_groups", JSON.stringify(updatedGroups));

    const existingInvoicesJson = localStorage.getItem("local_invoices") || "[]";
    const existingInvoices: Invoice[] = JSON.parse(existingInvoicesJson);
    const updatedInvoices = existingInvoices.filter(i => i.groupId !== groupId);
    localStorage.setItem("local_invoices", JSON.stringify(updatedInvoices));
  }
};
