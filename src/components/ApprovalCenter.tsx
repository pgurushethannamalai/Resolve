"use client";

import { useState, useRef } from "react";
import { sendEmail } from "@/lib/gmail";
import { markSent } from "@/lib/firestoreHelpers";
import { useAuth } from "@/context/AuthContext";

export type PendingAction = {
  id: string;
  type: "emailDraft";
  to: string;
  subject: string;
  body: string;
};

export default function ApprovalCenter({
  pending,
  setPending,
}: {
  pending: PendingAction[];
  setPending: React.Dispatch<React.SetStateAction<PendingAction[]>>;
}) {
  const { user } = useAuth();
  const [sendingId, setSendingId] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const fileRefs = useRef<Record<string, HTMLInputElement | null>>({});

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3500);
  };

  const approve = async (action: PendingAction) => {
    if (!action.to) {
      alert("Please enter a recipient email address.");
      return;
    }

    setSendingId(action.id);
    try {
      const token = sessionStorage.getItem("googleOAuthToken");
      if (!token) throw new Error("No OAuth token found. Please log in again.");

      // Handle optional attachment
      let attachment: { name: string; mimeType: string; base64Data: string } | undefined;
      const fileInput = fileRefs.current[action.id];
      if (fileInput && fileInput.files && fileInput.files[0]) {
        const file = fileInput.files[0];
        const arrayBuffer = await file.arrayBuffer();
        const base64Data = Buffer.from(arrayBuffer).toString("base64");
        attachment = { name: file.name, mimeType: file.type || "application/octet-stream", base64Data };
      }

      const result = await sendEmail(action.to, action.subject, action.body, token, attachment);

      // Persist to Firestore
      if (user) {
        await markSent(user.uid, action.to, action.subject, action.body, result.id);
      }

      showToast(`✅ Email sent${attachment ? " with attachment" : ""}! Saved to Sent Items.`);
      setPending((prev) => prev.filter((p) => p.id !== action.id));
    } catch (e) {
      console.error(e);
      alert("Failed to send email. Ensure you have granted Gmail permissions.");
    } finally {
      setSendingId(null);
    }
  };

  const reject = (id: string) => {
    setPending((prev) => prev.filter((p) => p.id !== id));
    showToast("Draft rejected and removed.");
  };

  const updateDraft = (id: string, field: "to" | "subject" | "body", value: string) => {
    setPending((prev) => prev.map((p) => (p.id === id ? { ...p, [field]: value } : p)));
  };

  if (pending.length === 0 && !toast) return null;

  return (
    <>
      {/* Toast */}
      {toast && (
        <div className="fixed top-6 right-6 z-[100] bg-zinc-900 border border-emerald-500/50 text-emerald-400 text-sm px-5 py-3 rounded-xl shadow-2xl animate-fade-in">
          {toast}
        </div>
      )}

      {pending.length > 0 && (
        <div className="fixed bottom-6 right-6 w-96 bg-zinc-900/95 backdrop-blur-xl border border-indigo-500/50 rounded-2xl p-5 shadow-[0_10px_40px_-10px_rgba(99,102,241,0.4)] z-50">
          {/* Header */}
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-indigo-400 font-semibold flex items-center gap-2">
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6M9 16h6M9 8h6" />
              </svg>
              Approval Center
            </h2>
            <span className="bg-indigo-600 text-white text-xs font-bold rounded-full w-6 h-6 flex items-center justify-center">
              {pending.length}
            </span>
          </div>

          <div className="space-y-4 max-h-[65vh] overflow-y-auto pr-1 custom-scrollbar">
            {pending.map((action) => (
              <div key={action.id} className="border border-zinc-700 rounded-xl p-4 bg-zinc-950">
                {/* Email icon + label */}
                <div className="flex items-center gap-2 mb-3">
                  <div className="w-6 h-6 bg-emerald-500/20 text-emerald-400 rounded flex items-center justify-center shrink-0">
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
                    </svg>
                  </div>
                  <p className="text-sm font-medium text-white">Email Draft</p>
                </div>

                <div className="space-y-2 mb-3">
                  <input
                    className="w-full text-sm bg-zinc-900 border border-zinc-800 rounded-lg p-2.5 focus:border-indigo-500 focus:outline-none text-zinc-200 placeholder:text-zinc-600"
                    placeholder="Recipient Email"
                    value={action.to}
                    onChange={(e) => updateDraft(action.id, "to", e.target.value)}
                  />
                  <input
                    className="w-full text-sm bg-zinc-900 border border-zinc-800 rounded-lg p-2.5 focus:border-indigo-500 focus:outline-none text-zinc-200 placeholder:text-zinc-600"
                    placeholder="Subject"
                    value={action.subject}
                    onChange={(e) => updateDraft(action.id, "subject", e.target.value)}
                  />
                  <textarea
                    className="w-full text-sm bg-zinc-900 border border-zinc-800 rounded-lg p-2.5 focus:border-indigo-500 focus:outline-none text-zinc-300 min-h-[120px] resize-none"
                    value={action.body}
                    onChange={(e) => updateDraft(action.id, "body", e.target.value)}
                  />

                  {/* File attachment */}
                  <label className="flex items-center gap-2 cursor-pointer group">
                    <div className="flex items-center gap-2 text-xs text-zinc-500 group-hover:text-indigo-400 transition-colors border border-zinc-800 rounded-lg px-3 py-2 w-full">
                      <svg className="w-4 h-4 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15.172 7l-6.586 6.586a2 2 0 102.828 2.828l6.414-6.586a4 4 0 00-5.656-5.656l-6.415 6.585a6 6 0 108.486 8.486L20.5 13" />
                      </svg>
                      <span>Attach a file (optional)</span>
                    </div>
                    <input
                      type="file"
                      className="hidden"
                      ref={(el) => { fileRefs.current[action.id] = el; }}
                    />
                  </label>
                </div>

                <div className="flex gap-2">
                  <button
                    onClick={() => approve(action)}
                    disabled={sendingId === action.id}
                    className="flex-1 py-2.5 bg-emerald-600 text-white text-sm font-semibold rounded-lg hover:bg-emerald-500 transition-colors disabled:opacity-50"
                  >
                    {sendingId === action.id ? "Sending…" : "Approve & Send"}
                  </button>
                  <button
                    onClick={() => reject(action.id)}
                    disabled={sendingId === action.id}
                    className="px-4 py-2.5 bg-zinc-800 text-zinc-300 text-sm font-medium rounded-lg hover:bg-zinc-700 transition-colors"
                  >
                    Reject
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </>
  );
}
