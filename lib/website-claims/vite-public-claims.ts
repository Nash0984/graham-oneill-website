import { resolve } from 'node:path';
import { CLAIMS, type ClaimRecord } from './src/index.ts';

const PACKAGE_NAME = '@workspace/website-claims';
const PUBLIC_MODULE_ID = '\0website-claims-public-copy';
const READER_PATH = resolve(import.meta.dirname, 'src/read-claims.ts');

/** Keeps what a page shows: the text, its formats, the number and public source links. */
function publicCopy(record: ClaimRecord) {
  return {
    id: record.id,
    display: record.display,
    ...(record.formats ? { formats: record.formats } : {}),
    ...(record.numericValue === undefined ? {} : { numericValue: record.numericValue }),
    sources: record.sources
      .filter((source) => source.type === 'public_source')
      .map(({ label, url }) => ({ label, ...(url ? { url } : {}) })),
  };
}

/**
 * In a production build, page code that imports the claims register gets only
 * the published copy of each claim. Review status, review dates, review
 * questions and owner notes stay in the repository and out of the site's files.
 */
export function publicClaimsOnly() {
  return {
    name: 'public-claims-only',
    apply: 'build' as const,
    enforce: 'pre' as const,
    resolveId(source: string) {
      return source === PACKAGE_NAME ? PUBLIC_MODULE_ID : null;
    },
    load(id: string) {
      if (id !== PUBLIC_MODULE_ID) return null;
      const claims = Object.fromEntries(
        Object.entries(CLAIMS).map(([key, record]) => [key, publicCopy(record)]),
      );
      return [
        `import { createClaimReader } from ${JSON.stringify(READER_PATH)};`,
        `export const CLAIMS = ${JSON.stringify(claims)};`,
        'export const { getClaim, claimText, resolveClaimText, resolveClaimReferences } = createClaimReader(CLAIMS);',
      ].join('\n');
    },
  };
}
