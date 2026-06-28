"use server";

export async function sendEmail(
  to: string,
  subject: string,
  body: string,
  accessToken: string,
  attachment?: { name: string; mimeType: string; base64Data: string }
) {
  let rawMessage: string;

  if (attachment) {
    // Build a multipart/mixed email with attachment
    const boundary = "resolve_boundary_" + Date.now();
    rawMessage = [
      `To: ${to}`,
      `Subject: ${subject}`,
      `MIME-Version: 1.0`,
      `Content-Type: multipart/mixed; boundary="${boundary}"`,
      ``,
      `--${boundary}`,
      `Content-Type: text/plain; charset="UTF-8"`,
      ``,
      body,
      ``,
      `--${boundary}`,
      `Content-Type: ${attachment.mimeType}`,
      `Content-Transfer-Encoding: base64`,
      `Content-Disposition: attachment; filename="${attachment.name}"`,
      ``,
      attachment.base64Data,
      `--${boundary}--`,
    ].join("\r\n");
  } else {
    // Plain email (no attachment)
    rawMessage = [
      `To: ${to}`,
      `Subject: ${subject}`,
      `Content-Type: text/plain; charset=utf-8`,
      ``,
      body,
    ].join("\r\n");
  }

  // Gmail needs Base64URL-encoded payload
  const encodedMessage = Buffer.from(rawMessage)
    .toString("base64")
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");

  const response = await fetch(
    "https://gmail.googleapis.com/gmail/v1/users/me/messages/send",
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ raw: encodedMessage }),
    }
  );

  if (!response.ok) {
    const err = await response.text();
    console.error("Gmail send error:", err);
    throw new Error("Failed to send email");
  }

  return await response.json();
}
