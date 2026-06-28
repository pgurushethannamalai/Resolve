export interface DriveFile {
  id: string;
  name: string;
  mimeType: string;
}

export async function searchDrive(token: string, query: string): Promise<DriveFile[]> {
  const q = encodeURIComponent(`name contains '${query}' and trashed = false`);
  const response = await fetch(`https://www.googleapis.com/drive/v3/files?q=${q}&fields=files(id,name,mimeType)`, {
    headers: {
      Authorization: `Bearer ${token}`,
    },
  });

  if (!response.ok) {
    throw new Error(`Failed to search Drive: ${response.statusText}`);
  }

  const data = await response.json();
  return data.files || [];
}

export async function readDriveFile(token: string, fileId: string, mimeType: string): Promise<string> {
  let url = `https://www.googleapis.com/drive/v3/files/${fileId}?alt=media`;
  
  // Google Docs cannot be downloaded directly via alt=media, they must be exported
  if (mimeType.includes("application/vnd.google-apps.")) {
    if (mimeType === "application/vnd.google-apps.document") {
      url = `https://www.googleapis.com/drive/v3/files/${fileId}/export?mimeType=text/plain`;
    } else {
      return "[Cannot read this Google Workspace file format directly]";
    }
  }

  const response = await fetch(url, {
    headers: {
      Authorization: `Bearer ${token}`,
    },
  });

  if (!response.ok) {
    throw new Error(`Failed to read Drive file: ${response.statusText}`);
  }

  return await response.text();
}

export async function saveToDrive(token: string, name: string, content: string, asGoogleDoc: boolean = true): Promise<string> {
  const metadata = {
    name: name,
    mimeType: asGoogleDoc ? "application/vnd.google-apps.document" : "text/plain"
  };

  const boundary = "-------314159265358979323846";
  const delimiter = "\r\n--" + boundary + "\r\n";
  const close_delim = "\r\n--" + boundary + "--";

  const multipartRequestBody =
    delimiter +
    "Content-Type: application/json\r\n\r\n" +
    JSON.stringify(metadata) +
    delimiter +
    "Content-Type: text/plain\r\n\r\n" +
    content +
    close_delim;

  const response = await fetch("https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": `multipart/related; boundary="${boundary}"`,
    },
    body: multipartRequestBody,
  });

  if (!response.ok) {
    const err = await response.text();
    throw new Error(`Failed to save to Drive: ${response.statusText} - ${err}`);
  }

  const data = await response.json();
  return data.id;
}
