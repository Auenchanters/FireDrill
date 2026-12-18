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
        Remove sample data
      </button>
    );
  }

  return (
    <div className="fd-confirm" role="group" aria-label="Remove sample data">
      <p>Remove the original sample incidents, drills and fictional results from this site? Your own drafts, drills and saved attempts will remain. Reloading samples restores your previous results.</p>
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
          {busy ? 'Clearing…' : 'Remove samples'}
        </button>
      </div>
    </div>
  );
}
