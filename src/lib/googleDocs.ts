/**
 * Create a new Google Document and populate it with initial text.
 * 
 * @param token The user's Google OAuth access token.
 * @param title The title for the new Google Document.
 * @param text The initial content to insert into the document.
 * @returns The URL of the newly created Google Document.
 */
export async function createDraftDoc(token: string, title: string, text: string): Promise<string> {
  if (!token) {
    throw new Error("No Google OAuth token provided.");
  }

  // 1. Create a blank document
  const createRes = await fetch("https://docs.googleapis.com/v1/documents", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      title: title,
    }),
  });

  if (!createRes.ok) {
    const errorText = await createRes.text();
    throw new Error(`Failed to create Google Doc: ${errorText}`);
  }

  const doc = await createRes.json();
  const documentId = doc.documentId;

  // 2. Insert the draft text into the document
  // The Docs API inserts text at an index. Index 1 is the beginning of the document body.
  const batchUpdateRes = await fetch(`https://docs.googleapis.com/v1/documents/${documentId}:batchUpdate`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      requests: [
        {
          insertText: {
            location: {
              index: 1,
            },
            text: text,
          },
        },
      ],
    }),
  });

  if (!batchUpdateRes.ok) {
    console.error("Failed to insert text into the newly created document. Returning document anyway.");
    // We can still return the document URL even if inserting text failed, but it will be blank.
  }

  return `https://docs.google.com/document/d/${documentId}/edit`;
}
