/**
 * Recursively freezes an object and all its nested properties, making it immutable.
 *
 * @file
 * @author       From E
 * @lastModified 2026-08-09
 */

/**
 * Validates the arguments passed to the deepFreeze function.
 *
 * @param  {unknown}   obj      - The object to freeze
 * @param  {unknown}   [strict] - Whether to throw an error if the argument is not an object
 * @throws {TypeError}            Thrown if obj is undefined or null, or if strict is not a boolean
 */
function validateArguments(obj: unknown, strict?: unknown): void {
	if (obj === undefined || obj === null) {
		throw new TypeError(
			`Invalid: argument 'obj' must be a non-undefined or non-null value. typeof ${typeof obj}.`
		);
	}

	if (strict !== undefined && typeof strict !== "boolean") {
		throw new TypeError(
			`Invalid: argument 'strict' must be a boolean. typeof ${typeof strict}.`
		);
	}
}

/**
 * Internal iterative implementation of deepFreeze.
 *
 * Mutates the given object graph in-place by calling `Object.freeze()` on
 * the root and each nested object property. Implemented iteratively with an
 * explicit stack (rather than recursion) to avoid stack-overflow risk on
 * deeply nested structures, and tracks visited references with a `WeakSet`
 * to safely handle circular references without infinite looping.
 *
 * Property values are read defensively: if reading a property throws (for
 * example, a getter that throws on access), that property is skipped rather
 * than propagating the error and aborting the whole freeze operation.
 *
 * No argument validation is performed here; callers are responsible for
 * ensuring `obj` is a non-null object before invoking this function.
 *
 * @param {object} root - A non-null object to freeze recursively
 */
function deepFreezeIterative(root: object): void {
	const visited         = new WeakSet<object>();
	const stack: object[] = [ root ];

	while (stack.length > 0) {
		// biome-ignore lint: stack.length > 0 guarantees pop() returns a value
		const current = stack.pop()!;

		if (visited.has(current)) {
			continue;
		}
		visited.add(current);

		const propNames = Reflect.ownKeys(current);

		for (const name of propNames) {
			let value: unknown;

			try {
				value = (current as Record<string | symbol, unknown>)[name];
			} catch {
				// Reading the property threw (e.g. a throwing getter).
				// Skip it: we can't recurse into a value we can't read.
				continue;
			}

			if (value && typeof value === "object" && !visited.has(value)) {
				stack.push(value);
			}
		}

		// Freeze in-place. `Object.freeze()` modifies the object through its
		// reference and returns the same reference, but the return value is
		// intentionally discarded here — the caller holds the same reference
		// and will observe the frozen state after this function returns.
		Object.freeze(current);
	}
}

/**
 * Recursively freezes an object and all its nested properties, making it immutable.
 *
 * @template T                      The type of the object to freeze
 * @param    {T}           obj    - The object to freeze
 * @param    {boolean}     strict - Whether to throw an error if the argument is not an object
 * @returns  {Readonly<T>}          The object with all its properties made read-only
 * @throws   {TypeError}            Thrown if the argument is not a non-null object
 *
 * @see {@link https://github.com/lodash/lodash/issues/4295|Feature request: _.deepFreeze #4295}
 * @see {@link https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Object/freeze|Object.freeze() - MDN}
 * @example
 * strict mode (default): throws if obj is not an object
 * const frozen = deepFreeze({ a: 1 }); // Readonly<{ a: number }>
 *
 * non-strict mode: returns the original value unchanged (with a console.warn) if not an object
 * const value = deepFreeze(42, false); // number, not frozen
 */
function deepFreeze<T extends object>(obj: T, strict?: true): Readonly<T>;
function deepFreeze<T>(obj: T, strict: false): T;
function deepFreeze<T>(obj: T, strict: boolean = true): T | Readonly<T> {
	// Argument type validation (performed only at the entry point)
	validateArguments(obj, strict);

	// Branching logic for non-object arguments (null values have already been filtered out by validateArguments)
	if (typeof obj !== "object") {
		const message = `Invalid: argument 'obj' must be a non-null object. typeof ${typeof obj}.`;

		if (strict) {
			throw new TypeError(message);
		} else {
			console.warn(message);
			return obj;
		}
	}

	// Delegate freezing to the internal iterative implementation.
	//
	// `Object.freeze()` mutates the object in-place via its reference,
	// so `obj` is already frozen after this call returns — no return value needed.
	deepFreezeIterative(obj as object);

	return obj as Readonly<T>;
}



export {
	deepFreeze
};
