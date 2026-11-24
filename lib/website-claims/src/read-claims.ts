/** The fields a claim needs for page text. Review records are not required. */
export interface ReadableClaim {
  display: string;
  formats?: Record<string, string>;
}

/**
 * A claim reference in page copy, with an optional format after a bar.
 * Matches "{{claim:career.experience-years}}" and "{{claim:career.aps-range|years}}".
 * Rejects "{{claim:}}" and "{claim:career.aps-range}".
 * Tester: https://regex101.com/?regex=%5C%7B%5C%7Bclaim%3A%28%5B%5E%7D%7C%5D%2B%29%28%3F%3A%5C%7C%28%5B%5E%7D%5D%2B%29%29%3F%5C%7D%5C%7D&testString=%7B%7Bclaim%3Acareer.experience-years%7D%7D%0A%7B%7Bclaim%3Acareer.aps-range%7Cyears%7D%7D%0A%7B%7Bclaim%3A%7D%7D%0A%7Bclaim%3Acareer.aps-range%7D&flags=g&flavor=javascript
 */
export const CLAIM_TOKEN =/\{\{claim:([^}|]+)(?:\|([^}]+))?\}\}/g;

/**
 * Builds the claim lookups the sites call. The full register and the
 * published page copy both use these, so they render the same text.
 */
export function createClaimReader<T extends Record<string, ReadableClaim>>(claims: T) {
  type Id = keyof T & string;

  function getClaim<K extends Id>(id: K): T[K] {
    return claims[id];
  }

  function claimText(id: Id, format = "display"): string {
    const record = getClaim(id);
    if (format === "display") return record.display;
    const formatted = record.formats?.[format];
    if (formatted === undefined) {
      throw new Error(`Claim ${id} has no "${format}" format.`);
    }
    return formatted;
  }

  function resolveClaimText(text: string, stack: string[] = []): string {
    return text.replace(CLAIM_TOKEN, (_token, rawId: string, rawFormat?: string) => {
      const id = rawId.trim();
      const format = rawFormat?.trim() ?? "display";
      if (!Object.hasOwn(claims, id)) throw new Error(`Unknown shared claim: ${id}.`);
      if (stack.includes(id)) throw new Error(`Circular shared claim reference: ${[...stack, id].join(" -> ")}.`);
      const record = claims[id as Id];
      const value = format === "display" ? record.display : record.formats?.[format];
      if (value === undefined) throw new Error(`Claim ${id} has no "${format}" format.`);
      return resolveClaimText(value, [...stack, id]);
    });
  }

  function resolveClaimReferences<V>(input: V): V {
    if (typeof input === "string") return resolveClaimText(input) as V;
    if (Array.isArray(input)) {
      return input.map((item) => resolveClaimReferences(item)) as V;
    }
    if (input && typeof input === "object") {
      return Object.fromEntries(
        Object.entries(input).map(([key, value]) => [key, resolveClaimReferences(value)]),
      ) as V;
    }
    return input;
  }

  return { getClaim, claimText, resolveClaimText, resolveClaimReferences };
}
