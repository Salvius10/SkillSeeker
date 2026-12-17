import type { Challenge } from '../types';
import ChallengeCard from './ChallengeCard';
import ChallengeModal from './ChallengeModal';
import Dialog from './Dialog';
import { Notice } from './kit';

interface Props {
  challenge: Challenge;
  missing: string[]; // required fields still empty; publishing is blocked until this is empty
  error: string;
  publishing: boolean;
  onPublish: () => void;
  onClose: () => void;
}

const noop = async () => {};

// Renders the same card and detail panel employees get, so the preview can't drift from the real thing.
export default function ChallengePreview({ challenge, missing, error, publishing, onPublish, onClose }: Props) {
  const blocked = missing.length > 0;

  return (
    <Dialog labelledBy="challenge-preview-title" wide onClose={onClose}>
      <div className="dialog__panel">
        <div className="dialog__head">
          <div>
            <h2 id="challenge-preview-title">Preview</h2>
            <p className="meta">This is what employees will see. Nothing is posted yet, so the challenge’s own buttons don’t work here.</p>
          </div>
        </div>

        <div className="dialog__body dialog__tint detail">
          <section>
            <h3>On the challenges page</h3>
            <div className="preview-card"><ChallengeCard challenge={challenge} currentUserId="" /></div>
          </section>
          <section>
            <h3>When someone opens it</h3>
            <ChallengeModal preview challenge={challenge} currentUserId="" isPicked={false} onJoinTeam={noop} onClose={onClose} />
          </section>
        </div>

        <div className="dialog__foot">
          {(error || blocked) && <Notice tone={error ? 'error' : 'warn'}>{error || `Still needed before publishing: ${missing.join(', ')}`}</Notice>}
          <button className="btn btn--primary" onClick={onPublish} disabled={publishing || blocked}>{publishing ? 'Publishing…' : 'Publish challenge'}</button>
          <button className="btn btn--secondary" onClick={onClose}>Back to editing</button>
        </div>
      </div>
    </Dialog>
  );
}
