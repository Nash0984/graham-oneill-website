export type DesignThemeId =
  'uswds' | 'cfa' | 'govuk' | 'benefitscal' | 'editorial' | 'timeline';

export interface DesignThemeColors {
  bg: string;
  surface: string;
  ink: string;
  muted: string;
  line: string;
  chrome: string;
  chromeText: string;
  chromeSubtle: string;
  accent: string;
  accentSoft: string;
  accentInk: string;
  good: string;
  goodBg: string;
  warm: string;
  warmBg: string;
  warmInk: string;
  urgent: string;
  urgentBg: string;
  focus: string;
}

export interface DesignThemeRadii {
  card: number;
  button: number;
  tag: number;
  input: number;
}

export interface DesignThemeTypography {
  headingStyle: 'sans' | 'serif';
  bannerBorderWidth: number;
  cardBorderTopWidth: number;
}

export interface DesignTheme {
  id: DesignThemeId;
  name: string;
  shortName: string;
  patternLabel: string;
  hypothesis: string;
  colors: DesignThemeColors;
  radii: DesignThemeRadii;
  typography: DesignThemeTypography;
}

export interface DesignThemeOption {
  id: DesignThemeId;
  name: string;
  shortName: string;
  patternLabel: string;
  hypothesis: string;
}

export interface NoActionConfirmation {
  title: string;
  coverageStatus: string;
  noAction: string;
  coveragePeriod: string;
  contactIfWrong: string;
  contactAndAccess: string;
  scopeNote: string;
}

export declare const DEFAULT_THEME_ID: DesignThemeId;
export declare const DESIGN_THEMES: Record<DesignThemeId, DesignTheme>;
export declare const THEME_IDS: DesignThemeId[];
export declare const THEME_OPTIONS: DesignThemeOption[];
export declare function isValidThemeId(value: unknown): value is DesignThemeId;
export declare function getDesignTheme(themeId: unknown): DesignTheme;
export declare const PRE_CONSENT_NOTICE: readonly string[];
export declare const NO_ACTION_CONFIRMATION: NoActionConfirmation;
