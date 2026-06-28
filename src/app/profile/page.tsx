"use client";

import { useAuth } from "@/context/AuthContext";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { listSentEmails, DraftRecord, listTasks } from "@/lib/firestoreHelpers";
import { saveMemory, listMemories, MemoryRecord } from "@/lib/memoryHelpers";
import { listChats, ChatRecord } from "@/lib/chatHelpers";
import { extractMemories } from "@/lib/gemini";
import MemoryPanel from "@/components/MemoryPanel";
import { fetchTodaysEvents } from "@/lib/googleCalendar";

export default function ProfilePage() {
  const { user, loading, signOut } = useAuth();
  const router = useRouter();

  const [activeTab, setActiveTab] = useState<"settings" | "memory" | "chats" | "sent">("settings");

  // Settings State
  const [language, setLanguage] = useState("en-IN");
  const [allowCalendar, setAllowCalendar] = useState(true);
  const [allowGmail, setAllowGmail] = useState(true);
  const [allowDocs, setAllowDocs] = useState(true);
  const [allowDrive, setAllowDrive] = useState(true);

  // Data States
  const [sentEmails, setSentEmails] = useState<DraftRecord[]>([]);
  const [chats, setChats] = useState<ChatRecord[]>([]);
  const [memories, setMemories] = useState<MemoryRecord[]>([]);
  
  const [loadingData, setLoadingData] = useState(true);
  const [expandedEmailId, setExpandedEmailId] = useState<string | null>(null);
  const [expandedChatId, setExpandedChatId] = useState<string | null>(null);
  
  const [isAnalyzingMemories, setIsAnalyzingMemories] = useState(false);

  useEffect(() => {
    if (!loading && !user) router.push("/");
  }, [user, loading, router]);

  useEffect(() => {
    // Load local settings
    const savedLang = localStorage.getItem("resolve_language");
    if (savedLang) setLanguage(savedLang);
    const savedCal = localStorage.getItem("resolve_allowCalendar");
    if (savedCal !== null) setAllowCalendar(savedCal === "true");
    const savedGmail = localStorage.getItem("resolve_allowGmail");
    if (savedGmail !== null) setAllowGmail(savedGmail === "true");
    const savedDocs = localStorage.getItem("resolve_allowDocs");
    if (savedDocs !== null) setAllowDocs(savedDocs === "true");
    const savedDrive = localStorage.getItem("resolve_allowDrive");
    if (savedDrive !== null) setAllowDrive(savedDrive === "true");
  }, []);

  useEffect(() => {
    async function loadAll() {
      if (!user) return;
      setLoadingData(true);
      try {
        const [emails, userChats, userMemories] = await Promise.all([
          listSentEmails(user.uid),
          listChats(user.uid),
          listMemories(user.uid)
        ]);
        setSentEmails(emails);
        setChats(userChats);
        setMemories(userMemories);
      } catch (error) {
        console.error("Failed to load profile data", error);
      } finally {
        setLoadingData(false);
      }
    }
    if (user && !loading) loadAll();
  }, [user, loading]);

  const handleLanguageChange = (val: string) => {
    setLanguage(val);
    localStorage.setItem("resolve_language", val);
  };
  const toggleCal = (val: boolean) => { setAllowCalendar(val); localStorage.setItem("resolve_allowCalendar", String(val)); };
  const toggleGmail = (val: boolean) => { setAllowGmail(val); localStorage.setItem("resolve_allowGmail", String(val)); };
  const toggleDocs = (val: boolean) => { setAllowDocs(val); localStorage.setItem("resolve_allowDocs", String(val)); };
  const toggleDrive = (val: boolean) => { setAllowDrive(val); localStorage.setItem("resolve_allowDrive", String(val)); };

  const handleAnalyzePatterns = async () => {
    if (!user) return;
    setIsAnalyzingMemories(true);
    try {
      const savedTasks = await listTasks(user.uid);
      const token = sessionStorage.getItem("googleOAuthToken");
      const events = token ? await fetchTodaysEvents(token) : [];

      const simplifiedTasks = savedTasks.map(t => ({ title: t.title, priority: t.priority, completed: t.completed }));
      const simplifiedEvents = events.map(e => ({ summary: e.summary, start: e.start, end: e.end }));
      const existingInsights = memories.map(m => m.insight);

      const result = await extractMemories(simplifiedTasks, simplifiedEvents, existingInsights);

      if (result.memories && result.memories.length > 0) {
        const newMemories: MemoryRecord[] = [];
        for (const mem of result.memories) {
          const id = await saveMemory({ userId: user.uid, insight: mem.insight, category: mem.category });
          newMemories.push({ id, userId: user.uid, insight: mem.insight, category: mem.category });
        }
        setMemories(prev => [...newMemories, ...prev]);
      }
    } catch (error) {
      console.error(error);
      alert("Failed to analyze patterns.");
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
    <div className="min-h-screen bg-zinc-950 text-white p-6">
      <div className="max-w-4xl mx-auto flex flex-col md:flex-row gap-8">
        
        {/* Sidebar Nav */}
        <div className="w-full md:w-64 shrink-0">
          <div className="flex items-center gap-4 mb-8">
            {user.photoURL ? (
              <img src={user.photoURL} alt="Profile" className="w-12 h-12 rounded-full border-2 border-indigo-500/30" />
            ) : (
              <div className="w-12 h-12 bg-indigo-500/20 rounded-full flex items-center justify-center text-indigo-400 font-bold text-xl">
                {user.displayName?.[0] || "U"}
              </div>
            )}
            <div>
              <h2 className="font-semibold text-zinc-100">{user.displayName || "User"}</h2>
              <button onClick={() => { sessionStorage.removeItem("googleOAuthToken"); signOut(); }} className="text-xs text-zinc-500 hover:text-zinc-300">Sign Out</button>
            </div>
          </div>

          <nav className="flex flex-col gap-2">
            {[
              { id: "settings", label: "Settings", icon: "M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z M15 12a3 3 0 11-6 0 3 3 0 016 0z" },
              { id: "memory", label: "AI Memory", icon: "M9.663 17h4.673M12 3v1m6.364 1.636l-.707.707M21 12h-1M4 12H3m3.343-5.657l-.707-.707m2.828 9.9a5 5 0 117.072 0l-.548.547A3.374 3.374 0 0014 18.469V19a2 2 0 11-4 0v-.531c0-.895-.356-1.754-.988-2.386l-.548-.547z" },
              { id: "chats", label: "Chat History", icon: "M8 10h.01M12 10h.01M16 10h.01M9 16H5a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v8a2 2 0 01-2 2h-5l-5 5v-5z" },
              { id: "sent", label: "Sent Emails", icon: "M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" }
            ].map(tab => (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id as any)}
                className={`flex items-center gap-3 px-4 py-3 rounded-xl transition-colors ${activeTab === tab.id ? "bg-indigo-600/10 text-indigo-400" : "text-zinc-400 hover:bg-zinc-900 hover:text-zinc-200"}`}
              >
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d={tab.icon} /></svg>
                {tab.label}
              </button>
            ))}
          </nav>
        </div>

        {/* Main Content Area */}
        <div className="flex-1 bg-zinc-900 border border-zinc-800 rounded-3xl p-8 min-h-[500px]">
          {loadingData ? (
            <div className="flex justify-center items-center h-full">
              <div className="w-8 h-8 border-4 border-indigo-500 border-t-transparent rounded-full animate-spin" />
            </div>
          ) : (
            <>
              {/* Settings Tab */}
              {activeTab === "settings" && (
                <div className="space-y-8 animate-in fade-in duration-300">
                  <h2 className="text-2xl font-bold text-zinc-100">Preferences</h2>
                  
                  <div className="space-y-4">
                    <h3 className="text-sm font-semibold text-zinc-400 uppercase tracking-wider">Voice Assistant Language</h3>
                    <div className="bg-zinc-950 p-4 rounded-2xl border border-zinc-800 flex items-center justify-between">
                      <div>
                        <p className="text-zinc-200 font-medium">Spoken Language</p>
                        <p className="text-xs text-zinc-500 mt-1">Select the language you will speak for the Sarvam Voice API.</p>
                      </div>
                      <select 
                        value={language} 
                        onChange={e => handleLanguageChange(e.target.value)}
                        className="bg-zinc-900 border border-zinc-700 text-zinc-200 text-sm rounded-lg focus:ring-indigo-500 focus:border-indigo-500 p-2"
                      >
                        <option value="en-IN">English (India)</option>
                        <option value="hi-IN">Hindi</option>
                        <option value="ta-IN">Tamil</option>
                        <option value="te-IN">Telugu</option>
                        <option value="mr-IN">Marathi</option>
                        <option value="bn-IN">Bengali</option>
                      </select>
                    </div>
                  </div>

                  <div className="space-y-4">
                    <h3 className="text-sm font-semibold text-zinc-400 uppercase tracking-wider">API Permissions</h3>
                    <p className="text-xs text-zinc-500 -mt-2 mb-4">Control what Resolve is allowed to access and draft on your behalf.</p>
                    
                    <div className="bg-zinc-950 p-4 rounded-2xl border border-zinc-800 space-y-4">
                      {[
                        { id: "cal", label: "Google Calendar", desc: "Allow Resolve to read your schedule and suggest optimized times.", val: allowCalendar, set: toggleCal },
                        { id: "gmail", label: "Gmail", desc: "Allow Resolve to draft emails for you.", val: allowGmail, set: toggleGmail },
                        { id: "docs", label: "Google Docs", desc: "Allow Resolve to draft documents and plans.", val: allowDocs, set: toggleDocs },
                        { id: "drive", label: "Google Drive", desc: "Allow Resolve to search and save files to your Drive.", val: allowDrive, set: toggleDrive },
                      ].map(item => (
                        <div key={item.id} className="flex items-center justify-between">
                          <div>
                            <p className="text-zinc-200 font-medium">{item.label}</p>
                            <p className="text-xs text-zinc-500 mt-0.5">{item.desc}</p>
                          </div>
                          <button 
                            onClick={() => item.set(!item.val)}
                            className={`w-12 h-6 rounded-full transition-colors relative ${item.val ? "bg-indigo-500" : "bg-zinc-700"}`}
                          >
                            <span className={`absolute top-1 left-1 bg-white w-4 h-4 rounded-full transition-transform ${item.val ? "translate-x-6" : ""}`} />
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {/* AI Memory Tab */}
              {activeTab === "memory" && (
                <div className="animate-in fade-in duration-300">
                  <MemoryPanel
                    memories={memories}
                    setMemories={setMemories}
                    onAnalyze={handleAnalyzePatterns}
                    isAnalyzing={isAnalyzingMemories}
                  />
                </div>
              )}

              {/* Chat History Tab */}
              {activeTab === "chats" && (
                <div className="animate-in fade-in duration-300 space-y-6">
                  <h2 className="text-2xl font-bold text-zinc-100">Chat History</h2>
                  {chats.length === 0 ? (
                    <p className="text-zinc-500 text-sm">No chat history available.</p>
                  ) : (
                    <div className="space-y-4">
                      {chats.map(chat => {
                        const isExpanded = expandedChatId === chat.id;
                        return (
                          <div key={chat.id} className="bg-zinc-950 border border-zinc-800 rounded-2xl overflow-hidden">
                            <button
                              onClick={() => setExpandedChatId(isExpanded ? null : chat.id!)}
                              className="w-full p-4 text-left flex items-center justify-between"
                            >
                              <div>
                                <p className="text-sm font-semibold text-zinc-200">
                                  {chat.messages[0]?.text.substring(0, 50)}...
                                </p>
                                <p className="text-xs text-zinc-500 mt-1">{new Date(chat.timestamp).toLocaleString()}</p>
                              </div>
                              <svg className={`w-4 h-4 text-zinc-500 transition-transform ${isExpanded ? "rotate-180" : ""}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                              </svg>
                            </button>
                            {isExpanded && (
                              <div className="p-4 border-t border-zinc-800 bg-zinc-900/50 space-y-3 max-h-96 overflow-y-auto">
                                {chat.messages.map((msg, i) => (
                                  <div key={i} className={`flex ${msg.role === "user" ? "justify-end" : "justify-start"}`}>
                                    <div className={`max-w-[85%] rounded-2xl p-3 text-sm ${msg.role === "user" ? "bg-indigo-600 text-white rounded-br-none" : "bg-zinc-800 text-zinc-200 rounded-bl-none"}`}>
                                      {msg.text}
                                    </div>
                                  </div>
                                ))}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

              {/* Sent Emails Tab */}
              {activeTab === "sent" && (
                <div className="animate-in fade-in duration-300 space-y-6">
                  <h2 className="text-2xl font-bold text-zinc-100">Sent Emails</h2>
                  {sentEmails.length === 0 ? (
                    <p className="text-zinc-500 text-sm">No sent emails yet.</p>
                  ) : (
                    <div className="space-y-4">
                      {sentEmails.map((email) => {
                        const isExpanded = expandedEmailId === email.id;
                        const sentDate = email.sentAt ? new Date((email.sentAt as any).seconds * 1000).toLocaleString() : "Unknown date";
                        return (
                          <div key={email.id} className="bg-zinc-950 border border-zinc-800 rounded-2xl overflow-hidden">
                            <button onClick={() => setExpandedEmailId(isExpanded ? null : email.id!)} className="w-full p-4 text-left flex items-center justify-between">
                              <div>
                                <p className="text-sm font-semibold text-zinc-200">{email.subject}</p>
                                <p className="text-xs text-zinc-500 mt-1">To: {email.to} • {sentDate}</p>
                              </div>
                              <svg className={`w-4 h-4 text-zinc-500 transition-transform ${isExpanded ? "rotate-180" : ""}`} fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" /></svg>
                            </button>
                            {isExpanded && (
                              <div className="p-4 border-t border-zinc-800 bg-zinc-900/50">
                                <pre className="text-sm text-zinc-300 whitespace-pre-wrap font-sans">{email.body}</pre>
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

            </>
          )}
        </div>

      </div>
    </div>
  );
}
