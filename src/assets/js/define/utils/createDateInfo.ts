/**
 * Creates an object of test that lazily generates a Date instance shared between
 * `timestamp` and `iso8601`, ensuring both values represent the same moment.
 *
 * The shared Date is reset after the current synchronous execution context
 * completes (via microtask), so each call site gets a fresh Date.
 *
 * @file
 *
 * @example
 * Usage:
 *   - Immediate access  → captures the time at the call site (e.g., module load)
 *   - Deferred access   → captures the time when the property is first read
 *     (e.g., inside a `fail` callback invoked during validation)
 */

type DateOfConfigInformation = {
	readonly timestamp: number;  // unix timestamp (ms)
	readonly iso8601  : string;  // ISO 8601 string of the current time
};

/**
 * @returns {DateOfConfigInformation}
 */
export function createDateInfo(): DateOfConfigInformation {
	let date: Date | null = null;

	const get = () => {
		if (!date) {
			date = new Date();

			// Schedule a microtask to reset the cached date.
			// This ensures that all synchronous accesses within the same event loop tick
			// get the exact same timestamp, while future tasks get a fresh one.
			Promise.resolve().then(() => { date = null; });
		}

		return date;
	};

	return {
		get timestamp() { return get().getTime(); },
		get iso8601()   { return get().toISOString(); }
	};
}
