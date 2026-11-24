export interface CfKvPutOptions {
  expiration?: number;
  expirationTtl?: number;
  metadata?: Record<string, unknown>;
}

export interface CfKvNamespace {
  get(key: string, type?: 'text'): Promise<string | null>;
  get<T = unknown>(key: string, type: 'json'): Promise<T | null>;
  put(key: string, value: string | ArrayBuffer | ArrayBufferView | ReadableStream, options?: CfKvPutOptions): Promise<void>;
  delete(key: string): Promise<void>;
}

export interface CfR2HttpMetadata {
  contentType?: string;
  contentLanguage?: string;
  contentDisposition?: string;
  contentEncoding?: string;
  cacheControl?: string;
}

export interface CfR2Object {
  key: string;
  version: string;
  size: number;
  etag: string;
  httpEtag: string;
  uploaded: Date;
  httpMetadata?: CfR2HttpMetadata;
  customMetadata?: Record<string, string>;
}

export interface CfR2ObjectBody extends CfR2Object {
  body: ReadableStream<Uint8Array>;
  bodyUsed: boolean;
  arrayBuffer(): Promise<ArrayBuffer>;
  text(): Promise<string>;
  json<T = unknown>(): Promise<T>;
}

export interface CfR2PutOptions {
  httpMetadata?: CfR2HttpMetadata;
  customMetadata?: Record<string, string>;
}

export interface CfR2ListResult {
  objects: CfR2Object[];
  truncated: boolean;
  cursor?: string;
  delimitedPrefixes: string[];
}

export interface CfR2Bucket {
  get(key: string): Promise<CfR2ObjectBody | null>;
  head(key: string): Promise<CfR2Object | null>;
  put(
    key: string,
    value: ReadableStream | ArrayBuffer | ArrayBufferView | string | Blob | null,
    options?: CfR2PutOptions
  ): Promise<CfR2Object>;
  delete(keys: string | string[]): Promise<void>;
  list(options?: { prefix?: string; limit?: number; cursor?: string }): Promise<CfR2ListResult>;
}

export interface CfAssetsFetcher {
  fetch(input: RequestInfo | URL, init?: RequestInit): Promise<Response>;
}

export interface CfExecutionContext {
  waitUntil(promise: Promise<unknown>): void;
  passThroughOnException(): void;
}

export interface CfScheduledController {
  cron: string;
  scheduledTime: number;
  noRetry(): void;
}

export interface WorkerEnv {
  ASSETS?: CfAssetsFetcher;
  WIYATAX_KV?: CfKvNamespace;
  WIYATAX_R2?: CfR2Bucket;
  GEMINI_API_KEY?: string;
  CRON_SECRET?: string;
  FIREBASE_PROJECT_ID?: string;
  FIREBASE_DATABASE_ID?: string;
  SAAS_ROOT_DOMAINS?: string;
  R2_PUBLIC_BASE_URL?: string;
  RESEND_API_KEY?: string;
  RESEND_FROM_EMAIL?: string;
  VITE_GOOGLE_MAPS_API_KEY?: string;
  [key: string]: unknown;
}
