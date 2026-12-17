/**
 * The address of each tool that opens on its own site. These are build settings, not code: set them in the host's
 * project settings as VITE_TOOL_URL_POLICY_NAVIGATOR, VITE_TOOL_URL_QC_PLATFORM and VITE_TOOL_URL_PARTNER_REPORTING.
 * This site has no server, so a changed setting takes effect at the next build.
 */
export const TOOL_LINK_IDS = ['policyNavigator', 'qcPlatform', 'partnerReporting'] as const;
export type ToolLinkId = (typeof TOOL_LINK_IDS)[number];
/** An address for each tool. An empty string means the tool has no address right now and the page shows no link. */
export type ToolLinks = Record<ToolLinkId, string>;

export const TOOL_LINK_SETTINGS: Record<ToolLinkId, string> = {
  policyNavigator: 'VITE_TOOL_URL_POLICY_NAVIGATOR',
  qcPlatform: 'VITE_TOOL_URL_QC_PLATFORM',
  partnerReporting: 'VITE_TOOL_URL_PARTNER_REPORTING',
};

/** Used when a setting is not set. The quality control system is off until it has a live address. */
export const DEFAULT_TOOL_LINKS: ToolLinks = {
  policyNavigator: 'https://tax-benefits-policy-system-production-7d3854b0.up.railway.app',
  qcPlatform: '',
  partnerReporting: 'https://cpvp.appliedpolicysystems.com',
};

/** A setting is an https address with no sign-in details in it, or "off" or empty to turn the link off. */
export function readToolLink(value: string | undefined, fallback: string): string {
  if (value === undefined) return fallback;
  const text = value.trim();
  if (text === '' || text.toLowerCase() === 'off') return '';
  try {
    const url = new URL(text);
    return url.protocol === 'https:' && url.username === '' && url.password === '' ? url.href : fallback;
  } catch {
    return fallback;
  }
}

export function readToolLinks(env: Record<string, string | undefined>): ToolLinks {
  return Object.fromEntries(
    TOOL_LINK_IDS.map((id) => [id, readToolLink(env[TOOL_LINK_SETTINGS[id]], DEFAULT_TOOL_LINKS[id])]),
  ) as ToolLinks;
}

/** The addresses for this build. */
export const TOOL_LINKS: ToolLinks = readToolLinks(
  (import.meta as { env?: Record<string, string | undefined> }).env ?? {},
);
