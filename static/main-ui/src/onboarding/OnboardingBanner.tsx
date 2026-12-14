interface OnboardingBannerProps {
  busy: boolean;
  onTryDemo: () => Promise<void>;
  onUseOwnIncidents: () => void;
  onSkip: () => void;
}

export function OnboardingBanner({
  busy,
  onTryDemo,
  onUseOwnIncidents,
  onSkip,
}: OnboardingBannerProps) {
  return (
    <section className="fd-onboarding" aria-label="Welcome to FireDrill">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
        <div>
          <h2 style={{ margin: 0, fontSize: 18 }}>
            Welcome to FireDrill — your incident flight simulator inside Jira
          </h2>
          <p style={{ margin: '4px 0 0', color: 'var(--fd-text-subtle)' }}>
            Practise real outages before 2 AM, and surface the verified fix the moment one happens again.
          </p>
        </div>
        <button type="button" className="fd-btn fd-btn-link" onClick={onSkip}>
          Skip
        </button>
      </div>

      <div className="fd-onboarding-cards">
        <div className="fd-onboarding-card">
          <div style={{ fontWeight: 700, marginBottom: 4 }}>
            1. Practise real outages before 2 AM
          </div>
          <div style={{ fontSize: 13, color: 'var(--fd-text-subtle)' }}>
            Branching War Room drills with a simulated clock, log clues, an animated blast map, and a blame-free debrief.
          </div>
        </div>
        <div className="fd-onboarding-card">
          <div style={{ fontWeight: 700, marginBottom: 4 }}>
            2. Your incidents become drills
          </div>
          <div style={{ fontSize: 13, color: 'var(--fd-text-subtle)' }}>
            FireDrill drafts a drill from any resolved incident's own text; our validator checks every rule, and a human publishes it.
          </div>
        </div>
        <div className="fd-onboarding-card">
          <div style={{ fontWeight: 700, marginBottom: 4 }}>
            3. The fix finds you next time
          </div>
          <div style={{ fontSize: 13, color: 'var(--fd-text-subtle)' }}>
            Coding agents query FireDrill over MCP and Live Mode comments on new incidents with the trap to avoid.
          </div>
        </div>
      </div>

      <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
        <button
          type="button"
          className="fd-btn fd-btn-primary"
          disabled={busy}
          onClick={() => void onTryDemo()}
        >
          {busy ? 'Loading demo drills…' : 'Try the demo drills'}
        </button>
        <button
          type="button"
          className="fd-btn"
          disabled={busy}
          onClick={onUseOwnIncidents}
        >
          Use my own incidents
        </button>
      </div>
    </section>
  );
}
