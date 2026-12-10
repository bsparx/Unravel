import { getUser } from "@/lib/auth";
import { wavDurationSeconds } from "@/lib/wav";

// Transcription is one upstream round trip; give it room on a slow upload.
export const maxDuration = 60;

/** The only transcription model voice input uses. */
const MODEL = "microsoft/mai-transcribe-2.5";
const ENDPOINT = "https://openrouter.ai/api/v1/audio/transcriptions";

/** Generous ceiling for a spoken message (the client sends mono 16kHz WAV). */
const MAX_AUDIO_BYTES = 25 * 1024 * 1024;

/** The upstream model accepts at most 59 seconds of audio per request. */
const MAX_AUDIO_SECONDS = 59;
const TOO_LONG_MESSAGE =
  "That recording is longer than 59 seconds — voice messages can be at most 59 seconds. Record a shorter one.";

/**
 * POST /api/chat/transcribe — voice input for the chatbot sheet.
 *
 * Takes one recorded audio file (multipart `file`), transcribes it with
 * MAI-Transcribe 2.5 on OpenRouter, and returns `{ text }` for the client to
 * drop into the message box — editing and sending stay the user's job.
 *
 * The stable OpenRouter AI SDK provider (3.1.x) has no transcription model
 * factory yet, so this calls the REST endpoint directly: same server-only
 * key, same `getUser()` gate as /api/chat (401 JSON, never a redirect).
 * Verified contract: multipart `file` + `model` → `{ text, usage }`.
 */
export async function POST(req: Request) {
  const user = await getUser();
  if (!user) {
    return Response.json({ error: "Sign in to use voice input." }, { status: 401 });
  }

  const apiKey = process.env.OPENROUTER_API_KEY?.trim();
  if (!apiKey) {
    console.error("Transcribe requested but OPENROUTER_API_KEY is not set.");
    return Response.json(
      { error: "Voice input is not configured yet." },
      { status: 503 },
    );
  }

  let file: File | null = null;
  try {
    const form = await req.formData();
    const entry = form.get("file");
    if (entry instanceof File) file = entry;
  } catch {
    return Response.json({ error: "Expected an audio file upload." }, { status: 400 });
  }

  if (!file || file.size === 0) {
    return Response.json({ error: "No audio was received." }, { status: 400 });
  }
  if (file.size > MAX_AUDIO_BYTES) {
    return Response.json({ error: "That recording is too long." }, { status: 413 });
  }
  if (file.type && !file.type.startsWith("audio")) {
    return Response.json({ error: "That file is not audio." }, { status: 400 });
  }

  // The client always sends WAV, whose header tells us the exact duration —
  // enforce the 59-second cap here with a clear message, not an upstream 400.
  const bytes = new Uint8Array(await file.arrayBuffer());
  const isWav =
    file.type.includes("wav") || file.type.includes("wave") || file.name.endsWith(".wav");
  if (isWav) {
    const duration = wavDurationSeconds(bytes);
    if (duration !== null && duration > MAX_AUDIO_SECONDS) {
      return Response.json({ error: TOO_LONG_MESSAGE }, { status: 413 });
    }
  }

  const upstream = new FormData();
  upstream.append(
    "file",
    new File([bytes], file.name || "recording.webm", {
      type: file.type || "audio/webm",
    }),
  );
  upstream.append("model", MODEL);

  let res: Response;
  try {
    res = await fetch(ENDPOINT, {
      method: "POST",
      headers: { Authorization: `Bearer ${apiKey}` },
      body: upstream,
      signal: AbortSignal.any([req.signal, AbortSignal.timeout(45_000)]),
    });
  } catch (error) {
    console.error("Transcription request failed:", error);
    return Response.json(
      { error: "Could not transcribe that audio. Try again." },
      { status: 502 },
    );
  }

  if (!res.ok) {
    // Log the provider's words server-side; the client gets a generic line,
    // except a duration rejection, which gets the actionable message.
    const detail = (await res.text().catch(() => "")).slice(0, 300);
    console.error(`Transcription failed (${res.status}):`, detail);
    if (/second|duration|long|59|60/i.test(detail)) {
      return Response.json({ error: TOO_LONG_MESSAGE }, { status: 413 });
    }
    return Response.json(
      { error: "Could not transcribe that audio. Try again." },
      { status: 502 },
    );
  }

  const data: unknown = await res.json().catch(() => null);
  const text =
    data && typeof data === "object" && "text" in data
      ? String((data as { text: unknown }).text ?? "").trim()
      : "";

  return Response.json({ text });
}
