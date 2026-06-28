export interface CalendarEvent {
  id: string;
  summary: string;
  start: { dateTime?: string; date?: string };
  end: { dateTime?: string; date?: string };
  htmlLink: string;
}

export async function fetchTodaysEvents(accessToken: string): Promise<CalendarEvent[]> {
  // Define the start and end of today
  const timeMin = new Date();
  timeMin.setHours(0, 0, 0, 0);

  const timeMax = new Date();
  timeMax.setHours(23, 59, 59, 999);

  // Ask Google for events between timeMin and timeMax, ordered by start time
  const response = await fetch(
    `https://www.googleapis.com/calendar/v3/calendars/primary/events?timeMin=${timeMin.toISOString()}&timeMax=${timeMax.toISOString()}&orderBy=startTime&singleEvents=true`,
    {
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    }
  );

  if (!response.ok) {
    const errorText = await response.text();
    // If token expired (401), clear it so the user gets prompted to re-auth
    if (response.status === 401) {
      if (typeof window !== "undefined") {
        sessionStorage.removeItem("googleOAuthToken");
      }
      return []; // Return empty instead of crashing
    }
    console.error("Failed to fetch calendar events:", errorText);
    throw new Error("Failed to fetch Google Calendar events");
  }

  const data = await response.json();
  return data.items || [];
}

export async function createCalendarEvent(accessToken: string, summary: string, startDateTime: string, endDateTime: string) {
  const event = {
    summary,
    start: {
      dateTime: startDateTime,
      timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
    },
    end: {
      dateTime: endDateTime,
      timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
    },
  };

  const response = await fetch("https://www.googleapis.com/calendar/v3/calendars/primary/events", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(event),
  });

  if (!response.ok) {
    console.error("Failed to create calendar event:", await response.text());
    throw new Error("Failed to create Google Calendar event");
  }

  return response.json();
}
