import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";

function wrapPcm16ToWav(pcmBuffer: Buffer, sampleRate = 24000, channels = 1): Buffer {
  const byteRate = sampleRate * channels * 2;
  const blockAlign = channels * 2;
  const wavHeader = Buffer.alloc(44);

  wavHeader.write("RIFF", 0);
  wavHeader.writeUInt32LE(36 + pcmBuffer.length, 4);
  wavHeader.write("WAVE", 8);
  wavHeader.write("fmt ", 12);
  wavHeader.writeUInt32LE(16, 16); // PCM chunk size
  wavHeader.writeUInt16LE(1, 20);  // PCM format
  wavHeader.writeUInt16LE(channels, 22);
  wavHeader.writeUInt32LE(sampleRate, 24);
  wavHeader.writeUInt32LE(byteRate, 28);
  wavHeader.writeUInt16LE(blockAlign, 32);
  wavHeader.writeUInt16LE(16, 34); // Bits per sample
  wavHeader.write("data", 36);
  wavHeader.writeUInt32LE(pcmBuffer.length, 40);

  return Buffer.concat([wavHeader, pcmBuffer]);
}

export async function GET() {
  return NextResponse.json({
    status: "Krishi Samvardhi Neural TTS Engine active",
    endpoint: "/api/tts",
    supportedLanguages: ["kn", "en"],
  });
}

export async function POST(req: NextRequest) {
  try {
    const { text, language, customApiKey } = await req.json();
    const cleanText = typeof text === "string" ? text.trim() : "";

    if (!cleanText) {
      return NextResponse.json({ error: "No text provided for TTS" }, { status: 400 });
    }

    const apiKey =
      customApiKey ||
      process.env.GEMINI_IMAGE_API_KEY ||
      process.env.GEMINI_API_KEY ||
      process.env.NEXT_PUBLIC_GEMINI_API_KEY;

    if (!apiKey) {
      return NextResponse.json({ error: "TTS API key not configured" }, { status: 503 });
    }

    const isKannada = language === "kn";
    const promptText = isKannada
      ? `Read the following agricultural text aloud clearly and naturally in Kannada only: ${cleanText}`
      : `Read the following agricultural text aloud clearly and naturally in English: ${cleanText}`;

    const ttsModels = [
      "gemini-3.8-flash-lite-tts",
      "gemini-3.8-flash-tts",
      "gemini-2.5-flash-preview-tts",
    ];

    for (const model of ttsModels) {
      try {
        const res = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              contents: [{ role: "user", parts: [{ text: promptText }] }],
              generationConfig: {
                responseModalities: ["AUDIO"],
                speechConfig: {
                  voiceConfig: {
                    prebuiltVoiceConfig: {
                      voiceName: isKannada ? "Kore" : "Aoede",
                    },
                  },
                },
              },
            }),
          }
        );

        if (!res.ok) {
          const errBody = await res.text();
          console.warn(`Gemini TTS (${model}) HTTP ${res.status}:`, errBody.slice(0, 200));
          continue;
        }

        const data = await res.json();
        const inlineData = data?.candidates?.[0]?.content?.parts?.[0]?.inlineData;
        const b64Audio = inlineData?.data;
        const mimeType: string = inlineData?.mimeType || "audio/wav";

        if (!b64Audio) continue;

        let audioBuffer: Buffer = Buffer.from(b64Audio, "base64");
        let outputMime = mimeType;

        if (mimeType.toLowerCase().includes("l16") || mimeType.toLowerCase().includes("pcm")) {
          const rateMatch = mimeType.match(/rate=(\d+)/i);
          const sampleRate = rateMatch ? parseInt(rateMatch[1], 10) : 24000;
          audioBuffer = wrapPcm16ToWav(audioBuffer, sampleRate, 1);
          outputMime = "audio/wav";
        }

        const arrayBuffer = audioBuffer.buffer.slice(
          audioBuffer.byteOffset,
          audioBuffer.byteOffset + audioBuffer.byteLength
        ) as ArrayBuffer;

        return new NextResponse(arrayBuffer, {
          status: 200,
          headers: {
            "Content-Type": outputMime,
            "Cache-Control": "no-store",
            "X-TTS-Model": model,
          },
        });
      } catch (err) {
        console.warn(`Gemini TTS (${model}) error:`, err);
      }
    }

    return NextResponse.json({ error: "All TTS models failed" }, { status: 502 });
  } catch (err) {
    console.error("TTS Route Error:", err);
    return NextResponse.json({ error: "Internal Server Error in TTS" }, { status: 500 });
  }
}
