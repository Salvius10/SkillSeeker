import { useState, useEffect, useRef } from 'react';
import { X } from 'lucide-react';
import { getSubmissionMessages, postSubmissionMessage, resubmitChallenge } from '../api/client';
import type { Challenge, SubmissionMessage } from '../types';
import { useAuth } from '../context/AuthContext';
import { SUBMISSION_FORMATS } from '../lib/submissionFormats';
import { timeAgo } from '../lib/format';
import { Composer, Loading, Message, Notice, Status } from './kit';
import Dialog from './Dialog';
import SubmitForm from './SubmitForm';

interface Props {
  challenge: Challenge; // must have my_submission_id
  onClose: () => void;
}

export default function SubmissionThread({ challenge, onClose }: Props) {
  const { user } = useAuth();
  const submissionId = challenge.my_submission_id!;
  const status = challenge.my_submission_status ?? 'pending';
  const [messages, setMessages] = useState<SubmissionMessage[] | null>(null);
  const [loadError, setLoadError] = useState(false);
  const [revising, setRevising] = useState(false);
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    getSubmissionMessages(submissionId).then(setMessages).catch(() => setLoadError(true));
  }, [submissionId]);

  useEffect(() => { endRef.current?.scrollIntoView({ block: 'nearest' }); }, [messages]);

  return (
    <Dialog labelledBy="thread-title" onClose={onClose}>
      <div className="dialog__panel">
        <div className="dialog__head">
          <div>
            <h2 id="thread-title">{challenge.title}</h2>
            <div className="meta">
              <Status kind={status} />
              <span>Submitted as {SUBMISSION_FORMATS.find(f => f.key === challenge.my_submission_type)?.label ?? 'Text'}</span>
            </div>
          </div>
          <button className="icon-btn" onClick={onClose} aria-label="Close"><X size={20} aria-hidden /></button>
        </div>

        <div className="dialog__body">
          {loadError ? <Notice>Could not load this thread. Close it and try again.</Notice>
            : !messages ? <Loading label="Loading messages…" />
            : (
              <div className="thread">
                {messages.length === 0 && <p className="field__hint">No messages yet. Ask the reviewer a question below.</p>}
                {messages.map(m => (
                  <Message
                    key={m.id} own={m.user_id === user?.id} text={m.message}
                    name={m.author?.name ?? 'Unknown'} notes={[m.is_admin && 'Admin', timeAgo(m.created_at)]}
                  />
                ))}
                {revising && (
                  <SubmitForm
                    title="Submit a revision"
                    submitLabel="Submit revision"
                    allowedTypes={challenge.allowed_submission_types}
                    initialType={challenge.my_submission_type}
                    onSubmit={async (content, type) => { await resubmitChallenge(submissionId, content, type); onClose(); }}
                    onCancel={() => setRevising(false)}
                  />
                )}
                <div ref={endRef} />
              </div>
            )}
        </div>

        {!revising && (
          <div className="dialog__foot">
            <Composer
              label="Message"
              placeholder="Write a message"
              onSend={async text => { const msg = await postSubmissionMessage(submissionId, text); setMessages(prev => [...(prev ?? []), msg]); }}
            />
            {status === 'rejected' && <button className="btn btn--primary" onClick={() => setRevising(true)}>Revise and resubmit</button>}
          </div>
        )}
      </div>
    </Dialog>
  );
}
