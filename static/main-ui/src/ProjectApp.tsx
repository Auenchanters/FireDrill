import { Suspense, lazy, useCallback, useEffect, useRef, useState } from 'react';
import type { DrillScenario, ServiceReadiness } from '@shared/types';
import {
  clearDemo,
  getProjectBootstrap,
  getReadiness,
  loadDemoDrills,
  saveSettings,
} from './lib/api';
import type { ContextInfo, FireDrillSettings } from './lib/types';
import { FireflyIntro, shouldShowIntro } from './onboarding/FireflyIntro';
import { OnboardingBanner } from './onboarding/OnboardingBanner';
import { Icon } from './Icon';
import { WarRoom } from './warroom/WarRoom';

// Split secondary tabs out of the initial ProjectApp chunk so Simulation renders immediately.
const loadDrillLibrary = () => import('./library/DrillLibrary');
const loadReadinessTab = () => import('./readiness/ReadinessTab');
const loadSettingsTab = () => import('./settings/SettingsTab');
const DrillLibrary = lazy(() =>
  loadDrillLibrary().then((mod) => ({ default: mod.DrillLibrary })),
);
const ReadinessTab = lazy(() =>
  loadReadinessTab().then((mod) => ({ default: mod.ReadinessTab })),
);
const SettingsTab = lazy(() =>
  loadSettingsTab().then((mod) => ({ default: mod.SettingsTab })),
);

function prefetchTab(key: TabKey): void {
  if (key === 'library') void loadDrillLibrary();
  else if (key === 'readiness') void loadReadinessTab();
  else if (key === 'settings') void loadSettingsTab();
}

type TabKey = 'warroom' | 'library' | 'readiness' | 'settings';

export default function ProjectApp({ ctx }: { ctx: ContextInfo }) {
  const [opening, setOpening] = useState(shouldShowIntro);
  const finishIntro = useCallback(() => setOpening(false), []);
  const [tab, setTab] = useState<TabKey>('warroom');
  const [settingsVisited, setSettingsVisited] = useState(false);

  const selectTab = useCallback((next: TabKey) => {
    if (next === 'settings') setSettingsVisited(true);
    setTab(next);
  }, []);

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
  const [libraryFilter, setLibraryFilter] = useState('');
  const [openPicker, setOpenPicker] = useState(false);
  const [openStudio, setOpenStudio] = useState(false);
  const [studioService, setStudioService] = useState<string | null>(null);
  const [demoBusy, setDemoBusy] = useState(false);
  const [bannerError, setBannerError] = useState<string | null>(null);

  const readinessRequest = useRef(0);
  const refreshReadiness = useCallback(async () => {
    const request = ++readinessRequest.current;
    setReadinessLoading(true);
    setReadinessError(null);
    try {
      const rows = await getReadiness();
      if (request === readinessRequest.current) setReadinessRows(rows);
    } catch {
      if (request === readinessRequest.current) setReadinessError('Could not load service readiness. Try again.');
    } finally {
      if (request === readinessRequest.current) setReadinessLoading(false);
    }
  }, []);

  const refreshData = useCallback(async () => {
    setDrillsLoading(true);
    setSettingsLoading(true);
    setBannerError(null);
    try {
      // Single-hop bootstrap loads settings + visible drills in one FaaS invocation
      // (completing first-run migrations cleanly without lock contention).
      const { settings: s, drills: dList } = await getProjectBootstrap();
      setSettings(s);
      setSettingsLoading(false);
      setDrills(dList);
      // A slow or unavailable responder lookup must not block practice or administration.
      void refreshReadiness();
    } catch (err) {
      setBannerError(err instanceof Error ? err.message : 'Could not load FireDrill data.');
    } finally {
      setDrillsLoading(false);
      setSettingsLoading(false);
    }
  }, [refreshReadiness]);

  useEffect(() => {
    let active = true;
    void Promise.resolve().then(() => {
      if (active) void refreshData();
    });
    return () => {
      active = false;
    };
  }, [refreshData]);

  async function handleLoadDemo(openFirstDrill: boolean) {
    setDemoBusy(true);
    setBannerError(null);
    try {
      await loadDemoDrills();
      await saveSettings({ onboarded: true });
      void refreshReadiness();
      const { drills: dList, settings: s } = await getProjectBootstrap();
      setDrills(dList);
      setSettings(s);
      if (openFirstDrill) {
        const firstPublished = dList.find((d) => d.createdBy === 'demo' && d.status === 'published') ?? null;
        setSelectedDrill(firstPublished);
        selectTab('warroom');
      }
    } catch (err) {
      setBannerError(err instanceof Error ? err.message : 'Could not load demo drills.');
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
      setBannerError(err instanceof Error ? err.message : 'Could not clear demo data.');
    } finally {
      setDemoBusy(false);
    }
  }

  async function markOnboarded() {
    setSettings((prev) => (prev ? { ...prev, onboarded: true } : prev));
    try {
      await saveSettings({ onboarded: true });
    } catch {
      setBannerError('Could not save the setup preference. You may see setup again.');
    }
  }

  if (opening) return <FireflyIntro onFinish={finishIntro} />;

  const showOnboarding = !drillsLoading && settings?.canManage && !settings.onboarded && !selectedDrill && !drills.length;

  return (
    <div className="fd-app">
      <header className="fd-topbar">
        <div className="fd-brand-row">
          <button
            type="button"
            className="fd-logo-replay"
            aria-label="Replay FireDrill animation"
            onClick={() => setOpening(true)}
            disabled={!!selectedDrill || tab !== 'warroom' || demoBusy}
          >
            <img className="fd-logo-mark" src={new URL('../../icons/firedrill.svg', import.meta.url).href} alt="" />
          </button>
          <div className="fd-brand-meta">
            <h1 className="fd-brand-title">FireDrill</h1>
            <span className="fd-brand-sub">
              {ctx.projectKey || 'Incident readiness'}
            </span>
          </div>
        </div>

        <nav className="fd-tabs" role="tablist" aria-label="FireDrill sections">
          {(
            [
              ['warroom', 'Simulation'],
              ['library', 'Drill library'],
              ['readiness', 'Readiness'],
              ['settings', 'Settings'],
            ] as [TabKey, string][]
          ).map(([key, label], index, tabs) => {
            const isActive = tab === key;
            return (
              <button
                key={key}
                id={`fd-tab-${key}`}
                type="button"
                role="tab"
                aria-selected={isActive}
                aria-controls="fd-tabpanel"
                tabIndex={isActive ? 0 : -1}
                className={`fd-tab${isActive ? ' active' : ''}`}
                onMouseEnter={() => prefetchTab(key)}
                onFocus={() => prefetchTab(key)}
                onClick={() => selectTab(key)}
                onKeyDown={(e) => {
                  const step = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
                  const target = e.key === 'Home' ? 0 : e.key === 'End' ? tabs.length - 1 : index + step;
                  if (target === index || !['ArrowRight', 'ArrowLeft', 'Home', 'End'].includes(e.key)) return;
                  e.preventDefault();
                  const [next] = tabs[(target + tabs.length) % tabs.length];
                  selectTab(next);
                  document.getElementById(`fd-tab-${next}`)?.focus();
                }}
              >
                <Icon name={key} size={15} />
                <span>{label}</span>
                {isActive && <span className="fd-tab-indicator" aria-hidden="true" />}
              </button>
            );
          })}
        </nav>
      </header>

      {bannerError && (tab === 'library' || (tab === 'settings' && settings) ||
        (tab === 'warroom' && (showOnboarding || selectedDrill || drills.some((d) => d.status === 'published')))) && (
        <div className="fd-section-msg error" role="alert">
          <span>{bannerError} Refresh to check the current status before trying again.</span>
          <button
            type="button"
            className="fd-btn"
            onClick={() => void refreshData()}
          >
            Refresh status
          </button>
        </div>
      )}

      <main>
        <div id="fd-tabpanel" data-tab={tab} role="tabpanel" aria-labelledby={`fd-tab-${tab}`}>
          {showOnboarding && tab === 'warroom' && (
            <OnboardingBanner
              busy={demoBusy}
              onTryDemo={() => handleLoadDemo(true)}
              onUseOwnIncidents={() => {
                void markOnboarded();
                selectTab('settings');
              }}
              onBuildCustom={() => {
                void markOnboarded();
                setStudioService(null);
                setOpenStudio(true);
                selectTab('library');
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
                  if (!drill && selectedDrill?.status === 'draft') selectTab('library');
                  setSelectedDrill(drill);
                }}
                onProgressChange={setInProgress}
                onLoadDemo={() => handleLoadDemo(true)}
                onRetry={refreshData}
                onAttemptFinished={() => {
                  void refreshReadiness();
                }}
              />
            </div>
          )}

          {tab === 'library' && (
            <Suspense fallback={<div className="fd-skeleton" style={{ height: 240 }} />}>
              <DrillLibrary
                filter={libraryFilter}
                onFilter={setLibraryFilter}
                openPicker={openPicker}
                onPickerOpened={() => setOpenPicker(false)}
                openStudio={openStudio}
                studioService={studioService}
                onStudioOpened={() => setOpenStudio(false)}
                canManage={settings?.canManage === true}
                key={settings?.demoMode ? 'demo' : 'site'}
                drills={drills}
                loading={drillsLoading}
                error={bannerError}
                demoMode={Boolean(settings?.demoMode)}
                incidentLabel={settings?.incidentLabel || 'incident'}
                demoBusy={demoBusy}
                activeDrillId={inProgress ? selectedDrill?.drillId : undefined}
                onPlayDrill={(d) => {
                  if (!inProgress || selectedDrill?.drillId !== d.drillId || selectedDrill?.status !== d.status) {
                    setPlayNumber((n) => n + 1);
                    setSelectedDrill(d);
                  }
                  selectTab('warroom');
                }}
                onRefresh={refreshData}
                onLoadDemo={() => handleLoadDemo(false)}
                onClearDemo={handleClearDemo}
              />
            </Suspense>
          )}

          {tab === 'readiness' && (
            <Suspense fallback={<div className="fd-skeleton" style={{ height: 220 }} />}>
              <ReadinessTab
                rows={readinessRows}
                loading={readinessLoading}
                error={readinessError}
                drills={drills}
                canManage={settings?.canManage === true}
                onOpenLibrary={(service) => {
                  setLibraryFilter(service);
                  selectTab('library');
                }}
                onRetry={refreshReadiness}
              />
            </Suspense>
          )}

          {/* Lazy-load Settings on first visit, then keep mounted so unsaved edits survive tab switches. */}
          {(settingsVisited || tab === 'settings') && (
            <div hidden={tab !== 'settings'}>
              <Suspense fallback={<div className="fd-skeleton" style={{ height: 240 }} />}>
                <SettingsTab
                  onChooseIncident={() => {
                    setLibraryFilter('');
                    setOpenPicker(true);
                    selectTab('library');
                  }}
                  onBuildCustomDrill={(service) => {
                    setLibraryFilter('');
                    setStudioService(service ?? null);
                    setOpenStudio(true);
                    selectTab('library');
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
              </Suspense>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
