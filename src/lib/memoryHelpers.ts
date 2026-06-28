"use client";

import { db } from "@/lib/firebase";
import {
  collection,
  addDoc,
  getDocs,
  doc,
  deleteDoc,
  query,
  orderBy,
  serverTimestamp,
  Timestamp,
} from "firebase/firestore";

export interface MemoryRecord {
  id?: string;
  userId: string;
  insight: string;
  category: "preference" | "habit" | "pattern";
  createdAt?: Timestamp;
}

// Save a new memory
export async function saveMemory(
  memory: Omit<MemoryRecord, "id" | "createdAt">
): Promise<string> {
  const ref = await addDoc(collection(db, "memories"), {
    ...memory,
    createdAt: serverTimestamp(),
  });
  return ref.id;
}

// List all memories for a user
export async function listMemories(userId: string): Promise<MemoryRecord[]> {
  const q = query(collection(db, "memories"), orderBy("createdAt", "desc"));
  const snapshot = await getDocs(q);
  return snapshot.docs
    .map((d) => ({ id: d.id, ...d.data() } as MemoryRecord))
    .filter((m) => m.userId === userId);
}

// Delete a memory
export async function deleteMemory(memoryId: string): Promise<void> {
  await deleteDoc(doc(db, "memories", memoryId));
}
