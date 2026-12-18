import { Router, raw, Request, Response, NextFunction } from 'express';
import { randomUUID } from 'crypto';
import { supabase } from '../db';
import { requireAuth, requireAdmin } from '../middleware/auth';

// Sample input files an admin attaches to a challenge. The files live in a private storage
// bucket, the challenge row lists them in sample_files, and people get short-lived links.
// Mounted at /challenges/:id/samples.
const router = Router({ mergeParams: true });

export const SAMPLE_BUCKET = 'challenge-samples';
const MAX_BYTES = 10 * 1024 * 1024;
const MAX_FILES = 10;
const MAX_NAME = 200;
const LINK_SECONDS = 60 * 60;

// The stored content type comes from the extension, never from what the browser claims
const TYPES: Record<string, string> = {
  png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', gif: 'image/gif', webp: 'image/webp',
  pdf: 'application/pdf', txt: 'text/plain', csv: 'text/csv', md: 'text/markdown', json: 'application/json',
  doc: 'application/msword',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  xls: 'application/vnd.ms-excel',
  xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  ppt: 'application/vnd.ms-powerpoint',
  pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
};

interface SampleFile { id: string; name: string; type: string; size: number; path: string }

async function loadChallenge(id: string) {
  const { data, error } = await supabase.from('challenges').select('id, status, sample_files').eq('id', id).maybeSingle();
  if (error) throw error;
  return data as { id: string; status: string; sample_files: SampleFile[] | null } | null;
}

async function saveList(id: string, files: SampleFile[]) {
  const { error } = await supabase.from('challenges').update({ sample_files: files }).eq('id', id);
  return error;
}

/** Removes stored files, for example when their challenge is deleted. Failures are only logged. */
export async function removeSampleFiles(paths: string[]) {
  if (!paths.length) return;
  const { error } = await supabase.storage.from(SAMPLE_BUCKET).remove(paths);
  if (error) console.error('[samples.remove]', error);
}

// Everyone who can see the challenge: the list with a link for each file
router.get('/', requireAuth, async (req: Request, res: Response) => {
  const challenge = await loadChallenge(String(req.params.id));
  if (!challenge || (challenge.status === 'draft' && req.user!.role !== 'admin')) { res.status(404).json({ error: 'Challenge not found' }); return; }

  const files = challenge.sample_files ?? [];
  if (!files.length) { res.json([]); return; }

  const { data, error } = await supabase.storage.from(SAMPLE_BUCKET).createSignedUrls(files.map(f => f.path), LINK_SECONDS);
  if (error) { console.error('[samples.GET]', error); res.status(500).json({ error: 'Could not load the sample files' }); return; }
  const links = new Map((data ?? []).map(d => [d.path, d.signedUrl]));
  res.json(files.map(f => ({ ...f, url: links.get(f.path) ?? null })));
});

// Admin: add one file. The body is the file itself; its name comes in X-File-Name.
router.post('/', requireAuth, requireAdmin, raw({ type: 'application/octet-stream', limit: MAX_BYTES }), async (req: Request, res: Response) => {
  let name = '';
  try { name = decodeURIComponent(req.get('x-file-name') ?? '').trim().slice(0, MAX_NAME); } catch { /* a malformed name is treated as missing */ }
  const ext = name.includes('.') ? name.split('.').pop()!.toLowerCase() : '';
  const type = TYPES[ext];
  if (!name || !type) {
    res.status(400).json({ error: 'Upload an image (PNG, JPG, GIF or WebP) or a document (PDF, Word, Excel, PowerPoint, CSV, text or JSON)' });
    return;
  }
  const body = req.body as unknown;
  if (!Buffer.isBuffer(body) || body.length === 0) { res.status(400).json({ error: 'The file is empty' }); return; }

  const challenge = await loadChallenge(String(req.params.id));
  if (!challenge) { res.status(404).json({ error: 'Challenge not found' }); return; }
  const files = challenge.sample_files ?? [];
  if (files.length >= MAX_FILES) { res.status(400).json({ error: `A challenge can have up to ${MAX_FILES} sample files` }); return; }

  const id = randomUUID();
  const path = `${challenge.id}/${id}.${ext}`; // nothing from the person's file name goes into the path
  const { error: uploadErr } = await supabase.storage.from(SAMPLE_BUCKET).upload(path, body, { contentType: type, upsert: false });
  if (uploadErr) { console.error('[samples.POST upload]', uploadErr); res.status(500).json({ error: 'Could not upload the file' }); return; }

  const next = [...files, { id, name, type, size: body.length, path }];
  const saveErr = await saveList(challenge.id, next);
  if (saveErr) {
    console.error('[samples.POST save]', saveErr);
    await removeSampleFiles([path]);
    res.status(500).json({ error: 'Could not upload the file' });
    return;
  }
  res.status(201).json(next);
});

// Admin: remove one file
router.delete('/:fileId', requireAuth, requireAdmin, async (req: Request, res: Response) => {
  const challenge = await loadChallenge(String(req.params.id));
  if (!challenge) { res.status(404).json({ error: 'Challenge not found' }); return; }
  const files = challenge.sample_files ?? [];
  const file = files.find(f => f.id === req.params.fileId);
  if (!file) { res.status(404).json({ error: 'File not found' }); return; }

  const next = files.filter(f => f.id !== file.id);
  const saveErr = await saveList(challenge.id, next);
  if (saveErr) { console.error('[samples.DELETE]', saveErr); res.status(500).json({ error: 'Could not remove the file' }); return; }
  await removeSampleFiles([file.path]);
  res.json(next);
});

// The body parser rejects files over the limit before the route runs
router.use((err: { type?: string }, _req: Request, res: Response, next: NextFunction) => {
  if (err?.type === 'entity.too.large') { res.status(413).json({ error: `Files can be up to ${MAX_BYTES / 1024 / 1024} MB` }); return; }
  next(err);
});

export default router;
