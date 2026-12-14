import { describe, expect, it } from 'vitest';
import {
  adfToText,
  buildIncidentJql,
  extractTrapAndFix,
  isIncident,
  mapJiraIssueToIncident,
  textToAdf,
} from '../../src/services/jira';

describe('jira helpers (FD-022)', () => {
  const settings = {
    incidentIssueType: 'Incident',
    incidentLabel: 'incident',
  };

  it('recognises incidents by issue type OR by label (never assumes Incident type exists)', () => {
    expect(
      isIncident({ key: 'SHOP-1', fields: { issuetype: { name: 'Incident' }, labels: [] } }, settings),
    ).toBe(true);

    expect(
      isIncident({ key: 'SHOP-2', fields: { issuetype: { name: 'Bug' }, labels: ['incident'] } }, settings),
    ).toBe(true);

    expect(
      isIncident({ key: 'SHOP-3', fields: { issuetype: { name: 'Task' }, labels: ['backend'] } }, settings),
    ).toBe(false);
  });

  it('builds JQL safely with or without Incident issue type on site', () => {
    const withType = buildIncidentJql(settings, ['Bug', 'Incident', 'Task'], {
      onlyResolved: true,
    });
    expect(withType).toBe(
      '(issuetype = "Incident" OR labels = "incident") AND statusCategory = Done ORDER BY resolved DESC',
    );

    const withoutType = buildIncidentJql(settings, ['Bug', 'Task'], {
      onlyResolved: true,
    });
    expect(withoutType).toBe(
      '(labels = "incident") AND statusCategory = Done ORDER BY resolved DESC',
    );
  });

  it('converts ADF to plain text and text to valid ADF paragraphs', () => {
    const adf = textToAdf('Line one\nLine two');
    expect(adf.type).toBe('doc');
    expect(adf.version).toBe(1);
    expect(adf.content).toHaveLength(2);
    expect(adfToText(adf)).toBe('Line one\nLine two');
  });

  it('extracts Trap/Wrong move and Fix/Verified fix lines from bring-your-own incident text', () => {
    const sample = `
What happened: After the nightly rebuild, search-api returned 0 results for 35 minutes.
Wrong move: On-call restarted search-api twice; the index was still empty.
Verified fix: Point the search alias back to products_v41, then re-run rebuild.
`;
    const parsed = extractTrapAndFix(sample);
    expect(parsed.trap).toContain('restarted search-api twice');
    expect(parsed.verifiedFix).toContain('products_v41');

    const mapped = mapJiraIssueToIncident({
      key: 'SHOP-99',
      fields: {
        summary: 'Search results empty after index rebuild',
        description: textToAdf(sample),
        components: [{ name: 'search-api' }],
        assignee: { accountId: 'u1', displayName: 'Alex' },
      },
    });
    expect(mapped.id).toBe('SHOP-99');
    expect(mapped.service).toBe('search-api');
    expect(mapped.trap).toContain('restarted search-api twice');
    expect(mapped.verifiedFix).toContain('products_v41');
    expect(mapped.isDemo).toBe(false);

    const slashParsed = extractTrapAndFix(
      'Wrong move / trap: Flushing promo-redis.\nVerified fix / resolution: Set PROMO_CACHE_SWR=true.',
    );
    expect(slashParsed.trap).toBe('Flushing promo-redis.');
    expect(slashParsed.verifiedFix).toBe('Set PROMO_CACHE_SWR=true.');
  });
});
