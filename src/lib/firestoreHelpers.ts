import { db } from "@/lib/firebase";
import {
  collection,
  addDoc,
  getDocs,
  doc,
  updateDoc,
  query,
  orderBy,
  serverTimestamp,
  Timestamp,
} from "firebase/firestore";

export interface DraftRecord {
  id?: string;
  to: string;
  subject: string;
  body: string;
  status: "pending" | "sent" | "rejected";
  sentAt?: Timestamp | null;
  gmailMessageId?: string;
  createdAt?: Timestamp;
  userId: string;
}

// Save a new draft to Firestore
export async function saveDraft(draft: Omit<DraftRecord, "id" | "createdAt">): Promise<string> {
  const ref = await addDoc(collection(db, "drafts"), {
    ...draft,
    createdAt: serverTimestamp(),
  });
  return ref.id;
}

// Mark a draft as sent and record the Gmail message ID
export async function markSent(userId: string, to: string, subject: string, body: string, gmailMessageId: string): Promise<void> {
  await addDoc(collection(db, "sentEmails"), {
    userId,
    to,
    subject,
    body,
    gmailMessageId,
    sentAt: serverTimestamp(),
  });
}

// ─── TASK HELPERS ───────────────────────────────────────────────────────────

export interface TaskRecord {
  id?: string;
  userId: string;
  title: string;
  priority: "high" | "medium" | "low";
  sourceEvent: string;
  completed: boolean;
  createdAt?: Timestamp;
  suggestedStartTime?: string;
  suggestedEndTime?: string;
}

// Save a batch of extracted tasks
export async function saveTasks(tasks: Omit<TaskRecord, "id" | "createdAt">[]): Promise<void> {
  for (const task of tasks) {
    await addDoc(collection(db, "tasks"), {
      ...task,
      createdAt: serverTimestamp(),
    });
  }
}

// List all tasks for the user (newest first)
export async function listTasks(userId: string): Promise<TaskRecord[]> {
  const q = query(collection(db, "tasks"), orderBy("createdAt", "desc"));
  const snapshot = await getDocs(q);
  return snapshot.docs
    .map(d => ({ id: d.id, ...d.data() } as TaskRecord))
    .filter(t => t.userId === userId);
}

// Toggle a task's completed status
export async function toggleTask(taskId: string, completed: boolean): Promise<void> {
  await updateDoc(doc(db, "tasks", taskId), { completed });
}

// Update task with suggested times
export async function updateTaskTimes(taskId: string, suggestedStartTime?: string, suggestedEndTime?: string): Promise<void> {
  const data: any = {};
  if (suggestedStartTime) data.suggestedStartTime = suggestedStartTime;
  if (suggestedEndTime) data.suggestedEndTime = suggestedEndTime;
  await updateDoc(doc(db, "tasks", taskId), data);
}

// ─── SENT EMAIL HELPERS ──────────────────────────────────────────────────────

// List all sent emails for the current user, newest first
export async function listSentEmails(userId: string): Promise<DraftRecord[]> {
  const q = query(
    collection(db, "sentEmails"),
    orderBy("sentAt", "desc")
  );
  const snapshot = await getDocs(q);
  return snapshot.docs
    .map(doc => ({ id: doc.id, ...doc.data() } as DraftRecord))
    .filter(d => d.userId === userId);
}
