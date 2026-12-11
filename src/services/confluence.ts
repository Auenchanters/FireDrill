import api, { route } from '@forge/api';
import { isJudgeEdition } from './editionFlags';
import type { AuthMode } from './jira';

export interface ConfluencePageExcerpt {
  id: string;
  title: string;
  excerpt: string;
  lastUpdated: string | null;
}

function stripHtml(html: string): string {
  return html
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/\s+/g, ' ')
    .trim();
}

function escapeCql(text: string): string {
  return text.replace(/\\/g, '\\\\').replace(/"/g, '\\"');
}

export async function findConfluencePage(
  query: string,
  mode: AuthMode = 'asUser',
): Promise<ConfluencePageExcerpt | null> {
  // Strictly disabled in Marketplace edition (Jira-only, no Confluence scopes)
  if (!isJudgeEdition()) return null;
  const trimmed = query.trim();
  if (!trimmed) return null;

  try {
    const client = mode === 'asApp' ? api.asApp() : api.asUser();
    const cql = `type = page AND (title ~ "${escapeCql(trimmed)}" OR text ~ "${escapeCql(trimmed)}")`;
    const res = await client.requestConfluence(
      route`/wiki/rest/api/content/search?cql=${cql}&limit=1&expand=body.storage,version`,
      { headers: { Accept: 'application/json' } },
    );
    if (!res.ok) return null;

    const data = (await res.json()) as {
      results?: {
        id?: string;
        title?: string;
        excerpt?: string;
        body?: { storage?: { value?: string } };
        version?: { when?: string };
      }[];
    };
    const page = data.results?.[0];
    if (!page?.id || !page?.title) return null;

    const rawBody = page.body?.storage?.value ?? page.excerpt ?? '';
    return {
      id: page.id,
      title: page.title,
      excerpt: stripHtml(rawBody).slice(0, 1500),
      lastUpdated: page.version?.when ?? null,
    };
  } catch (err) {
    console.warn(`findConfluencePage(${trimmed}) failed:`, err);
    return null;
  }
}
