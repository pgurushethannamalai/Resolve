// Sarvam AI API client for text-to-speech and speech-to-text

const getApiKey = () => {
  // Cycle through the 3 API keys to avoid rate limits
  const keys = [
    process.env.NEXT_PUBLIC_SARVAM_API_KEY,
    process.env.NEXT_PUBLIC_SARVAM_API_KEY_2,
    process.env.NEXT_PUBLIC_SARVAM_API_KEY_3
  ].filter(Boolean) as string[];
  
  if (keys.length === 0) throw new Error("No Sarvam API key found");
  // Simple random choice for load balancing
  return keys[Math.floor(Math.random() * keys.length)];
};

export async function synthesizeSpeech(text: string, languageCode: string = "en-IN") {
  try {
    const response = await fetch("https://api.sarvam.ai/text-to-speech", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "api-subscription-key": getApiKey(),
      },
      body: JSON.stringify({
        inputs: [text],
        target_language_code: languageCode,
        speaker: "meera",
        pitch: 0,
        pace: 1.0,
        loudness: 1.5,
        speech_sample_rate: 8000,
        enable_preprocessing: true,
        model: "bulbul:v1"
      }),
    });

    if (!response.ok) {
      console.error("Sarvam TTS error:", await response.text());
      return null;
    }

    const data = await response.json();
    return data.audios[0]; // base64 string
  } catch (error) {
    console.error("Failed to synthesize speech:", error);
    return null;
  }
}

export async function transcribeAudio(audioBlob: Blob): Promise<string> {
  const formData = new FormData();
  formData.append("file", audioBlob, "audio.wav");
  formData.append("model", "saaras:v1");

  try {
    const response = await fetch("https://api.sarvam.ai/speech-to-text", {
      method: "POST",
      headers: {
        "api-subscription-key": getApiKey(),
      },
      body: formData,
    });

    if (!response.ok) {
      console.error("Sarvam STT error:", await response.text());
      return "";
    }

    const data = await response.json();
    return data.transcript || "";
  } catch (error) {
    console.error("Failed to transcribe audio:", error);
    return "";
  }
}
