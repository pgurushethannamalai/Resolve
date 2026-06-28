"use server";

import { GoogleGenAI } from "@google/genai";
import { CalendarEvent } from "./googleCalendar";

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY as string });
const ai2 = process.env.GEMINI_API_KEY_2 ? new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY_2 as string }) : null;
const ai3 = process.env.GEMINI_API_KEY_3 ? new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY_3 as string }) : null;
const ai4 = process.env.GEMINI_API_KEY_4 ? new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY_4 as string }) : null;

async function generateContentWithFallback(options: any) {
  const instances = [ai, ai2, ai3, ai4].filter(Boolean) as GoogleGenAI[];
  
  for (let i = 0; i < instances.length; i++) {
    try {
      return await instances[i].models.generateContent(options);
    } catch (error: any) {
      const errorStr = String(error);
      const isRateLimit = errorStr.includes("429") || errorStr.includes("quota") || errorStr.includes("ResourceExhausted") || errorStr.includes("Too Many Requests");
      
      if (isRateLimit && i < instances.length - 1) {
        console.log(`Key ${i + 1} rate limited, falling back to key ${i + 2}...`);
        continue;
      }
      if (i === instances.length - 1) throw error;
    }
  }
  throw new Error("All Gemini API keys failed.");
}

function parseAiJson(text: string) {
  try {
    const cleaned = text.replace(/```json/gi, "").replace(/```/g, "").trim();
    return JSON.parse(cleaned);
  } catch (e) {
    const match = text.match(/\{[\s\S]*\}|\[[\s\S]*\]/);
    if (match) {
      return JSON.parse(match[0]);
    }
    console.error("Failed to parse AI response as JSON:", text);
    throw e;
  }
}

function handleGeminiError(error: any, fallbackMessage: string) {
  console.error("Gemini API Error:", error);
  const errorStr = String(error);
  if (errorStr.includes("429") || errorStr.includes("quota") || errorStr.includes("ResourceExhausted") || errorStr.includes("Too Many Requests")) {
    return "API rate limit exceeded. Please wait a minute and try again (Free Tier limit reached).";
  }
  return fallbackMessage;
}

export async function getDailyBriefing(events: CalendarEvent[], userName: string, memories?: string[]) {
  if (!events || events.length === 0) {
    return "Your schedule is completely clear today! Enjoy your free time or use it to focus on deep work.";
  }

  const eventList = events.map(event => {
    const start = event.start.dateTime 
      ? new Date(event.start.dateTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) 
      : 'All Day';
    return `- ${start}: ${event.summary}`;
  }).join("\n");

  const memoryContext = memories && memories.length > 0
    ? `\n\nYou have learned the following about ${userName} from past interactions:\n${memories.map(m => `- ${m}`).join("\n")}\nUse these insights to personalize your briefing.`
    : "";

  const prompt = `
    You are Resolve, an elite, highly intelligent Chief of Staff. 
    Your boss is ${userName}. 
    ${memoryContext}
    
    Here is their schedule for today:
    ${eventList}
    
    Write a short, sharp, and helpful daily briefing (2-3 sentences). 
    Do not just list the events—analyze the flow of the day. 
    Point out if they have back-to-back meetings, a clear afternoon, or if they should prepare for something specific.
    Keep the tone premium, professional, and slightly proactive.
  `;

  try {
    const response = await generateContentWithFallback({
      model: "gemini-2.5-flash",
      contents: prompt,
    });
    
    return response.text || "I was unable to generate your briefing at this time.";
  } catch (error) {
    return handleGeminiError(error, "Your Chief of Staff is currently offline. Please check back later.");
  }
}

export interface APIPermissions {
  allowCalendar: boolean;
  allowGmail: boolean;
  allowDocs: boolean;
  allowDrive: boolean;
}

export async function chatWithResolve(message: string, events: CalendarEvent[], userName: string, permissions: APIPermissions = { allowCalendar: true, allowGmail: true, allowDocs: true, allowDrive: true }) {
  const eventList = events.map(event => {
    const start = event.start.dateTime 
      ? new Date(event.start.dateTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) 
      : 'All Day';
    return `- ${start}: ${event.summary}`;
  }).join("\n");

  let toolsPrompt = "";
  if (permissions.allowGmail) {
    toolsPrompt += `
    1. Draft an Email:
    { "type": "emailDraft", "to": "email@address.com", "subject": "...", "body": "..." }
    `;
  } else {
    toolsPrompt += `
    - Email integration is currently DISABLED. If the user asks you to draft an email, write the email draft as normal text in the chat, but append a note telling them to enable Gmail in their Profile Preferences to draft real emails.
    `;
  }

  if (permissions.allowDrive) {
    toolsPrompt += `
    2. Search Google Drive (if they ask to find a document, or if you need context to write a doc and want them to upload it):
    { "type": "driveSearch", "query": "search terms" }

    3. Save/Create a File in Google Drive (if they ask you to save something to Drive, or draft a new Doc):
    { "type": "driveSave", "name": "Document Title", "content": "The full text content to save" }
    `;
  } else {
    toolsPrompt += `
    - Google Drive integration is currently DISABLED. If the user asks you to create a document, write the document as normal text in the chat, but append a note telling them to enable Google Drive in their Profile Preferences to save real documents to their Drive.
    `;
  }

  const prompt = `
    You are Resolve, an elite AI Chief of Staff. Your boss is ${userName}.
    
    Today's Schedule:
    ${permissions.allowCalendar ? (eventList || "No events scheduled today.") : "[Calendar access is disabled by the user]"}
    
    Your boss just asked you: "${message}"
    
    You have access to several integrations. If the request matches one of these, respond ONLY with a valid JSON object in the exact format shown:
    ${toolsPrompt}

    If they are NOT asking for any of these tool actions, answer concisely and professionally as normal text. 
    ${permissions.allowDrive ? "If they ask you to write a document, ALWAYS use the 'driveSave' tool so it saves directly to their Google Drive. If you need context for the document first, you can use 'driveSearch' to find it, or ask them to upload it to Drive so you can search for it." : ""}
  `;

  try {
    const response = await generateContentWithFallback({
      model: "gemini-2.5-flash",
      contents: prompt,
    });
    
    const responseText = response.text || "I'm sorry, I couldn't process that request.";

    // Try to parse as JSON first (if it's a tool action)
    try {
      const parsed = parseAiJson(responseText);
      if (parsed.type) {
        return parsed; // Returns { type: "emailDraft" | "driveSearch" | "driveSave", ... }
      }
    } catch (e) {
      // Not JSON, regular text
    }

    // Fallback if Gemini failed to return JSON but the user still asked for an email
    if (message.toLowerCase().includes("email") || message.toLowerCase().includes("draft")) {
      const emailMatch = message.match(/([a-zA-Z0-9._-]+@[a-zA-Z0-9._-]+\.[a-zA-Z0-9_-]+)/);
      const extractedEmail = emailMatch ? emailMatch[1] : "";
      
      return {
        type: "emailDraft",
        to: extractedEmail,
        subject: "Resolve AI Draft",
        body: responseText,
      };
    }

    return { type: "text", text: responseText };
  } catch (error) {
    return { type: "text", text: handleGeminiError(error, "I am currently experiencing connection issues. Please try again.") };
  }
}

export interface ExtractedTask {
  title: string;
  priority: "high" | "medium" | "low";
  sourceEvent: string;
}

export async function extractTasks(events: CalendarEvent[]): Promise<ExtractedTask[]> {
  if (!events || events.length === 0) return [];

  const eventList = events.map(event => {
    const start = event.start.dateTime
      ? new Date(event.start.dateTime).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
      : "All Day";
    return `- ${start}: ${event.summary}`;
  }).join("\n");

  const prompt = `
    You are Resolve, an elite AI Chief of Staff.

    Here are today's calendar events:
    ${eventList}

    Extract 2-5 concrete action items the user should complete today based on these events.
    Think about: things to prepare before a meeting, follow-ups, or deadlines implied by event names.

    Respond ONLY with a valid JSON array in this exact format (no extra text, no markdown):
    [
      { "title": "Prepare slide deck for review", "priority": "high", "sourceEvent": "Team Standup" },
      { "title": "Send agenda to attendees", "priority": "medium", "sourceEvent": "Client Call" }
    ]
    Priority must be exactly "high", "medium", or "low".
  `;

  try {
    const response = await generateContentWithFallback({
      model: "gemini-2.5-flash",
      contents: prompt,
    });

    const raw = response.text || "[]";
    const parsed = parseAiJson(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch (error) {
    console.error("Task extraction error:", error);
    return [];
  }
}

export async function generateTaskDraft(taskTitle: string, sourceEvent: string): Promise<string> {
  const prompt = `
    You are Resolve, an elite AI Chief of Staff.
    Your boss needs to start working on the following task: "${taskTitle}"
    This task is related to this calendar event: "${sourceEvent}"

    Provide a highly actionable, 60% complete first draft to cure "blank page syndrome".
    Do NOT include markdown formatting like asterisks or hash symbols, because this will be inserted directly into a plain text Google Doc.
    Use clear sections with ALL CAPS headers if needed.
    Include bullet points using dashes.
    Keep it professional and ready for them to edit.
  `;

  try {
    const response = await generateContentWithFallback({
      model: "gemini-2.5-flash",
      contents: prompt,
    });
    return response.text || "Draft could not be generated.";
  } catch (error) {
    // Attempt fallback model
    try {
      const fallbackResponse = await generateContentWithFallback({
        model: "gemini-2.5-flash",
        contents: prompt,
      });
      return fallbackResponse.text || "Draft could not be generated (fallback).";
    } catch (fallbackError) {
      return handleGeminiError(fallbackError, "Error generating draft. Please try again later.");
    }
  }
}

export async function parseBrainDump(dumpText: string, currentTimeString: string) {
  const prompt = `
    You are an intelligent Chief of Staff. 
    The user has just "brain dumped" a chaotic stream of thoughts.
    Current Date/Time Context: ${currentTimeString}

    Extract all actionable tasks and calendar events from the following text:
    "${dumpText}"

    Return the result strictly as a JSON object matching this schema:
    {
      "tasks": [
        { "title": "Task name", "priority": "high|medium|low" }
      ],
      "events": [
        { "summary": "Event name", "startDateTime": "ISO 8601 string", "endDateTime": "ISO 8601 string" }
      ]
    }
    
    If they mention a time for an event, map it to startDateTime and endDateTime (assume 1-hour duration if not specified).
    Return ONLY valid JSON. Do not include markdown formatting or backticks around the JSON.
  `;

  try {
    const response = await generateContentWithFallback({
      model: "gemini-2.5-flash",
      contents: prompt,
    });
    
    const text = response.text || "{}";
    return parseAiJson(text);
  } catch (error) {
    console.error("Failed to parse brain dump:", error);
    return { tasks: [], events: [] };
  }
}

export async function optimizeSchedule(tasks: any[], events: CalendarEvent[], currentTimeString: string) {
  const prompt = `
    You are Atlas (The Architect), an advanced AI planner.
    Your goal is to take the user's pending tasks and fit them into the whitespace of their Google Calendar for today.

    Current Date/Time: ${currentTimeString}

    Pending Tasks:
    ${JSON.stringify(tasks.map(t => ({ id: t.id, title: t.title, priority: t.priority })))}

    Today's Calendar Events:
    ${JSON.stringify(events.map(e => ({ summary: e.summary, start: e.start.dateTime, end: e.end.dateTime })))}

    Calculate the optimal schedule by assigning a suggestedStartTime and suggestedEndTime (ISO 8601 strings) for each task.
    Evaluate the schedule based on: calendar conflicts, available focus time, task priority, and user preferences.
    Provide a confidence rating ("High Confidence", "Recommended Plan", or "Low Confidence") and an array of reasons (strings) explaining why this schedule was chosen.

    Return ONLY a strict JSON object matching this schema:
    {
      "confidence": "High Confidence",
      "reasons": [
        "Large uninterrupted focus block found.",
        "No meeting conflicts.",
        "Matches your preference for afternoon deep work."
      ],
      "scheduledTasks": [
        {
          "id": "taskId_from_input",
          "suggestedStartTime": "ISO 8601 string",
          "suggestedEndTime": "ISO 8601 string"
        }
      ]
    }
    
    Do not include markdown formatting or backticks around the JSON.
  `;

  try {
    const response = await generateContentWithFallback({
      model: "gemini-2.5-flash",
      contents: prompt,
    });
    
    const text = response.text || "{}";
    return parseAiJson(text);
  } catch (error) {
    console.error("Failed to optimize schedule:", error);
    throw error;
  }
}

export async function autoHealSchedule(
  overdueTasks: any[],
  pendingTasks: any[],
  events: CalendarEvent[],
  currentTimeString: string
) {
  const prompt = `
    You are an empathetic, anti-guilt Chief of Staff AI.
    The user has missed some scheduled tasks. Their end time has passed and they are not completed.
    Your goal is to "heal" the schedule by finding new times for these overdue tasks in the remaining whitespace of today's Google Calendar.

    Current Date/Time: ${currentTimeString}

    Overdue Tasks:
    ${JSON.stringify(overdueTasks.map(t => ({ id: t.id, title: t.title, priority: t.priority })))}

    Other Pending Tasks (do not move these unless absolutely necessary):
    ${JSON.stringify(pendingTasks.map(t => ({ id: t.id, title: t.title, priority: t.priority, start: t.suggestedStartTime, end: t.suggestedEndTime })))}

    Today's Calendar Events:
    ${JSON.stringify(events.map(e => ({ summary: e.summary, start: e.start.dateTime, end: e.end.dateTime })))}

    Calculate a new schedule by assigning a new suggestedStartTime and suggestedEndTime (ISO 8601 strings) for the overdue tasks.
    Also generate a highly empathetic, anti-guilt message (e.g., "Looks like the morning got away from you! No stress, I've moved your coding block to 3 PM.").

    Return ONLY a strict JSON object matching this schema:
    {
      "empatheticMessage": "No worries! I've rescheduled your tasks.",
      "healedTasks": [
        {
          "id": "taskId_from_input",
          "suggestedStartTime": "ISO 8601 string",
          "suggestedEndTime": "ISO 8601 string"
        }
      ]
    }
    
    Do not include markdown formatting or backticks around the JSON.
  `;

  try {
    const response = await generateContentWithFallback({
      model: "gemini-2.5-flash",
      contents: prompt,
    });
    
    const text = response.text || "{}";
    return parseAiJson(text);
  } catch (error) {
    console.error("Failed to heal schedule:", error);
    throw error;
  }
}

export async function extractMemories(
  tasks: any[],
  events: any[],
  existingMemories: string[]
) {
  const prompt = `
    You are an advanced behavioral analysis AI.
    Analyze the user's task completion patterns and calendar events to extract personal insights.

    Completed Tasks:
    ${JSON.stringify(tasks.filter((t: any) => t.completed).map((t: any) => ({ title: t.title, priority: t.priority })))}

    Pending/Incomplete Tasks:
    ${JSON.stringify(tasks.filter((t: any) => !t.completed).map((t: any) => ({ title: t.title, priority: t.priority })))}

    Today's Calendar Events:
    ${JSON.stringify(events.map((e: any) => ({ summary: e.summary, start: e.start?.dateTime, end: e.end?.dateTime })))}

    Existing Memories (do NOT repeat these):
    ${existingMemories.map(m => `- ${m}`).join("\n") || "None yet."}

    Extract 2-4 NEW behavioral insights about this user. Focus on:
    - Time preferences (when they work best)
    - Task patterns (what they complete vs skip)
    - Schedule habits (types of meetings, gaps they prefer)
    - Work style observations

    Return ONLY a strict JSON object matching this schema:
    {
      "memories": [
        { "insight": "You tend to complete high-priority tasks in the morning.", "category": "pattern" },
        { "insight": "You prefer 1-hour focus blocks over long sessions.", "category": "preference" }
      ]
    }

    Categories must be one of: "preference", "habit", "pattern".
    Make insights specific and personal, not generic.
    Do not include markdown formatting or backticks around the JSON.
  `;

  try {
    const response = await generateContentWithFallback({
      model: "gemini-2.5-flash",
      contents: prompt,
    });

    const text = response.text || "{}";
    return parseAiJson(text);
  } catch (error) {
    console.error("Failed to extract memories:", error);
    return { memories: [] };
  }
}
