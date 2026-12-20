Object.defineProperty(exports, Symbol.toStringTag, { value: "Module" });
// src/bus/rateLimiter.ts
var RateLimiter = class {
	config;
	eventTimestamps = [];
	buffer = [];
	droppedCount = 0;
	sampledCount = 0;
	constructor(config) {
		this.config = config;
	}
	/**
	* Check if an event should be allowed through
	* Returns: { allowed: boolean, sampled?: boolean }
	*/
	shouldAllow(entry) {
		if (!this.config.enabled) return {
			allowed: true,
			sampled: false
		};
		const now = Date.now();
		this.eventTimestamps = this.eventTimestamps.filter((ts) => now - ts < 1e3);
		if (this.eventTimestamps.length < this.config.maxEventsPerSecond) {
			this.eventTimestamps.push(now);
			return {
				allowed: true,
				sampled: false
			};
		}
		switch (this.config.strategy) {
			case "drop":
				this.droppedCount++;
				return {
					allowed: false,
					sampled: false
				};
			case "sample":
				if (Math.random() < this.config.samplingRate) {
					this.eventTimestamps.push(now);
					this.sampledCount++;
					return {
						allowed: true,
						sampled: true
					};
				}
				this.droppedCount++;
				return {
					allowed: false,
					sampled: false
				};
			case "buffer":
				if (this.buffer.length < (this.config.bufferSize || 100)) this.buffer.push(entry);
				else this.droppedCount++;
				return {
					allowed: false,
					sampled: false
				};
			default: return {
				allowed: true,
				sampled: false
			};
		}
	}
	/**
	* Get buffered events and clear the buffer
	*/
	flushBuffer() {
		const entries = [...this.buffer];
		this.buffer = [];
		return entries;
	}
	/**
	* Get current rate (events per second)
	*/
	getCurrentRate() {
		const now = Date.now();
		this.eventTimestamps = this.eventTimestamps.filter((ts) => now - ts < 1e3);
		return this.eventTimestamps.length;
	}
	/**
	* Get statistics
	*/
	getStats() {
		return {
			dropped: this.droppedCount,
			sampled: this.sampledCount,
			buffered: this.buffer.length,
			currentRate: this.getCurrentRate()
		};
	}
	/**
	* Reset statistics
	*/
	reset() {
		this.eventTimestamps = [];
		this.buffer = [];
		this.droppedCount = 0;
		this.sampledCount = 0;
	}
	/**
	* Update configuration
	*/
	updateConfig(config) {
		this.config = {
			...this.config,
			...config
		};
	}
};
// src/core/utils/deepEqual.ts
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
function deepEqual(a, b, seen = /* @__PURE__ */ new WeakMap()) {
	if (a === b) return true;
	if (typeof a === "number" && typeof b === "number") {
		if (Number.isNaN(a) && Number.isNaN(b)) return true;
		return a === b;
	}
	if (a === null || b === null) return a === b;
	if (a === void 0 || b === void 0) return a === b;
	if (typeof a !== typeof b) return false;
	if (typeof a !== "object") return false;
	const aObj = a;
	const bObj = b;
	if (seen.has(aObj)) return seen.get(aObj) === bObj;
	seen.set(aObj, bObj);
	if (a instanceof Date && b instanceof Date) return a.getTime() === b.getTime();
	if (a instanceof Date || b instanceof Date) return false;
	if (a instanceof RegExp && b instanceof RegExp) return a.source === b.source && a.flags === b.flags;
	if (a instanceof RegExp || b instanceof RegExp) return false;
	if (a instanceof Map && b instanceof Map) {
		if (a.size !== b.size) return false;
		for (const [key, value] of a) if (!b.has(key) || !deepEqual(value, b.get(key), seen)) return false;
		return true;
	}
	if (a instanceof Map || b instanceof Map) return false;
	if (a instanceof Set && b instanceof Set) {
		if (a.size !== b.size) return false;
		const aArr = Array.from(a);
		const bArr = Array.from(b);
		for (const aVal of aArr) {
			let found = false;
			for (const bVal of bArr) if (deepEqual(aVal, bVal, seen)) {
				found = true;
				break;
			}
			if (!found) return false;
		}
		return true;
	}
	if (a instanceof Set || b instanceof Set) return false;
	if (Array.isArray(a) && Array.isArray(b)) {
		if (a.length !== b.length) return false;
		const aIndices = Object.keys(a).filter((k) => /^\d+$/.test(k)).map(Number);
		const bIndices = Object.keys(b).filter((k) => /^\d+$/.test(k)).map(Number);
		if (aIndices.length !== bIndices.length) return false;
		for (const idx of aIndices) if (!bIndices.includes(idx)) return false;
		for (let i = 0; i < a.length; i++) {
			const aHas = Object.prototype.hasOwnProperty.call(a, i);
			if (aHas !== Object.prototype.hasOwnProperty.call(b, i)) return false;
			if (aHas && !deepEqual(a[i], b[i], seen)) return false;
		}
		const aKeys = Object.keys(a).filter((k) => !/^\d+$/.test(k));
		const bKeys = Object.keys(b).filter((k) => !/^\d+$/.test(k));
		if (aKeys.length !== bKeys.length) return false;
		for (const key of aKeys) {
			if (!Object.prototype.hasOwnProperty.call(b, key)) return false;
			if (!deepEqual(a[key], b[key], seen)) return false;
		}
		return true;
	}
	if (Array.isArray(a) !== Array.isArray(b)) return false;
	const aRecord = a;
	const bRecord = b;
	const aKeys = Object.keys(aRecord);
	const bKeys = Object.keys(bRecord);
	if (aKeys.length !== bKeys.length) return false;
	for (const key of aKeys) {
		if (!Object.prototype.hasOwnProperty.call(bRecord, key)) return false;
		if (!deepEqual(aRecord[key], bRecord[key], seen)) return false;
	}
	return true;
}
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
function deepClone(value, seen = /* @__PURE__ */ new WeakMap()) {
	if (value === null || value === void 0) return value;
	if (typeof value !== "object") return value;
	const objValue = value;
	if (seen.has(objValue)) return seen.get(objValue);
	if (value instanceof Date) return new Date(value.getTime());
	if (value instanceof RegExp) return new RegExp(value.source, value.flags);
	if (value instanceof Map) {
		const cloned = /* @__PURE__ */ new Map();
		seen.set(objValue, cloned);
		for (const [k, v] of value) cloned.set(deepClone(k, seen), deepClone(v, seen));
		return cloned;
	}
	if (value instanceof Set) {
		const cloned = /* @__PURE__ */ new Set();
		seen.set(objValue, cloned);
		for (const v of value) cloned.add(deepClone(v, seen));
		return cloned;
	}
	if (Array.isArray(value)) {
		const cloned = [];
		seen.set(objValue, cloned);
		for (let i = 0; i < value.length; i++) if (Object.prototype.hasOwnProperty.call(value, i)) cloned[i] = deepClone(value[i], seen);
		for (const key of Object.keys(value)) if (!/^\d+$/.test(key)) cloned[key] = deepClone(value[key], seen);
		return cloned;
	}
	const cloned = {};
	seen.set(objValue, cloned);
	for (const key of Object.keys(value)) cloned[key] = deepClone(value[key], seen);
	return cloned;
}
/**
* Compute a hash for a value (for deduplication)
* Handles circular references safely
*/
function computeHash(value, seen = /* @__PURE__ */ new WeakSet()) {
	if (value === null) return "null";
	if (value === void 0) return "undefined";
	if (typeof value === "string") return `s:${value}`;
	if (typeof value === "number") {
		if (Number.isNaN(value)) return "n:NaN";
		return `n:${value}`;
	}
	if (typeof value === "boolean") return `b:${value}`;
	if (typeof value !== "object") return String(value);
	if (seen.has(value)) return "[Circular]";
	seen.add(value);
	if (value instanceof Date) return `d:${value.getTime()}`;
	if (value instanceof RegExp) return `r:${value.source}:${value.flags}`;
	if (value instanceof Map) return `m:{${Array.from(value.entries()).map(([k, v]) => `${computeHash(k, seen)}=>${computeHash(v, seen)}`).sort().join(",")}}`;
	if (value instanceof Set) return `set:{${Array.from(value).map((v) => computeHash(v, seen)).sort().join(",")}}`;
	if (Array.isArray(value)) return `a:[${value.map((v, i) => {
		if (!Object.prototype.hasOwnProperty.call(value, i)) return "<empty>";
		return computeHash(v, seen);
	}).join(",")}]`;
	return `o:{${Object.entries(value).sort(([a], [b]) => a.localeCompare(b)).map(([k, v]) => `${k}:${computeHash(v, seen)}`).join(",")}}`;
}
// src/bus/deduplicator.ts
var Deduplicator = class {
	config;
	cache = /* @__PURE__ */ new Map();
	deduplicatedCount = 0;
	constructor(config) {
		this.config = config;
	}
	/**
	* Compute a deduplication key for an entry based on configured fields
	*/
	computeDedupKey(entry) {
		const parts = [];
		for (const field of this.config.fields) switch (field) {
			case "message":
				parts.push(`m:${entry.message}`);
				break;
			case "scope":
				parts.push(`s:${entry.scope}`);
				break;
			case "level":
				parts.push(`l:${entry.level}`);
				break;
			case "tags":
				parts.push(`t:${entry.tags.sort().join(",")}`);
				break;
			case "state": if (entry.state) parts.push(`st:${computeHash(entry.state)}`);
		}
		return parts.join("|");
	}
	/**
	* Check if an event is a duplicate
	* Returns: { isDuplicate: boolean, originalId?: string, duplicateCount: number }
	*/
	isDuplicate(entry) {
		if (!this.config.enabled) return {
			isDuplicate: false,
			duplicateCount: 0
		};
		const now = Date.now();
		const dedupKey = this.computeDedupKey(entry);
		this.cleanExpired(now);
		const existing = this.cache.get(dedupKey);
		if (existing && now - existing.timestamp < this.config.windowMs) {
			existing.count++;
			this.deduplicatedCount++;
			return {
				isDuplicate: true,
				duplicateCount: existing.count
			};
		}
		this.cache.set(dedupKey, {
			hash: dedupKey,
			timestamp: now,
			count: 1
		});
		if (this.cache.size > this.config.maxCacheSize) this.evictOldest();
		return {
			isDuplicate: false,
			duplicateCount: 1
		};
	}
	/**
	* Clean expired entries from cache
	*/
	cleanExpired(now) {
		for (const [key, entry] of this.cache.entries()) if (now - entry.timestamp >= this.config.windowMs) this.cache.delete(key);
	}
	/**
	* Evict oldest entries when cache is full
	*/
	evictOldest() {
		let oldest = null;
		let oldestTime = 1e400;
		for (const [key, entry] of this.cache.entries()) if (entry.timestamp < oldestTime) {
			oldestTime = entry.timestamp;
			oldest = key;
		}
		if (oldest) this.cache.delete(oldest);
	}
	/**
	* Get statistics
	*/
	getStats() {
		return {
			cacheSize: this.cache.size,
			deduplicatedCount: this.deduplicatedCount
		};
	}
	/**
	* Reset the deduplicator
	*/
	reset() {
		this.cache.clear();
		this.deduplicatedCount = 0;
	}
	/**
	* Update configuration
	*/
	updateConfig(config) {
		this.config = {
			...this.config,
			...config
		};
	}
};
// src/bus/circuitBreaker.ts
var CircuitBreaker = class {
	config;
	events;
	state = "closed";
	failureCount = 0;
	successCount = 0;
	lastFailureTime = 0;
	totalFailures = 0;
	totalSuccesses = 0;
	constructor(config, events = {}) {
		this.config = config;
		this.events = events;
	}
	/**
	* Execute a function with circuit breaker protection
	*/
	async execute(fn) {
		if (!this.config.enabled) return fn();
		if (!this.canExecute()) throw new CircuitOpenError("Circuit breaker is open");
		try {
			const result = await fn();
			this.recordSuccess();
			return result;
		} catch (error) {
			this.recordFailure(error instanceof Error ? error : new Error(String(error)));
			throw error;
		}
	}
	/**
	* Execute synchronously with circuit breaker protection
	*/
	executeSync(fn) {
		if (!this.config.enabled) return fn();
		if (!this.canExecute()) throw new CircuitOpenError("Circuit breaker is open");
		try {
			const result = fn();
			this.recordSuccess();
			return result;
		} catch (error) {
			this.recordFailure(error instanceof Error ? error : new Error(String(error)));
			throw error;
		}
	}
	/**
	* Check if execution is allowed
	*/
	canExecute() {
		if (this.state === "closed") return true;
		if (this.state === "open") {
			if (Date.now() - this.lastFailureTime >= this.config.resetTimeout) {
				this.transitionTo("half-open");
				return true;
			}
			return false;
		}
		return true;
	}
	/**
	* Record a successful execution
	*/
	recordSuccess() {
		this.totalSuccesses++;
		this.events.onSuccess?.(this.successCount + 1);
		if (this.state === "half-open") {
			this.successCount++;
			if (this.successCount >= this.config.successThreshold) this.transitionTo("closed");
		} else if (this.state === "closed") this.failureCount = 0;
	}
	/**
	* Record a failed execution
	*/
	recordFailure(error) {
		this.totalFailures++;
		this.failureCount++;
		this.lastFailureTime = Date.now();
		this.events.onFailure?.(error, this.failureCount);
		if (this.state === "half-open") this.transitionTo("open");
		else if (this.state === "closed") {
			if (this.failureCount >= this.config.failureThreshold) this.transitionTo("open");
		}
	}
	/**
	* Transition to a new state
	*/
	transitionTo(newState) {
		const previousState = this.state;
		this.state = newState;
		if (newState === "closed") {
			this.failureCount = 0;
			this.successCount = 0;
			this.events.onClose?.();
		} else if (newState === "open") {
			this.successCount = 0;
			this.events.onOpen?.();
		} else if (newState === "half-open") {
			this.successCount = 0;
			this.events.onHalfOpen?.();
		}
		this.events.onStateChange?.(newState, previousState);
	}
	/**
	* Get current state
	*/
	getState() {
		return this.state;
	}
	/**
	* Get statistics
	*/
	getStats() {
		return {
			state: this.state,
			failureCount: this.failureCount,
			successCount: this.successCount,
			totalFailures: this.totalFailures,
			totalSuccesses: this.totalSuccesses,
			lastFailureTime: this.lastFailureTime
		};
	}
	/**
	* Manually reset the circuit breaker
	*/
	reset() {
		this.transitionTo("closed");
		this.failureCount = 0;
		this.successCount = 0;
		this.totalFailures = 0;
		this.totalSuccesses = 0;
		this.lastFailureTime = 0;
	}
	/**
	* Force the circuit open (for testing/manual intervention)
	*/
	forceOpen() {
		this.transitionTo("open");
		this.lastFailureTime = Date.now();
	}
	/**
	* Force the circuit closed (for testing/manual intervention)
	*/
	forceClose() {
		this.transitionTo("closed");
	}
};
/**
* Error thrown when circuit is open
*/
var CircuitOpenError = class extends Error {
	constructor(message) {
		super(message);
		this.name = "CircuitOpenError";
	}
};
// src/core/metrics.ts
var MetricsCollector = class {
	startTime;
	totalPublished = 0;
	totalDropped = 0;
	totalSampled = 0;
	totalDeduplicated = 0;
	recentEvents = [];
	loggerCount = 0;
	watcherCount = 0;
	subscriberCount = 0;
	bufferSize = 0;
	circuitState = "closed";
	eventTimestamps = [];
	snapshots = [];
	maxSnapshots = 60;
	constructor() {
		this.startTime = Date.now();
	}
	/**
	* Record a published event
	*/
	recordPublished() {
		this.totalPublished++;
		const now = Date.now();
		this.eventTimestamps.push(now);
		this.eventTimestamps = this.eventTimestamps.filter((ts) => now - ts < 1e3);
	}
	/**
	* Record a dropped event
	*/
	recordDropped() {
		this.totalDropped++;
	}
	/**
	* Record a sampled event
	*/
	recordSampled() {
		this.totalSampled++;
	}
	/**
	* Record a deduplicated event
	*/
	recordDeduplicated() {
		this.totalDeduplicated++;
	}
	/**
	* Update logger count
	*/
	setLoggerCount(count) {
		this.loggerCount = count;
	}
	/**
	* Update watcher count
	*/
	setWatcherCount(count) {
		this.watcherCount = count;
	}
	/**
	* Update subscriber count
	*/
	setSubscriberCount(count) {
		this.subscriberCount = count;
	}
	/**
	* Update buffer size
	*/
	setBufferSize(size) {
		this.bufferSize = size;
	}
	/**
	* Update circuit state
	*/
	setCircuitState(state) {
		this.circuitState = state;
	}
	/**
	* Get current events per second
	*/
	getEventsPerSecond() {
		const now = Date.now();
		this.eventTimestamps = this.eventTimestamps.filter((ts) => now - ts < 1e3);
		return this.eventTimestamps.length;
	}
	/**
	* Get current bus metrics
	*/
	getBusMetrics() {
		return {
			totalPublished: this.totalPublished,
			totalDropped: this.totalDropped,
			totalSampled: this.totalSampled,
			totalDeduplicated: this.totalDeduplicated,
			eventsPerSecond: this.getEventsPerSecond(),
			bufferSize: this.bufferSize,
			subscriberCount: this.subscriberCount
		};
	}
	/**
	* Get full Satori metrics
	*/
	getMetrics() {
		return {
			bus: this.getBusMetrics(),
			loggerCount: this.loggerCount,
			watcherCount: this.watcherCount,
			circuitState: this.circuitState,
			uptime: Date.now() - this.startTime
		};
	}
	/**
	* Take a snapshot for historical tracking
	*/
	takeSnapshot() {
		const snapshot = {
			timestamp: Date.now(),
			bus: this.getBusMetrics(),
			loggerCount: this.loggerCount,
			watcherCount: this.watcherCount,
			circuitState: this.circuitState,
			uptime: Date.now() - this.startTime
		};
		this.snapshots.push(snapshot);
		if (this.snapshots.length > this.maxSnapshots) this.snapshots = this.snapshots.slice(-this.maxSnapshots);
		return snapshot;
	}
	/**
	* Get historical snapshots
	*/
	getSnapshots() {
		return [...this.snapshots];
	}
	/**
	* Get average events per second over time
	*/
	getAverageEventsPerSecond() {
		if (this.snapshots.length === 0) return 0;
		return this.snapshots.reduce((acc, s) => acc + s.bus.eventsPerSecond, 0) / this.snapshots.length;
	}
	/**
	* Reset all metrics
	*/
	reset() {
		this.startTime = Date.now();
		this.totalPublished = 0;
		this.totalDropped = 0;
		this.totalSampled = 0;
		this.totalDeduplicated = 0;
		this.eventTimestamps = [];
		this.snapshots = [];
	}
};
let globalMetrics = null;
function getGlobalMetrics() {
	if (!globalMetrics) globalMetrics = new MetricsCollector();
	return globalMetrics;
}
function resetGlobalMetrics() {
	globalMetrics = null;
}
// src/core/config.ts
const DEFAULT_RATE_LIMIT_CONFIG = {
	enabled: false,
	maxEventsPerSecond: 1e3,
	samplingRate: .1,
	strategy: "sample",
	bufferSize: 100
};
const DEFAULT_DEDUP_CONFIG = {
	enabled: false,
	windowMs: 5e3,
	fields: [
		"message",
		"scope",
		"level"
	],
	maxCacheSize: 1e3
};
const DEFAULT_CIRCUIT_BREAKER_CONFIG = {
	enabled: false,
	failureThreshold: 5,
	resetTimeout: 3e4,
	successThreshold: 3
};
const DEFAULT_CONFIG = {
	enableCallsite: true,
	enableEnvInfo: true,
	enableStateSnapshot: false,
	enableCausalLinks: true,
	enableMetrics: true,
	enableConsole: true,
	stateSelectors: [],
	maxBufferSize: 1e3,
	logLevel: "info",
	appVersion: "1.0.0",
	pollingInterval: 250,
	customLevels: [],
	rateLimiting: DEFAULT_RATE_LIMIT_CONFIG,
	deduplication: DEFAULT_DEDUP_CONFIG,
	circuitBreaker: DEFAULT_CIRCUIT_BREAKER_CONFIG
};
// src/bus/eventBus.ts
var SimpleEventBus = class {
	subscribers = [];
	middleware = [];
	buffer = [];
	maxBufferSize;
	rateLimiter;
	deduplicator;
	circuitBreaker;
	metrics;
	enableMetrics;
	constructor(config = {}) {
		if (typeof config === "number") config = { maxBufferSize: config };
		this.maxBufferSize = config.maxBufferSize || 1e3;
		this.enableMetrics = config.enableMetrics ?? true;
		this.rateLimiter = new RateLimiter({
			...DEFAULT_RATE_LIMIT_CONFIG,
			...config.rateLimiting
		});
		this.deduplicator = new Deduplicator({
			...DEFAULT_DEDUP_CONFIG,
			...config.deduplication
		});
		this.circuitBreaker = new CircuitBreaker({
			...DEFAULT_CIRCUIT_BREAKER_CONFIG,
			...config.circuitBreaker
		}, { onStateChange: (state) => {
			if (this.enableMetrics) this.metrics.setCircuitState(state);
		} });
		this.metrics = new MetricsCollector();
	}
	publish(entry) {
		if (!entry.__internal?.isReplay && !entry.skipDedup) {
			if (this.deduplicator.isDuplicate(entry).isDuplicate) {
				if (this.enableMetrics) this.metrics.recordDeduplicated();
				return;
			}
		}
		if (!entry.__internal?.isReplay && !entry.skipRateLimit) {
			const rateLimitResult = this.rateLimiter.shouldAllow(entry);
			if (!rateLimitResult.allowed) {
				if (this.enableMetrics) this.metrics.recordDropped();
				return;
			}
			if (rateLimitResult.sampled) {
				entry.__internal = entry.__internal || {};
				entry.__internal.sampled = true;
				if (this.enableMetrics) this.metrics.recordSampled();
			}
		}
		try {
			this.circuitBreaker.executeSync(() => {
				this.doPublish(entry);
			});
			if (this.enableMetrics) {
				this.metrics.recordPublished();
				this.metrics.setBufferSize(this.buffer.length);
				this.metrics.setSubscriberCount(this.subscribers.length);
			}
		} catch {
			if (this.enableMetrics) this.metrics.recordDropped();
		}
	}
	doPublish(entry) {
		let index = 0;
		const runNext = () => {
			if (index >= this.middleware.length) {
				this.subscribers.forEach((sub) => sub(entry));
				this.addToBuffer(entry);
				return;
			}
			const mw = this.middleware[index];
			index++;
			mw(entry, runNext);
		};
		runNext();
	}
	subscribe(fn) {
		this.subscribers.push(fn);
		if (this.enableMetrics) this.metrics.setSubscriberCount(this.subscribers.length);
		return () => {
			const idx = this.subscribers.indexOf(fn);
			if (idx >= 0) {
				this.subscribers.splice(idx, 1);
				if (this.enableMetrics) this.metrics.setSubscriberCount(this.subscribers.length);
			}
		};
	}
	use(middleware) {
		this.middleware.push(middleware);
	}
	getReplayBuffer() {
		return [...this.buffer];
	}
	getMetrics() {
		return this.metrics.getBusMetrics();
	}
	/**
	* Get the rate limiter instance for advanced configuration
	*/
	getRateLimiter() {
		return this.rateLimiter;
	}
	/**
	* Get the deduplicator instance for advanced configuration
	*/
	getDeduplicator() {
		return this.deduplicator;
	}
	/**
	* Get the circuit breaker instance for advanced configuration
	*/
	getCircuitBreaker() {
		return this.circuitBreaker;
	}
	/**
	* Clear the event buffer
	*/
	clearBuffer() {
		this.buffer.length = 0;
		if (this.enableMetrics) this.metrics.setBufferSize(0);
	}
	/**
	* Reset all state
	*/
	reset() {
		this.buffer.length = 0;
		this.middleware.length = 0;
		this.rateLimiter.reset();
		this.deduplicator.reset();
		this.circuitBreaker.reset();
		this.metrics.reset();
	}
	addToBuffer(entry) {
		this.buffer.push(entry);
		if (this.buffer.length > this.maxBufferSize) this.buffer.shift();
	}
};
// src/core/utils/ids.ts
let counter = 0;
const base = Date.now().toString(36);
function generateId() {
	return `${base}-${++counter}`;
}
// src/core/utils/time.ts
function now() {
	return Date.now();
}
function formatTimestamp(ts) {
	return new Date(ts).toISOString();
}
// src/core/utils/stacktrace.ts
function extractCallsite(depth = 2) {
	try {
		const stack = (/* @__PURE__ */ new Error()).stack;
		if (!stack) return void 0;
		const callerLine = stack.split("\n")[depth];
		if (!callerLine) return void 0;
		const match = callerLine.match(/at\s+(.+?)\s+\((.+?):(\d+):(\d+)\)/) || callerLine.match(/at\s+(.+?):(\d+):(\d+)/);
		if (match) {
			const [, func, file, line, column] = match;
			return `${file}:${line}:${column}${func ? ` (${func})` : ""}`;
		}
		return callerLine.trim();
	} catch {
		return;
	}
}
// src/enrich/env.ts
/**
* Detect the current runtime platform
*/
function detectPlatform() {
	if (typeof globalThis !== "undefined" && "Deno" in globalThis) return "deno";
	if (typeof globalThis !== "undefined" && "Bun" in globalThis) return "bun";
	if (typeof globalThis !== "undefined" && "caches" in globalThis && typeof globalThis.caches === "object" && !("window" in globalThis)) return "cloudflare-workers";
	if (typeof globalThis !== "undefined" && "EdgeRuntime" in globalThis) return "edge";
	if (typeof window !== "undefined" && typeof document !== "undefined") return "browser";
	if (typeof process !== "undefined" && process.versions && process.versions.node) return "node";
	return "unknown";
}
/**
* Get environment information based on the current platform
*/
function getEnvInfo(config) {
	const platform = detectPlatform();
	const env = {
		platform,
		appVersion: config.appVersion
	};
	switch (platform) {
		case "browser":
			if (typeof navigator !== "undefined") env.userAgent = navigator.userAgent;
			if (typeof window !== "undefined") {
				env.url = window.location?.href;
				if (typeof document !== "undefined") env.referrer = document.referrer;
			}
			break;
		case "node":
			if (typeof process !== "undefined") {
				env.nodeVersion = process.version;
				env.arch = process.arch;
				if (process.env.NODE_ENV) env.nodeEnv = process.env.NODE_ENV;
			}
			break;
		case "deno":
			try {
				const Deno = globalThis.Deno;
				if (Deno?.version) {
					env.denoVersion = Deno.version.deno;
					env.v8Version = Deno.version.v8;
					env.typescriptVersion = Deno.version.typescript;
				}
				if (Deno?.build) {
					env.os = Deno.build.os;
					env.arch = Deno.build.arch;
				}
			} catch {}
			break;
		case "bun":
			try {
				const Bun = globalThis.Bun;
				if (Bun?.version) env.bunVersion = Bun.version;
				if (Bun?.revision) env.bunRevision = Bun.revision;
			} catch {}
			break;
		case "cloudflare-workers":
			env.runtime = "cloudflare-workers";
			break;
		case "edge": try {
			env.edgeRuntime = globalThis.EdgeRuntime;
		} catch {}
	}
	return env;
}
// src/enrich/stateSnapshot.ts
/**
* Capture a snapshot of application state using configured selectors
* Now supports named selectors for better organization
*/
function captureStateSnapshot(config) {
	if (!config.stateSelectors || config.stateSelectors.length === 0) return;
	const snapshot = {};
	for (let index = 0; index < config.stateSelectors.length; index++) {
		const selectorConfig = config.stateSelectors[index];
		const selector = typeof selectorConfig === "function" ? selectorConfig : selectorConfig.selector;
		const name = typeof selectorConfig === "function" ? `selector_${index}` : selectorConfig.name || `selector_${index}`;
		try {
			const state = selector();
			if (state !== void 0 && state !== null) snapshot[name] = deepClone(state);
		} catch (err) {
			snapshot[`${name}_error`] = err instanceof Error ? err.message : String(err);
		}
	}
	return Object.keys(snapshot).length > 0 ? snapshot : void 0;
}
/**
* Create a typed state selector
* Provides better type safety for state snapshots
*/
function createStateSelector(name, selector) {
	return {
		name,
		selector
	};
}
/**
* Merge multiple state snapshots
*/
function mergeSnapshots(...snapshots) {
	const merged = {};
	for (const snapshot of snapshots) if (snapshot) Object.assign(merged, snapshot);
	return merged;
}
/**
* Compare two state snapshots and return differences
*/
function diffSnapshots(prev, next) {
	const added = [];
	const removed = [];
	const changed = [];
	const prevKeys = new Set(prev ? Object.keys(prev) : []);
	const nextKeys = new Set(next ? Object.keys(next) : []);
	for (const key of nextKeys) if (!prevKeys.has(key)) added.push(key);
	for (const key of prevKeys) if (!nextKeys.has(key)) removed.push(key);
	for (const key of prevKeys) if (nextKeys.has(key) && prev && next) {
		if (JSON.stringify(prev[key]) !== JSON.stringify(next[key])) changed.push(key);
	}
	return {
		added,
		removed,
		changed
	};
}
// src/enrich/causal.ts
var CausalGraph = class {
	nodes = /* @__PURE__ */ new Map();
	scopeLastEvent = /* @__PURE__ */ new Map();
	globalLastEvent;
	maxNodes = 1e4;
	/**
	* Add a new event to the causal graph
	*/
	addEvent(eventId, scope, causeEventIds) {
		const node = {
			eventId,
			scope,
			timestamp: Date.now(),
			causes: causeEventIds || [],
			effects: []
		};
		if (causeEventIds) for (const causeId of causeEventIds) {
			const causeNode = this.nodes.get(causeId);
			if (causeNode) causeNode.effects.push(eventId);
		}
		this.nodes.set(eventId, node);
		this.scopeLastEvent.set(scope, eventId);
		this.globalLastEvent = eventId;
		if (this.nodes.size > this.maxNodes) this.pruneOldest(Math.floor(this.maxNodes * .1));
	}
	/**
	* Get the causal link for a new event
	*/
	getCausalLink(scope, previousEventId) {
		if (previousEventId) return previousEventId;
		return this.scopeLastEvent.get(scope) || this.globalLastEvent;
	}
	/**
	* Get all causes (direct and transitive) for an event
	*/
	getCauses(eventId, depth = 1e400) {
		const causes = /* @__PURE__ */ new Set();
		const visited = /* @__PURE__ */ new Set();
		const traverse = (id, currentDepth) => {
			if (visited.has(id) || currentDepth > depth) return;
			visited.add(id);
			const node = this.nodes.get(id);
			if (!node) return;
			for (const causeId of node.causes) {
				causes.add(causeId);
				traverse(causeId, currentDepth + 1);
			}
		};
		traverse(eventId, 0);
		return Array.from(causes);
	}
	/**
	* Get all effects (direct and transitive) for an event
	*/
	getEffects(eventId, depth = 1e400) {
		const effects = /* @__PURE__ */ new Set();
		const visited = /* @__PURE__ */ new Set();
		const traverse = (id, currentDepth) => {
			if (visited.has(id) || currentDepth > depth) return;
			visited.add(id);
			const node = this.nodes.get(id);
			if (!node) return;
			for (const effectId of node.effects) {
				effects.add(effectId);
				traverse(effectId, currentDepth + 1);
			}
		};
		traverse(eventId, 0);
		return Array.from(effects);
	}
	/**
	* Get the causal chain from root to an event
	*/
	getCausalChain(eventId) {
		const chain = [];
		let currentId = eventId;
		const visited = /* @__PURE__ */ new Set();
		while (currentId && !visited.has(currentId)) {
			visited.add(currentId);
			chain.unshift(currentId);
			const node = this.nodes.get(currentId);
			if (!node || node.causes.length === 0) break;
			currentId = node.causes[0];
		}
		return chain;
	}
	/**
	* Get node information
	*/
	getNode(eventId) {
		return this.nodes.get(eventId);
	}
	/**
	* Check if two events are causally related
	*/
	areCausallyRelated(eventId1, eventId2) {
		const causes1 = this.getCauses(eventId1);
		const effects1 = this.getEffects(eventId1);
		return causes1.includes(eventId2) || effects1.includes(eventId2);
	}
	/**
	* Get events in the same scope
	*/
	getEventsByScope(scope) {
		const events = [];
		for (const [id, node] of this.nodes) if (node.scope === scope) events.push(id);
		return events;
	}
	/**
	* Prune oldest nodes to stay within memory limits
	*/
	pruneOldest(count) {
		const sortedNodes = Array.from(this.nodes.entries()).sort(([, a], [, b]) => a.timestamp - b.timestamp).slice(0, count);
		for (const [id] of sortedNodes) {
			const node = this.nodes.get(id);
			if (node) {
				for (const causeId of node.causes) {
					const causeNode = this.nodes.get(causeId);
					if (causeNode) causeNode.effects = causeNode.effects.filter((e) => e !== id);
				}
				for (const effectId of node.effects) {
					const effectNode = this.nodes.get(effectId);
					if (effectNode) effectNode.causes = effectNode.causes.filter((c) => c !== id);
				}
			}
			this.nodes.delete(id);
		}
	}
	/**
	* Clear all causal links
	*/
	clear() {
		this.nodes.clear();
		this.scopeLastEvent.clear();
		this.globalLastEvent = void 0;
	}
	/**
	* Get statistics about the causal graph
	*/
	getStats() {
		let totalCauses = 0;
		let totalEffects = 0;
		for (const node of this.nodes.values()) {
			totalCauses += node.causes.length;
			totalEffects += node.effects.length;
		}
		const count = this.nodes.size || 1;
		return {
			nodeCount: this.nodes.size,
			avgCauses: totalCauses / count,
			avgEffects: totalEffects / count
		};
	}
};
const globalCausalGraph = new CausalGraph();
const scopeLastEvent = /* @__PURE__ */ new Map();
function getCausalLink(scope, previousEventId) {
	return globalCausalGraph.getCausalLink(scope, previousEventId);
}
function updateCausalLink(scope, eventId, causeEventIds) {
	globalCausalGraph.addEvent(eventId, scope, causeEventIds);
	scopeLastEvent.set(scope, eventId);
}
function clearCausalLinks() {
	globalCausalGraph.clear();
	scopeLastEvent.clear();
}
function getCausalGraph() {
	return globalCausalGraph;
}
const causalGraph = {
	getCauses: (eventId, depth) => globalCausalGraph.getCauses(eventId, depth),
	getEffects: (eventId, depth) => globalCausalGraph.getEffects(eventId, depth),
	getCausalChain: (eventId) => globalCausalGraph.getCausalChain(eventId),
	areCausallyRelated: (eventId1, eventId2) => globalCausalGraph.areCausallyRelated(eventId1, eventId2),
	getEventsByScope: (scope) => globalCausalGraph.getEventsByScope(scope),
	getStats: () => globalCausalGraph.getStats()
};
// src/enrich/enrichEvent.ts
function enrichEvent(input, config, previousEventId) {
	const id = generateId();
	const timestamp = now();
	const tags = [...input.inheritedTags || [], ...input.options?.tags || []];
	const entry = {
		id,
		timestamp,
		level: input.level,
		scope: input.scope,
		message: input.message,
		tags,
		cause: input.inheritedCause || input.options?.cause,
		causeEventId: input.inheritedCauseEventId || input.options?.causeEventId,
		suggest: input.options?.suggest
	};
	if (input.options?.state) entry.state = { ...input.options.state };
	if (config.enableCallsite && !entry.__internal?.isReplay) entry.callsite = extractCallsite(4);
	if (config.enableEnvInfo && !entry.__internal?.isReplay) entry.env = getEnvInfo(config);
	if (config.enableStateSnapshot && !entry.__internal?.isReplay) {
		const snapshot = captureStateSnapshot(config);
		if (snapshot) entry.state = {
			...entry.state,
			...snapshot
		};
	}
	if (config.enableCausalLinks && !entry.__internal?.isReplay) {
		const causalLink = getCausalLink(input.scope, previousEventId);
		if (causalLink) entry.previousEventId = causalLink;
	}
	return entry;
}
// src/watch/watcherEngine.ts
var WatcherEngine = class {
	logger;
	config;
	watchers = /* @__PURE__ */ new Map();
	whenHandlers = /* @__PURE__ */ new Map();
	circuitBreaker;
	disposed = false;
	constructor(logger, config) {
		this.logger = logger;
		this.config = config;
		this.circuitBreaker = new CircuitBreaker({
			...DEFAULT_CIRCUIT_BREAKER_CONFIG,
			enabled: config.circuitBreaker?.enabled ?? false,
			...config.circuitBreaker
		}, {
			onOpen: () => {
				this.logger.warn("WatcherEngine circuit breaker opened: too many errors", { tags: ["watcher", "circuit-breaker"] });
			},
			onClose: () => {
				this.logger.info("WatcherEngine circuit breaker closed: recovered", { tags: ["watcher", "circuit-breaker"] });
			}
		});
	}
	watch(source, label) {
		if (this.disposed) throw new Error("WatcherEngine has been disposed");
		const id = this.generateId();
		const getValue = typeof source === "function" ? source : () => source;
		const handle = {
			id,
			getValue,
			label,
			lastValue: void 0,
			errorCount: 0,
			disposed: false
		};
		const check = () => {
			if (handle.disposed || this.disposed) return;
			try {
				this.circuitBreaker.executeSync(() => {
					const currentValue = getValue();
					if (!deepEqual(currentValue, handle.lastValue)) {
						const changeLabel = label || `watch_${id}`;
						let message;
						if (typeof currentValue === "object" && currentValue !== null) message = `${changeLabel}: state changed`;
						else message = `${changeLabel}: ${this.formatValue(handle.lastValue)} -> ${this.formatValue(currentValue)}`;
						this.logger.info(message, {
							tags: ["watch"],
							state: {
								[`${changeLabel}_prev`]: deepClone(handle.lastValue),
								[`${changeLabel}_current`]: deepClone(currentValue)
							}
						});
						handle.lastValue = deepClone(currentValue);
					}
					handle.errorCount = 0;
				});
			} catch (err) {
				handle.errorCount++;
				if (handle.errorCount <= 3 || handle.errorCount % 10 === 0) this.logger.error(`Watch error for ${label || id} (count: ${handle.errorCount})`, {
					tags: ["watch", "error"],
					state: { error: err instanceof Error ? err.message : String(err) }
				});
				if (handle.errorCount >= 50) {
					this.logger.error(`Watch ${label || id} disposed due to repeated errors`, { tags: [
						"watch",
						"error",
						"auto-disposed"
					] });
					this.disposeWatcher(id);
				}
			}
		};
		check();
		handle.intervalId = setInterval(check, this.config.pollingInterval || 250);
		this.watchers.set(id, handle);
		return { dispose: () => this.disposeWatcher(id) };
	}
	when(source, predicate, onTrigger) {
		if (this.disposed) throw new Error("WatcherEngine has been disposed");
		const id = this.generateId();
		const getValue = typeof source === "function" ? source : () => source;
		const handler = {
			id,
			getValue,
			predicate,
			onTrigger,
			lastValue: void 0,
			intervalId: null,
			errorCount: 0,
			disposed: false
		};
		const check = () => {
			if (handler.disposed || this.disposed) return;
			try {
				this.circuitBreaker.executeSync(() => {
					const currentValue = getValue();
					const prevClone = handler.lastValue !== void 0 ? deepClone(handler.lastValue) : void 0;
					const currClone = deepClone(currentValue);
					if (predicate(prevClone, currClone)) onTrigger(currClone, prevClone);
					handler.lastValue = currClone;
					handler.errorCount = 0;
				});
			} catch (err) {
				handler.errorCount++;
				if (handler.errorCount <= 3 || handler.errorCount % 10 === 0) this.logger.error(`When condition error for ${id} (count: ${handler.errorCount})`, {
					tags: ["when", "error"],
					state: { error: err instanceof Error ? err.message : String(err) }
				});
				if (handler.errorCount >= 50) {
					this.logger.error(`When handler ${id} disposed due to repeated errors`, { tags: [
						"when",
						"error",
						"auto-disposed"
					] });
					this.disposeWhenHandler(id);
				}
			}
		};
		handler.intervalId = setInterval(check, this.config.pollingInterval || 250);
		this.whenHandlers.set(id, handler);
		return { dispose: () => this.disposeWhenHandler(id) };
	}
	disposeWatcher(id) {
		const watcher = this.watchers.get(id);
		if (watcher) {
			watcher.disposed = true;
			if (watcher.intervalId) clearInterval(watcher.intervalId);
			this.watchers.delete(id);
		}
	}
	disposeWhenHandler(id) {
		const handler = this.whenHandlers.get(id);
		if (handler) {
			handler.disposed = true;
			if (handler.intervalId) clearInterval(handler.intervalId);
			this.whenHandlers.delete(id);
		}
	}
	generateId() {
		return Math.random().toString(36).substring(2, 11);
	}
	formatValue(value) {
		if (value === void 0) return "undefined";
		if (value === null) return "null";
		if (typeof value === "string") return `"${value}"`;
		if (typeof value === "number" || typeof value === "boolean") return String(value);
		if (Array.isArray(value)) return `Array(${value.length})`;
		if (typeof value === "object") return `Object(${Object.keys(value).length} keys)`;
		return String(value);
	}
	/**
	* Get the number of active watchers
	*/
	getWatcherCount() {
		return this.watchers.size + this.whenHandlers.size;
	}
	/**
	* Get circuit breaker state
	*/
	getCircuitState() {
		return this.circuitBreaker.getState();
	}
	/**
	* Dispose all watchers and clean up
	*/
	dispose() {
		if (this.disposed) return;
		this.disposed = true;
		this.watchers.forEach((watcher) => {
			watcher.disposed = true;
			if (watcher.intervalId) clearInterval(watcher.intervalId);
		});
		this.whenHandlers.forEach((handler) => {
			handler.disposed = true;
			if (handler.intervalId) clearInterval(handler.intervalId);
		});
		this.watchers.clear();
		this.whenHandlers.clear();
	}
	/**
	* Check if the engine has been disposed
	*/
	isDisposed() {
		return this.disposed;
	}
};
// src/logger/createLogger.ts
const BUILTIN_LEVELS$1 = {
	debug: 0,
	info: 1,
	warn: 2,
	error: 3
};
var ScopedLogger = class ScopedLogger {
	scope;
	config;
	bus;
	lastEventId;
	inheritedTags = [];
	inheritedCause;
	inheritedCauseEventId;
	watcherEngine;
	disposed = false;
	levelSeverities;
	constructor(scope, config, bus, lastEventId) {
		this.scope = scope;
		this.config = config;
		this.bus = bus;
		this.lastEventId = lastEventId;
		this.watcherEngine = new WatcherEngine(this, config);
		this.levelSeverities = { ...BUILTIN_LEVELS$1 };
		if (config.customLevels) for (const level of config.customLevels) this.levelSeverities[level.name] = level.severity;
	}
	event(message, options) {
		this.log("info", message, options);
	}
	info(message, options) {
		this.log("info", message, options);
	}
	warn(message, options) {
		this.log("warn", message, options);
	}
	error(message, options) {
		this.log("error", message, options);
	}
	debug(message, options) {
		this.log("debug", message, options);
	}
	/**
	* Log with any level (built-in or custom)
	*/
	log(level, message, options) {
		if (this.disposed) {
			console.warn(`Attempted to log on disposed logger (scope: ${this.scope})`);
			return;
		}
		if (!(level in this.levelSeverities)) {
			console.warn(`Unknown log level: ${level}, defaulting to info`);
			level = "info";
		}
		const minLevel = this.config.logLevel || "info";
		const minSeverity = this.levelSeverities[minLevel] ?? 1;
		if ((this.levelSeverities[level] ?? 1) < minSeverity) return;
		const entry = enrichEvent({
			level,
			scope: this.scope,
			message,
			options,
			inheritedTags: this.inheritedTags,
			inheritedCause: this.inheritedCause,
			inheritedCauseEventId: this.inheritedCauseEventId
		}, this.config, this.lastEventId);
		const causeEventIds = this.inheritedCauseEventId ? [this.inheritedCauseEventId] : void 0;
		updateCausalLink(this.scope, entry.id, causeEventIds);
		this.lastEventId = entry.id;
		this.bus.publish(entry);
	}
	tag(...tags) {
		const newLogger = new ScopedLogger(this.scope, this.config, this.bus, this.lastEventId);
		newLogger.inheritedTags = [...this.inheritedTags, ...tags];
		newLogger.inheritedCause = this.inheritedCause;
		newLogger.inheritedCauseEventId = this.inheritedCauseEventId;
		return newLogger;
	}
	causedBy(messageOrEvent) {
		const newLogger = new ScopedLogger(this.scope, this.config, this.bus, this.lastEventId);
		newLogger.inheritedTags = [...this.inheritedTags];
		if (typeof messageOrEvent === "string") newLogger.inheritedCause = messageOrEvent;
		else {
			newLogger.inheritedCause = messageOrEvent.message;
			newLogger.inheritedCauseEventId = messageOrEvent.id;
		}
		return newLogger;
	}
	watch(source, label) {
		if (this.disposed) throw new Error(`Cannot create watch on disposed logger (scope: ${this.scope})`);
		return this.watcherEngine.watch(source, label);
	}
	when(source, predicate, onTrigger) {
		if (this.disposed) throw new Error(`Cannot create when handler on disposed logger (scope: ${this.scope})`);
		return this.watcherEngine.when(source, predicate, onTrigger);
	}
	/**
	* Get the number of active watchers on this logger
	*/
	getWatcherCount() {
		return this.watcherEngine.getWatcherCount();
	}
	/**
	* Dispose this logger and all its watchers
	*/
	dispose() {
		if (this.disposed) return;
		this.disposed = true;
		this.watcherEngine.dispose();
	}
	/**
	* Check if this logger has been disposed
	*/
	isDisposed() {
		return this.disposed;
	}
};
// src/core/validation.ts
const VALID_LOG_LEVELS = [
	"debug",
	"info",
	"warn",
	"error"
];
function validateConfig(config) {
	const errors = [];
	const warnings = [];
	if (config.enableCallsite !== void 0 && typeof config.enableCallsite !== "boolean") errors.push("enableCallsite must be a boolean");
	if (config.enableEnvInfo !== void 0 && typeof config.enableEnvInfo !== "boolean") errors.push("enableEnvInfo must be a boolean");
	if (config.enableStateSnapshot !== void 0 && typeof config.enableStateSnapshot !== "boolean") errors.push("enableStateSnapshot must be a boolean");
	if (config.enableCausalLinks !== void 0 && typeof config.enableCausalLinks !== "boolean") errors.push("enableCausalLinks must be a boolean");
	if (config.stateSelectors !== void 0) {
		if (!Array.isArray(config.stateSelectors)) errors.push("stateSelectors must be an array");
		else config.stateSelectors.forEach((selector, index) => {
			if (typeof selector !== "function") errors.push(`stateSelectors[${index}] must be a function`);
		});
	}
	if (config.maxBufferSize !== void 0) {
		if (typeof config.maxBufferSize !== "number") errors.push("maxBufferSize must be a number");
		else if (config.maxBufferSize < 1) errors.push("maxBufferSize must be at least 1");
		else if (config.maxBufferSize > 1e5) warnings.push("maxBufferSize is very large (>100000), this may cause memory issues");
	}
	if (config.logLevel !== void 0) {
		if (!VALID_LOG_LEVELS.includes(config.logLevel)) errors.push(`logLevel must be one of: ${VALID_LOG_LEVELS.join(", ")}`);
	}
	if (config.appVersion !== void 0 && typeof config.appVersion !== "string") errors.push("appVersion must be a string");
	if (config.pollingInterval !== void 0) {
		if (typeof config.pollingInterval !== "number") errors.push("pollingInterval must be a number");
		else if (config.pollingInterval < 10) errors.push("pollingInterval must be at least 10ms");
		else if (config.pollingInterval < 50) warnings.push("pollingInterval is very low (<50ms), this may impact performance");
	}
	if (config.rateLimiting !== void 0) {
		if (typeof config.rateLimiting !== "object" || config.rateLimiting === null) errors.push("rateLimiting must be an object");
		else {
			const rl = config.rateLimiting;
			if (rl.enabled !== void 0 && typeof rl.enabled !== "boolean") errors.push("rateLimiting.enabled must be a boolean");
			if (rl.maxEventsPerSecond !== void 0) {
				if (typeof rl.maxEventsPerSecond !== "number") errors.push("rateLimiting.maxEventsPerSecond must be a number");
				else if (rl.maxEventsPerSecond < 1) errors.push("rateLimiting.maxEventsPerSecond must be at least 1");
			}
			if (rl.samplingRate !== void 0) {
				if (typeof rl.samplingRate !== "number") errors.push("rateLimiting.samplingRate must be a number");
				else if (rl.samplingRate < 0 || rl.samplingRate > 1) errors.push("rateLimiting.samplingRate must be between 0 and 1");
			}
		}
	}
	if (config.deduplication !== void 0) {
		if (typeof config.deduplication !== "object" || config.deduplication === null) errors.push("deduplication must be an object");
		else {
			const dd = config.deduplication;
			if (dd.enabled !== void 0 && typeof dd.enabled !== "boolean") errors.push("deduplication.enabled must be a boolean");
			if (dd.windowMs !== void 0) {
				if (typeof dd.windowMs !== "number") errors.push("deduplication.windowMs must be a number");
				else if (dd.windowMs < 100) errors.push("deduplication.windowMs must be at least 100ms");
			}
			if (dd.fields !== void 0) {
				if (!Array.isArray(dd.fields)) errors.push("deduplication.fields must be an array");
				else {
					const validFields = [
						"message",
						"scope",
						"level",
						"tags",
						"state"
					];
					dd.fields.forEach((field, index) => {
						if (typeof field !== "string") errors.push(`deduplication.fields[${index}] must be a string`);
						else if (!validFields.includes(field)) errors.push(`deduplication.fields[${index}] "${field}" is not a valid field. Valid fields: ${validFields.join(", ")}`);
					});
				}
			}
		}
	}
	if (config.customLevels !== void 0) {
		if (!Array.isArray(config.customLevels)) errors.push("customLevels must be an array");
		else {
			const seenNames = /* @__PURE__ */ new Set();
			const reservedNames = ["log", "event"];
			config.customLevels.forEach((level, index) => {
				if (typeof level.name !== "string" || level.name.trim() === "") errors.push(`customLevels[${index}].name must be a non-empty string`);
				else {
					if (seenNames.has(level.name)) errors.push(`customLevels[${index}].name "${level.name}" is a duplicate`);
					seenNames.add(level.name);
					if (reservedNames.includes(level.name.toLowerCase())) errors.push(`customLevels[${index}].name "${level.name}" is a reserved method name`);
					if (VALID_LOG_LEVELS.includes(level.name)) warnings.push(`customLevels[${index}].name "${level.name}" shadows a built-in level`);
				}
				if (typeof level.severity !== "number") errors.push(`customLevels[${index}].severity must be a number`);
			});
		}
	}
	return {
		valid: errors.length === 0,
		errors,
		warnings
	};
}
/**
* Throws an error if config is invalid
*/
function assertValidConfig(config) {
	const result = validateConfig(config);
	if (!result.valid) throw new Error(`Invalid Satori configuration:\n${result.errors.join("\n")}`);
}
// src/persistence/adapters.ts
/**
* In-memory persistence adapter (useful for testing)
*/
var MemoryAdapter = class {
	name = "memory";
	store = [];
	maxSize;
	constructor(maxSize = 1e4) {
		this.maxSize = maxSize;
	}
	async write(entries) {
		this.store.push(...entries);
		if (this.store.length > this.maxSize) this.store = this.store.slice(-this.maxSize);
	}
	async read(options) {
		let results = [...this.store];
		if (options?.startTime) results = results.filter((e) => e.timestamp >= options.startTime);
		if (options?.endTime) results = results.filter((e) => e.timestamp <= options.endTime);
		if (options?.levels?.length) results = results.filter((e) => options.levels.includes(e.level));
		if (options?.scopes?.length) results = results.filter((e) => options.scopes.includes(e.scope));
		if (options?.offset) results = results.slice(options.offset);
		if (options?.limit) results = results.slice(0, options.limit);
		return results;
	}
	async clear() {
		this.store = [];
	}
	async close() {}
	getSize() {
		return this.store.length;
	}
};
/**
* LocalStorage persistence adapter (browser only)
*/
var LocalStorageAdapter = class {
	name = "localStorage";
	storageKey;
	maxSize;
	constructor(storageKey = "satori_logs", maxSize = 1e3) {
		this.storageKey = storageKey;
		this.maxSize = maxSize;
	}
	async write(entries) {
		if (typeof localStorage === "undefined") throw new Error("localStorage is not available in this environment");
		const trimmed = [...await this.read(), ...entries].slice(-this.maxSize);
		localStorage.setItem(this.storageKey, JSON.stringify(trimmed));
	}
	async read(options) {
		if (typeof localStorage === "undefined") return [];
		const stored = localStorage.getItem(this.storageKey);
		if (!stored) return [];
		let results;
		try {
			results = JSON.parse(stored);
		} catch {
			return [];
		}
		if (options?.startTime) results = results.filter((e) => e.timestamp >= options.startTime);
		if (options?.endTime) results = results.filter((e) => e.timestamp <= options.endTime);
		if (options?.levels?.length) results = results.filter((e) => options.levels.includes(e.level));
		if (options?.scopes?.length) results = results.filter((e) => options.scopes.includes(e.scope));
		if (options?.offset) results = results.slice(options.offset);
		if (options?.limit) results = results.slice(0, options.limit);
		return results;
	}
	async clear() {
		if (typeof localStorage !== "undefined") localStorage.removeItem(this.storageKey);
	}
	async close() {}
};
/**
* IndexedDB persistence adapter (browser only, larger capacity)
*/
var IndexedDBAdapter = class {
	name = "indexedDB";
	dbName;
	storeName = "logs";
	db = null;
	maxSize;
	constructor(dbName = "satori", maxSize = 1e5) {
		this.dbName = dbName;
		this.maxSize = maxSize;
	}
	async getDB() {
		if (this.db) return this.db;
		return new Promise((resolve, reject) => {
			if (typeof indexedDB === "undefined") {
				reject(/* @__PURE__ */ new Error("IndexedDB is not available in this environment"));
				return;
			}
			const request = indexedDB.open(this.dbName, 1);
			request.onerror = () => reject(request.error);
			request.onsuccess = () => {
				this.db = request.result;
				resolve(this.db);
			};
			request.onupgradeneeded = () => {
				const db = request.result;
				if (!db.objectStoreNames.contains(this.storeName)) {
					const store = db.createObjectStore(this.storeName, { keyPath: "id" });
					store.createIndex("timestamp", "timestamp");
					store.createIndex("level", "level");
					store.createIndex("scope", "scope");
				}
			};
		});
	}
	async write(entries) {
		const db = await this.getDB();
		return new Promise((resolve, reject) => {
			const transaction = db.transaction(this.storeName, "readwrite");
			const store = transaction.objectStore(this.storeName);
			for (const entry of entries) store.put(entry);
			transaction.oncomplete = () => resolve();
			transaction.onerror = () => reject(transaction.error);
		});
	}
	async read(options) {
		const db = await this.getDB();
		return new Promise((resolve, reject) => {
			const index = db.transaction(this.storeName, "readonly").objectStore(this.storeName).index("timestamp");
			const results = [];
			const request = index.openCursor();
			request.onsuccess = () => {
				const cursor = request.result;
				if (cursor) {
					const entry = cursor.value;
					let include = true;
					if (options?.startTime && entry.timestamp < options.startTime) include = false;
					if (options?.endTime && entry.timestamp > options.endTime) include = false;
					if (options?.levels?.length && !options.levels.includes(entry.level)) include = false;
					if (options?.scopes?.length && !options.scopes.includes(entry.scope)) include = false;
					if (include) results.push(entry);
					cursor.continue();
				} else {
					let finalResults = results;
					if (options?.offset) finalResults = finalResults.slice(options.offset);
					if (options?.limit) finalResults = finalResults.slice(0, options.limit);
					resolve(finalResults);
				}
			};
			request.onerror = () => reject(request.error);
		});
	}
	async clear() {
		const db = await this.getDB();
		return new Promise((resolve, reject) => {
			const request = db.transaction(this.storeName, "readwrite").objectStore(this.storeName).clear();
			request.onsuccess = () => resolve();
			request.onerror = () => reject(request.error);
		});
	}
	async close() {
		if (this.db) {
			this.db.close();
			this.db = null;
		}
	}
};
/**
* Console adapter (logs to console, useful for debugging)
*/
var ConsoleAdapter = class {
	name = "console";
	inMemory = [];
	async write(entries) {
		for (const entry of entries) {
			const level = entry.level;
			(console[level === "debug" ? "log" : level] ?? console.log)(`[${entry.scope}] ${entry.message}`, entry);
			this.inMemory.push(entry);
		}
	}
	async read() {
		return [...this.inMemory];
	}
	async clear() {
		this.inMemory = [];
	}
	async close() {}
};
/**
* Persistence manager for batched writes
*/
var PersistenceManager = class {
	buffer = [];
	flushTimer = null;
	config;
	constructor(config) {
		this.config = config;
		if (config.enabled && config.flushInterval) this.startAutoFlush();
	}
	/**
	* Add an entry to the persistence buffer
	*/
	add(entry) {
		if (!this.config.enabled) return;
		this.buffer.push(entry);
		if (this.config.batchSize && this.buffer.length >= this.config.batchSize) this.flush();
	}
	/**
	* Flush the buffer to the adapter
	*/
	async flush() {
		if (this.buffer.length === 0) return;
		const toFlush = [...this.buffer];
		this.buffer = [];
		try {
			await this.config.adapter.write(toFlush);
		} catch (error) {
			if (this.buffer.length < 1e4) this.buffer = [...toFlush, ...this.buffer];
			throw error;
		}
	}
	/**
	* Start auto-flush timer
	*/
	startAutoFlush() {
		if (this.flushTimer) return;
		this.flushTimer = setInterval(() => {
			this.flush().catch(console.error);
		}, this.config.flushInterval);
	}
	/**
	* Stop auto-flush and close adapter
	*/
	async close() {
		if (this.flushTimer) {
			clearInterval(this.flushTimer);
			this.flushTimer = null;
		}
		await this.flush();
		await this.config.adapter.close?.();
	}
	/**
	* Get buffer size
	*/
	getBufferSize() {
		return this.buffer.length;
	}
};
// src/logger/createSatori.ts
function createSatori(config = {}) {
	const validation = validateConfig(config);
	if (!validation.valid) throw new Error(`Invalid Satori configuration:\n${validation.errors.join("\n")}`);
	if (validation.warnings.length > 0) console.warn("Satori configuration warnings:", validation.warnings);
	const resolvedConfig = {
		...DEFAULT_CONFIG,
		...config,
		rateLimiting: {
			...DEFAULT_CONFIG.rateLimiting,
			...config.rateLimiting
		},
		deduplication: {
			...DEFAULT_CONFIG.deduplication,
			...config.deduplication
		},
		circuitBreaker: {
			...DEFAULT_CONFIG.circuitBreaker,
			...config.circuitBreaker
		}
	};
	const bus = new SimpleEventBus({
		maxBufferSize: resolvedConfig.maxBufferSize,
		rateLimiting: resolvedConfig.rateLimiting,
		deduplication: resolvedConfig.deduplication,
		circuitBreaker: resolvedConfig.circuitBreaker,
		enableMetrics: resolvedConfig.enableMetrics
	});
	if (!(typeof process !== "undefined" && process.env?.NODE_ENV === "test") && resolvedConfig.enableConsole !== false && typeof console !== "undefined") bus.subscribe((entry) => {
		const level = entry.level;
		(console[level === "debug" ? "log" : level] ?? console.log)(`[${entry.scope}] ${entry.message}`, entry);
	});
	const rootLogger = new ScopedLogger("root", resolvedConfig, bus);
	const loggers = /* @__PURE__ */ new Map();
	loggers.set("root", rootLogger);
	let persistenceManager = null;
	if (resolvedConfig.persistence?.enabled) {
		persistenceManager = new PersistenceManager(resolvedConfig.persistence);
		bus.subscribe((entry) => {
			persistenceManager?.add(entry);
		});
	}
	const metrics = new MetricsCollector();
	const startTime = Date.now();
	return {
		config: resolvedConfig,
		bus,
		rootLogger,
		createLogger(scope) {
			const logger = new ScopedLogger(scope, resolvedConfig, bus);
			loggers.set(scope, logger);
			metrics.setLoggerCount(loggers.size);
			return logger;
		},
		getMetrics() {
			let watcherCount = 0;
			for (const logger of loggers.values()) if (!logger.isDisposed()) watcherCount += logger.getWatcherCount();
			metrics.setWatcherCount(watcherCount);
			return {
				bus: bus.getMetrics(),
				loggerCount: loggers.size,
				watcherCount,
				circuitState: bus.getCircuitBreaker().getState(),
				uptime: Date.now() - startTime
			};
		},
		async flush() {
			if (persistenceManager) await persistenceManager.flush();
		},
		dispose() {
			for (const logger of loggers.values()) logger.dispose();
			loggers.clear();
			const buffer = bus.getReplayBuffer?.();
			if (buffer) buffer.length = 0;
			bus.reset();
			if (persistenceManager) persistenceManager.close().catch(console.error);
		}
	};
}
// src/overlay/filters.ts
const BUILTIN_LEVELS = {
	debug: 0,
	info: 1,
	warn: 2,
	error: 3
};
function filterByLevel(events, minLevel, customLevels) {
	if (!minLevel) return events;
	const levels = { ...BUILTIN_LEVELS };
	if (customLevels) for (const level of customLevels) levels[level.name] = level.severity;
	const minSeverity = levels[minLevel] ?? 1;
	return events.filter((event) => (levels[event.level] ?? 1) >= minSeverity);
}
function filterByScopes(events, scopes) {
	if (scopes.length === 0) return events;
	return events.filter((event) => scopes.includes(event.scope));
}
function filterByScopePattern(events, pattern) {
	const regex = typeof pattern === "string" ? new RegExp(pattern) : pattern;
	return events.filter((event) => regex.test(event.scope));
}
function filterByTags(events, tags) {
	if (tags.length === 0) return events;
	return events.filter((event) => tags.some((tag) => event.tags.includes(tag)));
}
function filterByAllTags(events, tags) {
	if (tags.length === 0) return events;
	return events.filter((event) => tags.every((tag) => event.tags.includes(tag)));
}
function filterByText(events, searchText) {
	if (!searchText || searchText.trim() === "") return events;
	const term = searchText.toLowerCase();
	return events.filter((event) => event.message.toLowerCase().includes(term) || event.scope.toLowerCase().includes(term) || event.tags.some((tag) => tag.toLowerCase().includes(term)));
}
function filterByRegex(events, pattern) {
	const regex = typeof pattern === "string" ? new RegExp(pattern, "i") : pattern;
	return events.filter((event) => regex.test(event.message) || regex.test(event.scope) || event.tags.some((tag) => regex.test(tag)));
}
function filterByTimeRange(events, startTime, endTime) {
	return events.filter((event) => {
		if (startTime && event.timestamp < startTime) return false;
		if (endTime && event.timestamp > endTime) return false;
		return true;
	});
}
function filterByRelativeTime(events, msAgo) {
	const cutoff = Date.now() - msAgo;
	return events.filter((event) => event.timestamp >= cutoff);
}
function filterByCause(events, causeEventId) {
	return events.filter((event) => event.causeEventId === causeEventId);
}
function filterByHasCause(events) {
	return events.filter((event) => event.causeEventId !== void 0);
}
function filterByState(events, predicate) {
	return events.filter((event) => predicate(event.state));
}
function filterByStateKey(events, key) {
	return events.filter((event) => event.state && key in event.state);
}
function filterByStateValue(events, key, value) {
	return events.filter((event) => event.state && event.state[key] === value);
}
function applyAllFilters(events, filters) {
	let filtered = events;
	if ("level" in filters && filters.level) filtered = filterByLevel(filtered, filters.level, filters.customLevels);
	if ("scopes" in filters && filters.scopes && filters.scopes.length > 0) filtered = filterByScopes(filtered, filters.scopes);
	if ("scopePattern" in filters && filters.scopePattern) filtered = filterByScopePattern(filtered, filters.scopePattern);
	if ("tags" in filters && filters.tags && filters.tags.length > 0) filtered = filterByTags(filtered, filters.tags);
	if ("allTags" in filters && filters.allTags && filters.allTags.length > 0) filtered = filterByAllTags(filtered, filters.allTags);
	if ("text" in filters && filters.text) filtered = filterByText(filtered, filters.text);
	if ("regex" in filters && filters.regex) filtered = filterByRegex(filtered, filters.regex);
	const opts = filters;
	if (opts.startTime || opts.endTime) filtered = filterByTimeRange(filtered, opts.startTime, opts.endTime);
	if (opts.relativeTime) filtered = filterByRelativeTime(filtered, opts.relativeTime);
	if (opts.causeEventId) filtered = filterByCause(filtered, opts.causeEventId);
	if (opts.hasCause) filtered = filterByHasCause(filtered);
	if (opts.stateKey) filtered = filterByStateKey(filtered, opts.stateKey);
	if (opts.statePredicate) filtered = filterByState(filtered, opts.statePredicate);
	return filtered;
}
/**
* Group events by a specified field
*/
function groupBy(events, field) {
	const groups = /* @__PURE__ */ new Map();
	for (const event of events) {
		const key = event[field];
		const existing = groups.get(key) || [];
		existing.push(event);
		groups.set(key, existing);
	}
	return groups;
}
/**
* Aggregate events by time buckets
*/
function aggregateByTime(events, bucketSizeMs) {
	const buckets = /* @__PURE__ */ new Map();
	if (events.length === 0) return buckets;
	const base = Math.min(...events.map((e) => e.timestamp));
	for (const event of events) {
		const bucket = Math.floor((event.timestamp - base) / bucketSizeMs) * bucketSizeMs + base;
		const existing = buckets.get(bucket) || [];
		existing.push(event);
		buckets.set(bucket, existing);
	}
	return buckets;
}
/**
* Get event counts by level
*/
function countByLevel(events) {
	const counts = {};
	for (const event of events) counts[event.level] = (counts[event.level] || 0) + 1;
	return counts;
}
/**
* Get event counts by scope
*/
function countByScope(events) {
	const counts = {};
	for (const event of events) counts[event.scope] = (counts[event.scope] || 0) + 1;
	return counts;
}
// src/overlay/state.ts
var OverlayState = class {
	events = [];
	selectedEventId;
	filters = {
		level: void 0,
		scopes: [],
		tags: [],
		text: void 0
	};
	addEvent(event) {
		this.events.push(event);
	}
	getAllEvents() {
		return [...this.events];
	}
	getFilteredEvents() {
		return applyAllFilters(this.events, this.filters);
	}
	selectEvent(id) {
		this.selectedEventId = id;
	}
	getSelectedEventId() {
		return this.selectedEventId;
	}
	getSelectedEvent() {
		if (!this.selectedEventId) return void 0;
		return this.events.find((event) => event.id === this.selectedEventId);
	}
	getEventById(id) {
		return this.events.find((event) => event.id === id);
	}
	setLevelFilter(level) {
		this.filters.level = level;
	}
	getLevelFilter() {
		return this.filters.level;
	}
	setScopeFilter(scopes) {
		this.filters.scopes = [...scopes];
	}
	getScopeFilter() {
		return [...this.filters.scopes];
	}
	setTagFilter(tags) {
		this.filters.tags = [...tags];
	}
	getTagFilter() {
		return [...this.filters.tags];
	}
	setTextFilter(text) {
		this.filters.text = text;
	}
	getTextFilter() {
		return this.filters.text;
	}
	clear() {
		this.events.length = 0;
		this.selectedEventId = void 0;
		this.filters = {
			level: void 0,
			scopes: [],
			tags: [],
			text: void 0
		};
	}
};
// src/overlay/bridge.ts
var OverlayBridge = class {
	eventBus;
	state = new OverlayState();
	unsubscribe;
	constructor(eventBus) {
		this.eventBus = eventBus;
		this.subscribe();
	}
	subscribe() {
		this.unsubscribe = this.eventBus.subscribe((entry) => {
			this.state.addEvent(entry);
		});
	}
	getFilteredEvents() {
		return this.state.getFilteredEvents();
	}
	setLevelFilter(level) {
		this.state.setLevelFilter(level);
	}
	setScopeFilter(scopes) {
		this.state.setScopeFilter(scopes);
	}
	setTagFilter(tags) {
		this.state.setTagFilter(tags);
	}
	setTextFilter(text) {
		this.state.setTextFilter(text);
	}
	selectEvent(id) {
		this.state.selectEvent(id);
	}
	getSelectedEvent() {
		return this.state.getSelectedEvent();
	}
	getEventById(id) {
		return this.state.getEventById(id);
	}
	clearEvents() {
		this.state.clear();
	}
	dispose() {
		if (this.unsubscribe) {
			this.unsubscribe();
			this.unsubscribe = void 0;
		}
		this.state.clear();
	}
	getState() {
		return {
			events: this.state.getAllEvents(),
			filteredEvents: this.state.getFilteredEvents(),
			selectedEventId: this.state.getSelectedEventId(),
			selectedEvent: this.state.getSelectedEvent(),
			filters: {
				level: this.state.getLevelFilter(),
				scopes: this.state.getScopeFilter(),
				tags: this.state.getTagFilter(),
				text: this.state.getTextFilter()
			}
		};
	}
};
// src/bus/middleware.ts
function createLevelFilter(minLevel) {
	const levels = {
		debug: 0,
		info: 1,
		warn: 2,
		error: 3
	};
	const minSeverity = levels[minLevel];
	return (entry, next) => {
		if ((levels[entry.level] ?? 0) >= minSeverity) next();
	};
}
function createTagFilter(allowedTags) {
	return (entry, next) => {
		if (allowedTags.length === 0 || entry.tags.some((tag) => allowedTags.includes(tag))) next();
	};
}
function createScopeFilter(allowedScopes) {
	return (entry, next) => {
		if (allowedScopes.length === 0 || allowedScopes.includes(entry.scope)) next();
	};
}
function createTextFilter(searchTerm) {
	const term = searchTerm.toLowerCase();
	return (entry, next) => {
		if (term === "" || entry.message.toLowerCase().includes(term) || entry.scope.toLowerCase().includes(term) || entry.tags.some((tag) => tag.toLowerCase().includes(term))) next();
	};
}
exports.CircuitBreaker = CircuitBreaker;
exports.CircuitOpenError = CircuitOpenError;
exports.ConsoleAdapter = ConsoleAdapter;
exports.DEFAULT_CIRCUIT_BREAKER_CONFIG = DEFAULT_CIRCUIT_BREAKER_CONFIG;
exports.DEFAULT_CONFIG = DEFAULT_CONFIG;
exports.DEFAULT_DEDUP_CONFIG = DEFAULT_DEDUP_CONFIG;
exports.DEFAULT_RATE_LIMIT_CONFIG = DEFAULT_RATE_LIMIT_CONFIG;
exports.Deduplicator = Deduplicator;
exports.IndexedDBAdapter = IndexedDBAdapter;
exports.LocalStorageAdapter = LocalStorageAdapter;
exports.MemoryAdapter = MemoryAdapter;
exports.MetricsCollector = MetricsCollector;
exports.OverlayBridge = OverlayBridge;
exports.OverlayState = OverlayState;
exports.PersistenceManager = PersistenceManager;
exports.RateLimiter = RateLimiter;
exports.ScopedLogger = ScopedLogger;
exports.SimpleEventBus = SimpleEventBus;
exports.WatcherEngine = WatcherEngine;
exports.aggregateByTime = aggregateByTime;
exports.applyAllFilters = applyAllFilters;
exports.assertValidConfig = assertValidConfig;
exports.captureStateSnapshot = captureStateSnapshot;
exports.causalGraph = causalGraph;
exports.clearCausalLinks = clearCausalLinks;
exports.computeHash = computeHash;
exports.countByLevel = countByLevel;
exports.countByScope = countByScope;
exports.createLevelFilter = createLevelFilter;
exports.createSatori = createSatori;
exports.createScopeFilter = createScopeFilter;
exports.createStateSelector = createStateSelector;
exports.createTagFilter = createTagFilter;
exports.createTextFilter = createTextFilter;
exports.deepClone = deepClone;
exports.deepEqual = deepEqual;
exports.detectPlatform = detectPlatform;
exports.diffSnapshots = diffSnapshots;
exports.extractCallsite = extractCallsite;
exports.filterByAllTags = filterByAllTags;
exports.filterByCause = filterByCause;
exports.filterByHasCause = filterByHasCause;
exports.filterByLevel = filterByLevel;
exports.filterByRegex = filterByRegex;
exports.filterByRelativeTime = filterByRelativeTime;
exports.filterByScopePattern = filterByScopePattern;
exports.filterByScopes = filterByScopes;
exports.filterByState = filterByState;
exports.filterByStateKey = filterByStateKey;
exports.filterByStateValue = filterByStateValue;
exports.filterByTags = filterByTags;
exports.filterByText = filterByText;
exports.filterByTimeRange = filterByTimeRange;
exports.formatTimestamp = formatTimestamp;
exports.generateId = generateId;
exports.getCausalGraph = getCausalGraph;
exports.getCausalLink = getCausalLink;
exports.getEnvInfo = getEnvInfo;
exports.getGlobalMetrics = getGlobalMetrics;
exports.groupBy = groupBy;
exports.mergeSnapshots = mergeSnapshots;
exports.now = now;
exports.resetGlobalMetrics = resetGlobalMetrics;
exports.updateCausalLink = updateCausalLink;
exports.validateConfig = validateConfig;

//# sourceMappingURL=satori.js.map