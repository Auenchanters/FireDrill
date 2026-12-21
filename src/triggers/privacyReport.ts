import { privacy } from '@forge/api';
import {
  deleteAttemptsByAccounts,
  eraseSavedAssignees,
  getSetting,
  listPlayerAccounts,
  pruneAttemptsBefore,
  pruneOldTelemetryEvents,
  setSetting,
} from '../services/db';
import { retentionCutoff } from '../shared/attemptPolicy';

const LAST_REPORT = 'privacyReportedAt';
// Atlassian's default cycle. An account must not be reported more often than this.
const CYCLE_MS = 7 * 24 * 60 * 60 * 1000;

// Runs daily for each installation and reports once per cycle. A failed run leaves the date
// alone, so the next day tries again; a new deployment does not cause an early report.
export async function handler(): Promise<void> {
  const now = new Date();
  // Attempt retention runs every day, independent of the weekly privacy report.
  if (typeof pruneAttemptsBefore === 'function') {
    await pruneAttemptsBefore(retentionCutoff(now)).catch(() => {
      console.warn('firedrill-privacy-report: attempt retention sweep skipped.');
    });
  }
  try {
    const last = Date.parse((await getSetting(LAST_REPORT)) ?? '');
    if (now.getTime() - last < CYCLE_MS) return;

    await eraseSavedAssignees();
    if (typeof pruneOldTelemetryEvents === 'function') {
      await pruneOldTelemetryEvents(90, 5000, now).catch(() => {});
    }

    const accounts = await listPlayerAccounts();
    const updates = accounts.length > 0 ? await privacy.reportPersonalData(accounts) : [];
    // "updated" needs no action: only the account ID is stored, never a profile to refresh.
    const closed = updates.filter((u) => u.status === 'closed').map((u) => u.accountId);
    await deleteAttemptsByAccounts(closed);

    await setSetting(LAST_REPORT, now.toISOString());
    console.log(`firedrill-privacy-report: ${accounts.length} reported, ${closed.length} closed`);
  } catch (err) {
    // The helper rejects with the raw response. Log its status, never the accounts.
    const status = (err as { status?: number } | null)?.status;
    console.error('firedrill-privacy-report failed:', status ?? err);
  }
}
