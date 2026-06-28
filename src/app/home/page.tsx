"use client";

import { useAuth } from "@/context/AuthContext";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import BrainDump from "@/components/BrainDump";
import { fetchTodaysEvents } from "@/lib/googleCalendar";
import { listTasks } from "@/lib/firestoreHelpers";
import { getDailyBriefing } from "@/lib/gemini";

export default function HomePage() {
  const { user, loading, signOut } = useAuth();
  const router = useRouter();

  const [briefing, setBriefing] = useState<string | null>(null);
  const [loadingBriefing, setLoadingBriefing] = useState(false);

  useEffect(() => {
    if (!loading && !user) router.push("/");
  }, [user, loading, router]);

  useEffect(() => {
    if (user) {
      loadBriefing();
    }
  }, [user]);

  const loadBriefing = async () => {
    const token = sessionStorage.getItem("googleOAuthToken");
    if (!token || !user) return;

    try {
      setLoadingBriefing(true);
      const todayEvents = await fetchTodaysEvents(token);
      const savedTasks = await listTasks(user.uid);
      const simplifiedTasks = savedTasks.map(t => ({ title: t.title, priority: t.priority, completed: t.completed }));
      const memoryInsights: string[] = []; // Omitted here, just need daily snapshot
      
      const briefingText = await getDailyBriefing(todayEvents, user.displayName || "User", simplifiedTasks, memoryInsights);
      setBriefing(briefingText);
    } catch (error) {
      console.error("Failed to load briefing", error);
    } finally {
      setLoadingBriefing(false);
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
    <div className="min-h-screen bg-zinc-950 text-white p-6">
      <div className="max-w-4xl mx-auto flex flex-col gap-8">
        
        {/* Header / Welcome */}
        <div className="flex justify-between items-center">
          <div>
            <h1 className="text-3xl font-bold text-zinc-100 flex items-center gap-3">
              Resolve Dashboard
            </h1>
            <p className="text-zinc-400 mt-2">Welcome back, {user.displayName || "User"}.</p>
          </div>
          <div className="flex items-center gap-4">
            {user.photoURL && (
              <img src={user.photoURL} alt="Profile" className="w-10 h-10 rounded-full border border-zinc-800" />
            )}
            <button 
              onClick={() => {
                sessionStorage.removeItem("googleOAuthToken");
                signOut();
              }}
              className="text-sm px-4 py-2 bg-zinc-900 hover:bg-zinc-800 transition-colors rounded-lg border border-zinc-800 text-zinc-300"
            >
              Sign out
            </button>
          </div>
        </div>

        {/* AI Briefing */}
        <div className="bg-zinc-900 border border-zinc-800 rounded-3xl p-6 shadow-xl relative overflow-hidden shrink-0 mt-4">
          <div className="absolute top-0 right-0 w-32 h-32 bg-indigo-500/10 rounded-full blur-3xl" />
          <h2 className="text-xl font-semibold mb-3 flex items-center gap-2">
            <span className="text-indigo-400">✧</span> AI Briefing
          </h2>
          {loadingBriefing ? (
            <div className="space-y-2 animate-pulse">
              <div className="h-4 bg-zinc-800 rounded w-3/4"></div>
              <div className="h-4 bg-zinc-800 rounded w-1/2"></div>
              <div className="h-4 bg-zinc-800 rounded w-5/6"></div>
            </div>
          ) : (
            <p className="text-sm text-zinc-300 leading-relaxed">
              {briefing || "Welcome to Resolve. I am analyzing your day..."}
            </p>
          )}
        </div>

        {/* Brain Dump Centered */}
        <div className="flex justify-center mt-4">
          <div className="w-full">
             <BrainDump />
          </div>
        </div>

      </div>
    </div>
  );
}
