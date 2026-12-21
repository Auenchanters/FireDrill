import { join } from 'node:path';

// Only the platform boundary is simulated. Load the app in an iframe so the
// real bridge adapter, permission retry and navigation buttons are exercised.
export async function testSourceNavigation(browser, base, check, shots) {
  const page = await browser.newPage({ viewport: { width: 450, height: 950 } });
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  const host = new URL('/test-embed', base).href;
  try {
    await page.route(host, route => route.fulfill({
      contentType: 'text/html',
      body: '<body style="margin:0"><iframe src="/" style="border:none;width:100%;height:100%"></iframe></body>',
    }));
    await page.route(/\/@forge_bridge\.js(\?|$)/, route => route.fulfill({
      contentType: 'text/javascript',
      body: `
        export const __esModule = true;
        export const view = {
          theme: { enable: async () => {} },
          getContext: async () => ({ moduleKey: 'firedrill-issue-panel', extension: { issue: { key: 'QA-8' } } }),
        };
        window.opened = [];
        export const router = { open: async target => window.opened.push(target) };
        const issueMatch = { isIncident: true, isResolved: true, matches: [{
          incidentId: 'QA-7', service: 'search-api', score: 78, matchedTerms: ['EmptyIndexError'],
          title: 'Search returns no results', trap: 'Restarting the API cleared the cache.',
          verifiedFix: 'Check the alias against the last successful build.', drillId: 'DRILL-229',
          runbookRef: 'Search recovery'
        }, {
          incidentId: 'QA-9', service: 'indexer', score: 78, matchedTerms: ['EmptyIndexError'],
          title: 'Incomplete index build', verifiedFix: 'Repeat the index build.'
        }] };
        export const invoke = async (name, params) => {
          switch (name) {
            case 'getContextInfo': return { moduleKey: 'firedrill-issue-panel', issueKey: 'QA-8', isJudgeEdition: true };
            case 'getSettings': return { canManage: true };
            case 'getIssueMatch': return issueMatch;
            case 'getIssuePanelData': return {
              settings: { canManage: true },
              match: issueMatch,
              linkedPages: { 'DRILL-229': '812' },
            };
            case 'getReadiness': return [];
            case 'draftDrillFromIncident':
              window.version = 'draft';
              return { ok: true, drillId: 'DRILL-231', serviceName: 'search-api' };
            case 'getDrill':
              if (params.drillId === 'DRILL-231') {
                if (window.version === 'retired') throw new Error('Retired');
                return { drillId: params.drillId, sourceIncidentId: 'QA-8', status: window.version };
              }
              return { sourcePageId: '812' };
            case 'resolveSource':
              if (window.deny) return null;
              if (params.kind === 'issue') return { kind: 'issue', id: params.issueKey };
              return { kind: 'page', id: params.kind === 'runbook' ? '818' : '812' };
            default: throw new Error(name);
          }
        };
        export default { __esModule, invoke, router, view };
      `,
    }));
    await page.goto(host);
    const frame = page.frameLocator('iframe');
    const open = name => frame.getByRole('button', { name, exact: false }).click({ timeout: 8000 });
    const compare = frame.getByLabel('Compare related incidents');
    await compare.selectOption('QA-9');
    check('tied scores invite comparison and switch the displayed resolution',
      await frame.getByText(/same top score/).isVisible() && await frame.getByText('Repeat the index build.').isVisible());
    await compare.selectOption('QA-7');
    await open('Open in Jira');
    await open('Open incident review');
    await open('Open runbook');
    const state = frame.locator('body');
    const opened = await state.evaluate(() => window.opened);
    check('embedded source links use the Jira issue and checked Confluence IDs',
      opened.length === 3 && opened[0].target === 'issue' && opened[0].issueKey === 'QA-7' &&
      opened[1] === '/wiki/pages/viewpage.action?pageId=812' &&
      opened[2] === '/wiki/pages/viewpage.action?pageId=818');
    await page.screenshot({ path: join(shots, '12a-embedded-source-fixture.png') });
    await state.evaluate(() => { window.deny = true; });
    await open('Open runbook');
    await frame.getByRole('status').filter({ hasText: 'Unable to open' }).waitFor({ timeout: 5000 });
    check('permission loss leaves the reference available and prevents navigation',
      await state.evaluate(() => window.opened.length === 3) && errors.length === 0);
    await open('Create draft from QA-8');
    await frame.getByText('Preview saved draft').waitFor();
    await state.evaluate(() => { window.version = 'published'; });
    await open('Preview saved draft');
    await frame.getByText('Start published drill').waitFor();
    check('a preview cannot silently become a recorded attempt', await frame.getByText(/This draft has been published/).isVisible());
    await state.evaluate(() => { window.version = 'retired'; });
    await open('Refresh');
    await frame.getByText('Create draft from QA-8').waitFor();
    check('refresh clears a withdrawn reference and allows a new draft',
      !await frame.getByText('Start published drill').isVisible() && errors.length === 0);
  } finally {
    await page.close();
  }
}
