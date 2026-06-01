/**
 * Type definitions for manga-list tracker packages.
 *
 * Generic types used by all trackers. Replace Example* types in your own
 * tracker project with types specific to your tracker.
 */

// ---------------------------------------------------------------------------
// Generic primitives
// ---------------------------------------------------------------------------

/** A flat settings map of dotted-path key → value. */
export type TrackerServiceSettings = Record<string, unknown>;

/** Stored user credentials — contents are tracker-specific. */
export type TrackerCredentials = Record<string, string>;

/** Canonical reading status identifiers used by the host. */
export type TrackerReadingStatus =
  | 'READING'
  | 'COMPLETED'
  | 'PLAN_TO_READ'
  | 'ON_HOLD'
  | 'DROPPED'
  | 'RE_READING';

/** Tracker-side reading progress values. */
export interface TrackerUserProgress {
  status: string | null;
  chapter: number | null;
  volume: number | null;
  rating: number | null;
  lastUpdated: string | null;
}

// ---------------------------------------------------------------------------
// Dependency interfaces passed by the host
// ---------------------------------------------------------------------------

/** Minimal interface expected from a host-supplied HTTP client. */
export interface TrackerHttpClientLike {
  get(url: string, options?: Record<string, unknown>): Promise<unknown>;
  post?(url: string, body?: unknown, options?: Record<string, unknown>): Promise<unknown>;
  put?(url: string, body?: unknown, options?: Record<string, unknown>): Promise<unknown>;
  delete?(url: string, options?: Record<string, unknown>): Promise<unknown>;
}

/** Minimal interface expected from a host-supplied cache adapter. */
export interface TrackerCacheAdapterLike {
  get(key: string): Promise<unknown>;
  set(key: string, value: unknown, ttlSeconds?: number): Promise<void>;
  delete(key: string): Promise<void>;
  clear?(): Promise<void>;
}

/** Callback invoked when credentials are missing or expired. */
export type CredentialsRequiredCallback = (
  serviceName: string,
) => Promise<TrackerCredentials | null>;

/** Retry settings accepted by the host's syncWithRetry utility. */
export interface TrackerRetrySettings {
  /** Maximum number of total attempts (default 3). */
  maxAttempts?: number;
  /** Base delay in milliseconds for the first retry (default 500). */
  baseDelayMs?: number;
  /** Maximum delay cap in milliseconds (default 10 000). */
  maxDelayMs?: number;
  /** Whether to add random jitter to each delay (default true). */
  jitter?: boolean;
}

// ---------------------------------------------------------------------------
// Settings document shape (mirrors the effective JSON written into the zip)
// ---------------------------------------------------------------------------

/** A single schema entry in a tracker settings definition. */
export interface TrackerSchemaEntry {
  type: 'string' | 'number' | 'boolean' | 'array' | 'credential';
  required?: boolean;
  default?: unknown;
  description?: string;
  readOnly: boolean;
  isBasic: boolean;
  category: 'general' | 'network' | 'performance';
  order: number;
  validation?: Record<string, unknown>;
}

/** Category descriptor within a settings document. */
export interface TrackerSettingsCategory {
  id: 'general' | 'network' | 'performance';
  label: string;
  description?: string;
  order: number;
  icon?: string;
}

/** Lifecycle block within settings metadata. */
export interface TrackerSettingsLifecycle {
  bootstrapPhase?: string;
  dependencies?: string[];
  requiredBy?: string[];
}

/** Metadata block present in both definition and values files. */
export interface TrackerSettingsMetadata {
  componentName: string;
  description?: string;
  version?: string;
  lastModified?: string;
  lifecycle?: TrackerSettingsLifecycle;
  categories?: TrackerSettingsCategory[];
  settingsContractVersion: string;
}

/**
 * Effective settings document written into the runtime zip as
 * `apiwrappers/reg-<tracker>/example-api-settings.json`.
 */
export interface TrackerSettingsDocument {
  metadata: TrackerSettingsMetadata;
  schema: Record<string, TrackerSchemaEntry>;
  settings: TrackerServiceSettings;
}

// ---------------------------------------------------------------------------
// API Settings class contract
// ---------------------------------------------------------------------------

/** Interface that every APISettings class must satisfy. */
export interface TrackerAPISettingsLike {
  componentName: string;
  toLegacyFormat(): TrackerServiceSettings;
  getSetting(key: string): unknown;
}

/** Constructor params for an APISettings class. */
export interface TrackerAPISettingsConstructorParams {
  settingsPath?: string;
  settings?: TrackerServiceSettings | TrackerSettingsDocument | Record<string, unknown>;
}

/** Options for the static `init()` factory on an APISettings class. */
export interface TrackerAPISettingsInitOptions {
  settingsPath?: string;
  defaultSettings?: TrackerServiceSettings | Record<string, unknown>;
}

// ---------------------------------------------------------------------------
// API Wrapper class contract
// ---------------------------------------------------------------------------

/** Constructor params for an APIWrapper class. */
export interface TrackerAPIWrapperCtorParams {
  apiSettings?: TrackerAPISettingsLike | null;
  serviceSettings?: TrackerServiceSettings | null;
  onCredentialsRequired?: CredentialsRequiredCallback | null;
  httpClient?: TrackerHttpClientLike | null;
  cacheAdapter?: TrackerCacheAdapterLike | null;
}

/** Options for the static `init()` factory on an APIWrapper class. */
export interface TrackerAPIWrapperInitOptions {
  apiSettings?: TrackerAPISettingsLike | null;
  serviceSettings?: TrackerServiceSettings | null;
  settingsPath?: string;
  onCredentialsRequired?: CredentialsRequiredCallback;
  httpClient?: TrackerHttpClientLike;
  httpClientFactory?: () => TrackerHttpClientLike;
  cacheAdapter?: TrackerCacheAdapterLike;
  cacheAdapterFactory?: () => TrackerCacheAdapterLike;
}

// ---------------------------------------------------------------------------
// Tracker module descriptor
// ---------------------------------------------------------------------------

/** Descriptor exported from tracker-module.cjs — consumed by the host loader. */
export interface TrackerModuleDescriptor {
  serviceName: string;
  wrapperId: string;
  dtoContractVersion: string;
  mapperEntry: string;
  supportsCoverSearch: boolean;
  supportsCoverDownload: boolean;
  supportsCoverUpload: boolean;
  maxUploadSize: number | null;
  acceptedMimeTypes: string[];
  supportsCoverInSearchResult: boolean;
  supportsCoverByIdLookup: boolean;
  supportsMultiCoverPerId: boolean;
  supportsBatchCoverByIdLookup: boolean;
  preferredCoverHydrationCount: number | null;
  WrapperClass: Function;
  MapperClass: Function;
  SettingsClass: Function;
}

// ---------------------------------------------------------------------------
// Raw response envelopes (returned by wrapper methods)
// ---------------------------------------------------------------------------

/** Envelope returned by wrapper.getSeriesByIdRaw(). */
export interface TrackerRawEntityResponse {
  trackerId: string;
  operation: string;
  payload: Record<string, unknown>;
}

/** Envelope returned by wrapper.search(). */
export type TrackerRawSearchResponse = {
  trackerId?: string;
  operation?: string;
  payload: { data: Array<Record<string, unknown>> };
} | null;

// ---------------------------------------------------------------------------
// Example-specific types (rename to <YourTracker>* in real implementations)
// ---------------------------------------------------------------------------

/** Example settings document type (extend as needed). */
export interface ExampleSettingsDocument extends TrackerSettingsDocument {
  settings: TrackerServiceSettings & {
    'api.baseUrl'?: string;
    'api.endpoints.series.template'?: string;
  };
}

/** Example APISettings class interface. */
export interface ExampleAPISettingsLike extends TrackerAPISettingsLike {
  getSetting(key: string): unknown;
}

/** Constructor params specific to ExampleAPIWrapper. */
export interface ExampleAPIWrapperCtorParams extends TrackerAPIWrapperCtorParams {
  apiSettings?: ExampleAPISettingsLike | null;
}

/** Init options specific to ExampleAPIWrapper. */
export interface ExampleAPIWrapperInitOptions extends TrackerAPIWrapperInitOptions {
  apiSettings?: ExampleAPISettingsLike | null;
}

/** Module descriptor shape for the example tracker. */
export interface ExampleTrackerModuleDescriptor extends TrackerModuleDescriptor {
  serviceName: 'example';
  wrapperId: 'example';
}
