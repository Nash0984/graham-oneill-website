import { getClaim, type ClaimId } from '@workspace/website-claims';

export interface ResumeSourceLink {
  label: string;
  url: string;
}

/**
 * The public sources of the shared claims that a resume line uses, once each,
 * in the order they appear. Lines built only on owner-reported claims get none.
 */
export function resumeLineSources(rawText: string): ResumeSourceLink[] {
  const seen = new Set<string>();
  const links: ResumeSourceLink[] = [];
  for (const [, id] of rawText.matchAll(/\{\{claim:([^|}]+)/g)) {
    for (const source of getClaim(id as ClaimId).sources) {
      if (!source.url || seen.has(source.url)) continue;
      seen.add(source.url);
      links.push({ label: source.label, url: source.url });
    }
  }
  return links;
}
