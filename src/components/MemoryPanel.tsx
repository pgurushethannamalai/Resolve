"use client";

import { useState } from "react";
import { MemoryRecord, deleteMemory } from "@/lib/memoryHelpers";

const categoryConfig = {
  preference: { label: "Preference", icon: "⚙️", classes: "bg-violet-500/10 text-violet-400 border-violet-500/20" },
  habit: { label: "Habit", icon: "🔁", classes: "bg-amber-500/10 text-amber-400 border-amber-500/20" },
  pattern: { label: "Pattern", icon: "📊", classes: "bg-cyan-500/10 text-cyan-400 border-cyan-500/20" },
};

export default function MemoryPanel({
  memories,
  setMemories,
  onAnalyze,
  isAnalyzing,
}: {
  memories: MemoryRecord[];
  setMemories: React.Dispatch<React.SetStateAction<MemoryRecord[]>>;
  onAnalyze: () => void;
  isAnalyzing: boolean;
}) {
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const handleDelete = async (id: string) => {
    setDeletingId(id);
    try {
      await deleteMemory(id);
      setMemories((prev) => prev.filter((m) => m.id !== id));
    } catch (e) {
      console.error("Failed to delete memory:", e);
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="bg-zinc-900/50 border border-zinc-800 rounded-3xl p-6 mt-6">
      <div className="flex items-center justify-between mb-5">
        <h2 className="text-lg font-semibold flex items-center gap-2">
          <svg className="w-5 h-5 text-violet-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9.663 17h4.673M12 3v1m6.364 1.636l-.707.707M21 12h-1M4 12H3m3.343-5.657l-.707-.707m2.828 9.9a5 5 0 117.072 0l-.548.547A3.374 3.374 0 0014 18.469V19a2 2 0 11-4 0v-.531c0-.895-.356-1.754-.988-2.386l-.548-.547z" />
          </svg>
          Personal Memory
        </h2>
        <button
          onClick={onAnalyze}
          disabled={isAnalyzing}
          className="text-xs px-3 py-1.5 bg-violet-600 hover:bg-violet-700 disabled:opacity-50 transition-colors rounded-lg flex items-center gap-2"
        >
          {isAnalyzing ? (
            <>
              <div className="w-3 h-3 border-2 border-white/30 border-t-white rounded-full animate-spin" />
              Analyzing...
            </>
          ) : (
            <>Analyze My Patterns</>
          )}
        </button>
      </div>

      {memories.length === 0 ? (
        <div className="text-center py-8 border border-zinc-800/50 border-dashed rounded-2xl">
          <p className="text-zinc-500 text-sm">No memories yet.</p>
          <p className="text-zinc-600 text-xs mt-1">
            Click "Analyze My Patterns" to let Resolve learn about you.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {memories.map((memory) => {
            const cat = categoryConfig[memory.category] || categoryConfig.pattern;
            return (
              <div
                key={memory.id}
                className="bg-zinc-950 border border-zinc-800 rounded-xl p-4 flex flex-col gap-2 group hover:border-violet-500/30 transition-colors"
              >
                <div className="flex items-center justify-between">
                  <span
                    className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${cat.classes}`}
                  >
                    {cat.icon} {cat.label}
                  </span>
                  <button
                    onClick={() => memory.id && handleDelete(memory.id)}
                    disabled={deletingId === memory.id}
                    className="opacity-0 group-hover:opacity-100 transition-opacity text-zinc-600 hover:text-red-400 text-xs"
                    title="Remove this memory"
                  >
                    {deletingId === memory.id ? "..." : "✕"}
                  </button>
                </div>
                <p className="text-sm text-zinc-300 leading-relaxed">
                  {memory.insight}
                </p>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
