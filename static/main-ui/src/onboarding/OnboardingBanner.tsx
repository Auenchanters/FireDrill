import { Icon } from '../Icon';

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
      <div className="fd-intro">
        <div className="fd-welcome">
          <span className="fd-sim"><Icon name="warroom" /> Incident simulator</span>
          <h2>Practise before the<br />pager goes off.</h2>
          <p>Work through an outage in Jira. Follow the clues, see which services go down and learn the fix without touching production.</p>
          <div className="fd-actions">
            <button type="button" className="fd-btn fd-btn-primary" disabled={busy} onClick={() => void onTryDemo()}>
              {busy ? 'Loading demo drills…' : 'Try the demo drills'} <Icon name="arrow" />
            </button>
            <button type="button" className="fd-btn" disabled={busy} onClick={onUseOwnIncidents}>
              Use my own incidents
            </button>
          </div>
        </div>
        <SignalDiagram />
        <button type="button" className="fd-skip" disabled={busy} onClick={onSkip}>Skip</button>
      </div>
      <ol className="fd-steps">
        <li><Icon name="network" size={23} /><h3>Trace the outage</h3>
          <p>Each decision costs simulated time. Watch the blast map change as you investigate.</p></li>
        <li><Icon name="file" size={23} /><h3>Turn incidents into drills</h3>
          <p>Start with a resolved Jira issue. Review the generated draft and decide when to publish.</p></li>
        <li><Icon name="shield" size={23} /><h3>Find the verified fix</h3>
          <p>When a similar incident returns, see what worked in Jira or ask your coding agent over MCP.</p></li>
      </ol>
    </section>
  );
}

// Static illustration of a cascading dependency. No incident data or motion required.
function SignalDiagram() {
  return (
    <svg className="fd-signal" viewBox="0 0 480 340" fill="none" aria-hidden="true">
      <defs>
        <pattern id="iso" width="64" height="36" patternUnits="userSpaceOnUse">
          <path d="M0 0 64 36M0 36 64 0" stroke="#334460" strokeWidth=".7" />
        </pattern>
        <radialGradient id="falloff">
          <stop stopColor="white" /><stop offset="1" stopColor="white" stopOpacity="0" />
        </radialGradient>
        <mask id="edge"><ellipse cx="240" cy="175" rx="254" ry="180" fill="url(#falloff)" /></mask>
      </defs>
      <path fill="url(#iso)" mask="url(#edge)" d="M0 0H480V340H0z" />
      <g stroke="#59708f" strokeWidth="1.5">
        <path d="M54 202 338 42M96 91l282 159M250 164l164-92M250 164 72 264" />
        <path d="M54 202 210 290 398 184M398 184 209 78 80 150" strokeDasharray="3 6" />
      </g>
      <path d="M96 91 378 250M250 164 72 264" stroke="#ff9452" strokeWidth="2" />
      {[ [96,91], [336,43], [73,264], [401,81], [378,250], [210,290], [54,202] ].map(([x, y], i) => (
        <g key={i} transform={`translate(${x} ${y})`} stroke={i % 2 ? '#7fb6ff' : '#ff9452'}>
          <path d="M-22 0v13L0 25l22-12V0" fill="#1a2639" />
          <path d="M0-12 22 0 0 12-22 0Z" fill={i % 2 ? '#233956' : '#492e28'} />
          <path d="M0 12v13" /><circle r="3" fill="currentColor" stroke="none" />
        </g>
      ))}
      <g transform="translate(245 156)">
        {[116,94,75].map((r,i) => <ellipse key={r} rx={r} ry={r*.56} stroke="#ff9558" opacity={.25+i*.2} />)}
        {[4,-9,-22].map(y => <path key={y} transform={`translate(0 ${y})`} d="M-55 0v10L0 40l55-30V0L0-30Z" fill="#45271e" stroke="#ff914e" />)}
        <path d="M0-52 55-22 0 8-55-22Z" fill="#fe863b" stroke="#ffd3a4" />
        <path d="M-34-21h18l8-12 11 24 10-16 5 4h15" stroke="#361a12" strokeWidth="3.4" strokeLinejoin="round" />
      </g>
    </svg>
  );
}
