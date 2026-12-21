import { Suspense, lazy, useEffect, useState } from 'react';
import { enableJiraTheme, getFastContextInfo } from './lib/api';
import type { ContextInfo } from './lib/types';

// Lazy-load both entry views so the root bundle stays tiny (~10 KB) and downloads
// only the active Jira module (project page vs issue panel).
const ProjectApp = lazy(() => import('./ProjectApp'));
const IssuePanel = lazy(() =>
  import('./panel/IssuePanel').then((mod) => ({ default: mod.IssuePanel })),
);

export function App() {
  const [ctx, setCtx] = useState<ContextInfo | null>(null);
  const [ctxError, setCtxError] = useState<string | null>(null);

  useEffect(() => {
    let current = true;
    void enableJiraTheme();
    (async () => {
      try {
        const info = await getFastContextInfo();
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
        <Suspense
          fallback={
            <div className="fd-app" style={{ padding: 12 }}>
              <div className="fd-skeleton" style={{ height: 92 }} />
            </div>
          }
        >
          <IssuePanel issueKey={ctx.issueKey ?? 'UNKNOWN'} />
        </Suspense>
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
