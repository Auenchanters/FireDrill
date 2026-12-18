import { useState } from 'react';
import { sampleSource } from '@shared/provenance';
import type { DrillScenario } from '@shared/types';
import { openSource, type SourceTarget } from './lib/api';

export function SourceLink({ target, label, reference }: {
  target: SourceTarget; label: string; reference: string;
}) {
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  return (
    <span className="fd-link-wrap">
      <button type="button" className="fd-btn fd-btn-link" disabled={busy} onClick={async () => {
        setBusy(true);
        setFailed(false);
        try {
          if (!await openSource(target)) setFailed(true);
        } catch {
          setFailed(true);
        } finally {
          setBusy(false);
        }
      }}>
        {busy ? 'Checking access…' : label} <span aria-hidden="true">↗</span>
      </button>
      {failed && <span role="status">Unable to open this source. Check access or look up <code>{reference}</code>.</span>}
    </span>
  );
}

export function DrillSources({ drill }: { drill: DrillScenario }) {
  if (sampleSource(drill)) return null;
  return (
    <div className="fd-actions fd-sources">
      <SourceLink target={{ kind: 'issue', issueKey: drill.sourceIncidentId }}
        label={`Open ${drill.sourceIncidentId} in Jira`} reference={drill.sourceIncidentId} />
      {drill.sourcePageId && <SourceLink target={{ kind: 'postmortem', drillId: drill.drillId }}
        label="Open incident review" reference={drill.sourcePageId} />}
      {drill.runbookRef && <SourceLink target={{ kind: 'runbook', drillId: drill.drillId }}
        label="Open runbook" reference={drill.runbookRef} />}
    </div>
  );
}
