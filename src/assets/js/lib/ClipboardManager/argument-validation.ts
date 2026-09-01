/**
 * Pure validation helpers for `ClipboardManagerClass`'s public method
 * arguments and `apply()` options.
 *
 * None of these read or write instance state — anything a check needs
 * (size limits, the allowed MIME type set, the current validator mode, a
 * `TextEncoder`, etc.) is passed in explicitly as a parameter. This keeps
 * `index.ts` limited to state and orchestration (holding settings, wiring
 * calls together, committing results) while every "is this argument/option
 * valid?" decision lives here, independently testable without constructing
 * a `ClipboardManagerClass` instance. See doc/index.md ("Design Notes") for
 * why this split exists.
 *
 * Grouped as static members of {@link ArgumentValidator} rather than
 * individual named exports, since none of them hold state that would call
 * for a per-function module binding — this lets the whole set be imported
 * and referenced as one unit (`ArgumentValidator.assertValidKByte(...)`,
 * etc.). `ArgumentValidator` is never instantiated.
 *
 * @file
 * @author       From E
 * @lastModified 2026-08-08
 *
 * @see {@link ./doc/MimeTypeValidator.md|The MIME type validator contract and how to inject a custom implementation}
 */

import type { MimeTypeValidator, MimeTypeValidatorMode } from "./types";

/**
 * MIME type format validator selection, as passed to `apply()`'s
 * `validator` option and consumed by {@link ArgumentValidator.resolveMimeTypeValidator}.
 * See doc/MimeTypeValidator.md for the contract each mode's resolved
 * function must satisfy.
 */
interface ValidatorOption {
	/**
	 * Which validator to adopt. Defaults to the currently configured mode
	 * when omitted (initial value: `"strict"`).
	 *
	 * - `"strict"`: use the built-in strict validator. `validator` must not be set.
	 * - `"format-only"`: use the built-in format-only validator. `validator` must not be set.
	 * - `"custom"`: use the function passed as `validator`. Required unless a custom validator is already configured.
	 */
	mode?: MimeTypeValidatorMode;

	/** The custom validator function. Only used — and only allowed — when `mode` is `"custom"`. */
	validator?: MimeTypeValidator;
}

/** The `{ mode, validatorFn }` pair {@link ArgumentValidator.resolveMimeTypeValidator} resolves a {@link ValidatorOption} to. */
interface MimeTypeValidatorResolution {
	mode       : MimeTypeValidatorMode;
	validatorFn: MimeTypeValidator;
}

/** The two built-in `MimeTypeValidator` implementations, as required by {@link ArgumentValidator.resolveMimeTypeValidator}. */
interface BuiltinMimeTypeValidators {
	strict    : MimeTypeValidator;
	formatOnly: MimeTypeValidator;
}

/**
 * Stateless argument/option validation for `ClipboardManagerClass`. Every
 * member is `static`; the class is never instantiated — it exists only to
 * let this whole set of validation logic be imported and exported as a
 * single unit. See the file-level comment above for the design rationale.
 */
class ArgumentValidator {
	// Never instantiated — see the class-level comment.
	private constructor() {}

	/**
	 * Self-test cases run against a validator before
	 * `ClipboardManagerClass.apply()` accepts it. See doc/MimeTypeValidator.md
	 * for the contract these enforce.
	 */
	static readonly VALIDATOR_SELF_TEST_CASES: ReadonlyArray<{ readonly input: unknown; readonly expected: boolean }> = [
		// pass:
		{ input: "text/plain", expected: true },

		// fail: malformed strings — must be recognized as not a valid MIME type
		{ input: "textplain", expected: false },
		{ input: "text/plain/extra", expected: false },
		{ input: "text/", expected: false },
		{ input: "/plain", expected: false },
		{ input: "text/plain ", expected: false },
		{ input: " text/plain", expected: false },
		{ input: "text/plain ", expected: false },
		{ input: " text/ plain", expected: false },
		{ input: " text /plain", expected: false },

		// fail: non-string values — must not throw, must return false
		{ input: null, expected: false },
		{ input: undefined, expected: false },
		{ input: 123, expected: false },
		{ input: true, expected: false },
		{ input: {}, expected: false },
		{ input: [], expected: false },
		{ input: Symbol("text/plain"), expected: false },
		{ input: () => "text/plain", expected: false },
		{ input: new Date(), expected: false },
		{ input: new RegExp("text/plain"), expected: false },
		{ input: new Map(), expected: false },
		{ input: new Set(), expected: false },
		{ input: new WeakMap(), expected: false },
		{ input: new WeakSet(), expected: false },
		{ input: new ArrayBuffer(8), expected: false },
		{ input: new Uint8Array([ 0x74, 0x65, 0x78, 0x74, 0x2f, 0x70, 0x6c, 0x61, 0x69, 0x6e ]), expected: false },
		{ input: new Blob([ "text/plain" ], { type: "text/plain" }), expected: false },
		{ input: new DataView(new ArrayBuffer(8)), expected: false },
		{ input: new Promise((resolve) => resolve("text/plain")), expected: false },
		{ input: new Error("text/plain"), expected: false }
	];

	/**
	 * Extracts a safe, non-sensitive message string from an unknown error
	 * value. Avoids leaking internal state or stack traces to the console.
	 * Shared by the self-test's error messages and by `index.ts`'s own
	 * clipboard-operation error handling.
	 *
	 * @param   {unknown} error - The caught error value.
	 * @returns {string}          A sanitised description of the error.
	 */
	static getSafeErrorMessage(error: unknown): string {
		if (error instanceof DOMException) {
			// NotAllowedError / SecurityError are expected permission-related failures
			if (error.name === "NotAllowedError" || error.name === "SecurityError") {
				return `Permission denied (${error.name}).`;
			}

			return `DOMException: ${error.name} — ${error.message}`;
		}

		if (error instanceof Error) {
			return error.message;
		}

		return "Unknown error";
	}

	/**
	 * Returns true if the given value is a valid BlobPart
	 * (string | Blob | ArrayBuffer | ArrayBufferView) within `maxBytes`.
	 *
	 * Uses `Object.prototype.toString` for Blob and ArrayBuffer checks to
	 * ensure correct detection across different realms (e.g., iframes,
	 * cross-origin contexts).
	 *
	 * @param   {unknown}     data        - The value to validate.
	 * @param   {number}      maxBytes    - The size limit, in bytes.
	 * @param   {TextEncoder} textEncoder - Encoder used for exact UTF-8 byte length of string input.
	 * @returns {boolean}
	 */
	static isSupportedClipboardBlobPart(data: unknown, maxBytes: number, textEncoder: TextEncoder): boolean {
		if (data === null || data === undefined) {
			return false;
		}

		// string: calculate exact byte count via UTF-8 encoding
		if (typeof data === "string") {
			return textEncoder.encode(data).byteLength <= maxBytes;
		}

		// Blob: use toString tag for Cross-Realm compatibility
		const isBlob = typeof data === "object" && Object.prototype.toString.call(data) === "[object Blob]";
		if (isBlob) {
			return (data as Blob).size <= maxBytes;
		}

		// ArrayBuffer: use toString tag; SharedArrayBuffer is intentionally excluded
		const isArrayBuffer = typeof data === "object" && Object.prototype.toString.call(data) === "[object ArrayBuffer]";
		if (isArrayBuffer) {
			return (data as ArrayBuffer).byteLength <= maxBytes;
		}

		// ArrayBufferView (TypedArray / DataView): exclude SharedArrayBuffer-backed views
		if (ArrayBuffer.isView(data)) {
			const isSharedArrayBuffer = typeof SharedArrayBuffer !== "undefined" && data.buffer instanceof SharedArrayBuffer;
			if (isSharedArrayBuffer) {
				return false;
			}

			return data.byteLength <= maxBytes;
		}

		return false;
	}

	/**
	 * Validates that a `write()` / `writeText()` / `read()` payload argument
	 * matches the expected type and size constraints at runtime. Throws a
	 * TypeError if validation fails. Named distinctly from the `apply()`-option
	 * validators below (`assertValidKByte`, `assertValidMimeTypeShape`,
	 * `assertMimeTypesMatchValidator`) — this one validates a clipboard
	 * read/write payload, not an `apply()` option.
	 *
	 * @param  {unknown}                             data        - The value to validate.
	 * @param  {"BlobPart" | "string"}               type        - The expected type category.
	 * @param  {{ maxBytes: number; maxKB: number }} limits      - The current size limit, in bytes and KB (KB used only for the error message).
	 * @param  {TextEncoder}                         textEncoder - Encoder used for exact UTF-8 byte length of string input.
	 * @throws {TypeError}                                         If the value does not match the expected type or exceeds the size limit.
	 */
	static assertValidClipboardPayload(
		data       : unknown,
		type       : "BlobPart" | "string",
		limits     : { maxBytes: number; maxKB: number },
		textEncoder: TextEncoder
	): void {
		switch (type) {
			case "string": {
				if (typeof data !== "string") {
					const actualType = data === null ? "null" : typeof data;
					throw new TypeError(`ClipboardManager: invalid argument type. Expected "string", but received "${actualType}".`);
				}

				// Exact byte size check via UTF-8 encoding
				if (textEncoder.encode(data).byteLength > limits.maxBytes) {
					throw new TypeError(`ClipboardManager: text size exceeds the clipboard limit of ${limits.maxKB} KB.`);
				}

				break;
			}
			case "BlobPart": {
				if (!ArgumentValidator.isSupportedClipboardBlobPart(data, limits.maxBytes, textEncoder)) {
					const actualType =
						data === null
							? "null"
							: typeof data === "object"
								? (data as Record<string, unknown>).constructor?.name || "object"
								: typeof data;

					throw new TypeError(`ClipboardManager: invalid argument type. Expected BlobPart (string | Blob | ArrayBuffer | ArrayBufferView, max ${limits.maxKB} KB), but received "${actualType}".`);
				}

				break;
			}
			default: {
				// Safety net for unexpected values that bypass TypeScript's type checking
				const exhaustiveCheck: never = type;
				throw new TypeError(`ClipboardManager: unknown validation type "${exhaustiveCheck}".`);
			}
		}
	}

	/**
	 * Validates that a MIME type is in the list of permitted types. Throws a
	 * TypeError if validation fails.
	 *
	 * @param  {string}              mimeType         - The MIME type to validate.
	 * @param  {ReadonlySet<string>} allowedMimeTypes - The current allow-list.
	 * @throws {TypeError}                              If `mimeType` is not in `allowedMimeTypes`.
	 */
	static assertAllowedMimeType(mimeType: string, allowedMimeTypes: ReadonlySet<string>): void {
		if (!allowedMimeTypes.has(mimeType)) {
			throw new TypeError(`ClipboardManager: unsupported MIME type "${mimeType}". Allowed types: ${[ ...allowedMimeTypes ].join(", ")}.`);
		}
	}

	/**
	 * Confirms `validator` is a function and passes every case in
	 * {@link ArgumentValidator.VALIDATOR_SELF_TEST_CASES}, plus a pair of
	 * randomly-generated probe cases (one well-formed, one malformed)
	 * regenerated on every call. The random probes make it materially harder
	 * for an adversarial "custom" validator to pass the self-test purely by
	 * hard-coding answers to the fixed test cases — see doc/MimeTypeValidator.md
	 * for the contract this enforces. This does not make the self-test a
	 * complete proof of correctness: a `"custom"` validator is still supplied
	 * by, and must be trusted from, the caller.
	 *
	 * @param  {unknown}   validator - The candidate validator.
	 * @throws {TypeError}             If `validator` is not a function, throws on a test case, or returns an unexpected value.
	 */
	static assertValidatorBehavesCorrectly(validator: unknown): asserts validator is MimeTypeValidator {
		if (typeof validator !== "function") {
			throw new TypeError(`ClipboardManager: invalid validator. Expected a function.`);
		}

		const randomToken = Math.random().toString(36).slice(2) + Date.now().toString(36);
		const randomProbeCases: ReadonlyArray<{ readonly input: unknown; readonly expected: boolean }> = [
			// Well-formed type/subtype using a token no fixed test case could contain.
			// Top-level type is "application" (a real IANA-registered type) so this also
			// passes the built-in strict validator's top-level-type check, not just format-only.
			{ input: `application/x-${randomToken}`, expected: true },

			// Same token, malformed (extra segment) — must be rejected by every mode.
			{ input: `application/x-${randomToken}/extra`, expected: false }
		];

		for (const { input, expected } of [ ...ArgumentValidator.VALIDATOR_SELF_TEST_CASES, ...randomProbeCases ]) {
			let result: unknown;

			try {
				result = (validator as MimeTypeValidator)(input as string);
			} catch (error) {
				throw new TypeError(`ClipboardManager: invalid validator. Threw an exception for test input ${JSON.stringify(input)} — ${ArgumentValidator.getSafeErrorMessage(error)}`, { cause: error });
			}

			if (result !== expected) {
				throw new TypeError(`ClipboardManager: invalid validator. Expected ${expected} for test input ${JSON.stringify(input)}, but received ${JSON.stringify(result)}.`);
			}
		}
	}

	/**
	 * Validates `apply()`'s `kbyte` option in isolation: must be a positive
	 * finite number.
	 *
	 * @param  {unknown}   kbyte - The candidate value.
	 * @throws {TypeError}         If `kbyte` is not a positive finite number.
	 */
	static assertValidKByte(kbyte: unknown): asserts kbyte is number {
		const isValidKByte = typeof kbyte === "number" && Number.isFinite(kbyte) && kbyte > 0;
		if (!isValidKByte) {
			throw new TypeError(`ClipboardManager: invalid data size "${kbyte}" KB. Expected a positive finite number.`);
		}

		const bytes = kbyte * 1024;
		if (!Number.isFinite(bytes) || bytes > Number.MAX_SAFE_INTEGER) {
			throw new TypeError(`ClipboardManager: data size "${kbyte}" KB is too large; the byte-equivalent value overflows a safe integer.`);
		}
	}

	/**
	 * Maximum number of entries accepted for `apply()`'s `mimetype` option.
	 * Bounds the cost of `assertMimeTypesMatchValidator()` and the `Set`
	 * construction in `apply()` against pathologically large arrays. 256 is
	 * generously above any realistic allow-list.
	 */
	static readonly MAX_MIME_TYPE_ENTRIES = 256;

	/**
	 * Validates the shape of `apply()`'s `mimetype` option in isolation: must
	 * be a non-empty array, no larger than {@link ArgumentValidator.MAX_MIME_TYPE_ENTRIES}.
	 * Does not check individual entries — see
	 * {@link ArgumentValidator.assertMimeTypesMatchValidator} for that, which
	 * additionally requires a resolved validator.
	 *
	 * @param  {unknown}   mimetype - The candidate value.
	 * @throws {TypeError}            If `mimetype` is not a non-empty array, or exceeds the entry-count limit.
	 */
	static assertValidMimeTypeShape(mimetype: unknown): asserts mimetype is unknown[] {
		if (!Array.isArray(mimetype) || mimetype.length === 0) {
			throw new TypeError(`ClipboardManager: invalid mimetype. Expected a non-empty string array.`);
		}
		if (mimetype.length > ArgumentValidator.MAX_MIME_TYPE_ENTRIES) {
			throw new TypeError(`ClipboardManager: too many mimetype entries (${mimetype.length}). Maximum is ${ArgumentValidator.MAX_MIME_TYPE_ENTRIES}.`);
		}
	}

	/**
	 * Validates the entries of `apply()`'s `mimetype` option against the
	 * already self-tested validator resolved for this call: every entry must
	 * be a non-empty string satisfying `validatorFn`.
	 *
	 * @param  {unknown[]}         mimetype    - The mimetype array, already shape-checked by {@link ArgumentValidator.assertValidMimeTypeShape}.
	 * @param  {MimeTypeValidator} validatorFn - The already self-tested validator to check each entry against.
	 * @throws {TypeError}                       If any entry is not a non-empty string, or fails `validatorFn`.
	 */
	static assertMimeTypesMatchValidator(mimetype: unknown[], validatorFn: MimeTypeValidator): asserts mimetype is string[] {
		const invalidEntries = mimetype
			.map((entry, index) => ({ entry, index }))
			.filter(({ entry }) => {
				if (typeof entry !== "string" || entry.trim().length === 0) {
					return true;
				}

				return !validatorFn(entry);
			});

		if (invalidEntries.length > 0) {
			const detail = invalidEntries
				.map(({ entry, index }) =>
					typeof entry === "string" ? `[${index}]: "${entry}"` : `[${index}]: ${entry === null ? "null" : typeof entry}`
				)
				.join(", ");

			throw new TypeError(`ClipboardManager: invalid mimetype. All elements must be non-empty strings matching a valid MIME type format (type/subtype). Offending entries — ${detail}`);
		}
	}

	/**
	 * Resolves `apply()`'s `validator` option into a concrete mode + function
	 * pair, without yet running the self-test. See doc/MimeTypeValidator.md
	 * ("Validator Mode Resolution") for the full decision table.
	 *
	 * - Omitted entirely: keeps `current`'s mode and function (partial update).
	 * - `mode: "strict"` / `"format-only"`: uses the matching entry in `builtins`. `validator` must not be
	 *   set — passing one alongside these modes is rejected as a contradictory request, valid function or not.
	 * - `mode: "custom"`: uses `validator`. If `validator` is omitted, reuses `current`'s function — but
	 *   only if `current.mode` is already `"custom"`; otherwise there is nothing to fall back to and this throws.
	 * - `mode` omitted but the option object is present: defaults to `current.mode`, so `{}` behaves like
	 *   fully omitting `validator`.
	 * - Any other `mode` value: rejected.
	 *
	 * @param   {ValidatorOption | undefined} validatorOption - The `validator` property from `ApplyOptions`.
	 * @param   {MimeTypeValidatorResolution} current         - The caller's currently configured mode + function, used as the fallback.
	 * @param   {BuiltinMimeTypeValidators}   builtins        - The two built-in validators, selectable via `mode`.
	 * @returns {MimeTypeValidatorResolution}
	 * @throws  {TypeError}                                     If the option shape, mode, or mode/validator combination is invalid.
	 */
	static resolveMimeTypeValidator(
		validatorOption: ValidatorOption | undefined,
		current        : MimeTypeValidatorResolution,
		builtins       : BuiltinMimeTypeValidators
	): MimeTypeValidatorResolution {
		if (validatorOption === undefined) {
			return { mode: current.mode, validatorFn: current.validatorFn };
		}

		if (typeof validatorOption !== "object" || validatorOption === null || Array.isArray(validatorOption)) {
			throw new TypeError(`ClipboardManager: invalid validator option. Expected an object of shape { mode?, validator? }.`);
		}

		const { mode = current.mode, validator: customValidator } = validatorOption;

		switch (mode) {
			case "strict": {
				if (customValidator !== undefined) {
					throw new TypeError(`ClipboardManager: invalid validator option. "validator" must not be set when mode is "strict" — it only applies to mode "custom".`);
				}

				return { mode, validatorFn: builtins.strict };
			}
			case "format-only": {
				if (customValidator !== undefined) {
					throw new TypeError(`ClipboardManager: invalid validator option. "validator" must not be set when mode is "format-only" — it only applies to mode "custom".`);
				}

				return { mode, validatorFn: builtins.formatOnly };
			}
			case "custom": {
				if (customValidator !== undefined) {
					return { mode, validatorFn: customValidator };
				}

				// No function supplied — fall back to the already-configured custom validator, if any.
				if (current.mode === "custom") {
					return { mode, validatorFn: current.validatorFn };
				}

				throw new TypeError(`ClipboardManager: invalid validator option. mode "custom" requires a "validator" function.`);
			}
			default: {
				throw new TypeError(`ClipboardManager: invalid validator mode "${String(mode)}". Expected "strict", "format-only", or "custom".`);
			}
		}
	}
}



export type {
	ValidatorOption,
	MimeTypeValidatorResolution,
	BuiltinMimeTypeValidators
};
export {
	ArgumentValidator
};
