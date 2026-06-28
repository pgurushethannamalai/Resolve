"use client";

import { useAuth } from "@/context/AuthContext";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import BrainDump from "@/components/BrainDump";
import { CalendarEvent, fetchTodaysEvents } from "@/lib/googleCalendar";
import { listTasks, TaskRecord } from "@/lib/firestoreHelpers";
import { getDailyBriefing } from "@/lib/gemini";

export default function HomePage() {
  const { user, loading, signOut } = useAuth();
  const router = useRouter();

  const [briefing, setBriefing] = useState<string | null>(null);
  const [loadingData, setLoadingData] = useState(false);
  const [events, setEvents] = useState<CalendarEvent[]>([]);
  const [tasks, setTasks] = useState<TaskRecord[]>([]);

  useEffect(() => {
    if (!loading && !user) router.push("/");
  }, [user, loading, router]);

  useEffect(() => {
    if (user) {
      loadData();
    }
  }, [user]);

  const loadData = async () => {
    const token = sessionStorage.getItem("googleOAuthToken");
    if (!token || !user) return;

    try {
      setLoadingData(true);
      
      const allowCalendar = localStorage.getItem("resolve_allowCalendar") !== "false";
      const todayEvents = allowCalendar ? await fetchTodaysEvents(token) : [];
      setEvents(todayEvents);
      
      const savedTasks = await listTasks(user.uid);
      setTasks(savedTasks);
      
      const simplifiedTasks = savedTasks.map(t => ({ title: t.title, priority: t.priority, completed: t.completed }));
      const memoryInsights: string[] = []; // Omitted here, just need daily snapshot
      
      const briefingText = await getDailyBriefing(todayEvents, user.displayName || "User", memoryInsights);
      setBriefing(briefingText);
    } catch (error) {
      console.error("Failed to load data", error);
    } finally {
      setLoadingData(false);
    }
  };

  const handleTasksAdded = () => {
    loadData();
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
          {loadingData && !briefing ? (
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
             <BrainDump onTasksAdded={handleTasksAdded} />
          </div>
        </div>

        {/* Today's Schedule (Calendar Events & Scheduled Tasks) */}
        <div className="bg-zinc-900/50 backdrop-blur-xl border border-zinc-800 rounded-3xl p-6 shadow-xl">
          <h2 className="text-lg font-semibold flex items-center gap-2 mb-4">
            <svg className="w-5 h-5 text-indigo-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
            </svg>
            Today's Schedule
          </h2>
          <div className="space-y-3">
            {events.length === 0 && tasks.filter(t => t.suggestedStartTime && !t.completed).length === 0 ? (
              <p className="text-sm text-zinc-500 italic">No events or scheduled tasks today.</p>
            ) : (
              <>
                {events.map((ev, idx) => (
                  <div key={ev.id || idx} className="flex gap-4 p-4 rounded-xl bg-indigo-500/10 border border-indigo-500/20">
                    <div className="w-20 shrink-0 text-sm font-medium text-indigo-300">
                      {ev.start.dateTime ? new Date(ev.start.dateTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : 'All Day'}
                    </div>
                    <div className="text-sm text-zinc-200">
                      <p className="font-semibold">{ev.summary}</p>
                      <p className="text-xs text-indigo-400/70 mt-1">Calendar Event</p>
                    </div>
                  </div>
                ))}
                
                {tasks
                  .filter(t => t.suggestedStartTime && !t.completed)
                  .sort((a, b) => new Date(a.suggestedStartTime!).getTime() - new Date(b.suggestedStartTime!).getTime())
                  .map(task => (
                  <div key={task.id} className="flex gap-4 p-4 rounded-xl bg-zinc-800/50 border border-zinc-700/50">
                    <div className="w-20 shrink-0 text-sm font-medium text-zinc-400">
                      {new Date(task.suggestedStartTime!).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </div>
                    <div className="text-sm text-zinc-200">
                      <p className="font-semibold">{task.title}</p>
                      <p className="text-xs text-zinc-500 mt-1">Scheduled Task</p>
                    </div>
                  </div>
                ))}
              </>
            )}
          </div>
        </div>

      </div>
    </div>
  );
}
