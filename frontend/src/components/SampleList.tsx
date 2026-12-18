import { useEffect, useState } from 'react';
import { FileText, Image } from 'lucide-react';
import { getSampleFiles } from '../api/client';
import type { Challenge } from '../types';
import { fileSize, isImage } from '../lib/samples';

/** A challenge's sample inputs, as employees see them. Files open from short-lived links. */
export default function SampleList({ challenge, preview = false }: { challenge: Challenge; preview?: boolean }) {
  const files = challenge.sample_files ?? [];
  const text = challenge.sample_text?.trim();
  const [links, setLinks] = useState<Record<string, string>>({});
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (preview || !files.length) return;
    let stale = false;
    getSampleFiles(challenge.id)
      .then(list => { if (!stale) setLinks(Object.fromEntries(list.filter(f => f.url).map(f => [f.id, f.url!]))); })
      .catch(() => { if (!stale) setFailed(true); });
    return () => { stale = true; };
    // The list only changes when the challenge is saved, which reopens this
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [challenge.id, preview, files.length]);

  if (!text && !files.length) return null;

  return (
    <section>
      <h3>Sample inputs</h3>
      {text && <pre className="sample-text">{challenge.sample_text}</pre>}
      {files.length > 0 && (
        <ul className="files">
          {files.map(f => {
            const content = (
              <>
                {isImage(f.name) ? <Image size={18} aria-hidden /> : <FileText size={18} aria-hidden />}
                <span className="files__text"><span className="files__name">{f.name}</span><small>{fileSize(f.size)}</small></span>
              </>
            );
            const url = links[f.id];
            return <li key={f.id}>{url ? <a href={url} target="_blank" rel="noopener noreferrer">{content}</a> : content}</li>;
          })}
        </ul>
      )}
      {failed && <p className="field__hint">Could not load the files. Close this and open it again to retry.</p>}
    </section>
  );
}
