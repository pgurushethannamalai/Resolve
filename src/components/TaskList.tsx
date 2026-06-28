"use client";

import { TaskRecord, toggleTask, updateTaskTimes } from "@/lib/firestoreHelpers";
import { useState } from "react";
import { generateTaskDraft } from "@/lib/gemini";
import { createDraftDoc } from "@/lib/googleDocs";
import { createCalendarEvent } from "@/lib/googleCalendar";

const priorityConfig = {
  high: { label: "HIGH", classes: "bg-red-500/10 text-red-400 border-red-500/20" },
  medium: { label: "MED", classes: "bg-amber-500/10 text-amber-400 border-amber-500/20" },
  low: { label: "LOW", classes: "bg-emerald-500/10 text-emerald-400 border-emerald-500/20" },
};

export default function TaskList({
  tasks,
  setTasks,
  loading,
}: {
  tasks: TaskRecord[];
  setTasks: React.Dispatch<React.SetStateAction<TaskRecord[]>>;
  loading: boolean;
}) {
  const [unstickingId, setUnstickingId] = useState<string | null>(null);

  const handleToggle = async (task: TaskRecord) => {
    if (!task.id) return;
    const newCompleted = !task.completed;
    // Optimistic update
    setTasks(prev => prev.map(t => t.id === task.id ? { ...t, completed: newCompleted } : t));
    try {
      await toggleTask(task.id, newCompleted);
    } catch (e) {
      // Revert on error
      setTasks(prev => prev.map(t => t.id === task.id ? { ...t, completed: !newCompleted } : t));
    }
  };

  const handleUnstick = async (task: TaskRecord) => {
    if (unstickingId) return; // Prevent multiple clicks
    const token = sessionStorage.getItem("googleOAuthToken");
    if (!token) {
      alert("Please sign in with Google to use this feature.");
      return;
    }

    setUnstickingId(task.id || "");
    try {
      // 1. Generate the draft using Gemini
      const draftText = await generateTaskDraft(task.title, task.sourceEvent || "Unknown Event");
      
      // 2. Create the Google Doc
      const docUrl = await createDraftDoc(token, `Draft: ${task.title}`, draftText);
      
      // 3. Open the new document
      window.open(docUrl, "_blank");
    } catch (error) {
      console.error("Failed to unstick task:", error);
      alert("Failed to create the document. Please ensure you have granted Google Docs permissions.");
    } finally {
      setUnstickingId(null);
    }
  };

  const handleAddToCalendar = async (task: TaskRecord) => {
    const token = sessionStorage.getItem("googleOAuthToken");
    if (!token || !task.suggestedStartTime || !task.suggestedEndTime || !task.id) return;
    try {
      await createCalendarEvent(token, `[Task] ${task.title}`, task.suggestedStartTime, task.suggestedEndTime);
      await updateTaskTimes(task.id, "", ""); // clear times after adding
      setTasks(prev => prev.map(t => t.id === task.id ? { ...t, suggestedStartTime: undefined, suggestedEndTime: undefined } : t));
    } catch (e) {
      console.error(e);
      alert("Failed to add to calendar.");
    }
  };

  const pending = tasks.filter(t => !t.completed);
  const done = tasks.filter(t => t.completed);

  return (
    <div className="flex-1 overflow-y-auto space-y-2 custom-scrollbar pr-1">
      {loading ? (
        <div className="flex justify-center py-12">
          <div className="w-6 h-6 border-2 border-indigo-500 border-t-transparent rounded-full animate-spin" />
        </div>
      ) : tasks.length === 0 ? (
        <div className="text-center py-10 border border-zinc-800/50 border-dashed rounded-2xl h-full flex flex-col justify-center">
          <p className="text-zinc-500 text-sm">No tasks extracted yet.</p>
          <p className="text-zinc-600 text-xs mt-1">Add events to your calendar to generate tasks.</p>
        </div>
      ) : (
        <>
          {/* Pending tasks */}
          {pending.map(task => (
            <TaskRow 
              key={task.id} 
              task={task} 
              onToggle={handleToggle} 
              onUnstick={handleUnstick}
              onAddToCalendar={handleAddToCalendar}
              isUnsticking={unstickingId === task.id}
            />
          ))}

          {/* Completed section */}
          {done.length > 0 && (
            <>
              <p className="text-xs text-zinc-600 pt-2 pb-1 font-medium tracking-widest uppercase">Completed</p>
              {done.map(task => (
                <TaskRow key={task.id} task={task} onToggle={handleToggle} />
              ))}
            </>
          )}
        </>
      )}
    </div>
  );
}

function TaskRow({
  task,
  onToggle,
  onUnstick,
  onAddToCalendar,
  isUnsticking
}: {
  task: TaskRecord;
  onToggle: (task: TaskRecord) => void;
  onUnstick?: (task: TaskRecord) => void;
  onAddToCalendar?: (task: TaskRecord) => void;
  isUnsticking?: boolean;
}) {
  const p = priorityConfig[task.priority] || priorityConfig.medium;

  return (
    <div
      className={`flex items-start gap-3 p-3 rounded-xl border transition-all cursor-pointer group
        ${task.completed
          ? "border-zinc-800/40 bg-zinc-950/30 opacity-50"
          : "border-zinc-800 bg-zinc-950 hover:border-indigo-500/40"}`}
    >
      {/* Checkbox (clickable area) */}
      <div 
        className={`mt-0.5 w-4 h-4 rounded border-2 flex items-center justify-center shrink-0 transition-colors
          ${task.completed ? "bg-indigo-600 border-indigo-600" : "border-zinc-600 group-hover:border-indigo-500"}`}
        onClick={() => onToggle(task)}
      >
        {task.completed && (
          <svg className="w-2.5 h-2.5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
          </svg>
        )}
      </div>

      <div className="flex-1 min-w-0" onClick={() => onToggle(task)}>
        <p className={`text-sm font-medium leading-snug ${task.completed ? "line-through text-zinc-500" : "text-white"}`}>
          {task.title}
        </p>
        <p className="text-xs text-zinc-600 mt-0.5 truncate">from · {task.sourceEvent}</p>
      </div>

      <div className="flex flex-col items-end gap-2 shrink-0">
        {/* Priority badge */}
        <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${p.classes}`}>
          {p.label}
        </span>
        
        {/* Unstick Me button (only on pending tasks) */}
        {!task.completed && onUnstick && (
          <button 
            onClick={(e) => {
              e.stopPropagation(); // prevent toggling the task
              onUnstick(task);
            }}
            disabled={isUnsticking}
            className={`text-xs px-2 py-1 rounded-md border border-indigo-500/30 bg-indigo-500/10 text-indigo-300 font-medium transition-colors hover:bg-indigo-500/20 flex items-center gap-1 ${isUnsticking ? 'opacity-50 cursor-not-allowed' : ''}`}
          >
            {isUnsticking ? (
              <>
                <div className="w-3 h-3 border-2 border-indigo-300 border-t-transparent rounded-full animate-spin" />
                Drafting...
              </>
            ) : (
              <>
                <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
                </svg>
                Unstick Me
              </>
            )}
          </button>
        )}
        
        {/* Suggested Time & Add to Calendar */}
        {!task.completed && task.suggestedStartTime && (
          <div className="flex flex-col items-end gap-1 mt-1">
            <span className="text-[10px] bg-purple-500/10 text-purple-400 border border-purple-500/20 px-2 py-0.5 rounded-full flex items-center gap-1">
              <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
              {new Date(task.suggestedStartTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
            </span>
            <button 
              onClick={(e) => { e.stopPropagation(); onAddToCalendar?.(task); }}
              className="text-[10px] px-2 py-1 rounded-md border border-emerald-500/30 bg-emerald-500/10 text-emerald-300 transition-colors hover:bg-emerald-500/20 whitespace-nowrap"
            >
              + Add to Calendar
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
