// Turns files the user picks, pastes or drops into attachments for a message.
import { MAX_ATTACHMENTS, MAX_IMAGE_BYTES, MAX_TEXT_FILE_CHARS } from "./payload";
import type { NewAttachment } from "./api";

export type Pending = NewAttachment & { id: string; preview?: string; size: number };

const IMAGE = /^image\/(jpeg|png|gif|webp)$/;
const TEXT_NAME = /\.(txt|md|markdown|csv|tsv|json|jsonl|ya?ml|toml|xml|html?|css|scss|less|js|jsx|mjs|cjs|ts|tsx|py|rb|go|rs|java|kt|swift|c|h|cpp|hpp|cs|php|sh|bash|zsh|ps1|sql|graphql|gql|env|ini|conf|log|diff|patch|tex|vue|svelte|dockerfile|gitignore)$/i;
// Claude reads images best at up to about 1568 pixels on the long side.
const MAX_SIDE = 1568;

const toBase64 = (bytes: Uint8Array) => {
  let binary = "";
  for (let index = 0; index < bytes.length; index += 0x8000) binary += String.fromCharCode(...bytes.subarray(index, index + 0x8000));
  return btoa(binary);
};

async function shrink(file: File): Promise<Blob> {
  if (file.type === "image/gif") return file; // Re-encoding would lose the animation.
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
  if (scale === 1 && file.size <= MAX_IMAGE_BYTES * .8) { bitmap.close(); return file; }
  const canvas = new OffscreenCanvas(Math.round(bitmap.width * scale), Math.round(bitmap.height * scale));
  canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  return canvas.convertToBlob({ type: file.type === "image/png" ? "image/png" : "image/jpeg", quality: .88 }).then(async blob => (blob.size > MAX_IMAGE_BYTES ? canvas.convertToBlob({ type: "image/jpeg", quality: .8 }) : blob));
}

async function looksLikeText(file: File) {
  if (file.type.startsWith("text/") || /json|xml|yaml|javascript|typescript|sql|csv/.test(file.type) || TEXT_NAME.test(file.name)) return true;
  const head = new Uint8Array(await file.slice(0, 4096).arrayBuffer());
  return head.length > 0 && !head.includes(0);
}

// Returns the attachments it could read and a message for each file it couldn't.
export async function readFiles(files: File[], already: number): Promise<{ added: Pending[]; problems: string[] }> {
  const added: Pending[] = [], problems: string[] = [];
  for (const file of files) {
    if (already + added.length >= MAX_ATTACHMENTS) { problems.push(`Only ${MAX_ATTACHMENTS} files fit in one message.`); break; }
    const name = file.name || (file.type.startsWith("image/") ? "Pasted image" : "Pasted text");
    try {
      if (IMAGE.test(file.type)) {
        const blob = await shrink(file);
        if (blob.size > MAX_IMAGE_BYTES) { problems.push(`${name} is still over 5 MB after resizing.`); continue; }
        added.push({ id: crypto.randomUUID(), kind: "image", name, data: toBase64(new Uint8Array(await blob.arrayBuffer())), preview: URL.createObjectURL(blob), size: blob.size });
      } else if (file.type.startsWith("image/")) problems.push(`${name} is a kind of image the providers don't read. Use JPEG, PNG, GIF or WebP.`);
      else if (await looksLikeText(file)) {
        const text = await file.text();
        if (text.length > MAX_TEXT_FILE_CHARS) { problems.push(`${name} is longer than ${MAX_TEXT_FILE_CHARS.toLocaleString()} characters.`); continue; }
        added.push({ id: crypto.randomUUID(), kind: "text", name, data: text, size: file.size });
      } else problems.push(`${name} isn't an image or a text file, so it can't be sent. PDFs and Office files aren't supported yet.`);
    } catch {
      problems.push(`${name} couldn't be read.`);
    }
  }
  return { added, problems };
}
