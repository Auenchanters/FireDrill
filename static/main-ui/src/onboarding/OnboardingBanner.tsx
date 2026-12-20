import { useState } from 'react';
import type { DrillService, ServiceStatus } from '@shared/types';
import { Icon } from '../Icon';
import { MiniTopology } from '../warroom/MiniTopology';

interface OnboardingBannerProps {
  busy: boolean;
  onTryDemo: () => Promise<void>;
  onUseOwnIncidents: () => void;
  onBuildCustom?: () => void;
  onSkip: () => void;
}

const PREVIEW_SERVICES: DrillService[] = [
  { name: 'checkout-api', dependsOn: ['redis-cache', 'primary-db'] },
  { name: 'redis-cache', dependsOn: [] },
  { name: 'primary-db', dependsOn: [] },
  { name: 'auth-service', dependsOn: ['primary-db'] },
];

type PreviewPhase = 'steady' | 'cascade' | 'recovered';

const PHASE_STATUS: Record<PreviewPhase, Record<string, ServiceStatus>> = {
  steady: {
    'checkout-api': 'degraded',
    'redis-cache': 'degraded',
    'primary-db': 'healthy',
    'auth-service': 'healthy',
  },
  cascade: {
    'checkout-api': 'down',
    'redis-cache': 'degraded',
    'primary-db': 'down',
    'auth-service': 'down',
  },
  recovered: {
    'checkout-api': 'healthy',
    'redis-cache': 'healthy',
    'primary-db': 'healthy',
    'auth-service': 'healthy',
  },
};

const PHASE_CAPTION: Record<PreviewPhase, string> = {
  steady: 'Initial alert: checkout-api and redis-cache degraded',
  cascade: 'Disruptive restart: primary-db & auth-service cascade down',
  recovered: 'Verified fix applied: all simulated services recovered',
};

export function OnboardingBanner({ busy, onTryDemo, onUseOwnIncidents, onBuildCustom, onSkip }: OnboardingBannerProps) {
  const [phase, setPhase] = useState<PreviewPhase>('steady');

  function cyclePreview() {
    setPhase((curr) => (curr === 'steady' ? 'cascade' : curr === 'cascade' ? 'recovered' : 'steady'));
  }
  return (
    <section className="fd-onboarding" aria-labelledby="setup-title">
      <div className="fd-welcome">
        <div className="fd-welcome-copy">
          <div className="fd-welcome-top">
            <img className="fd-welcome-mark" src={new URL('../../../icons/firedrill.svg', import.meta.url).href} alt="" />
            <span className="fd-welcome-eyebrow">Incident Flight Simulator</span>
          </div>
          <h2 id="setup-title">Set up incident response training</h2>
          <p>Practise investigating a service outage in Jira. Decisions affect simulated services only.</p>
          <div className="fd-welcome-foot">
            <button type="button" className="fd-btn fd-btn-link" disabled={busy} onClick={onSkip} style={{ paddingInline: 0 }}>
              Skip setup
            </button>
          </div>
        </div>

        <div className="fd-welcome-demo">
          <div className="fd-welcome-demo-head">
            <span className="fd-welcome-demo-badge">
              <Icon name="network" size={13} />
              Simulated preview
            </span>
            <button
              type="button"
              className="fd-welcome-demo-btn"
              onClick={cyclePreview}
            >
              {phase === 'steady'
                ? 'Preview outage spread'
                : phase === 'cascade'
                  ? 'Apply recovery'
                  : 'Reset preview'}
            </button>
          </div>
          <MiniTopology
            primaryService="checkout-api"
            services={PREVIEW_SERVICES}
            statusMap={PHASE_STATUS[phase]}
          />
          <div className="fd-welcome-demo-foot" aria-live="polite">
            {PHASE_CAPTION[phase]}
          </div>
        </div>
      </div>

      <div className="fd-setup-options">
        <div className="fd-card">
          <span className="fd-setup-icon" aria-hidden="true">
            <Icon name="file" size={20} />
          </span>
          <h3>Create a drill from Jira</h3>
          <p>Choose a resolved incident. Review the actions, service impact and recovery steps before publishing the drill.</p>
          <button type="button" className="fd-btn fd-btn-primary" disabled={busy} onClick={onUseOwnIncidents}>
            Set up Jira incidents <Icon name="arrow" size={15} />
          </button>
        </div>
        <div className="fd-card">
          <span className="fd-setup-icon" aria-hidden="true">
            <Icon name="warroom" size={20} />
          </span>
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
