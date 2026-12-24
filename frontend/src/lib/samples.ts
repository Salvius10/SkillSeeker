// Sample input files on a challenge. The API checks the same rules (backend/src/routes/samples.ts).

export const SAMPLE_ACCEPT = '.png,.jpg,.jpeg,.gif,.webp,.pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.csv,.txt,.md,.json';
/** Characters of pasted sample text; the same limit as backend/src/routes/challenges.ts. */
export const MAX_SAMPLE_TEXT = 20000;
export const MAX_SAMPLE_FILES = 10;
const MAX_MB = 10;

const EXTENSIONS = new Set(SAMPLE_ACCEPT.split(',').map(e => e.slice(1)));

export const isImage = (name: string) => /\.(png|jpe?g|gif|webp)$/i.test(name);

export const fileSize = (bytes: number) =>
  bytes < 1024 * 1024 ? `${Math.max(1, Math.round(bytes / 1024))} KB` : `${(bytes / 1024 / 1024).toFixed(1)} MB`;

/** Why a file can't be attached, or null if it can. */
export function fileProblem(file: File): string | null {
  const ext = file.name.includes('.') ? file.name.split('.').pop()!.toLowerCase() : '';
  if (!EXTENSIONS.has(ext)) return `${file.name} isn’t an image or a document this can take.`;
  if (file.size === 0) return `${file.name} is empty.`;
  if (file.size > MAX_MB * 1024 * 1024) return `${file.name} is over ${MAX_MB} MB.`;
  return null;
}
