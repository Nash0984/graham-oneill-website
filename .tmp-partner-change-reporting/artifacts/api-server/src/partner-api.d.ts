import type {Request, Response} from 'express';

export type QueryFn = ((
  text: string,
  params?: unknown[],
) => Promise<Record<string, unknown>[]>) & {
  tx?: (
    statements: [string, unknown[]][],
  ) => Promise<Record<string, unknown>[][]>;
  withAbortSignal?: (signal: AbortSignal) => QueryFn;
};

export interface PartnerApiEnv {
  NEON_DATABASE_URL?: string;
  DATABASE_URL?: string;
  PLATFORM_HEALTH_MODE?: string;
  PLATFORM_HEALTH_DATABASE_URL?: string;
  PLATFORM_HEALTH_INGEST_URL?: string;
  PLATFORM_HEALTH_DEPLOYMENT_ID?: string;
  PLATFORM_HEALTH_INGEST_TOKEN?: string;
  PLATFORM_HEALTH_PERIOD_KEYS_JSON?: string;
  RECORDING_ENVIRONMENT?: string;
  RECORDING_DATABASE_URL?: string;
  OWNER_SETUP_CODE?: string;
  AUDIT_CHECKPOINT_SIGNING_KEY?: string;
  PUBLIC_ORIGIN?: string;
  TELNYX_API_KEY?: string;
  TELNYX_FROM_NUMBER?: string;
  TELNYX_MESSAGING_PROFILE_ID?: string;
  TELNYX_PUBLIC_KEY?: string;
  TELNYX_EMAIL_FROM_ADDRESS?: string;
  TELNYX_EMAIL_REPLY_TO?: string;
  TELNYX_EMAIL_INBOX_ID?: string;
  CASE_CORRESPONDENCE_ENCRYPTION_KEY_V1?: string;
  LOB_WEBHOOK_SECRET?: string;
  LOB_API_KEY?: string;
  LOB_FROM_NAME?: string;
  LOB_FROM_ADDRESS_LINE1?: string;
  LOB_FROM_ADDRESS_LINE2?: string;
  LOB_FROM_CITY?: string;
  LOB_FROM_STATE?: string;
  LOB_FROM_ZIP?: string;
}

export interface PartnerApiRuntimeOptions {
  query?: QueryFn;
  env?: PartnerApiEnv;
  signal?: AbortSignal;
}

export const MAX_REQUEST_BYTES: number;
export function checkOwnerBootstrapState(
  q: QueryFn,
): Promise<{ownerExists: boolean}>;
export function prepareOwnerSetup(
  q: QueryFn,
  env?: PartnerApiEnv,
): Promise<{level: 'warn'; message: string; extra?: string} | null>;
export function resolveDatabaseUrl(env?: PartnerApiEnv): string;
export function shouldStartPeriodicDatabaseJobs(env?: PartnerApiEnv): boolean;
export function getPostgresQuery(connectionString: string): QueryFn;
export function startPlatformHealthMaintenance(input: {
  query: QueryFn;
  logger: {
    error(data: Record<string, unknown>, message: string): void;
  };
}): NodeJS.Timeout;
export function checkDatabaseReadiness(
  options?: PartnerApiRuntimeOptions,
): Promise<boolean>;
export function dispatchPartnerApi(
  req: Request,
  res: Response,
  clientIp: string,
  options?: PartnerApiRuntimeOptions,
): Promise<void>;
