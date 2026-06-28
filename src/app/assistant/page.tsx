"use client";

import { useAuth } from "@/context/AuthContext";
import { useRouter } from "next/navigation";
import { useEffect, useState, useRef } from "react";
import { CalendarEvent, fetchTodaysEvents } from "@/lib/googleCalendar";
import { getDailyBriefing, chatWithResolve, extractTasks, optimizeSchedule, autoHealSchedule } from "@/lib/gemini";
import ApprovalCenter, { PendingAction } from "@/components/ApprovalCenter";
import TaskList from "@/components/TaskList";
import { saveTasks, listTasks, updateTaskTimes, TaskRecord } from "@/lib/firestoreHelpers";
import { saveChat } from "@/lib/chatHelpers";
import { transcribeAudio, synthesizeSpeech } from "@/lib/sarvam";

export default function AssistantPage() {
  const { user, loading } = useAuth();
  const router = useRouter();

  const [events, setEvents] = useState<CalendarEvent[]>([]);
  const [loadingEvents, setLoadingEvents] = useState(true);

  const [chatInput, setChatInput] = useState("");
  const [messages, setMessages] = useState<{ role: "user" | "ai"; text: string }[]>([]);
  const [isChatting, setIsChatting] = useState(false);

  const [pendingActions, setPendingActions] = useState<PendingAction[]>([]);
  const [tasks, setTasks] = useState<TaskRecord[]>([]);
  const [loadingTasks, setLoadingTasks] = useState(true);

  const [isOptimizing, setIsOptimizing] = useState(false);
  const [scheduleConfidence, setScheduleConfidence] = useState<string | null>(null);
  const [scheduleReasons, setScheduleReasons] = useState<string[] | null>(null);

  const [isHealing, setIsHealing] = useState(false);
  const [healMessage, setHealMessage] = useState<string | null>(null);
  const [currentTime, setCurrentTime] = useState<Date | null>(null);

  const [isRecording, setIsRecording] = useState(false);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const audioPlayerRef = useRef<HTMLAudioElement | null>(null);

  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setCurrentTime(new Date());
    const interval = setInterval(() => setCurrentTime(new Date()), 60000);
    return () => clearInterval(interval);
  }, []);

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
    if (!token || !user) {
      setLoadingEvents(false);
      setLoadingTasks(false);
      return;
    }

    try {
      // 1. Fetch Events
      const allowCalendar = localStorage.getItem("resolve_allowCalendar") !== "false";
      const todayEvents = allowCalendar ? await fetchTodaysEvents(token) : [];
      setEvents(todayEvents);
      setLoadingEvents(false);

      // 2. Fetch Tasks
      const savedTasks = await listTasks(user.uid);
      setTasks(savedTasks);
      setLoadingTasks(false);

    } catch (error) {
      console.error("Failed to load data", error);
      setLoadingEvents(false);
      setLoadingTasks(false);
    }
  };

  const handleChatSubmit = async (e?: React.FormEvent, audioInput?: string) => {
    if (e) e.preventDefault();
    const textToSend = audioInput || chatInput;
    if (!textToSend.trim() || isChatting || !user) return;

    const userMessage = textToSend;
    setMessages((prev) => [...prev, { role: "user", text: userMessage }]);
    if (!audioInput) setChatInput("");
    setIsChatting(true);

    try {
      const permissions = {
        allowCalendar: localStorage.getItem("resolve_allowCalendar") !== "false",
        allowGmail: localStorage.getItem("resolve_allowGmail") !== "false",
        allowDocs: localStorage.getItem("resolve_allowDocs") !== "false",
        allowDrive: localStorage.getItem("resolve_allowDrive") !== "false",
      };

      const response = await chatWithResolve(userMessage, events, user.displayName || "User", permissions);
      
      let aiResponseText = "";
      if (typeof response === "object" && response.type === "emailDraft") {
        aiResponseText = response.text || "I've prepared the email draft. You can review and send it below.";
        setMessages((prev) => [...prev, { role: "ai", text: aiResponseText }]);
        setPendingActions((prev) => [
          ...prev,
          {
            id: Date.now().toString(),
            type: "emailDraft",
            to: response.to,
            subject: response.subject,
            body: response.body,
          },
        ]);
      } else if (typeof response === "object" && response.type === "driveSearch") {
        const token = sessionStorage.getItem("googleOAuthToken");
        if (!token) {
          aiResponseText = "I need permission to access your Google Drive first. Please sign out and sign back in to grant access.";
        } else {
          try {
            const { searchDrive } = await import("@/lib/googleDrive");
            const files = await searchDrive(token, response.query);
            if (files.length > 0) {
              const fileList = files.slice(0, 3).map((f: any) => `- ${f.name}`).join("\n");
              aiResponseText = `I found these files in your Drive matching "${response.query}":\n${fileList}\n\nWould you like me to use one of these, or draft something new?`;
            } else {
              aiResponseText = `I couldn't find anything for "${response.query}" in your Drive. Could you please upload the file or provide more details so I can draft it for you?`;
            }
          } catch (err) {
            console.error("Drive search error:", err);
            aiResponseText = "I encountered an error while searching your Google Drive. Make sure the Drive API is enabled.";
          }
        }
        setMessages((prev) => [...prev, { role: "ai", text: aiResponseText }]);
      } else if (typeof response === "object" && response.type === "driveSave") {
        const token = sessionStorage.getItem("googleOAuthToken");
        if (!token) {
          aiResponseText = "I need permission to save files to your Google Drive. Please sign out and sign back in to grant access.";
        } else {
          try {
            const { saveToDrive } = await import("@/lib/googleDrive");
            await saveToDrive(token, response.name, response.content, true);
            aiResponseText = `I've successfully created the document "${response.name}" and saved it directly to your Google Drive!`;
          } catch (err) {
            console.error("Drive save error:", err);
            aiResponseText = "I encountered an error while saving to your Google Drive. Make sure the Drive API is enabled.";
          }
        }
        setMessages((prev) => [...prev, { role: "ai", text: aiResponseText }]);
      } else {
        aiResponseText = (response as any).text || response;
        setMessages((prev) => [...prev, { role: "ai", text: aiResponseText }]);
      }

      // If it was a voice input, speak the answer back
      if (audioInput) {
        const lang = localStorage.getItem("resolve_language") || "en-IN";
        const base64Audio = await synthesizeSpeech(aiResponseText, lang);
        if (base64Audio) {
          const audio = new Audio(`data:audio/wav;base64,${base64Audio}`);
          audio.play();
        }
      }
      
      // Save chat history
      await saveChat({
        userId: user.uid,
        timestamp: new Date().toISOString(),
        messages: [
          { role: "user", text: userMessage },
          { role: "ai", text: aiResponseText }
        ]
      });

      // User requested: "if the user allows to access Drive save everything in their Drive"
      const token = sessionStorage.getItem("googleOAuthToken");
      const allowDrive = localStorage.getItem("resolve_allowDrive") !== "false";
      if (token && allowDrive) {
        try {
          const { saveToDrive } = await import("@/lib/googleDrive");
          const logName = `Resolve Chat Log - ${new Date().toLocaleString()}`;
          const logContent = `User: ${userMessage}\n\nResolve: ${aiResponseText}`;
          await saveToDrive(token, logName, logContent, false); // save as text/plain
        } catch (err) {
          console.error("Failed to backup chat to Drive", err);
        }
      }

    } catch (error) {
      console.error("Chat error:", error);
    } finally {
      setIsChatting(false);
    }
  };

  const startRecording = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mediaRecorder = new MediaRecorder(stream);
      mediaRecorderRef.current = mediaRecorder;
      audioChunksRef.current = [];

      mediaRecorder.ondataavailable = (event) => {
        audioChunksRef.current.push(event.data);
      };

      mediaRecorder.onstop = async () => {
        const audioBlob = new Blob(audioChunksRef.current, { type: "audio/wav" });
        setIsChatting(true);
        const transcript = await transcribeAudio(audioBlob);
        if (transcript) {
          handleChatSubmit(undefined, transcript);
        } else {
          setIsChatting(false);
        }
      };

      mediaRecorder.start();
      setIsRecording(true);
    } catch (err) {
      console.error("Microphone access denied", err);
      alert("Microphone access is required for voice commands.");
    }
  };

  const stopRecording = () => {
    if (mediaRecorderRef.current && isRecording) {
      mediaRecorderRef.current.stop();
      setIsRecording(false);
      mediaRecorderRef.current.stream.getTracks().forEach(track => track.stop());
    }
  };

  const handleOptimizeSchedule = async () => {
    setIsOptimizing(true);
    setScheduleConfidence(null);
    setScheduleReasons(null);
    try {
      const pendingTasks = tasks.filter(t => !t.completed);
      const simplifiedTasks = pendingTasks.map(t => ({ id: t.id, title: t.title, priority: t.priority }));
      const currentTimeString = new Date().toString();
      const result = await optimizeSchedule(simplifiedTasks, events, currentTimeString);
      
      setScheduleConfidence(result.confidence);
      setScheduleReasons(result.reasons);
      
      const updatedTasks = [...tasks];
      for (const scheduled of result.scheduledTasks) {
        const tIndex = updatedTasks.findIndex(t => t.id === scheduled.id);
        if (tIndex >= 0) {
          updatedTasks[tIndex] = {
            ...updatedTasks[tIndex],
            suggestedStartTime: scheduled.suggestedStartTime,
            suggestedEndTime: scheduled.suggestedEndTime
          };
          if (user) {
            await updateTaskTimes(scheduled.id, scheduled.suggestedStartTime, scheduled.suggestedEndTime);
          }
        }
      }
      setTasks(updatedTasks);
    } catch (error) {
      console.error(error);
      alert("Optimization failed.");
    } finally {
      setIsOptimizing(false);
    }
  };

  const overdueTasks = tasks.filter(t => {
    if (t.completed || !t.suggestedEndTime || !currentTime) return false;
    return new Date(t.suggestedEndTime) < currentTime;
  });

  const handleAutoHeal = async () => {
    setIsHealing(true);
    setHealMessage(null);
    try {
      const pendingTasks = tasks.filter(t => !t.completed && !overdueTasks.find(o => o.id === t.id));
      const currentTimeString = new Date().toString();
      
      const simplifiedOverdue = overdueTasks.map(t => ({ id: t.id, title: t.title, priority: t.priority }));
      const simplifiedPending = pendingTasks.map(t => ({ 
        id: t.id, 
        title: t.title, 
        priority: t.priority,
        suggestedStartTime: t.suggestedStartTime,
        suggestedEndTime: t.suggestedEndTime 
      }));

      const result = await autoHealSchedule(simplifiedOverdue, simplifiedPending, events, currentTimeString);
      setHealMessage(result.empatheticMessage);

      const updatedTasks = [...tasks];
      for (const healed of result.healedTasks) {
        const tIndex = updatedTasks.findIndex(t => t.id === healed.id);
        if (tIndex >= 0) {
          updatedTasks[tIndex] = {
            ...updatedTasks[tIndex],
            suggestedStartTime: healed.suggestedStartTime,
            suggestedEndTime: healed.suggestedEndTime
          };
          if (user) {
            await updateTaskTimes(healed.id, healed.suggestedStartTime, healed.suggestedEndTime);
          }
        }
      }
      setTasks(updatedTasks);
    } catch (error) {
      console.error(error);
    } finally {
      setIsHealing(false);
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
      <div className="max-w-6xl mx-auto flex flex-col lg:flex-row gap-6">
        
        {/* Left Column: Chat */}
        <div className="w-full lg:w-1/2 flex flex-col gap-6 h-[85vh]">

          {/* Chat Interface */}
          <div className="bg-zinc-900 border border-zinc-800 rounded-3xl p-6 shadow-xl flex flex-col flex-1 min-h-0 relative">
            <h2 className="text-xl font-semibold mb-4 flex items-center gap-2">
              <span className="text-indigo-400">✧</span> Resolve Chat
            </h2>
            
            <div className="flex-1 overflow-y-auto space-y-4 mb-4 pr-2 scrollbar-thin scrollbar-thumb-zinc-700 scrollbar-track-transparent">
              {messages.length === 0 && (
                <div className="text-center text-zinc-500 text-sm mt-10">
                  Ask me to draft an email, analyze your schedule, or unblock a task.
                </div>
              )}
              {messages.map((msg, i) => (
                <div key={i} className={`flex ${msg.role === "user" ? "justify-end" : "justify-start"}`}>
                  <div className={`max-w-[85%] rounded-2xl p-3 text-sm ${msg.role === "user" ? "bg-indigo-600 text-white rounded-br-none" : "bg-zinc-800 text-zinc-200 rounded-bl-none"}`}>
                    {msg.text}
                  </div>
                </div>
              ))}
              {isChatting && (
                <div className="flex justify-start">
                  <div className="bg-zinc-800 rounded-2xl rounded-bl-none p-4 w-16 flex items-center justify-center">
                    <div className="flex gap-1">
                      <div className="w-1.5 h-1.5 bg-zinc-400 rounded-full animate-bounce [animation-delay:-0.3s]"></div>
                      <div className="w-1.5 h-1.5 bg-zinc-400 rounded-full animate-bounce [animation-delay:-0.15s]"></div>
                      <div className="w-1.5 h-1.5 bg-zinc-400 rounded-full animate-bounce"></div>
                    </div>
                  </div>
                </div>
              )}
              <div ref={messagesEndRef} />
            </div>

            <form onSubmit={handleChatSubmit} className="relative mt-auto shrink-0">
              <input
                type="text"
                value={chatInput}
                onChange={(e) => setChatInput(e.target.value)}
                placeholder="Ask Resolve anything..."
                className="w-full bg-zinc-950 border border-zinc-800 rounded-full py-3 px-5 pr-24 text-sm focus:outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 transition-all text-zinc-200 placeholder-zinc-500"
                disabled={isChatting}
              />
              <div className="absolute right-2 top-1.5 flex gap-1">
                <button
                  type="button"
                  onClick={isRecording ? stopRecording : startRecording}
                  className={`p-1.5 rounded-full transition-colors ${isRecording ? "bg-red-500 text-white animate-pulse" : "bg-zinc-800 text-zinc-400 hover:text-white hover:bg-indigo-600"}`}
                  title={isRecording ? "Stop Recording" : "Voice Input"}
                >
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 11a7 7 0 01-7 7m0 0a7 7 0 01-7-7m7 7v4m0 0H8m4 0h4m-4-8a3 3 0 01-3-3V5a3 3 0 116 0v6a3 3 0 01-3 3z" /></svg>
                </button>
                <button
                  type="submit"
                  disabled={!chatInput.trim() || isChatting || isRecording}
                  className="p-1.5 rounded-full bg-indigo-600 text-white disabled:opacity-50 hover:bg-indigo-700 transition-colors"
                >
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 12h14M12 5l7 7-7 7" /></svg>
                </button>
              </div>
            </form>
            
            {pendingActions.length > 0 && (
              <div className="mt-4 pt-4 border-t border-zinc-800">
                <ApprovalCenter
                  pending={pendingActions}
                  setPending={setPendingActions}
                />
              </div>
            )}
          </div>
        </div>

        {/* Right Column: AI Task List & Scheduler */}
        <div className="w-full lg:w-1/2 flex flex-col h-[85vh]">
          <div className="bg-zinc-900 border border-zinc-800 rounded-3xl p-6 shadow-xl flex flex-col h-full">
            <div className="flex items-center justify-between mb-6">
              <h2 className="text-xl font-semibold flex items-center gap-2">
                <span className="text-emerald-400">✧</span> AI Task List
              </h2>
              <div className="flex items-center gap-2">
                <button 
                  onClick={handleOptimizeSchedule}
                  disabled={isOptimizing || tasks.filter(t => !t.completed).length === 0}
                  className="text-xs px-3 py-1.5 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 transition-colors rounded-lg flex items-center gap-2"
                >
                  {isOptimizing ? (
                    <><div className="w-3 h-3 border-2 border-white/30 border-t-white rounded-full animate-spin" /> Optimizing...</>
                  ) : (
                    <>Optimize Schedule</>
                  )}
                </button>
              </div>
            </div>

            {overdueTasks.length > 0 && (
              <div className="mb-4 bg-red-500/10 border border-red-500/20 rounded-xl p-3 flex flex-col sm:flex-row gap-3 items-start sm:items-center justify-between">
                <div>
                  <p className="text-sm font-semibold text-red-400 flex items-center gap-1.5">
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
                    {overdueTasks.length} task{overdueTasks.length > 1 ? 's' : ''} missed the scheduled block.
                  </p>
                  <p className="text-xs text-red-400/70 mt-1">Don't stress. We can Auto-Heal your timeline.</p>
                </div>
                <button 
                  onClick={handleAutoHeal}
                  disabled={isHealing}
                  className="shrink-0 text-xs px-3 py-1.5 bg-red-500/20 text-red-300 hover:bg-red-500/30 disabled:opacity-50 transition-colors rounded-lg flex items-center gap-2 font-medium border border-red-500/30"
                >
                  {isHealing ? (
                    <><div className="w-3 h-3 border-2 border-red-300/30 border-t-red-300 rounded-full animate-spin" /> Healing...</>
                  ) : (
                    <>Auto-Heal Schedule</>
                  )}
                </button>
              </div>
            )}

            {healMessage && (
              <div className="mb-4 bg-sky-500/10 border border-sky-500/20 rounded-xl p-3">
                <p className="text-sm font-semibold text-sky-400 flex items-center gap-1.5">
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4.318 6.318a4.5 4.5 0 000 6.364L12 20.364l7.682-7.682a4.5 4.5 0 00-6.364-6.364L12 7.636l-1.318-1.318a4.5 4.5 0 00-6.364 0z" /></svg>
                  Timeline Healed
                </p>
                <p className="text-xs text-sky-500/80 mt-1">{healMessage}</p>
              </div>
            )}

            {scheduleConfidence !== null && !healMessage && (
              <div className="mb-4 bg-emerald-500/10 border border-emerald-500/20 rounded-xl p-4">
                <p className="text-sm font-semibold text-emerald-400 flex items-center gap-1.5 mb-2">
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
                  {scheduleConfidence}
                </p>
                <div className="text-xs text-emerald-500/80 mb-1 font-medium">Why I scheduled this:</div>
                <ul className="text-xs text-emerald-500/70 space-y-1 pl-4 list-disc marker:text-emerald-500/40">
                  {scheduleReasons?.map((reason, i) => (
                    <li key={i}>{reason}</li>
                  ))}
                </ul>
              </div>
            )}
            
            <TaskList tasks={tasks} setTasks={setTasks} loading={loadingTasks} />
          </div>
        </div>

      </div>
    </div>
  );
}
