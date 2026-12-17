import type {QueryFn} from '../partner-api.js';

export interface PlatformHealthOtlpExporter {
  forceFlush(): Promise<void>;
  shutdown(): Promise<void>;
}

export function startPlatformHealthOtlpExporter(input: {
  query: QueryFn;
  env?: Record<string, string | undefined>;
  logger: {
    info(data: Record<string, unknown>, message: string): void;
    warn(data: Record<string, unknown>, message: string): void;
  };
}): PlatformHealthOtlpExporter | null;
