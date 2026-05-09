export function base64WavToBlob(base64Audio: string): Blob {
  if (!base64Audio) {
    throw new Error('audio payload is empty');
  }

  const normalized = base64Audio.includes(',')
    ? base64Audio.slice(base64Audio.indexOf(',') + 1)
    : base64Audio;

  const binary = window.atob(normalized);
  const bytes = new Uint8Array(binary.length);

  for (let index = 0; index < binary.length; index += 1) {
    bytes[index] = binary.charCodeAt(index);
  }

  return new Blob([bytes], { type: 'audio/wav' });
}

export function getErrorMessage(error: unknown): string {
  if (error instanceof Error) {
    return error.message;
  }

  return String(error);
}
