// Single source of truth for the six civic-tech design themes and plain-language
// public-benefits copy shared across the web portal, API server, and Expo mobile app.
// Copy follows the Plain Language Public Benefits Glossary v6.0.1 (Dec 8, 2026)
// and its five-part no-action notice profile.

export const DEFAULT_THEME_ID = 'uswds';

export const DESIGN_THEMES = {
  uswds: {
    id: 'uswds',
    name: 'Public-Service Clarity',
    shortName: '1. Public-Service',
    patternLabel: 'Official agency standard',
    hypothesis:
      'Maximizes institutional trust with an official agency banner, Public Sans typography, numbered step indicators, left-rail side navigation, and high-contrast structured tables.',
    colors: {
      bg: '#f0f0f0',
      surface: '#ffffff',
      ink: '#1b1b1b',
      muted: '#565c65',
      line: '#c9c9c9',
      chrome: '#162e51',
      chromeText: '#ffffff',
      chromeSubtle: '#a9d1f7',
      accent: '#005ea2',
      accentSoft: '#e7f6f8',
      accentInk: '#ffffff',
      good: '#007a14',
      goodBg: '#ecf3ec',
      warm: '#936200',
      warmBg: '#faf3d1',
      warmInk: '#5c4809',
      urgent: '#b50909',
      urgentBg: '#f4e3db',
      focus: '#2491ff',
    },
    radii: {
      card: 4,
      button: 4,
      tag: 2,
      input: 4,
    },
    typography: {
      headingStyle: 'sans',
      bannerBorderWidth: 4,
      cardBorderTopWidth: 1,
    },
  },
  cfa: {
    id: 'cfa',
    name: 'Guided Intake & Staff Hub',
    shortName: '2. Guided Hub',
    patternLabel: 'Split-surface intake & triage',
    hypothesis:
      'Separates each audience by job to be done: an ultra-calm centered mobile-first intake card for people, paired with a dark-rail split-pane Staff Hub for caseworkers, admins, and partners.',
    colors: {
      bg: '#f7f4ee',
      surface: '#ffffff',
      ink: '#1e293b',
      muted: '#526071',
      line: '#dcd6cb',
      chrome: '#1e293b',
      chromeText: '#f8fafc',
      chromeSubtle: '#93c5fd',
      accent: '#1d4ed8',
      accentSoft: '#eff6ff',
      accentInk: '#ffffff',
      good: '#15803d',
      goodBg: '#dcfce7',
      warm: '#b45309',
      warmBg: '#fef3c7',
      warmInk: '#78350f',
      urgent: '#b91c1c',
      urgentBg: '#fee2e2',
      focus: '#1d4ed8',
    },
    radii: {
      card: 12,
      button: 99,
      tag: 99,
      input: 10,
    },
    typography: {
      headingStyle: 'sans',
      bannerBorderWidth: 0,
      cardBorderTopWidth: 1,
    },
  },
  govuk: {
    id: 'govuk',
    name: 'Plain Service Paper',
    shortName: '3. Plain Service',
    patternLabel: 'High-contrast print-first layout',
    hypothesis:
      'Eliminates card clutter in favor of stark black-on-white typography, high-contrast primary buttons, bold focus highlights, notification banners, and hairline summary lists that load fast and print cleanly.',
    colors: {
      bg: '#ffffff',
      surface: '#ffffff',
      ink: '#0b0c0c',
      muted: '#505a5f',
      line: '#b1b4b6',
      chrome: '#0b0c0c',
      chromeText: '#ffffff',
      chromeSubtle: '#d2e2f1',
      accent: '#00703c',
      accentSoft: '#f3f2f1',
      accentInk: '#ffffff',
      good: '#00703c',
      goodBg: '#eef7f1',
      warm: '#594d00',
      warmBg: '#fff7bf',
      warmInk: '#594d00',
      urgent: '#d4351c',
      urgentBg: '#fbeae7',
      focus: '#ffdd00',
    },
    radii: {
      card: 0,
      button: 0,
      tag: 0,
      input: 0,
    },
    typography: {
      headingStyle: 'sans',
      bannerBorderWidth: 6,
      cardBorderTopWidth: 2,
    },
  },
  benefitscal: {
    id: 'benefitscal',
    name: 'Modern State Hub',
    shortName: '4. State Hub',
    patternLabel: 'Hero snapshot & modular cards',
    hypothesis:
      'Leads with a welcoming hero band and three overlapping snapshot tiles so residents immediately see "Am I okay this month?" and staff spot urgent counts in one glance.',
    colors: {
      bg: '#f4f6fa',
      surface: '#ffffff',
      ink: '#1a2433',
      muted: '#516075',
      line: '#d6deea',
      chrome: '#1b365d',
      chromeText: '#ffffff',
      chromeSubtle: '#93c5fd',
      accent: '#254f90',
      accentSoft: '#e9f0fb',
      accentInk: '#ffffff',
      good: '#166534',
      goodBg: '#dcfce7',
      warm: '#b45309',
      warmBg: '#fef3c7',
      warmInk: '#78350f',
      urgent: '#b91c1c',
      urgentBg: '#fee2e2',
      focus: '#254f90',
    },
    radii: {
      card: 12,
      button: 10,
      tag: 99,
      input: 10,
    },
    typography: {
      headingStyle: 'sans',
      bannerBorderWidth: 0,
      cardBorderTopWidth: 4,
    },
  },
  editorial: {
    id: 'editorial',
    name: 'Civic Editorial',
    shortName: '5. Civic Editorial',
    patternLabel: 'Warm paper & serif readability',
    hypothesis:
      'Lowers stress with warm linen paper surfaces, Merriweather serif headlines paired with Public Sans body copy, generous breathing room, and calm expandable period folders.',
    colors: {
      bg: '#f5f1e8',
      surface: '#fffdf9',
      ink: '#1f2e32',
      muted: '#526367',
      line: '#d4cdc0',
      chrome: '#0f4c5c',
      chromeText: '#ffffff',
      chromeSubtle: '#b8dce4',
      accent: '#0f4c5c',
      accentSoft: '#e6f0f2',
      accentInk: '#ffffff',
      good: '#216145',
      goodBg: '#e7f2eb',
      warm: '#b87d14',
      warmBg: '#fbf3df',
      warmInk: '#6e4806',
      urgent: '#9e2a2b',
      urgentBg: '#f9e6e6',
      focus: '#b87d14',
    },
    radii: {
      card: 14,
      button: 99,
      tag: 99,
      input: 12,
    },
    typography: {
      headingStyle: 'serif',
      bannerBorderWidth: 2,
      cardBorderTopWidth: 1,
    },
  },
  timeline: {
    id: 'timeline',
    name: 'Case Timeline Workbench',
    shortName: '6. Case Timeline',
    patternLabel: 'Chronological case console',
    hypothesis:
      'Frames every visit around a live chronological timeline and step-by-step verification checklist so residents know what is done and caseworkers follow consent-first verification in order.',
    colors: {
      bg: '#f3f5f4',
      surface: '#ffffff',
      ink: '#142a23',
      muted: '#4b6159',
      line: '#c4d3cd',
      chrome: '#10372b',
      chromeText: '#ffffff',
      chromeSubtle: '#86efac',
      accent: '#14634b',
      accentSoft: '#e3f2ec',
      accentInk: '#ffffff',
      good: '#166534',
      goodBg: '#dcfce7',
      warm: '#b45309',
      warmBg: '#fef3c7',
      warmInk: '#78350f',
      urgent: '#b91c1c',
      urgentBg: '#fee2e2',
      focus: '#14634b',
    },
    radii: {
      card: 10,
      button: 8,
      tag: 6,
      input: 8,
    },
    typography: {
      headingStyle: 'sans',
      bannerBorderWidth: 0,
      cardBorderTopWidth: 1,
    },
  },
};

export const THEME_IDS = Object.keys(DESIGN_THEMES);

export const THEME_OPTIONS = THEME_IDS.map(id => {
  const t = DESIGN_THEMES[id];
  return {
    id: t.id,
    name: t.name,
    shortName: t.shortName,
    patternLabel: t.patternLabel,
    hypothesis: t.hypothesis,
  };
});

export function isValidThemeId(value) {
  return (
    typeof value === 'string' &&
    Object.prototype.hasOwnProperty.call(DESIGN_THEMES, value)
  );
}

export function getDesignTheme(themeId) {
  return isValidThemeId(themeId)
    ? DESIGN_THEMES[themeId]
    : DESIGN_THEMES[DEFAULT_THEME_ID];
}

export const PRE_CONSENT_NOTICE = [
  'Saying yes is optional. You choose which organization may share your information and for how long.',
  'An organization can send only your work hours, training hours, or why work rules do not apply.',
  'The agency checks its own records first, including wage information, before using an organization’s report.',
  'A caseworker reviews every report before it can be used in your case.',
  'You can stop sharing at any time. In a live service, you can also stop sharing by phone or at a local office.',
];

// Five-part no-action notice profile from the Plain Language Glossary v6.0.1.
// Free of contradictory "action required / submit form by [date]" boilerplate.
export const NO_ACTION_CONFIRMATION = {
  title: 'Your health coverage continues',
  coverageStatus:
    'Your Medicaid health coverage continues. We renewed it using records we already have.',
  noAction: 'You do not need to fill out or return a form.',
  coveragePeriod: 'Your coverage continues through December 31, 2027.',
  contactIfWrong:
    'Contact your agency only if something on this notice is wrong or has changed.',
  contactAndAccess:
    'Call the number on your notice with questions or updates. You can ask for a free interpreter or disability help.',
  scopeNote:
    'This health coverage notice is separate from your monthly work update above.',
};
