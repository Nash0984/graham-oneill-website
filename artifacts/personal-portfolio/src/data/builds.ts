export interface Build {
  id: string;
  kind: string;
  title: string;
  summary: string;
  stack: string[];
  href?: string;
  linkLabel?: string;
}

// Add only verified standalone applications with accurate contribution details.
// Keep the showcase hidden until suitable application sources are accessible.
export const BUILDS: Build[] = [];
