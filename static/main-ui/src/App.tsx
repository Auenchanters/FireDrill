import { useCallback, useEffect, useState } from 'react';
import type { DrillScenario, ServiceReadiness } from '@shared/types';
import {
  clearDemo,
  enableJiraTheme,
  getContextInfo,
  getReadiness,
  getSettings,
  listDrills,
  loadDemoDrills,
  saveSettings,
} from './lib/api';
import type { ContextInfo, FireDrillSettings } from './lib/types';
import { DrillLibrary } from './library/DrillLibrary';
import { OnboardingBanner } from './onboarding/OnboardingBanner';
import { IssuePanel } from './panel/IssuePanel';
import { ReadinessTab } from './readiness/ReadinessTab';
import { SettingsTab } from './settings/SettingsTab';
import { Icon } from './Icon';
import { WarRoom } from './warroom/WarRoom';

type TabKey = 'warroom' | 'library' | 'readiness' | 'settings';

export function App() {
  const [ctx, setCtx] = useState<ContextInfo | null>(null);
  const [ctxError, setCtxError] = useState<string | null>(null);
  const [tab, setTab] = useState<TabKey>('warroom');

  const [drills, setDrills] = useState<DrillScenario[]>([]);
  // A preview ends when its draft is published or removed. Always play the latest loaded row.
  const [selection, setSelectedDrill] = useState<Pick<DrillScenario, 'drillId' | 'status'> | null>(null);
  const selectedDrill = drills.find((d) => d.drillId === selection?.drillId && d.status === selection.status) ?? null;
  const [inProgress, setInProgress] = useState(false);
  // Play from the Library can explicitly start the same drill again after a debrief.
  const [playNumber, setPlayNumber] = useState(0);
  const [drillsLoading, setDrillsLoading] = useState(true);

  const [readinessRows, setReadinessRows] = useState<ServiceReadiness[]>([]);
  const [readinessLoading, setReadinessLoading] = useState(false);
  const [readinessError, setReadinessError] = useState<string | null>(null);

  const [settings, setSettings] = useState<FireDrillSettings | null>(null);
  const [settingsLoading, setSettingsLoading] = useState(true);
  const [openPicker, setOpenPicker] = useState(false);
  const [demoBusy, setDemoBusy] = useState(false);
  const [bannerError, setBannerError] = useState<string | null>(null);

  const refreshData = useCallback(async () => {
    setDrillsLoading(true);
    setReadinessLoading(true);
    setSettingsLoading(true);
    setBannerError(null);
    setReadinessError(null);
    try {
      const [dList, s, rList] = await Promise.all([
        listDrills(),
        getSettings(),
        getReadiness(),
      ]);
      setDrills(dList);
      setSettings(s);
      setReadinessRows(rList);
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Failed to load FireDrill data.';
      setBannerError(msg);
      setReadinessError(msg);
    } finally {
      setDrillsLoading(false);
      setReadinessLoading(false);
      setSettingsLoading(false);
    }
  }, []);

  useEffect(() => {
    void enableJiraTheme();
    (async () => {
      try {
        const info = await getContextInfo();
        setCtx(info);
        if (info.moduleKey !== 'firedrill-issue-panel') {
          await refreshData();
        }
      } catch (err) {
        setCtxError(
          err instanceof Error
            ? err.message
            : 'Could not initialise FireDrill context.',
        );
      }
    })();
  }, [refreshData]);

  async function handleLoadDemo(openFirstDrill: boolean) {
    setDemoBusy(true);
    setBannerError(null);
    try {
      await loadDemoDrills();
      await saveSettings({ onboarded: true });
      const [dList, s, rList] = await Promise.all([
        listDrills(),
        getSettings(),
        getReadiness(),
      ]);
      setDrills(dList);
      setSettings(s);
      setReadinessRows(rList);
      if (openFirstDrill) {
        const firstPublished = dList.find((d) => d.createdBy === 'demo' && d.status === 'published') ?? null;
        setSelectedDrill(firstPublished);
        setTab('warroom');
      }
    } catch (err) {
      setBannerError(
        err instanceof Error ? err.message : 'Could not load demo drills.',
      );
    } finally {
      setDemoBusy(false);
    }
  }

  async function handleClearDemo() {
    setDemoBusy(true);
    setBannerError(null);
    try {
      await clearDemo();
      if (selectedDrill?.createdBy === 'demo') setSelectedDrill(null);
      await refreshData();
    } catch (err) {
      setBannerError(
        err instanceof Error ? err.message : 'Could not clear demo data.',
      );
    } finally {
      setDemoBusy(false);
    }
  }

  async function markOnboarded() {
    setSettings((prev) => (prev ? { ...prev, onboarded: true } : prev));
    try {
      await saveSettings({ onboarded: true });
    } catch {
      // Non-fatal
    }
  }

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
        <div className="fd-skeleton" style={{ height: 40, marginBottom: 16 }} />
        <div className="fd-skeleton" style={{ height: 260 }} />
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

  const showOnboarding = settings?.canManage && !settings.onboarded && !selectedDrill && !drills.length;

  return (
    <div className="fd-app">
      <header className="fd-topbar">
        <div className="fd-brand-row">
          <img className="fd-logo-mark" src={new URL('../../icons/firedrill.svg', import.meta.url).href} alt="" />
          <div>
            <h1 className="fd-brand-title">FireDrill</h1>
            <div className="fd-brand-sub">
              {ctx.projectKey || 'Incident readiness'}
            </div>
          </div>
        </div>

        <nav className="fd-tabs" role="tablist" aria-label="FireDrill sections">
          {(
            [
              ['warroom', 'War Room'],
              ['library', 'Drill Library'],
              ['readiness', 'Readiness'],
              ['settings', 'Settings'],
            ] as [TabKey, string][]
          ).map(([key, label], index, tabs) => (
            <button
              key={key}
              id={`fd-tab-${key}`}
              type="button"
              role="tab"
              aria-selected={tab === key}
              aria-controls="fd-tabpanel"
              tabIndex={tab === key ? 0 : -1}
              className={`fd-tab${tab === key ? ' active' : ''}`}
              onClick={() => setTab(key)}
              onKeyDown={(e) => {
                const step = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
                const target = e.key === 'Home' ? 0 : e.key === 'End' ? tabs.length - 1 : index + step;
                if (target === index || !['ArrowRight', 'ArrowLeft', 'Home', 'End'].includes(e.key)) return;
                e.preventDefault();
                const [next] = tabs[(target + tabs.length) % tabs.length];
                setTab(next);
                document.getElementById(`fd-tab-${next}`)?.focus();
              }}
            >
              <Icon name={key} />{label}
            </button>
          ))}
        </nav>
      </header>

      {bannerError && (tab === 'library' || (tab === 'settings' && settings) ||
        (tab === 'warroom' && (showOnboarding || selectedDrill || drills.some((d) => d.status === 'published')))) && (
        <div className="fd-section-msg error" role="alert">
          <span>{bannerError}</span>
          <button
            type="button"
            className="fd-btn"
            onClick={() => void refreshData()}
          >
            Retry
          </button>
        </div>
      )}

      <main>
        <div id="fd-tabpanel" role="tabpanel" aria-labelledby={`fd-tab-${tab}`}>
          {showOnboarding && tab === 'warroom' && (
            <OnboardingBanner
              busy={demoBusy}
              onTryDemo={() => handleLoadDemo(true)}
              onUseOwnIncidents={() => {
                void markOnboarded();
                setTab('settings');
              }}
              onSkip={() => void markOnboarded()}
            />
          )}

          {/* Keep the attempt mounted when consulting the Library or Readiness. */}
          {!showOnboarding && (tab === 'warroom' || selectedDrill) && (
            <div hidden={tab !== 'warroom'}>
              <WarRoom
                canManage={settings?.canManage === true}
                key={selectedDrill ? `${selectedDrill.drillId}:${selectedDrill.status}:${playNumber}` : 'picker'}
                drills={drills}
                selectedDrill={selectedDrill}
                loading={drillsLoading}
                error={bannerError}
                demoBusy={demoBusy}
                onSelectDrill={(drill) => {
                  if (!drill && selectedDrill?.status === 'draft') setTab('library');
                  setSelectedDrill(drill);
                }}
                onProgressChange={setInProgress}
                onLoadDemo={() => handleLoadDemo(true)}
                onRetry={refreshData}
                onAttemptFinished={() => {
                  void getReadiness().then(setReadinessRows).catch(() => undefined);
                }}
              />
            </div>
          )}

          {tab === 'library' && (
            <DrillLibrary
              openPicker={openPicker}
              onPickerOpened={() => setOpenPicker(false)}
              canManage={settings?.canManage === true}
              key={settings?.demoMode ? 'demo' : 'site'}
              drills={drills}
              loading={drillsLoading}
              error={bannerError}
              demoMode={Boolean(settings?.demoMode)}
              demoBusy={demoBusy}
              activeDrillId={inProgress ? selectedDrill?.drillId : undefined}
              onPlayDrill={(d) => {
                if (!inProgress || selectedDrill?.drillId !== d.drillId || selectedDrill?.status !== d.status) {
                  setPlayNumber((n) => n + 1);
                  setSelectedDrill(d);
                }
                setTab('warroom');
              }}
              onRefresh={refreshData}
              onLoadDemo={() => handleLoadDemo(false)}
              onClearDemo={handleClearDemo}
            />
          )}

          {tab === 'readiness' && (
            <ReadinessTab
              rows={readinessRows}
              loading={readinessLoading}
              error={readinessError}
              onRetry={refreshData}
            />
          )}

          {tab === 'settings' && (
            <SettingsTab
              onChooseIncident={() => {
                setOpenPicker(true);
                setTab('library');
              }}
              settings={settings}
              loading={settingsLoading}
              error={bannerError}
              demoBusy={demoBusy}
              onRetry={refreshData}
              onSaved={refreshData}
              onLoadDemo={() => handleLoadDemo(false)}
              onClearDemo={handleClearDemo}
            />
          )}
        </div>
      </main>
    </div>
  );
}
