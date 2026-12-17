import type {PartnerApiEnv, QueryFn} from '../partner-api.js';

export function startPlatformHealthReporter(input: {
  query: QueryFn;
  env?: PartnerApiEnv;
  logger: {
    error(data: Record<string, unknown>, message: string): void;
    warn(data: Record<string, unknown>, message: string): void;
  };
}): NodeJS.Timeout | null;
