/**
 * Utility for interacting with the system clipboard.
 *
 * @file
 * @author       From E
 * @lastModified 2026-08-08
 *
 * @see {@link ./doc/index.md|The full behavior specification}
 */

/**
 * Built-in MIME type format validators, selectable via `apply()`'s
 * `validator.mode` option. See doc/MimeTypeValidator.md for the contract
 * and how to inject a `"custom"` implementation.
 */
import { strictMimeTypeValidator }     from "./validator/mimetype-strict";
import { formatOnlyMimeTypeValidator } from "./validator/mimetype-format-only";

/**
 * Pure argument/option validation logic lives in a separate module — see
 * doc/index.md ("Design Notes") for why. This class only holds state and
 * wires calls to these functions together.
 */
import { ArgumentValidator } from "./argument-validation";

import type { MimeTypeValidator, MimeTypeValidatorMode } from "./types";
import type { ValidatorOption }                          from "./argument-validation";

const BYTES_PER_KB = 1024;

/**
 * Options for {@link ClipboardManagerClass.apply}. Omitted properties keep
 * their current value (partial update). See doc/index.md for details.
 */
interface ApplyOptions {
	/** Max allowed data size in KB. Must be a positive finite number. */
	kbyte?: number;

	/** Allowed MIME types. Must be non-empty; each entry must satisfy the resolved validator. */
	mimetype?: string[];

	/** MIME type format validator selection. See doc/MimeTypeValidator.md for the required contract. */
	validator?: ValidatorOption;
}

/**
 * Provides methods to interact with the system clipboard. See doc/index.md
 * (doc/index.ja.md) for the full behavior specification.
 */
class ClipboardManagerClass {
	readonly #DEFAULT_SETTING = {
		MAX_CLIPBOARD_DATA_SIZE_KB: 10 * 1024, // 10 MB

		ALLOWED_MIME_TYPES: new Set([
			// JSON
			"application/json",

			// Text formats
			"text/plain",
			"text/html",
			"text/csv",
			"text/xml",
			"text/markdown",

			// Image formats
			"image/png",
			"image/jpeg",
			"image/gif",
			"image/webp"
		])
	};

	/**
	 * Reused TextEncoder instance, to avoid the allocation cost on every call.
	 */
	readonly #textEncoder = new TextEncoder();

	/**
	 * Current MIME type format validator mode. Read as `apply()`'s default
	 * mode when `validator.mode` is omitted. Initial value: `"strict"`.
	 * See doc/MimeTypeValidator.md.
	 */
	#mimeTypeValidatorMode: MimeTypeValidatorMode = "strict";

	/**
	 * Current MIME type format validator, resolved from `#mimeTypeValidatorMode`
	 * (and, in `"custom"` mode, the function supplied via `apply()`). Initial
	 * value: RFC 6838-compliant standard implementation
	 *
	 * @see {@link ./doc/index.md|Strict Mime Type Validator}
	 */
	#mimeTypeFormatValidator: MimeTypeValidator = strictMimeTypeValidator;

	/**
	 * Maximum data size (in KB) allowed for clipboard write operations (default: 10240 KB / 10 MB).
	 */
	#MAX_CLIPBOARD_DATA_SIZE_KB: number = this.#DEFAULT_SETTING.MAX_CLIPBOARD_DATA_SIZE_KB;

	/**
	 * Maximum data size (in bytes), derived from #MAX_CLIPBOARD_DATA_SIZE_KB.
	 */
	#MAX_CLIPBOARD_DATA_SIZE_BYTES: number = this.#DEFAULT_SETTING.MAX_CLIPBOARD_DATA_SIZE_KB * BYTES_PER_KB;

	/**
	 * MIME types permitted for clipboard write operations.
	 *
	 * Organised by category so that new entries can be added per group as needed.
	 */
	#ALLOWED_MIME_TYPES: Set<string> = new Set(this.#DEFAULT_SETTING.ALLOWED_MIME_TYPES);

	/**
	 * A private wrapper for handling errors in clipboard operations.
	 *
	 * @param   {string}           methodName   - The name of the calling method for logging.
	 * @param   {() => Promise<T>} fn           - The async function to execute.
	 * @param   {F}                failureValue - The value to return on failure.
	 * @returns {Promise<T | F>}
	 */
	async #withErrorHandling<T, F>(methodName: string, fn: () => Promise<T>, failureValue: F): Promise<T | F> {
		try {
			return await fn();
		} catch (error) {
			const safeMessage = ArgumentValidator.getSafeErrorMessage(error);
			console.error(`ERROR(clipboard): Exception: failed to perform clipboard operation in ClipboardManager.${methodName} — ${safeMessage}`);
			return failureValue;
		}
	}

	/**
	 * Changes the max data size, allowed MIME types, and MIME type format
	 * validator. Omitted properties in `options` keep their current value
	 * (partial update) — see doc/index.md for details and usage examples.
	 *
	 * @param  {ApplyOptions}          options                       - Settings to change. Omitted properties keep their current value.
	 * @param  {number}                [options.kbyte]               - Max allowed data size in KB. Must be a positive finite number.
	 * @param  {string[]}              [options.mimetype]            - Allowed MIME types. Must be non-empty; each entry must satisfy the resolved validator.
	 * @param  {ValidatorOption}       [options.validator]           - MIME type format validator selection. See doc/MimeTypeValidator.md.
	 * @param  {MimeTypeValidatorMode} [options.validator.mode]      - "strict", "format-only", or "custom".
	 * @param  {MimeTypeValidator}     [options.validator.validator] - Custom validator function. Only valid with `mode: "custom"`.
	 * @throws {TypeError}                                             If `kbyte`, `mimetype`, or `validator` is invalid.
	 */
	apply({
		kbyte    = this.#MAX_CLIPBOARD_DATA_SIZE_KB,
		mimetype = [ ...this.#ALLOWED_MIME_TYPES ],
		validator: validatorOption
	}: ApplyOptions = {}): void {
		ArgumentValidator.assertValidKByte(kbyte);
		ArgumentValidator.assertValidMimeTypeShape(mimetype);

		const { mode, validatorFn } = ArgumentValidator.resolveMimeTypeValidator(
			validatorOption,
			{ mode: this.#mimeTypeValidatorMode, validatorFn: this.#mimeTypeFormatValidator },
			{ strict: strictMimeTypeValidator, formatOnly: formatOnlyMimeTypeValidator }
		);

		ArgumentValidator.assertValidatorBehavesCorrectly(validatorFn);
		ArgumentValidator.assertMimeTypesMatchValidator(mimetype, validatorFn);

		this.#MAX_CLIPBOARD_DATA_SIZE_KB    = kbyte;
		this.#MAX_CLIPBOARD_DATA_SIZE_BYTES = kbyte * BYTES_PER_KB;

		// Copy so later mutation of the caller's array doesn't affect internal state
		this.#ALLOWED_MIME_TYPES      = new Set(mimetype);
		this.#mimeTypeValidatorMode   = mode;
		this.#mimeTypeFormatValidator = validatorFn;
	}

	/**
	 * Resets max data size, allowed MIME types, and the validator to the
	 * built-in defaults (mode `"strict"`). Implemented as `apply()` with
	 * those defaults explicitly passed, so it runs through the same validation.
	 */
	reset(): void {
		this.apply({
			kbyte    : this.#DEFAULT_SETTING.MAX_CLIPBOARD_DATA_SIZE_KB,
			mimetype : [ ...this.#DEFAULT_SETTING.ALLOWED_MIME_TYPES ],
			validator: { mode: "strict" }
		});
	}

	/**
	 * Reads all data currently on the clipboard. Every advertised MIME type
	 * must be allowed and every Blob within the size limit, same as
	 * `write()` — see doc/index.md.
	 *
	 * @returns {Promise<ClipboardItems | false>} The clipboard's `ClipboardItems`, or `false` on error, a disallowed MIME type, or a size limit violation.
	 */
	read(): Promise<ClipboardItems | false> {
		const func = async () => {
			const items = await navigator.clipboard.read();

			for (const item of items) {
				for (const type of item.types) {
					ArgumentValidator.assertAllowedMimeType(type, this.#ALLOWED_MIME_TYPES);

					const blob = await item.getType(type);
					ArgumentValidator.assertValidClipboardPayload(blob, "BlobPart", { maxBytes: this.#MAX_CLIPBOARD_DATA_SIZE_BYTES, maxKB: this.#MAX_CLIPBOARD_DATA_SIZE_KB }, this.#textEncoder);
				}
			}

			return items;
		};

		return this.#withErrorHandling("read", func, false);
	}

	/**
	 * Reads text from the clipboard.
	 *
	 * @returns {Promise<string | false>} A promise that resolves with the text from the clipboard, or `false` if an error occurs.
	 */
	readText(): Promise<string | false> {
		const func = async () => navigator.clipboard.readText();

		return this.#withErrorHandling("readText", func, false);
	}

	/**
	 * Writes data to the clipboard with a specified MIME type.
	 *
	 * @param   {BlobPart}         data     - The data to write to the clipboard.
	 * @param   {string}           mimeType - The MIME type of the data. Must be one of {@link ALLOWED_MIME_TYPES}.
	 * @returns {Promise<boolean>}            A promise that resolves with `true` on success, or `false` if an error occurs.
	 */
	write(data: BlobPart, mimeType: string): Promise<boolean> {
		const func = async () => {
			ArgumentValidator.assertAllowedMimeType(mimeType, this.#ALLOWED_MIME_TYPES);
			ArgumentValidator.assertValidClipboardPayload(data, "BlobPart", { maxBytes: this.#MAX_CLIPBOARD_DATA_SIZE_BYTES, maxKB: this.#MAX_CLIPBOARD_DATA_SIZE_KB }, this.#textEncoder);

			const blob = new Blob([ data ], { type: mimeType });

			// Authoritative re-check: the browser's own Blob computes the real byte
			// length regardless of any Symbol.toStringTag / size spoofing on `data`.
			if (blob.size > this.#MAX_CLIPBOARD_DATA_SIZE_BYTES) {
				throw new TypeError(`ClipboardManager: data size (${blob.size} bytes) exceeds the clipboard limit of ${this.#MAX_CLIPBOARD_DATA_SIZE_KB} KB.`);
			}

			const item = [ new ClipboardItem({ [blob.type]: blob }) ];

			await navigator.clipboard.write(item);

			return true;
		};

		return this.#withErrorHandling("write", func, false);
	}

	/**
	 * Writes text to the clipboard.
	 *
	 * @param   {string}           data - The text to write to the clipboard.
	 * @returns {Promise<boolean>}        A promise that resolves with `true` on success, or `false` if an error occurs.
	 */
	writeText(data: string): Promise<boolean> {
		const func = async () => {
			ArgumentValidator.assertValidClipboardPayload(data, "string", { maxBytes: this.#MAX_CLIPBOARD_DATA_SIZE_BYTES, maxKB: this.#MAX_CLIPBOARD_DATA_SIZE_KB }, this.#textEncoder);

			await navigator.clipboard.writeText(data);

			return true;
		};

		return this.#withErrorHandling("writeText", func, false);
	}

	/**
	 * Clears the clipboard content.
	 *
	 * @returns {Promise<boolean>} A promise that resolves with `true` on success, or `false` if an error occurs.
	 */
	clear(): Promise<boolean> {
		const func = async () => {
			await navigator.clipboard.writeText("");
			return true;
		};

		return this.#withErrorHandling("clear", func, false);
	}
}



// Export as a singleton instance.
export const ClipboardManager = new ClipboardManagerClass();
