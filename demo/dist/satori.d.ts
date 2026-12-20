interface SatoriLogger {
  scope: string;
  event(message: string, options?: LogOptions): void;
  info(message: string, options?: LogOptions): void;
  warn(message: string, options?: LogOptions): void;
  error(message: string, options?: LogOptions): void;
  debug(message: string, options?: LogOptions): void;
  /** Log with a custom level (must be defined in config.customLevels) */
  log(level: string, message: string, options?: LogOptions): void;
  tag(...tags: string[]): SatoriLogger;
  causedBy(messageOrEvent: string | LogEntry): SatoriLogger;
  watch<T>(source: WatchSource<T>, label?: string): WatchHandle;
  when<T>(source: WatchSource<T>, predicate: WhenPredicate<T>, onTrigger: WhenCallback<T>): WatchHandle;
  /** Dispose of all watchers associated with this logger */
  dispose(): void;
}
type WatchSource<T> = (() => T) | (T & {
  readonly __brand: unique symbol;
});
type WhenPredicate<T> = (prev: T | undefined, next: T) => boolean;
type WhenCallback<T> = (value: T, prev: T | undefined) => void;
interface WatchHandle {
  dispose(): void;
}
/** Built-in log levels */
type LogLevel = "info" | "warn" | "error" | "debug";
/** Custom log level definition */
interface CustomLogLevel {
  name: string;
  severity: number;
  color?: string;
}
interface LogOptions<TState = Record<string, unknown>> {
  tags?: string[];
  state?: TState;
  cause?: string;
  causeEventId?: string;
  suggest?: string;
  /** Skip deduplication for this event */
  skipDedup?: boolean;
  /** Skip rate limiting for this event */
  skipRateLimit?: boolean;
}
interface LogEntryBase {
  id: string;
  timestamp: number;
  level: string;
  scope: string;
  message: string;
  tags: string[];
  cause?: string;
  causeEventId?: string;
  suggest?: string;
  state?: Record<string, unknown>;
  callsite?: string;
  previousEventId?: string;
  /** IDs of events that this event caused (forward links) */
  causedEventIds?: string[];
  env?: EnvironmentInfo;
}
interface EnvironmentInfo {
  platform: RuntimePlatform;
  userAgent?: string;
  appVersion?: string;
  nodeVersion?: string;
  arch?: string;
  url?: string;
  referrer?: string;
  denoVersion?: string;
  bunVersion?: string;
  [key: string]: unknown;
}
type RuntimePlatform = "browser" | "node" | "deno" | "bun" | "cloudflare-workers" | "edge" | "unknown";
interface LogEntryMeta {
  __internal?: {
    isReplay?: boolean;
    dedupKey?: string;
    droppedByRateLimit?: boolean;
    sampled?: boolean;
  };
}
type LogEntry = LogEntryBase & LogEntryMeta;
interface EventBus {
  publish(entry: LogEntry): void;
  subscribe(fn: EventSubscriber): () => void;
  use(middleware: Middleware): void;
  getReplayBuffer?(): LogEntry[];
  /** Get current metrics */
  getMetrics?(): BusMetrics;
}
interface BusMetrics {
  totalPublished: number;
  totalDropped: number;
  totalSampled: number;
  totalDeduplicated: number;
  eventsPerSecond: number;
  bufferSize: number;
  subscriberCount: number;
}
type EventSubscriber = (entry: LogEntry) => void;
type Middleware = (entry: LogEntry, next: () => void) => void;
/** Rate limiting configuration */
interface RateLimitConfig {
  enabled: boolean;
  /** Maximum events per second before dropping */
  maxEventsPerSecond: number;
  /** Sampling rate when rate limited (0-1, 1 = keep all, 0 = drop all) */
  samplingRate: number;
  /** Strategy when rate limited */
  strategy: "drop" | "sample" | "buffer";
  /** Buffer size when strategy is 'buffer' */
  bufferSize?: number;
}
/** Deduplication configuration */
interface DeduplicationConfig {
  enabled: boolean;
  /** Time window for deduplication in ms */
  windowMs: number;
  /** Fields to use for deduplication hash */
  fields: Array<"message" | "scope" | "level" | "tags" | "state">;
  /** Maximum dedupe cache size */
  maxCacheSize: number;
}
/** Circuit breaker states */
type CircuitState = "closed" | "open" | "half-open";
/** Circuit breaker configuration */
interface CircuitBreakerConfig {
  enabled: boolean;
  /** Number of failures before opening circuit */
  failureThreshold: number;
  /** Time to wait before trying half-open (ms) */
  resetTimeout: number;
  /** Number of successes needed to close from half-open */
  successThreshold: number;
}
interface SatoriConfig {
  enableCallsite?: boolean;
  enableEnvInfo?: boolean;
  enableStateSnapshot?: boolean;
  enableCausalLinks?: boolean;
  /** Enable self-monitoring metrics */
  enableMetrics?: boolean;
  /** Enable automatic console logging */
  enableConsole?: boolean;
  stateSelectors?: Array<StateSelector>;
  maxBufferSize?: number;
  logLevel?: LogLevel;
  appVersion?: string;
  pollingInterval?: number;
  /** Custom log levels */
  customLevels?: CustomLogLevel[];
  /** Rate limiting config */
  rateLimiting?: Partial<RateLimitConfig>;
  /** Deduplication config */
  deduplication?: Partial<DeduplicationConfig>;
  /** Circuit breaker for error recovery */
  circuitBreaker?: Partial<CircuitBreakerConfig>;
  /** Persistence configuration */
  persistence?: PersistenceConfig;
}
/** State selector with optional name for better snapshots */
interface StateSelector<T = Record<string, unknown>> {
  name?: string;
  selector: () => T;
}
/** Persistence configuration */
interface PersistenceConfig {
  enabled: boolean;
  /** Adapter to use for persistence */
  adapter: PersistenceAdapter;
  /** Flush interval in ms (for batching) */
  flushInterval?: number;
  /** Batch size before auto-flush */
  batchSize?: number;
}
/** Persistence adapter interface */
interface PersistenceAdapter {
  name: string;
  write(entries: LogEntry[]): Promise<void>;
  read(options?: PersistenceReadOptions): Promise<LogEntry[]>;
  clear?(): Promise<void>;
  close?(): Promise<void>;
}
interface PersistenceReadOptions {
  limit?: number;
  offset?: number;
  startTime?: number;
  endTime?: number;
  levels?: string[];
  scopes?: string[];
}
interface SatoriInstance {
  config: SatoriConfig;
  bus: EventBus;
  rootLogger: SatoriLogger;
  createLogger(scope: string): SatoriLogger;
  /** Get metrics about the instance */
  getMetrics(): SatoriMetrics;
  /** Flush persistence buffer */
  flush(): Promise<void>;
  dispose(): void;
}
interface SatoriMetrics {
  bus: BusMetrics;
  loggerCount: number;
  watcherCount: number;
  circuitState?: CircuitState;
  uptime: number;
}
export declare function createSatori(config?: Partial<SatoriConfig>): SatoriInstance;
export declare class ScopedLogger implements SatoriLogger {
  readonly scope: string;
  private config;
  private bus;
  private lastEventId?;
  private inheritedTags;
  private inheritedCause?;
  private inheritedCauseEventId?;
  private watcherEngine;
  private disposed;
  private levelSeverities;
  constructor(scope: string, config: SatoriConfig, bus: EventBus, lastEventId?: string | undefined);
  event(message: string, options?: LogOptions): void;
  info(message: string, options?: LogOptions): void;
  warn(message: string, options?: LogOptions): void;
  error(message: string, options?: LogOptions): void;
  debug(message: string, options?: LogOptions): void;
  /**
   * Log with any level (built-in or custom)
   */
  log(level: string, message: string, options?: LogOptions): void;
  tag(...tags: string[]): SatoriLogger;
  causedBy(messageOrEvent: string | LogEntry): SatoriLogger;
  watch<T>(source: WatchSource<T>, label?: string): WatchHandle;
  when<T>(source: WatchSource<T>, predicate: WhenPredicate<T>, onTrigger: WhenCallback<T>): WatchHandle;
  /**
   * Get the number of active watchers on this logger
   */
  getWatcherCount(): number;
  /**
   * Dispose this logger and all its watchers
   */
  dispose(): void;
  /**
   * Check if this logger has been disposed
   */
  isDisposed(): boolean;
}
export declare class RateLimiter {
  private config;
  private eventTimestamps;
  private buffer;
  private droppedCount;
  private sampledCount;
  constructor(config: RateLimitConfig);
  /**
   * Check if an event should be allowed through
   * Returns: { allowed: boolean, sampled?: boolean }
   */
  shouldAllow(entry: LogEntry): {
    allowed: boolean;
    sampled: boolean;
  };
  /**
   * Get buffered events and clear the buffer
   */
  flushBuffer(): LogEntry[];
  /**
   * Get current rate (events per second)
   */
  getCurrentRate(): number;
  /**
   * Get statistics
   */
  getStats(): {
    dropped: number;
    sampled: number;
    buffered: number;
    currentRate: number;
  };
  /**
   * Reset statistics
   */
  reset(): void;
  /**
   * Update configuration
   */
  updateConfig(config: Partial<RateLimitConfig>): void;
}
export declare class Deduplicator {
  private config;
  private cache;
  private deduplicatedCount;
  constructor(config: DeduplicationConfig);
  /**
   * Compute a deduplication key for an entry based on configured fields
   */
  computeDedupKey(entry: LogEntry): string;
  /**
   * Check if an event is a duplicate
   * Returns: { isDuplicate: boolean, originalId?: string, duplicateCount: number }
   */
  isDuplicate(entry: LogEntry): {
    isDuplicate: boolean;
    duplicateCount: number;
  };
  /**
   * Clean expired entries from cache
   */
  private cleanExpired;
  /**
   * Evict oldest entries when cache is full
   */
  private evictOldest;
  /**
   * Get statistics
   */
  getStats(): {
    cacheSize: number;
    deduplicatedCount: number;
  };
  /**
   * Reset the deduplicator
   */
  reset(): void;
  /**
   * Update configuration
   */
  updateConfig(config: Partial<DeduplicationConfig>): void;
}
interface CircuitBreakerEvents {
  onStateChange?: (state: CircuitState, previousState: CircuitState) => void;
  onFailure?: (error: Error, failureCount: number) => void;
  onSuccess?: (successCount: number) => void;
  onOpen?: () => void;
  onClose?: () => void;
  onHalfOpen?: () => void;
}
export declare class CircuitBreaker {
  private config;
  private events;
  private state;
  private failureCount;
  private successCount;
  private lastFailureTime;
  private totalFailures;
  private totalSuccesses;
  constructor(config: CircuitBreakerConfig, events?: CircuitBreakerEvents);
  /**
   * Execute a function with circuit breaker protection
   */
  execute<T>(fn: () => T | Promise<T>): Promise<T>;
  /**
   * Execute synchronously with circuit breaker protection
   */
  executeSync<T>(fn: () => T): T;
  /**
   * Check if execution is allowed
   */
  canExecute(): boolean;
  /**
   * Record a successful execution
   */
  recordSuccess(): void;
  /**
   * Record a failed execution
   */
  recordFailure(error: Error): void;
  /**
   * Transition to a new state
   */
  private transitionTo;
  /**
   * Get current state
   */
  getState(): CircuitState;
  /**
   * Get statistics
   */
  getStats(): {
    state: CircuitState;
    failureCount: number;
    successCount: number;
    totalFailures: number;
    totalSuccesses: number;
    lastFailureTime: number;
  };
  /**
   * Manually reset the circuit breaker
   */
  reset(): void;
  /**
   * Force the circuit open (for testing/manual intervention)
   */
  forceOpen(): void;
  /**
   * Force the circuit closed (for testing/manual intervention)
   */
  forceClose(): void;
}
/**
 * Error thrown when circuit is open
 */
export declare class CircuitOpenError extends Error {
  constructor(message: string);
}
interface EventBusConfig {
  maxBufferSize?: number;
  rateLimiting?: Partial<RateLimitConfig>;
  deduplication?: Partial<DeduplicationConfig>;
  circuitBreaker?: Partial<CircuitBreakerConfig>;
  enableMetrics?: boolean;
}
export declare class SimpleEventBus implements EventBus {
  private subscribers;
  private middleware;
  private buffer;
  private maxBufferSize;
  private rateLimiter;
  private deduplicator;
  private circuitBreaker;
  private metrics;
  private enableMetrics;
  constructor(config?: EventBusConfig | number);
  publish(entry: LogEntry): void;
  private doPublish;
  subscribe(fn: EventSubscriber): () => void;
  use(middleware: Middleware): void;
  getReplayBuffer(): LogEntry[];
  getMetrics(): BusMetrics;
  /**
   * Get the rate limiter instance for advanced configuration
   */
  getRateLimiter(): RateLimiter;
  /**
   * Get the deduplicator instance for advanced configuration
   */
  getDeduplicator(): Deduplicator;
  /**
   * Get the circuit breaker instance for advanced configuration
   */
  getCircuitBreaker(): CircuitBreaker;
  /**
   * Clear the event buffer
   */
  clearBuffer(): void;
  /**
   * Reset all state
   */
  reset(): void;
  private addToBuffer;
}
export declare class OverlayBridge {
  private eventBus;
  private state;
  private unsubscribe?;
  constructor(eventBus: EventBus);
  private subscribe;
  getFilteredEvents(): LogEntry[];
  setLevelFilter(level?: LogLevel): void;
  setScopeFilter(scopes: string[]): void;
  setTagFilter(tags: string[]): void;
  setTextFilter(text?: string): void;
  selectEvent(id?: string): void;
  getSelectedEvent(): LogEntry | undefined;
  getEventById(id: string): LogEntry | undefined;
  clearEvents(): void;
  dispose(): void;
  getState(): {
    events: LogEntry[];
    filteredEvents: LogEntry[];
    selectedEventId?: string;
    selectedEvent?: LogEntry;
    filters: {
      level?: LogLevel;
      scopes: string[];
      tags: string[];
      text?: string;
    };
  };
}
export declare class OverlayState {
  private events;
  private selectedEventId?;
  private filters;
  addEvent(event: LogEntry): void;
  getAllEvents(): LogEntry[];
  getFilteredEvents(): LogEntry[];
  selectEvent(id?: string): void;
  getSelectedEventId(): string | undefined;
  getSelectedEvent(): LogEntry | undefined;
  getEventById(id: string): LogEntry | undefined;
  setLevelFilter(level?: LogLevel): void;
  getLevelFilter(): LogLevel | undefined;
  setScopeFilter(scopes: string[]): void;
  getScopeFilter(): string[];
  setTagFilter(tags: string[]): void;
  getTagFilter(): string[];
  setTextFilter(text?: string): void;
  getTextFilter(): string | undefined;
  clear(): void;
}
export declare class WatcherEngine {
  private logger;
  private config;
  private watchers;
  private whenHandlers;
  private circuitBreaker;
  private disposed;
  constructor(logger: SatoriLogger, config: SatoriConfig);
  watch<T>(source: WatchSource<T>, label?: string): WatchHandle;
  when<T>(source: WatchSource<T>, predicate: WhenPredicate<T>, onTrigger: WhenCallback<T>): WatchHandle;
  private disposeWatcher;
  private disposeWhenHandler;
  private generateId;
  private formatValue;
  /**
   * Get the number of active watchers
   */
  getWatcherCount(): number;
  /**
   * Get circuit breaker state
   */
  getCircuitState(): CircuitState;
  /**
   * Dispose all watchers and clean up
   */
  dispose(): void;
  /**
   * Check if the engine has been disposed
   */
  isDisposed(): boolean;
}
interface SatoriConfig$1 {
  enableCallsite?: boolean;
  enableEnvInfo?: boolean;
  enableStateSnapshot?: boolean;
  enableCausalLinks?: boolean;
  enableMetrics?: boolean;
  enableConsole?: boolean;
  stateSelectors?: Array<{
    name?: string;
    selector: () => Record<string, unknown>;
  }>;
  maxBufferSize?: number;
  logLevel?: LogLevel;
  appVersion?: string;
  pollingInterval?: number;
  customLevels?: Array<{
    name: string;
    severity: number;
    color?: string;
  }>;
  rateLimiting?: Partial<RateLimitConfig>;
  deduplication?: Partial<DeduplicationConfig>;
  circuitBreaker?: Partial<CircuitBreakerConfig>;
}
export declare const DEFAULT_RATE_LIMIT_CONFIG: RateLimitConfig;
export declare const DEFAULT_DEDUP_CONFIG: DeduplicationConfig;
export declare const DEFAULT_CIRCUIT_BREAKER_CONFIG: CircuitBreakerConfig;
export declare const DEFAULT_CONFIG: Required<Omit<SatoriConfig$1, "rateLimiting" | "deduplication" | "circuitBreaker">> & {
  rateLimiting: RateLimitConfig;
  deduplication: DeduplicationConfig;
  circuitBreaker: CircuitBreakerConfig;
};
interface ValidationResult {
  valid: boolean;
  errors: string[];
  warnings: string[];
}
export declare function validateConfig(config: Partial<SatoriConfig>): ValidationResult;
/**
 * Throws an error if config is invalid
 */
export declare function assertValidConfig(config: Partial<SatoriConfig>): void;
export declare function generateId(): string;
export declare function extractCallsite(depth?: number): string | undefined;
export declare function now(): number;
export declare function formatTimestamp(ts: number): string;
/**
 * Deep equality comparison utility
 * Compares two values for structural equality, handling:
 * - Primitives (including NaN)
 * - Objects and nested objects
 * - Arrays (including sparse arrays and arrays with extra properties)
 * - Date and RegExp objects
 * - Map and Set collections
 * - Circular references (detected and handled safely)
 */
export declare function deepEqual(a: unknown, b: unknown, seen?: WeakMap<object, object>): boolean;
/**
 * Deep clone utility
 * Creates a deep copy of a value, handling:
 * - Primitives
 * - Objects and nested objects
 * - Arrays (including sparse arrays)
 * - Date and RegExp objects
 * - Map and Set collections
 * - Circular references (detected and preserved)
 */
export declare function deepClone<T>(value: T, seen?: WeakMap<object, unknown>): T;
/**
 * Compute a hash for a value (for deduplication)
 * Handles circular references safely
 */
export declare function computeHash(value: unknown, seen?: WeakSet<object>): string;
interface MetricsSnapshot {
  timestamp: number;
  bus: BusMetrics;
  loggerCount: number;
  watcherCount: number;
  circuitState?: CircuitState;
  uptime: number;
}
export declare class MetricsCollector {
  private startTime;
  private totalPublished;
  private totalDropped;
  private totalSampled;
  private totalDeduplicated;
  private recentEvents;
  private loggerCount;
  private watcherCount;
  private subscriberCount;
  private bufferSize;
  private circuitState;
  private eventTimestamps;
  private snapshots;
  private maxSnapshots;
  constructor();
  /**
   * Record a published event
   */
  recordPublished(): void;
  /**
   * Record a dropped event
   */
  recordDropped(): void;
  /**
   * Record a sampled event
   */
  recordSampled(): void;
  /**
   * Record a deduplicated event
   */
  recordDeduplicated(): void;
  /**
   * Update logger count
   */
  setLoggerCount(count: number): void;
  /**
   * Update watcher count
   */
  setWatcherCount(count: number): void;
  /**
   * Update subscriber count
   */
  setSubscriberCount(count: number): void;
  /**
   * Update buffer size
   */
  setBufferSize(size: number): void;
  /**
   * Update circuit state
   */
  setCircuitState(state: CircuitState): void;
  /**
   * Get current events per second
   */
  getEventsPerSecond(): number;
  /**
   * Get current bus metrics
   */
  getBusMetrics(): BusMetrics;
  /**
   * Get full Satori metrics
   */
  getMetrics(): SatoriMetrics;
  /**
   * Take a snapshot for historical tracking
   */
  takeSnapshot(): MetricsSnapshot;
  /**
   * Get historical snapshots
   */
  getSnapshots(): MetricsSnapshot[];
  /**
   * Get average events per second over time
   */
  getAverageEventsPerSecond(): number;
  /**
   * Reset all metrics
   */
  reset(): void;
}
export declare function getGlobalMetrics(): MetricsCollector;
export declare function resetGlobalMetrics(): void;
export declare function createLevelFilter(minLevel: LogLevel): Middleware;
export declare function createTagFilter(allowedTags: string[]): Middleware;
export declare function createScopeFilter(allowedScopes: string[]): Middleware;
export declare function createTextFilter(searchTerm: string): Middleware;
/**
 * Detect the current runtime platform
 */
export declare function detectPlatform(): RuntimePlatform;
/**
 * Get environment information based on the current platform
 */
export declare function getEnvInfo(config: SatoriConfig): EnvironmentInfo;
interface StateSnapshotResult {
  [key: string]: unknown;
}
/**
 * Capture a snapshot of application state using configured selectors
 * Now supports named selectors for better organization
 */
export declare function captureStateSnapshot(config: SatoriConfig): StateSnapshotResult | undefined;
/**
 * Create a typed state selector
 * Provides better type safety for state snapshots
 */
export declare function createStateSelector<T extends Record<string, unknown>>(name: string, selector: () => T): StateSelector<T>;
/**
 * Merge multiple state snapshots
 */
export declare function mergeSnapshots(...snapshots: (StateSnapshotResult | undefined)[]): StateSnapshotResult;
/**
 * Compare two state snapshots and return differences
 */
export declare function diffSnapshots(prev: StateSnapshotResult | undefined, next: StateSnapshotResult | undefined): {
  added: string[];
  removed: string[];
  changed: string[];
};
/**
 * Enhanced Causal Links Module
 * Supports complex causality graphs with forward and backward links
 */
interface CausalNode {
  eventId: string;
  scope: string;
  timestamp: number;
  /** IDs of events that caused this event */
  causes: string[];
  /** IDs of events that this event caused */
  effects: string[];
}
declare class CausalGraph {
  private nodes;
  private scopeLastEvent;
  private globalLastEvent;
  private maxNodes;
  /**
   * Add a new event to the causal graph
   */
  addEvent(eventId: string, scope: string, causeEventIds?: string[]): void;
  /**
   * Get the causal link for a new event
   */
  getCausalLink(scope: string, previousEventId?: string): string | undefined;
  /**
   * Get all causes (direct and transitive) for an event
   */
  getCauses(eventId: string, depth?: number): string[];
  /**
   * Get all effects (direct and transitive) for an event
   */
  getEffects(eventId: string, depth?: number): string[];
  /**
   * Get the causal chain from root to an event
   */
  getCausalChain(eventId: string): string[];
  /**
   * Get node information
   */
  getNode(eventId: string): CausalNode | undefined;
  /**
   * Check if two events are causally related
   */
  areCausallyRelated(eventId1: string, eventId2: string): boolean;
  /**
   * Get events in the same scope
   */
  getEventsByScope(scope: string): string[];
  /**
   * Prune oldest nodes to stay within memory limits
   */
  private pruneOldest;
  /**
   * Clear all causal links
   */
  clear(): void;
  /**
   * Get statistics about the causal graph
   */
  getStats(): {
    nodeCount: number;
    avgCauses: number;
    avgEffects: number;
  };
}
export declare function getCausalLink(scope: string, previousEventId?: string): string | undefined;
export declare function updateCausalLink(scope: string, eventId: string, causeEventIds?: string[]): void;
export declare function clearCausalLinks(): void;
export declare function getCausalGraph(): CausalGraph;
export declare const causalGraph: {
  getCauses: (eventId: string, depth?: number) => string[];
  getEffects: (eventId: string, depth?: number) => string[];
  getCausalChain: (eventId: string) => string[];
  areCausallyRelated: (eventId1: string, eventId2: string) => boolean;
  getEventsByScope: (scope: string) => string[];
  getStats: () => {
    nodeCount: number;
    avgCauses: number;
    avgEffects: number;
  };
};
export declare function filterByLevel(events: LogEntry[], minLevel?: LogLevel | string, customLevels?: CustomLogLevel[]): LogEntry[];
export declare function filterByScopes(events: LogEntry[], scopes: string[]): LogEntry[];
export declare function filterByScopePattern(events: LogEntry[], pattern: string | RegExp): LogEntry[];
export declare function filterByTags(events: LogEntry[], tags: string[]): LogEntry[];
export declare function filterByAllTags(events: LogEntry[], tags: string[]): LogEntry[];
export declare function filterByText(events: LogEntry[], searchText?: string): LogEntry[];
export declare function filterByRegex(events: LogEntry[], pattern: string | RegExp): LogEntry[];
export declare function filterByTimeRange(events: LogEntry[], startTime?: number, endTime?: number): LogEntry[];
export declare function filterByRelativeTime(events: LogEntry[], msAgo: number): LogEntry[];
export declare function filterByCause(events: LogEntry[], causeEventId: string): LogEntry[];
export declare function filterByHasCause(events: LogEntry[]): LogEntry[];
export declare function filterByState(events: LogEntry[], predicate: (state: Record<string, unknown> | undefined) => boolean): LogEntry[];
export declare function filterByStateKey(events: LogEntry[], key: string): LogEntry[];
export declare function filterByStateValue(events: LogEntry[], key: string, value: unknown): LogEntry[];
interface FilterOptions {
  level?: LogLevel | string;
  scopes?: string[];
  scopePattern?: string | RegExp;
  tags?: string[];
  allTags?: string[];
  text?: string;
  regex?: string | RegExp;
  startTime?: number;
  endTime?: number;
  relativeTime?: number;
  causeEventId?: string;
  hasCause?: boolean;
  stateKey?: string;
  statePredicate?: (state: Record<string, unknown> | undefined) => boolean;
  customLevels?: CustomLogLevel[];
}
export declare function applyAllFilters(events: LogEntry[], filters: FilterOptions | {
  level?: LogLevel;
  scopes: string[];
  tags: string[];
  text?: string;
}): LogEntry[];
/**
 * Group events by a specified field
 */
export declare function groupBy<K extends keyof LogEntry>(events: LogEntry[], field: K): Map<LogEntry[K], LogEntry[]>;
/**
 * Aggregate events by time buckets
 */
export declare function aggregateByTime(events: LogEntry[], bucketSizeMs: number): Map<number, LogEntry[]>;
/**
 * Get event counts by level
 */
export declare function countByLevel(events: LogEntry[]): Record<string, number>;
/**
 * Get event counts by scope
 */
export declare function countByScope(events: LogEntry[]): Record<string, number>;
/**
 * In-memory persistence adapter (useful for testing)
 */
export declare class MemoryAdapter implements PersistenceAdapter {
  name: string;
  private store;
  private maxSize;
  constructor(maxSize?: number);
  write(entries: LogEntry[]): Promise<void>;
  read(options?: PersistenceReadOptions): Promise<LogEntry[]>;
  clear(): Promise<void>;
  close(): Promise<void>;
  getSize(): number;
}
/**
 * LocalStorage persistence adapter (browser only)
 */
export declare class LocalStorageAdapter implements PersistenceAdapter {
  name: string;
  private storageKey;
  private maxSize;
  constructor(storageKey?: string, maxSize?: number);
  write(entries: LogEntry[]): Promise<void>;
  read(options?: PersistenceReadOptions): Promise<LogEntry[]>;
  clear(): Promise<void>;
  close(): Promise<void>;
}
/**
 * IndexedDB persistence adapter (browser only, larger capacity)
 */
export declare class IndexedDBAdapter implements PersistenceAdapter {
  name: string;
  private dbName;
  private storeName;
  private db;
  private maxSize;
  constructor(dbName?: string, maxSize?: number);
  private getDB;
  write(entries: LogEntry[]): Promise<void>;
  read(options?: PersistenceReadOptions): Promise<LogEntry[]>;
  clear(): Promise<void>;
  close(): Promise<void>;
}
/**
 * Console adapter (logs to console, useful for debugging)
 */
export declare class ConsoleAdapter implements PersistenceAdapter {
  name: string;
  private inMemory;
  write(entries: LogEntry[]): Promise<void>;
  read(): Promise<LogEntry[]>;
  clear(): Promise<void>;
  close(): Promise<void>;
}
/**
 * Persistence manager for batched writes
 */
export declare class PersistenceManager {
  private buffer;
  private flushTimer;
  private config;
  constructor(config: PersistenceConfig);
  /**
   * Add an entry to the persistence buffer
   */
  add(entry: LogEntry): void;
  /**
   * Flush the buffer to the adapter
   */
  flush(): Promise<void>;
  /**
   * Start auto-flush timer
   */
  private startAutoFlush;
  /**
   * Stop auto-flush and close adapter
   */
  close(): Promise<void>;
  /**
   * Get buffer size
   */
  getBufferSize(): number;
}
export type { BusMetrics, CircuitBreakerConfig, CircuitState, CustomLogLevel, DeduplicationConfig, EnvironmentInfo, EventBus, EventSubscriber, FilterOptions, LogEntry, LogEntryBase, LogEntryMeta, LogLevel, LogOptions, MetricsSnapshot, Middleware, PersistenceAdapter, PersistenceConfig, PersistenceReadOptions, RateLimitConfig, RuntimePlatform, SatoriConfig, SatoriInstance, SatoriLogger, SatoriMetrics, StateSelector, ValidationResult, WatchHandle, WatchSource, WhenCallback, WhenPredicate };