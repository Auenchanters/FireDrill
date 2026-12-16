import { getAppContext } from '@forge/api';

// Forge can reuse one running instance for several Jira sites, so module-level state outlives
// a request. Key anything kept there by installation, never by a single shared variable.
export function installationKey(): string {
  const ari = getAppContext().installationAri;
  if (!ari) throw new Error('Missing Forge installation context.');
  return String(ari);
}
