import { useState } from 'react';

interface ClearDemoProps {
  busy: boolean;
  onClear: () => Promise<void>;
}

export function ClearDemoButton({ busy, onClear }: ClearDemoProps) {
  const [confirming, setConfirming] = useState(false);
  if (!confirming) {
    return (
      <button type="button" className="fd-btn fd-btn-link" disabled={busy} onClick={() => setConfirming(true)}>
        Clear demo data
      </button>
    );
  }

  return (
    <div className="fd-confirm" role="group" aria-label="Clear demo data">
      <p>Remove sample incidents, drills and practice data? Your own drafts and published drills will stay.</p>
      <div className="fd-actions">
        <button type="button" className="fd-btn" disabled={busy} onClick={() => setConfirming(false)} autoFocus>
          Cancel
        </button>
        <button
          type="button"
          className="fd-btn fd-btn-danger"
          disabled={busy}
          onClick={async () => {
            await onClear();
            setConfirming(false);
          }}
        >
          {busy ? 'Clearing…' : 'Confirm clear'}
        </button>
      </div>
    </div>
  );
}
