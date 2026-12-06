import { getClaim, type ClaimId } from '@workspace/website-claims';

export interface ResumeSourceLink {
  label: string;
  url: string;
}

/**
 * Public pages for owner-reported claims that have no public source of their own: the network's archived page and
 * the list itself. They show that the network and list exist; the owner's word carries the claim. Dec 6, 2026: these
 * links moved here from the Writing page's boards list, so the Prosperity Now role keeps them.
 */
const CLAIM_PAGES: Partial<Record<ClaimId, ResumeSourceLink[]>> = {
  "career.practitioner-network": [
    {
      label: "Taxpayer Opportunity Network, archived page",
      url: "https://web.archive.org/web/20221111220606/https://prosperitynow.org/get-involved/taxpayer-opportunity-network",
    },
  ],
  "career.practitioner-network-ownership": [
    { label: "Free Tax Preparation Roundtable list", url: "https://taxroundtable.groups.io/g/main" },
  ],
};

/**
 * The public sources of the shared claims that a resume line uses, once each,
 * in the order they appear, then any public page for an owner-reported claim.
 * Lines built only on owner-reported claims without such a page get none.
 */
export function resumeLineSources(rawText: string): ResumeSourceLink[] {
  const seen = new Set<string>();
  const links: ResumeSourceLink[] = [];
  for (const [, id] of rawText.matchAll(/\{\{claim:([^|}]+)/g)) {
    const claimSources = [...getClaim(id as ClaimId).sources, ...(CLAIM_PAGES[id as ClaimId] ?? [])];
    for (const source of claimSources) {
      if (!source.url || seen.has(source.url)) continue;
      seen.add(source.url);
      links.push({ label: source.label, url: source.url });
    }
  }
  return links;
}
