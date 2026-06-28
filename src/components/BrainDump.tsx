"use client";

import { useState } from "react";
import { useAuth } from "@/context/AuthContext";
import { parseBrainDump } from "@/lib/gemini";
import { saveTasks } from "@/lib/firestoreHelpers";
import { createCalendarEvent } from "@/lib/googleCalendar";

interface BrainDumpProps {
  onTasksAdded: () => void;
}

export default function BrainDump({ onTasksAdded }: BrainDumpProps) {
  const { user } = useAuth();
  const [text, setText] = useState("");
  const [isProcessing, setIsProcessing] = useState(false);
  const [resultMessage, setResultMessage] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!text.trim() || !user || isProcessing) return;

    setIsProcessing(true);
    setResultMessage(null);

    try {
      const token = sessionStorage.getItem("googleOAuthToken");
      
      const currentTimeString = new Date().toString();
      const result = await parseBrainDump(text, currentTimeString);
      
      let addedTasks = 0;
      let addedEvents = 0;

      // 1. Save Tasks to Firestore
      if (result.tasks && result.tasks.length > 0) {
        await saveTasks(
          result.tasks.map((t: any) => ({
            userId: user.uid,
            title: t.title,
            priority: t.priority || "medium",
            completed: false,
          }))
        );
        addedTasks = result.tasks.length;
      }

      // 2. Schedule Events to Google Calendar
      if (result.events && result.events.length > 0 && token) {
        for (const ev of result.events) {
          try {
            await createCalendarEvent(token, ev.summary, ev.startDateTime, ev.endDateTime);
            addedEvents++;
          } catch (err) {
            console.error("Failed to create event:", ev, err);
          }
        }
      }

      setResultMessage(`Atlas organized your thoughts! Added ${addedTasks} tasks and scheduled ${addedEvents} events.`);
      setText("");
      onTasksAdded(); // Refresh the Dashboard's task list and calendar events
      
      setTimeout(() => setResultMessage(null), 5000);
    } catch (error) {
      console.error("Brain dump processing failed:", error);
      setResultMessage("Failed to process your thoughts. Please try again.");
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <div className="bg-zinc-900/50 backdrop-blur-xl border border-zinc-800 rounded-3xl p-6 shadow-2xl mb-8">
      <h2 className="text-lg font-semibold flex items-center gap-2 mb-4">
        <svg className="w-5 h-5 text-indigo-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9.663 17h4.673M12 3v1m6.364 1.636l-.707.707M21 12h-1M4 12H3m3.343-5.657l-.707-.707m2.828 9.9a5 5 0 117.072 0l-.548.547A3.374 3.374 0 0014 18.469V19a2 2 0 11-4 0v-.531c0-.895-.356-1.754-.988-2.386l-.548-.547z" />
        </svg>
        Brain Dump
      </h2>
      <form onSubmit={handleSubmit} className="flex flex-col gap-3">
        <textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Just type... e.g. 'I need to write the tech spec, wait cancel my 4pm meeting, and I forgot to buy dog food...'"
          className="w-full bg-zinc-950 border border-zinc-800 rounded-xl p-4 text-sm text-white focus:outline-none focus:border-indigo-500 transition-colors placeholder:text-zinc-600 resize-none h-24 custom-scrollbar"
          disabled={isProcessing}
        />
        <div className="flex justify-between items-center">
          <span className="text-sm text-indigo-400">{resultMessage}</span>
          <button
            type="submit"
            disabled={!text.trim() || isProcessing}
            className="px-6 py-2 bg-indigo-600 rounded-xl text-sm font-medium hover:bg-indigo-700 disabled:opacity-50 transition-colors flex items-center gap-2"
          >
            {isProcessing ? (
              <>
                <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                Atlas is organizing...
              </>
            ) : (
              "Process Thoughts"
            )}
          </button>
        </div>
      </form>
    </div>
  );
}
