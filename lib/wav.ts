/**
 * Minimal 16-bit PCM WAV helpers for voice input.
 *
 * The transcription model rejects some browser recording containers
 * (verified: Chrome's `audio/webm;codecs=opus` gets "Format not recognised"
 * from MAI-Transcribe, while WAV and AAC/mp4 pass). So the client decodes
 * whatever MediaRecorder produced and re-encodes it as mono 16kHz WAV —
 * the one format every browser can decode and the model always accepts.
 * The server uses the parser to enforce the model's 59-second audio cap
 * with a specific message instead of a generic failure.
 */

/** Encode (the first channel of) an AudioBuffer as a mono PCM16 WAV blob. */
export function encodeWavPcm16(buffer: AudioBuffer): Blob {
  const samples = Math.floor(buffer.length / Math.max(1, buffer.numberOfChannels));
  const data = buffer.getChannelData(0);
  const bytesPerSample = 2;
  const dataLength = samples * bytesPerSample;
  const out = new ArrayBuffer(44 + dataLength);
  const view = new DataView(out);

  const writeAscii = (offset: number, text: string) => {
    for (let i = 0; i < text.length; i++) view.setUint8(offset + i, text.charCodeAt(i));
  };

  writeAscii(0, "RIFF");
  view.setUint32(4, 36 + dataLength, true);
  writeAscii(8, "WAVE");
  writeAscii(12, "fmt ");
  view.setUint32(16, 16, true); // PCM fmt chunk size
  view.setUint16(20, 1, true); // PCM
  view.setUint16(22, 1, true); // mono
  view.setUint32(24, buffer.sampleRate, true);
  view.setUint32(28, buffer.sampleRate * bytesPerSample, true); // byte rate
  view.setUint16(32, bytesPerSample, true); // block align
  view.setUint16(34, 16, true); // bits per sample
  writeAscii(36, "data");
  view.setUint32(40, dataLength, true);

  let offset = 44;
  for (let i = 0; i < samples; i++) {
    const sample = Math.max(-1, Math.min(1, data[i] ?? 0));
    view.setInt16(offset, sample < 0 ? sample * 0x8000 : sample * 0x7fff, true);
    offset += bytesPerSample;
  }

  return new Blob([out], { type: "audio/wav" });
}

/**
 * Duration in seconds of a WAV file's data chunk, or null when the bytes
 * aren't a parseable WAV. Walks the RIFF chunks properly (the data chunk
 * isn't always at a fixed offset in files from other encoders).
 */
export function wavDurationSeconds(bytes: Uint8Array): number | null {
  if (bytes.length < 44) return null;
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const ascii = (offset: number) =>
    String.fromCharCode(...bytes.subarray(offset, offset + 4));

  if (ascii(0) !== "RIFF" || ascii(8) !== "WAVE") return null;

  let byteRate: number | null = null;
  let dataLength: number | null = null;

  let offset = 12;
  while (offset + 8 <= bytes.length) {
    const id = ascii(offset);
    const size = view.getUint32(offset + 4, true);
    if (id === "fmt " && size >= 12 && offset + 20 <= bytes.length) {
      // fmt layout after id+size: format(2) channels(2) sampleRate(4) byteRate(4)
      byteRate = view.getUint32(offset + 8 + 8, true);
    } else if (id === "data") {
      dataLength = size;
      break;
    }
    offset += 8 + size + (size % 2);
  }

  if (!byteRate || byteRate === 0 || dataLength === null) return null;
  return dataLength / byteRate;
}
