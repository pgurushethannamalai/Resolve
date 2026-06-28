"use client";

import { useAuth } from "@/context/AuthContext";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { CalendarEvent, fetchTodaysEvents } from "@/lib/googleCalendar";
import { extractTasks } from "@/lib/gemini";
import MemoryPanel from "@/components/MemoryPanel";
import { listTasks, TaskRecord } from "@/lib/firestoreHelpers";
import { saveMemory, listMemories, MemoryRecord } from "@/lib/memoryHelpers";
import { extractMemories } from "@/lib/gemini";

export default function MemoryPage() {
  const { user, loading } = useAuth();
  const router = useRouter();

  const [memories, setMemories] = useState<MemoryRecord[]>([]);
  const [loadingMemories, setLoadingMemories] = useState(true);
  const [isAnalyzingMemories, setIsAnalyzingMemories] = useState(false);

  useEffect(() => {
    if (!loading && !user) router.push("/");
  }, [user, loading, router]);

  useEffect(() => {
    if (user) {
      loadMemories();
    }
  }, [user]);

  const loadMemories = async () => {
    if (!user) return;
    try {
      const userMemories = await listMemories(user.uid);
      setMemories(userMemories);
    } catch (error) {
      console.error("Failed to load memories", error);
    } finally {
      setLoadingMemories(false);
    }
  };

  const handleAnalyzePatterns = async () => {
    if (!user) return;
    setIsAnalyzingMemories(true);
    try {
      // 1. Fetch tasks and events to feed into the analyzer
      const savedTasks = await listTasks(user.uid);
      
      let events: CalendarEvent[] = [];
      const token = sessionStorage.getItem("googleOAuthToken");
      if (token) {
        events = await fetchTodaysEvents(token);
      }

      const simplifiedTasks = savedTasks.map(t => ({ title: t.title, priority: t.priority, completed: t.completed }));
      const simplifiedEvents = events.map(e => ({ summary: e.summary, start: e.start, end: e.end }));
      const existingInsights = memories.map(m => m.insight);

      // 2. Extract new memories via AI
      const result = await extractMemories(simplifiedTasks, simplifiedEvents, existingInsights);

      // 3. Save to Firestore and update state
      if (result.memories && result.memories.length > 0) {
        const newMemories: MemoryRecord[] = [];
        for (const mem of result.memories) {
          const id = await saveMemory({
            userId: user.uid,
            insight: mem.insight,
            category: mem.category,
          });
          newMemories.push({ id, userId: user.uid, insight: mem.insight, category: mem.category });
        }
        setMemories(prev => [...newMemories, ...prev]);
      }
    } catch (error) {
      console.error("Failed to analyze patterns:", error);
      alert("Failed to analyze patterns. You might be hitting rate limits.");
    } finally {
      setIsAnalyzingMemories(false);
    }
  };

  if (loading || !user) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-zinc-950">
        <div className="w-8 h-8 border-4 border-indigo-500 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-zinc-950 p-6">
      <div className="max-w-4xl mx-auto">
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-zinc-100 flex items-center gap-3">
            <svg className="w-8 h-8 text-violet-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9.663 17h4.673M12 3v1m6.364 1.636l-.707.707M21 12h-1M4 12H3m3.343-5.657l-.707-.707m2.828 9.9a5 5 0 117.072 0l-.548.547A3.374 3.374 0 0014 18.469V19a2 2 0 11-4 0v-.531c0-.895-.356-1.754-.988-2.386l-.548-.547z" />
            </svg>
            Personal Memory
          </h1>
          <p className="text-zinc-400 mt-2">
            Resolve learns your habits and preferences over time to become a better Chief of Staff. You have full control over what it remembers.
          </p>
        </div>

        {loadingMemories ? (
          <div className="flex items-center justify-center py-20">
            <div className="w-8 h-8 border-4 border-violet-500 border-t-transparent rounded-full animate-spin" />
          </div>
        ) : (
          <MemoryPanel
            memories={memories}
            setMemories={setMemories}
            onAnalyze={handleAnalyzePatterns}
            isAnalyzing={isAnalyzingMemories}
          />
        )}
      </div>
    </div>
  );
}
