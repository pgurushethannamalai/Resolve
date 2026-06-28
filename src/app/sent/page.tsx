"use client";

import { useAuth } from "@/context/AuthContext";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { listSentEmails, DraftRecord } from "@/lib/firestoreHelpers";

export default function SentPage() {
  const { user, loading } = useAuth();
  const router = useRouter();
  const [sentEmails, setSentEmails] = useState<DraftRecord[]>([]);
  const [loadingEmails, setLoadingEmails] = useState(true);
  const [expandedId, setExpandedId] = useState<string | null>(null);

  useEffect(() => {
    if (!loading && !user) router.push("/");
  }, [user, loading, router]);

  useEffect(() => {
    async function load() {
      if (!user) return;
      const emails = await listSentEmails(user.uid);
      setSentEmails(emails);
      setLoadingEmails(false);
    }
    if (user && !loading) load();
  }, [user, loading]);

  if (loading || !user) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-zinc-950">
        <div className="w-8 h-8 border-4 border-indigo-500 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-zinc-950 text-white p-8">
      <div className="max-w-4xl mx-auto">
        <h1 className="text-3xl font-bold tracking-tight mb-2">Sent Items</h1>
        <p className="text-zinc-400 mb-8">Every email approved and sent by Resolve.</p>

        {loadingEmails ? (
          <div className="flex justify-center py-20">
            <div className="w-8 h-8 border-4 border-indigo-500 border-t-transparent rounded-full animate-spin" />
          </div>
        ) : sentEmails.length === 0 ? (
          <div className="text-center py-24 border border-zinc-800 border-dashed rounded-3xl">
            <div className="w-14 h-14 bg-zinc-800 rounded-2xl mx-auto mb-4 flex items-center justify-center">
              <svg className="w-7 h-7 text-zinc-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
              </svg>
            </div>
            <p className="text-zinc-500 text-sm">No sent emails yet.</p>
            <p className="text-zinc-600 text-xs mt-1">Go to the Dashboard and ask Resolve to draft an email.</p>
          </div>
        ) : (
          <div className="space-y-4">
            {sentEmails.map((email) => {
              const isExpanded = expandedId === email.id;
              const sentDate = email.sentAt
                ? new Date((email.sentAt as any).seconds * 1000).toLocaleString()
                : "Unknown date";

              return (
                <div key={email.id} className="bg-zinc-900 border border-zinc-800 rounded-2xl overflow-hidden hover:border-indigo-500/30 transition-colors">
                  <button
                    onClick={() => setExpandedId(isExpanded ? null : email.id!)}
                    className="w-full p-5 text-left flex items-center justify-between gap-4"
                  >
                    <div className="flex items-center gap-4 min-w-0">
                      <div className="w-9 h-9 bg-indigo-500/10 text-indigo-400 rounded-xl flex items-center justify-center shrink-0">
                        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
                        </svg>
                      </div>
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-white truncate">{email.subject}</p>
                        <p className="text-xs text-zinc-500 mt-0.5 truncate">To: {email.to}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-3 shrink-0">
                      <span className="text-xs text-zinc-500">{sentDate}</span>
                      <svg
                        className={`w-4 h-4 text-zinc-500 transition-transform ${isExpanded ? "rotate-180" : ""}`}
                        fill="none" stroke="currentColor" viewBox="0 0 24 24"
                      >
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                      </svg>
                    </div>
                  </button>

                  {isExpanded && (
                    <div className="px-5 pb-5 border-t border-zinc-800">
                      <pre className="mt-4 text-sm text-zinc-300 whitespace-pre-wrap font-sans leading-relaxed bg-zinc-950 rounded-xl p-4 border border-zinc-800">
                        {email.body}
                      </pre>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
