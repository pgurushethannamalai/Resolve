"use client";

import { useAuth } from "@/context/AuthContext";
import { useRouter } from "next/navigation";
import { useEffect } from "react";

export default function WelcomePage() {
  const { user, loading } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (!loading && !user) {
      router.push("/");
    }
  }, [user, loading, router]);

  if (loading || !user) {
    return (
      <div className="min-h-screen bg-zinc-950 flex items-center justify-center">
        <div className="w-8 h-8 border-4 border-indigo-500 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-zinc-950 text-white flex flex-col items-center">
      {/* Hero Section */}
      <div className="w-full max-w-4xl px-6 pt-24 pb-16 text-center">
        <div className="inline-flex items-center gap-2 px-4 py-2 bg-indigo-500/10 border border-indigo-500/20 rounded-full text-sm text-indigo-300 mb-8">
          <span className="w-2 h-2 bg-indigo-400 rounded-full animate-pulse" />
          Successfully Connected
        </div>
        <h1 className="text-4xl md:text-6xl font-bold mb-6 bg-clip-text text-transparent bg-gradient-to-r from-indigo-400 via-purple-400 to-indigo-400">
          Welcome to Resolve, {user.displayName?.split(" ")[0] || "User"}
        </h1>
        <p className="text-xl text-zinc-400 max-w-2xl mx-auto leading-relaxed">
          Your elite AI Chief of Staff. Here&apos;s how Resolve connects with your Google Workspace to automate your life.
        </p>
      </div>

      {/* Features List */}
      <div className="w-full max-w-3xl px-6 space-y-8 pb-40">
        {/* Google Calendar */}
        <div className="flex flex-col md:flex-row gap-6 items-center bg-zinc-900/50 backdrop-blur-xl p-8 rounded-3xl border border-zinc-800 hover:border-blue-500/30 transition-colors">
          <div className="w-16 h-16 shrink-0 bg-blue-500/10 rounded-2xl flex items-center justify-center border border-blue-500/20">
            <svg className="w-8 h-8 text-blue-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" /></svg>
          </div>
          <div>
            <h2 className="text-2xl font-semibold mb-2 text-zinc-100">Google Calendar</h2>
            <p className="text-zinc-400 leading-relaxed">
              Resolve reads your daily schedule to brief you every morning, suggest optimal times for tasks between meetings, and auto-reschedule overdue items so nothing falls through the cracks.
            </p>
          </div>
        </div>

        {/* Gmail */}
        <div className="flex flex-col md:flex-row gap-6 items-center bg-zinc-900/50 backdrop-blur-xl p-8 rounded-3xl border border-zinc-800 hover:border-red-500/30 transition-colors">
          <div className="w-16 h-16 shrink-0 bg-red-500/10 rounded-2xl flex items-center justify-center border border-red-500/20">
            <svg className="w-8 h-8 text-red-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" /></svg>
          </div>
          <div>
            <h2 className="text-2xl font-semibold mb-2 text-zinc-100">Gmail</h2>
            <p className="text-zinc-400 leading-relaxed">
              Just tell Resolve to follow up with a client or draft a message. It creates polished email drafts for your review in the Approval Center — nothing gets sent without your explicit approval.
            </p>
          </div>
        </div>

        {/* Google Drive & Docs */}
        <div className="flex flex-col md:flex-row gap-6 items-center bg-zinc-900/50 backdrop-blur-xl p-8 rounded-3xl border border-zinc-800 hover:border-green-500/30 transition-colors">
          <div className="w-16 h-16 shrink-0 bg-green-500/10 rounded-2xl flex items-center justify-center border border-green-500/20">
            <svg className="w-8 h-8 text-green-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" /></svg>
          </div>
          <div>
            <h2 className="text-2xl font-semibold mb-2 text-zinc-100">Google Drive & Docs</h2>
            <p className="text-zinc-400 leading-relaxed">
              When drafting a strategy doc or project spec, Resolve can search your Google Drive for context, read the relevant files, and save a fully structured Google Doc directly to your Drive.
            </p>
          </div>
        </div>

        {/* Voice */}
        <div className="flex flex-col md:flex-row gap-6 items-center bg-zinc-900/50 backdrop-blur-xl p-8 rounded-3xl border border-zinc-800 hover:border-purple-500/30 transition-colors">
          <div className="w-16 h-16 shrink-0 bg-purple-500/10 rounded-2xl flex items-center justify-center border border-purple-500/20">
            <svg className="w-8 h-8 text-purple-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M19 11a7 7 0 01-7 7m0 0a7 7 0 01-7-7m7 7v4m0 0H8m4 0h4m-4-8a3 3 0 01-3-3V5a3 3 0 116 0v6a3 3 0 01-3 3z" /></svg>
          </div>
          <div>
            <h2 className="text-2xl font-semibold mb-2 text-zinc-100">Voice Commands</h2>
            <p className="text-zinc-400 leading-relaxed">
              Speak naturally in multiple Indian languages. Use the microphone to brain dump your thoughts or chat with the AI — it understands Hindi, Tamil, Telugu, Marathi, Bengali, and English.
            </p>
          </div>
        </div>

        {/* Permissions Note */}
        <div className="text-center py-8">
          <p className="text-sm text-zinc-500 max-w-md mx-auto">
            You can enable or disable any of these integrations anytime from <span className="text-indigo-400">Profile → Settings</span>.
          </p>
        </div>
      </div>

      {/* Sticky Bottom Bar */}
      <div className="fixed bottom-0 left-0 w-full bg-zinc-950/80 backdrop-blur-xl border-t border-zinc-800 p-5 flex justify-center z-20">
        <div className="w-full max-w-3xl flex justify-between items-center gap-4">
          <p className="text-sm text-zinc-500 hidden sm:block">Scroll up to learn more about each integration.</p>
          <button 
            onClick={() => router.push("/home")}
            className="w-full sm:w-auto px-8 py-3.5 bg-indigo-600 hover:bg-indigo-700 text-white font-semibold rounded-xl transition-all hover:scale-105 active:scale-95 shadow-xl shadow-indigo-900/30 flex items-center justify-center gap-2 text-lg"
          >
            Enter Dashboard
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M14 5l7 7m0 0l-7 7m7-7H3" /></svg>
          </button>
        </div>
      </div>
    </div>
  );
}
