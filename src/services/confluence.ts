import { requestPageSearch } from './edition.generated';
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
    .replace(/&nbsp;/gi, ' ')
    .replace(/&quot;|&ldquo;|&rdquo;|&#8220;|&#8221;/gi, '"')
    .replace(/&#39;|&apos;|&#x27;|&rsquo;|&lsquo;|&#8216;|&#8217;/gi, "'")
    .replace(/&mdash;|&ndash;|&#8211;|&#8212;/gi, '-')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&amp;/gi, '&')
    .replace(/\s+/g, ' ')
    .trim();
}

function escapeCql(text: string): string {
  return text.replace(/\\/g, '\\\\').replace(/"/g, '\\"');
}

async function searchPages(
  cql: string,
  limit: number,
  maxChars: number,
  mode: AuthMode,
): Promise<{ pages: ConfluencePageExcerpt[]; siteUrl: string }> {
  const none = { pages: [], siteUrl: '' };
  // Strictly disabled in Marketplace edition (Jira-only, no Confluence scopes)
  if (!isJudgeEdition()) return none;

  try {
    const res = await requestPageSearch(cql, limit, mode);
    if (!res?.ok) return none;

    const data = (await res.json()) as {
      results?: {
        id?: string;
        title?: string;
        excerpt?: string;
        body?: { storage?: { value?: string } };
        version?: { when?: string };
      }[];
      _links?: { base?: string };
    };
    const pages = (data.results ?? []).flatMap((page) =>
      page.id && page.title
        ? {
            id: page.id,
            title: page.title,
            excerpt: stripHtml(page.body?.storage?.value ?? page.excerpt ?? '').slice(0, maxChars),
            lastUpdated: page.version?.when ?? null,
          }
        : [],
    );
    return { pages, siteUrl: data._links?.base ?? '' };
  } catch (err) {
    console.warn('Confluence search failed:', err);
    return none;
  }
}

export async function visiblePageIds(ids: string[]): Promise<Set<string>> {
  const allowed = new Set<string>();
  const valid = ids.filter(id => /^\d+$/.test(id));
  for (let i = 0; i < valid.length; i += 25) {
    const batch = valid.slice(i, i + 25);
    const { pages } = await searchPages(`type = page AND id in (${batch.join(', ')})`, batch.length, 0, 'asUser');
    for (const page of pages) if (batch.includes(page.id)) allowed.add(page.id);
  }
  return allowed;
}

export async function findConfluencePage(
  query: string,
  mode: AuthMode = 'asUser',
): Promise<ConfluencePageExcerpt | null> {
  const trimmed = query.trim();
  if (!trimmed) return null;
  const text = escapeCql(trimmed);
  const numeric = /^\d+$/.test(trimmed);
  const queryText = numeric ? `id = ${text}` : `title = "${text}"`;
  const { pages } = await searchPages(`type = page AND ${queryText}`, 2, 1500, mode);
  // Names can be shared by pages in different spaces. Never guess a destination.
  const exact = pages.filter(p => numeric ? p.id === trimmed : p.title.trim() === trimmed);
  return exact.length === 1 ? exact[0] : null;
}

// Confluence Cloud page addresses: /wiki/spaces/OPS/pages/123/Title, or ?pageId=123 from older links.
function parsePageUrl(url: string): { id: string; host: string } | null {
  const [, host, path] = /^https?:\/\/([^/]+)\/wiki\/(.+)$/.exec(url) ?? [];
  const id = /(?:^|\/)pages\/(\d+)(?:[/?#]|$)|[?&]pageId=(\d+)/.exec(path ?? '');
  return host && id ? { id: id[1] ?? id[2], host: host.toLowerCase() } : null;
}

const MAX_LINKED_PAGES = 10;
const POSTMORTEM_CHARS = 3000;

/**
 * The page that describes an incident, as the signed-in user can see it: one linked to the issue,
 * or one whose title contains the issue key. Never a loose text match, because the page becomes
 * source material for a drill.
 */
export async function findPostmortemPage(
  issueKey: string,
  linkedUrls: string[],
): Promise<ConfluencePageExcerpt | null> {
  const pick = (pages: ConfluencePageExcerpt[]) => {
    const readable = pages.filter((p) => p.excerpt);
    return readable.find((p) => /post-?\s?mortem/i.test(p.title)) ?? readable[0] ?? null;
  };

  const linked = linkedUrls.flatMap((url) => parsePageUrl(url) ?? []).slice(0, MAX_LINKED_PAGES);
  if (linked.length > 0) {
    const ids = [...new Set(linked.map((l) => l.id))];
    const { pages, siteUrl } = await searchPages(
      `type = page AND id in (${ids.join(', ')})`, MAX_LINKED_PAGES, POSTMORTEM_CHARS, 'asUser',
    );
    // A link can point to another site, where the same number is a different page.
    const here = /^https?:\/\/([^/]+)/.exec(siteUrl)?.[1].toLowerCase();
    const local = linked.filter((l) => here && l.host === here).map((l) => l.id);
    const page = pick(local.flatMap((id) => pages.find((p) => p.id === id) ?? []));
    if (page) return page;
  }

  const key = issueKey.trim();
  if (!/^[A-Za-z][A-Za-z0-9_]*-\d+$/.test(key)) return null;
  const { pages } = await searchPages(`type = page AND title ~ "${key}"`, 10, POSTMORTEM_CHARS, 'asUser');
  // The search is approximate, so check that the title holds this key and not OPS-12 for OPS-1.
  const exact = new RegExp(`(?<![A-Za-z0-9_])${key}(?![A-Za-z0-9_])`, 'i');
  return pick(pages.filter((p) => exact.test(p.title)));
}
