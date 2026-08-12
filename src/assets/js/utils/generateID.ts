/**
 * Generates a cryptographically secure random ID
 * based on the specified number of digits and character types.
 *
 * @file
 * @author       From E
 * @lastModified 2026-08-12
 */

// Import Module
import { deepFreeze } from "./deepFreeze";

interface CharacterCategory {
	/**
	 * Whether this character category is enabled.
	 * If omitted, defaults to `true` when `character` is provided, otherwise `false`.
	 * See `isCategoryActive`.
	 */
	enable?: boolean;

	/**
	 * Overrides the default character set for this category.
	 */
	character?: string;
}

interface CharacterOptions {
	/**
	 * Digit category.
	 *
	 * Default character set: `DEFAULT_CHARACTER_SET.number` ("0-9").
	 */
	number?: CharacterCategory;

	/**
	 * Alphabetic categories, split into uppercase and lowercase.
	 */
	alphabet?: {
		/**
		 * Uppercase letters.
		 *
		 * Default character set: `DEFAULT_CHARACTER_SET.alphabetUppercase` ("A-Z").
		 */
		uppercase?: CharacterCategory;

		/** Lowercase letters. Default character set: `DEFAULT_CHARACTER_SET.alphabetLowercase` ("a-z"). */
		lowercase?: CharacterCategory;
	};

	/**
	 * Symbol category (non-alphanumeric ASCII printable characters).
	 *
	 * Default character set: `DEFAULT_CHARACTER_SET.symbol`.
	 * */
	symbol?: CharacterCategory;
}

/**
 * Default character set for each category.
 *
 * @remarks
 * Key names are aligned with the corresponding access path on the `CharacterOptions`
 * side (e.g. `alphabetUppercase` corresponds to `options.alphabet.uppercase`), so the
 * relationship stays easy to follow even though the two objects have different shapes.
 */
const DEFAULT_CHARACTER_SET = {
	number           : "0123456789",
	alphabetUppercase: "ABCDEFGHIJKLMNOPQRSTUVWXYZ",
	alphabetLowercase: "abcdefghijklmnopqrstuvwxyz",
	symbol           : "`~!@#$%^&*()_+-={}[]|:;\"'<>,.?/"
} as const;

interface CategoryDescriptor {
	/**
	 * Dotted path used in validation error messages.
	 */
	label: string;

	/**
	 * The category's default character set.
	 */
	defaultChars: string;

	/**
	 * A custom `character` override for this category must match this pattern entirely
	 * (every character in the string must belong to the category's character class).
	 * e.g. `number` only allows `0-9`, so a caller can restrict digits (e.g. no "0"/"1")
	 * but cannot smuggle letters or symbols in under the `number` category.
	 */
	allowedPattern: RegExp;

	/**
	 * Extracts this category from a CharacterOptions object.
	 */
	getCategory(options: CharacterOptions): CharacterCategory | undefined;
}

/**
 * Centralizes the definitions of the four categories (`number`, `alphabet.uppercase`,
 * `alphabet.lowercase`, `symbol`) in one place.
 *
 * @remarks
 * Both `validateArguments` and `getCharacterPool` iterate over this array, which avoids
 * writing near-identical branching four times, once per category.
 * Frozen at runtime with `deepFreeze` — the `readonly` type annotation alone only
 * guarantees immutability at compile time, not at runtime.
 */
const CATEGORY_DESCRIPTORS: readonly CategoryDescriptor[] = deepFreeze([
	{
		label         : "character.number",
		defaultChars  : DEFAULT_CHARACTER_SET.number,
		allowedPattern: /^[0-9]+$/,
		getCategory   : (o: CharacterOptions) => o.number
	},
	{
		label         : "character.alphabet.uppercase",
		defaultChars  : DEFAULT_CHARACTER_SET.alphabetUppercase,
		allowedPattern: /^[A-Z]+$/,
		getCategory   : (o: CharacterOptions) => o.alphabet?.uppercase
	},
	{
		label         : "character.alphabet.lowercase",
		defaultChars  : DEFAULT_CHARACTER_SET.alphabetLowercase,
		allowedPattern: /^[a-z]+$/,
		getCategory   : (o: CharacterOptions) => o.alphabet?.lowercase
	},
	// `symbol` only allows ASCII printable characters excluding alphanumerics.
	// \x21-\x2F \x3A-\x40 \x5B-\x60 \x7B-\x7E is "ASCII printable characters excluding
	// alphanumerics, whitespace, and control characters". Using an explicit ASCII range
	// instead of a simple "not alphanumeric" negated character class prevents Unicode
	// characters that resemble alphanumerics (e.g. full-width digits, Greek letters)
	// from being accepted under `symbol`.
	{
		label         : "character.symbol",
		defaultChars  : DEFAULT_CHARACTER_SET.symbol,
		allowedPattern: /^[\x21-\x2F\x3A-\x40\x5B-\x60\x7B-\x7E]+$/,
		getCategory   : (o: CharacterOptions) => o.symbol
	}
]);

/**
 * Default options used when the `character` argument is omitted from `generateID`.
 *
 * @remarks
 * This object is shared and reused as the default parameter value on every call where
 * `character` is omitted. If it weren't frozen, a future implementation change that
 * accidentally mutated it (e.g. `options.number.enable = false`) would corrupt every
 * subsequent "argument-omitted" call. `deepFreeze` makes every nested level read-only.
 */
const DEFAULT_OPTIONS: CharacterOptions = deepFreeze(
	{
		number: {
			enable: true
		},
		alphabet: {
			uppercase: {
				enable: true
			},
			lowercase: {
				enable: true
			}
		},
		symbol: {
			enable: false
		}
	}
);

/**
 * Practical upper bound for `digit`.
 *
 * @remarks
 * Allowing `digit` up to `Number.MAX_SAFE_INTEGER` as-is would let a caller trigger
 * memory exhaustion / CPU exhaustion (a denial-of-service vector) with a single huge
 * `digit` value, so this constant caps it to a realistic limit.
 */
const MAX_DIGIT = 1_000_000;

/**
 * Maximum length allowed for a `character` override string on a single category.
 *
 * @remarks
 * Without a limit, a caller could pass an arbitrarily large string, increasing memory
 * usage for no practical benefit. This limit leaves generous headroom above any
 * realistic character set while still bounding worst-case input size.
 */
const MAX_CATEGORY_CHARACTER_LENGTH = 1000;

/**
 * Rejects whitespace and control characters in a `character` override string.
 *
 * @remarks
 * IDs are commonly embedded in URLs, file names, and similar contexts, where whitespace
 * or control characters could break the caller's downstream usage, so these are rejected
 * as invalid input up front.
 */
// eslint-disable-next-line no-control-regex
const FORBIDDEN_CHARACTER_PATTERN = /[\s\x00-\x1F\x7F]/;

/**
 * Rejects surrogate-pair characters (e.g. emoji — characters that occupy two UTF-16
 * code units) in a `character` override string.
 *
 * @remarks
 * The final pool string is indexed one UTF-16 code unit at a time via `pool[index]`.
 * Allowing a two-code-unit character into the pool could result in only one half of a
 * surrogate pair being emitted, producing an invalid string.
 */
const SURROGATE_PATTERN = /[\uD800-\uDFFF]/;

/** The range of values `crypto.getRandomValues(Uint32Array)` can produce (2^32). */
const RANDOM_SPACE_SIZE = 0x100000000;

/**
 * Batch size used when `secureRandomIndex` calls `crypto.getRandomValues`.
 *
 * @remarks
 * For a large `digit`, calling `crypto.getRandomValues` once per character would incur
 * per-call system-call overhead; instead, a batch of random values is fetched at once
 * and consumed until exhausted, then refilled (see `nextRandomUint32`).
 */
const RANDOM_BATCH_SIZE = 256;

/**
 * Maximum number of rejection-sampling retries.
 *
 * @remarks
 * In practice this is never reached for realistic pool sizes, but it acts as a safety
 * net against an infinite loop in case of a future logic change or an unusually large
 * pool. See `secureRandomIndex`.
 */
const MAX_REJECTION_RETRIES = 1000;

/**
 * Determines whether a character category should be treated as enabled.
 *
 * @remarks
 * - `enable: true`  → always active.
 * - `enable: false` → always inactive, regardless of `character`.
 * - `enable` omitted → active only if `character` was provided (specifying a custom
 *   character set implies intent to use it, so requiring a redundant `enable: true` in
 *   that case would be surprising and easy to forget).
 *
 * @param   {CharacterCategory | undefined} category - The category to check
 * @returns {boolean}                                  Whether the category is active
 */
function isCategoryActive(category: CharacterCategory | undefined): boolean {
	if (category === undefined) {
		return false;
	}

	if (category.enable !== undefined) {
		return category.enable;
	}

	return category.character !== undefined;
}

/**
 * Validates a single character category (e.g. `number`, `alphabet.uppercase`, `symbol`).
 *
 * @remarks
 * Type-level checks (`enable` must be boolean, `character` must be a string within the
 * length limit) always run, even for a category the caller explicitly disabled — a wrong
 * type is a caller mistake worth catching regardless. Content-level checks (non-empty,
 * no forbidden characters, matches the category's character class) only run when the
 * category is active (see `isCategoryActive`): validating the *content* of a value that
 * will never be used would reject otherwise-harmless input (e.g. a caller temporarily
 * setting `enable: false` on a category without also blanking out `character`).
 *
 * @param   {unknown} category       - The category value to validate
 * @param   {string}  label          - The dotted path used in error messages (e.g. "character.number")
 * @param   {RegExp}  allowedPattern - Pattern the category's `character` override must fully match
 * @returns {void}
 * @throws  {TypeError}                Thrown if the category shape is invalid
 */
function validateCategory(category: unknown, label: string, allowedPattern: RegExp): void {
	if (category === undefined) {
		return;
	}

	if (typeof category !== "object" || category === null || Array.isArray(category)) {
		throw new TypeError(`Invalid argument '${label}': an object is required, but ${Array.isArray(category) ? "array" : typeof category} was provided.`);
	}

	const { enable, character: chars } = category as CharacterCategory;

	if (enable !== undefined && typeof enable !== "boolean") {
		throw new TypeError(`Invalid argument '${label}.enable': a boolean is required, but ${typeof enable} was provided.`);
	}

	if (chars !== undefined) {
		if (typeof chars !== "string") {
			throw new TypeError(`Invalid argument '${label}.character': a string is required, but ${typeof chars} was provided.`);
		}
		if (chars.length > MAX_CATEGORY_CHARACTER_LENGTH) {
			throw new TypeError(`Invalid argument '${label}.character': must not exceed ${MAX_CATEGORY_CHARACTER_LENGTH} characters, but length ${chars.length} was provided.`);
		}
	}

	// If `enable` is explicitly false, this category won't be used to build the pool,
	// so the *content* of `character` (empty string / forbidden characters / character
	// class) is not validated. Type and length were already checked above.
	if (enable === false) {
		return;
	}

	if (chars !== undefined) {
		if (chars.length === 0) {
			throw new TypeError(`Invalid argument '${label}.character': must not be an empty string when provided.`);
		}
		if (FORBIDDEN_CHARACTER_PATTERN.test(chars)) {
			throw new TypeError(`Invalid argument '${label}.character': must not contain whitespace or control characters.`);
		}
		if (SURROGATE_PATTERN.test(chars)) {
			throw new TypeError(`Invalid argument '${label}.character': must not contain surrogate-pair characters (e.g. emoji); each character must be a single UTF-16 code unit.`);
		}
		// Verify no character outside the class implied by the category name
		// (number→0-9, uppercase→A-Z, etc.) has been smuggled in — e.g. this rejects
		// symbols or letters inside `number.character`.
		if (!allowedPattern.test(chars)) {
			throw new TypeError(`Invalid argument '${label}.character': must only contain characters valid for this category (expected to match ${allowedPattern}), but "${chars}" was provided.`);
		}
	}
}

/**
 * Validates the arguments passed to the generateID function.
 *
 * @remarks
 * Both parameters are typed as `unknown` intentionally to enforce Fail-Fast validation
 * regardless of how the function is called at runtime (e.g., via untyped JavaScript).
 *
 * @param   {unknown}    digit     - The number of digits for the generated ID
 * @param   {unknown}    character - Options specifying the types of characters to use
 * @returns {void}
 * @throws  {TypeError}              Thrown if any argument is of an invalid type
 * @throws  {RangeError}             Thrown if the digit is out of legal range
 */
function validateArguments(digit: unknown, character: unknown): void {
	if (typeof digit !== "number" || !Number.isInteger(digit)) {
		throw new TypeError(`Invalid argument 'digit': an integer is required, but ${typeof digit} was provided.`);
	}

	if (digit > MAX_DIGIT || digit <= 0) {
		throw new RangeError(`Invalid argument 'digit': must be within the range 1 to ${MAX_DIGIT}, but ${digit} was provided.`);
	}

	if (!character || typeof character !== "object" || Array.isArray(character)) {
		throw new TypeError(`Invalid argument 'character': an object is required, but ${Array.isArray(character) ? "array" : typeof character} was provided.`);
	}

	// Use a type-safe cast after verifying it's an object to check properties.
	const options = character as CharacterOptions;

	if (options.alphabet !== undefined && (typeof options.alphabet !== "object" || options.alphabet === null || Array.isArray(options.alphabet))) {
		throw new TypeError(`Invalid argument 'character.alphabet': an object is required, but ${Array.isArray(options.alphabet) ? "array" : typeof options.alphabet} was provided.`);
	}

	// Validation and the "at least one category active" check are done in a single pass
	// over CATEGORY_DESCRIPTORS, avoiding a second traversal of the array.
	let hasAtLeastOneType = false;
	for (const { label, getCategory, allowedPattern } of CATEGORY_DESCRIPTORS) {
		const category = getCategory(options);

		validateCategory(category, label, allowedPattern);

		if (isCategoryActive(category)) {
			hasAtLeastOneType = true;
		}
	}

	if (!hasAtLeastOneType) {
		throw new TypeError("Invalid argument 'character': at least one character type must be enabled.");
	}
}

/**
 * Generates the character pool for the random ID based on specified character options.
 *
 * @remarks
 * Duplicate characters across categories (or within a single `character` override) are
 * removed. This normalization is deliberate: this function is not designed to support
 * weighted character frequency via repeated characters. If that capability is needed,
 * it should be implemented as a separate, explicit option rather than relying on repeats.
 *
 * @param   {CharacterOptions} character - Options specifying the types of characters to use
 * @returns {string}                       The combined string of all allowed characters (duplicates removed)
 */
function getCharacterPool(character: CharacterOptions): string {
	let pool = "";

	for (const { getCategory, defaultChars } of CATEGORY_DESCRIPTORS) {
		const category = getCategory(character);

		if (isCategoryActive(category)) {
			pool += category!.character ?? defaultChars;
		}
	}

	return Array.from(new Set(pool)).join("");
}

/**
 * Internal batch buffer of random Uint32 values consumed by `nextRandomUint32`.
 */
let randomBuffer: Uint32Array<ArrayBuffer> = new Uint32Array(0);

/**
 * Read offset into `randomBuffer`; equals `randomBuffer.length` once fully consumed.
 */
let randomBufferOffset = 0;

/**
 * Returns the next cryptographically secure random Uint32 value, refilling an internal
 * batch buffer as needed so `crypto.getRandomValues` isn't called once per character.
 *
 * @remarks
 * This relies on module-scoped mutable state (`randomBuffer`, `randomBufferOffset`).
 * JavaScript's execution model is single-threaded (no true parallel execution within
 * the same realm), so concurrent `generateID` calls cannot corrupt this shared buffer.
 *
 * @returns {number} A random integer in `[0, 2^32)`
 */
function nextRandomUint32(): number {
	if (randomBufferOffset >= randomBuffer.length) {
		randomBuffer       = new Uint32Array(RANDOM_BATCH_SIZE);
		randomBufferOffset = 0;

		crypto.getRandomValues(randomBuffer);
	}

	const value = randomBuffer[randomBufferOffset++];
	if (value === undefined) {
		throw new Error("BUG: randomBuffer read out of bounds in nextRandomUint32");
	}

	return value;
}

/**
 * Picks a cryptographically secure, uniformly-distributed random integer in `[0, exclusiveMax)`.
 *
 * @remarks
 * `crypto.getRandomValues` produces values in `[0, 2^32)`. Using `value % exclusiveMax` directly
 * introduces modulo bias whenever `exclusiveMax` doesn't evenly divide `2^32` (true for most pool
 * sizes, e.g. 62 for the default number+alphabet pool). This function uses rejection sampling —
 * discarding values that would make the distribution non-uniform — so the "cryptographically
 * secure" claim in this module's docs also holds for uniformity, not just unpredictability.
 * The threshold is computed with integer modulo (not float division + floor) to avoid any
 * floating-point rounding concerns.
 *
 * @param   {number} exclusiveMax - Exclusive upper bound (the character pool length)
 * @returns {number}                A uniformly-distributed random integer in `[0, exclusiveMax)`
 * @throws  {RangeError}            Thrown if exclusiveMax is not a positive integer within range
 * @throws  {Error}                 Thrown if no unbiased value is found within MAX_REJECTION_RETRIES attempts
 */
function secureRandomIndex(exclusiveMax: number): number {
	if (!Number.isInteger(exclusiveMax) || exclusiveMax <= 0 || exclusiveMax > RANDOM_SPACE_SIZE) {
		throw new RangeError(`Invalid argument 'exclusiveMax': must be an integer within the range 1 to ${RANDOM_SPACE_SIZE}, but ${exclusiveMax} was provided.`);
	}

	const threshold = RANDOM_SPACE_SIZE - (RANDOM_SPACE_SIZE % exclusiveMax);

	for (let attempt = 0; attempt < MAX_REJECTION_RETRIES; attempt++) {
		const value = nextRandomUint32();

		if (value < threshold) {
			return value % exclusiveMax;
		}
	}

	throw new Error(`Failed to generate an unbiased random index within ${MAX_REJECTION_RETRIES} attempts.`);
}

/**
 * Generates a cryptographically secure random ID based on the specified number of digits and character types.
 *
 * @param   {number}           [digit]     - The number of digits for the generated ID
 * @param   {CharacterOptions} [character] - Options specifying the types of characters to use.
 *                                            Each category (`number`, `alphabet.uppercase`, `alphabet.lowercase`, `symbol`)
 *                                            can be enabled independently, and its `character` field can override the
 *                                            default character set for that category — e.g. to restrict `lowercase` to
 *                                            `"abcdef"` for UUIDv4-style hex digits — without affecting other categories.
 *                                            A category is active if `enable: true`, or if `enable` is omitted and
 *                                            `character` is provided (see `isCategoryActive`).
 * @returns {string}                         The generated random ID string
 * @throws  {TypeError}                      Thrown if the digit is not an integer or character options are invalid
 * @throws  {RangeError}                     Thrown if the digit is out of legal range
 */
export function generateID(digit: number = 8, character: CharacterOptions = DEFAULT_OPTIONS): string {
	validateArguments(digit, character);

	const pool = getCharacterPool(character);

	// Unreachable under the current validation rules, but kept as a defensive check
	// against future changes to that logic.
	if (pool.length === 0) {
		throw new TypeError("Invalid argument 'character': the resolved character pool is empty.");
	}

	let rand = "";
	for (let i = 0; i < digit; i++) {
		rand += pool[secureRandomIndex(pool.length)];
	}

	return rand;
}
