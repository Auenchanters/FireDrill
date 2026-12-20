import { Suspense, lazy, useEffect, useState } from 'react';
import { enableJiraTheme, getContextInfo } from './lib/api';
import type { ContextInfo } from './lib/types';
import { IssuePanel } from './panel/IssuePanel';

// Keep jira:issuePanel featherweight: only download ProjectApp (motion, video, library) on project pages.
const ProjectApp = lazy(() => import('./ProjectApp'));

export function App() {
  const [ctx, setCtx] = useState<ContextInfo | null>(null);
  const [ctxError, setCtxError] = useState<string | null>(null);

  useEffect(() => {
    let current = true;
    void enableJiraTheme();
    (async () => {
      try {
        const info = await getContextInfo();
        if (!current) return;
        setCtx(info);
      } catch (err) {
        if (!current) return;
        setCtxError(
          err instanceof Error
            ? err.message
            : 'Could not initialise FireDrill context.',
        );
      }
    })();
    return () => {
      current = false;
    };
  }, []);

  if (ctxError) {
    return (
      <div className="fd-app">
        <div className="fd-section-msg error" role="alert">
          <span>{ctxError}</span>
          <button
            type="button"
            className="fd-btn"
            onClick={() => window.location.reload()}
          >
            Retry
          </button>
        </div>
      </div>
    );
  }

  if (!ctx) {
    return (
      <div className="fd-app">
        <div className="fd-skeleton" style={{ height: 48, marginTop: 14, marginBottom: 20 }} />
        <div className="fd-skeleton" style={{ height: 280 }} />
      </div>
    );
  }

  if (ctx.moduleKey === 'firedrill-issue-panel') {
    return (
      <main>
        <h1 className="fd-sr-only">FireDrill</h1>
        <IssuePanel issueKey={ctx.issueKey ?? 'UNKNOWN'} />
      </main>
    );
  }

  return (
    <Suspense
      fallback={
        <div className="fd-app">
          <div className="fd-skeleton" style={{ height: 48, marginTop: 14, marginBottom: 20 }} />
          <div className="fd-skeleton" style={{ height: 280 }} />
        </div>
      }
    >
      <ProjectApp ctx={ctx} />
    </Suspense>
  );
}
