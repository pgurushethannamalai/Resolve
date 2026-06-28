import { db } from "./firebase";
import { collection, addDoc, getDocs, query, where } from "firebase/firestore";

export interface ChatRecord {
  id?: string;
  userId: string;
  timestamp: string;
  messages: { role: "user" | "ai"; text: string }[];
}

export const saveChat = async (chatRecord: Omit<ChatRecord, "id">) => {
  try {
    const docRef = await addDoc(collection(db, "chats"), {
      ...chatRecord,
      createdAt: new Date(),
    });
    return docRef.id;
  } catch (error) {
    console.error("Error saving chat: ", error);
    throw error;
  }
};

export const listChats = async (userId: string): Promise<ChatRecord[]> => {
  try {
    const q = query(
      collection(db, "chats"),
      where("userId", "==", userId)
    );
    const querySnapshot = await getDocs(q);
    const chats: ChatRecord[] = [];
    querySnapshot.forEach((doc) => {
      const data = doc.data();
      chats.push({
        id: doc.id,
        userId: data.userId,
        timestamp: data.timestamp,
        messages: data.messages || [],
      });
    });
    // Sort client-side (newest first) to avoid needing a Firestore composite index
    chats.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
    return chats;
  } catch (error) {
    console.error("Error listing chats: ", error);
    return [];
  }
};
