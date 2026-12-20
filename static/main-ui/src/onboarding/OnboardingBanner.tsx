import { Icon } from '../Icon';

interface OnboardingBannerProps {
  busy: boolean;
  onTryDemo: () => Promise<void>;
  onUseOwnIncidents: () => void;
  onBuildCustom?: () => void;
  onSkip: () => void;
}

export function OnboardingBanner({ busy, onTryDemo, onUseOwnIncidents, onBuildCustom, onSkip }: OnboardingBannerProps) {
  return (
    <section className="fd-onboarding" aria-labelledby="setup-title">
      <div className="fd-page-head fd-welcome">
        <img className="fd-welcome-mark" src={new URL('../../../icons/firedrill.svg', import.meta.url).href} alt="" />
        <div>
          <h2 id="setup-title">Set up incident response training</h2>
          <p>Practise investigating a service outage in Jira. Decisions affect simulated services only.</p>
        </div>
        <button type="button" className="fd-btn fd-btn-link" disabled={busy} onClick={onSkip}>Skip setup</button>
      </div>
      <div className="fd-setup-options">
        <div className="fd-card">
          <Icon name="file" size={22} />
          <h3>Create a drill from Jira</h3>
          <p>Choose a resolved incident. Review the actions, service impact and recovery steps before publishing the drill.</p>
          <button type="button" className="fd-btn fd-btn-primary" disabled={busy} onClick={onUseOwnIncidents}>
            Set up Jira incidents <Icon name="arrow" />
          </button>
        </div>
        <div className="fd-card">
          <Icon name="warroom" size={22} />
          <h3>Explore a sample incident</h3>
          <p>Add three sample drills and fictional responders for everyone on this site. The first simulation opens immediately.</p>
          <div className="fd-actions">
            <button type="button" className="fd-btn" disabled={busy} onClick={() => void onTryDemo()}>
              {busy ? 'Loading sample drills…' : 'Load samples and start'}
            </button>
            {onBuildCustom && (
              <button type="button" className="fd-btn fd-btn-link" disabled={busy} onClick={onBuildCustom}>
                Create your own scenario
              </button>
            )}
          </div>
        </div>
      </div>
      <p className="fd-help">Jira administrators manage drills and site settings. Team members can run published drills and check service readiness.</p>
    </section>
  );
}
