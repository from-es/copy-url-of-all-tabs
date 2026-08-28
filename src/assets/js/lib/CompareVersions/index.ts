/**
 * Library for comparing version strings in Semantic Versioning format.
 *
 * Implemented using an adapter pattern to reduce library dependency
 * by separating public methods from the actual implementation and library-dependent logic.
 *
 * This module holds no internal state, so it is designed as a static class
 * rather than a singleton instance: `CompareVersions` itself carries every
 * comparison method as a static member, and its constructor is private to
 * prevent instantiation.
 *
 * @file
 * @author       From E
 * @lastModified 2026-08-25
 *
 * @dependency node-semver
 *
 * @see {@link https://semver.org|Semantic Versioning}
 * @see {@link https://github.com/npm/node-semver|npm-semver}
 */

// Import Module
import {
	gt,
	gte,
	lt,
	lte,
	eq,
	clean,
	coerce,
	valid
} from "semver";

const semver = {
	gt,
	gte,
	lt,
	lte,
	eq,
	clean,
	coerce,
	valid
};

/**
 * Public options type for CompareVersions, protecting callers from node-semver API changes.
 *
 * Default values are false.
 *
 * @property {boolean} [loose]             - Loosen the version comparison rules. Used by methods clean, coerce, valid, gt, gte, lt, lte, eq.
 * @property {boolean} [includePrerelease] - Treat prerelease versions (alpha, beta, rc, etc.) as part of range comparisons: true to include, false to exclude. Used by the coerce method.
 */
type CompareOptions = {
	loose            ?: boolean;
	includePrerelease?: boolean;
};

/**
 * Shape of a version comparison function (gt / gte / lt / lte / eq).
 * All comparison methods on `CompareVersionsInterface` conform to this signature.
 */
type ComparisonFunction = {
	(v1: string | number, v2: string | number, options?: CompareOptions): boolean;
};

/**
 * Defines the method signatures that CompareVersions should implement.
 * This is the authoritative documentation for the public API; implementing
 * methods on `CompareVersions` reference this via `@inheritDoc` rather than
 * repeating it, so the description only needs to be maintained here.
 *
 * `CompareVersions` is a static class, so it cannot use `implements` (which
 * only checks a class's instance side). Conformance to this interface is
 * instead verified by a compile-time-only assignment check at the bottom of
 * this file.
 */
interface CompareVersionsInterface {
	/**
	 * Check whether `v1` is greater than `v2`.
	 *
	 * @param   {string | number} v1        - First version to compare.
	 * @param   {string | number} v2        - Second version to compare.
	 * @param   {CompareOptions}  [options] - Optional comparison options.
	 * @returns {boolean}                     True if `v1 > v2` according to semver.
	 * @throws  {Error}                       If either version is not valid SemVer.
	 */
	gt : ComparisonFunction;

	/**
	 * Check whether `v1` is greater than or equal to `v2`.
	 *
	 * @param   {string | number} v1        - First version to compare.
	 * @param   {string | number} v2        - Second version to compare.
	 * @param   {CompareOptions}  [options] - Optional comparison options.
	 * @returns {boolean}                     True if `v1 >= v2` according to semver.
	 * @throws  {Error}                       If either version is not valid SemVer.
	 */
	gte: ComparisonFunction;

	/**
	 * Check whether `v1` is less than `v2`.
	 *
	 * @param   {string | number} v1        - First version to compare.
	 * @param   {string | number} v2        - Second version to compare.
	 * @param   {CompareOptions}  [options] - Optional comparison options.
	 * @returns {boolean}                     True if `v1 < v2` according to semver.
	 * @throws  {Error}                       If either version is not valid SemVer.
	 */
	lt : ComparisonFunction;

	/**
	 * Check whether `v1` is less than or equal to `v2`.
	 *
	 * @param   {string | number} v1        - First version to compare.
	 * @param   {string | number} v2        - Second version to compare.
	 * @param   {CompareOptions}  [options] - Optional comparison options.
	 * @returns {boolean}                     True if `v1 <= v2` according to semver.
	 * @throws  {Error}                       If either version is not valid SemVer.
	 */
	lte: ComparisonFunction;

	/**
	 * Check whether `v1` is equal to `v2`.
	 *
	 * @param   {string | number} v1        - First version to compare.
	 * @param   {string | number} v2        - Second version to compare.
	 * @param   {CompareOptions}  [options] - Optional comparison options.
	 * @returns {boolean}                     True if `v1 === v2` according to semver.
	 * @throws  {Error}                       If either version is not valid SemVer.
	 */
	eq : ComparisonFunction;

	/**
	 * Check whether a value is valid as Semantic Versioning.
	 *
	 * Unlike gt / gte / lt / lte / eq, this never throws: an invalid value simply
	 * resolves to `false`. No `clean()`/`coerce()` normalization is applied —
	 * the value is judged exactly as given (aside from whitespace/"v"-prefix
	 * handling that `semver.valid()` itself performs).
	 *
	 * @param   {unknown} version - The value to check.
	 * @returns {boolean}           True if `version` is valid SemVer.
	 */
	isValidSemVer(version: unknown): boolean;
}



/**
 * Class responsible for actual processing and library-dependent implementation.
 * Never instantiated: every member is static, and the class itself is
 * `abstract` so it cannot be constructed even internally within this file.
 */
abstract class Implementation {

	/**
	 * Default options passed to node-semver methods.
	 */
	private static readonly defaultCompareOptions: CompareOptions = {
		loose            : false,
		includePrerelease: false
	};

	/**
	 * Shared preliminary check used by both `validate()` and `validateStrict()`:
	 * rejects nullish values and anything that isn't a string or number,
	 * before any SemVer-specific normalization or validation happens.
	 *
	 * @param   {unknown} version    - The value to check.
	 * @param   {string}  callerName - Name of the calling method, used only in the debug log.
	 * @returns {boolean}              True if `version` is a string or number.
	 */
	private static isVersionPrimitive(version: unknown, callerName: string): version is string | number {
		if (version === undefined || version === null) {
			console.debug(`DEBUG(version): Invalid: version is nullish in Implementation.${callerName}`, { version });
			return false;
		}
		if (typeof version !== "string" && typeof version !== "number") {
			console.debug(`DEBUG(version): Invalid: version type is neither string nor number in Implementation.${callerName}`, { version, type: typeof version });
			return false;
		}
		return true;
	}

	/**
	 * Shared final step used by both `validate()` and `validateStrict()`:
	 * checks the (already normalized, per-caller) candidate string against
	 * `semver.valid()`, logging a debug diagnostic on failure.
	 *
	 * @param   {string}             vs         - Candidate string to check (already normalized by the caller as appropriate).
	 * @param   {unknown}            original   - The original, pre-normalization input, used only in the debug log.
	 * @param   {string}             callerName - Name of the calling method, used only in the debug log.
	 * @returns {string | undefined}              Normalized SemVer string or `undefined` when invalid.
	 */
	private static checkValidSemVer(vs: string, original: unknown, callerName: string): string | undefined {
		const validVersion = semver.valid(vs);
		if (!validVersion) {
			console.debug(`DEBUG(version): Invalid: value is not valid SemVer in Implementation.${callerName}`, { original, normalized: vs });
			return undefined;
		}
		return validVersion;
	}

	/**
	 * Validate and normalize a version input into a SemVer string.
	 *
	 * Accepts strings or numbers and applies `semver.clean`, `semver.coerce`,
	 * and `semver.valid` to return a normalized semver string or `undefined`
	 * if the input cannot be normalized to a valid SemVer.
	 *
	 * @param   {unknown}            version - The version value to validate.
	 * @returns {string | undefined}           Normalized SemVer string or `undefined` when invalid.
	 */
	private static validate(version: unknown): string | undefined {
		if (!this.isVersionPrimitive(version, "validate")) {
			return undefined;
		}

		/*
			Comparisons must not fail just because a caller passed a number,
			an extra "v" prefix, stray whitespace, or a partial version like
			"1.2" — forcing every call site to pre-format its input would
			defeat the purpose of this helper. clean() and coerce() absorb
			that variance; valid() is the final gate that still rejects
			anything that isn't genuinely SemVer once normalized.
		*/
		let vs: string = String(version);

		const cleaned = semver.clean(vs);
		if (cleaned) {
			vs = cleaned;
		}

		const coerced = semver.coerce(vs);
		if (coerced) {
			vs = coerced.version;
		}

		return this.checkValidSemVer(vs, version, "validate");
	}

	/**
	 * Validate a version input as literally given, with no normalization
	 * beyond what `semver.valid()` itself already performs (it trims
	 * surrounding whitespace and strips a leading "v").
	 *
	 * Unlike `validate()`, this does NOT call `semver.clean()` or
	 * `semver.coerce()`. Both perform transformations that judge a
	 * different value than the one passed in: `coerce()` fabricates or
	 * truncates version segments (e.g. `"1.2"` -> `"1.2.0"`), and `clean()`
	 * additionally strips a leading `"="` operator (npm range syntax) that
	 * is not part of a plain version string.
	 *
	 * @param   {unknown} version - The version value to validate.
	 * @returns {boolean}           True if `version` is valid SemVer as given.
	 */
	private static validateStrict(version: unknown): boolean {
		if (!this.isVersionPrimitive(version, "validateStrict")) {
			return false;
		}

		const vs: string = String(version);

		return this.checkValidSemVer(vs, version, "validateStrict") !== undefined;
	}

	/**
	 * Internal comparison wrapper that validates inputs and options,
	 * then delegates to a semver comparison function.
	 *
	 * @param   {string | number}    v1        - First version to compare.
	 * @param   {string | number}    v2        - Second version to compare.
	 * @param   {ComparisonFunction} compareFn - Semver comparison function.
	 * @param   {CompareOptions}     [options] - Optional comparison options.
	 * @returns {boolean}                        Result of the comparison.
	 * @throws  {Error}                          When either version is invalid.
	 */
	private static compare(
		v1       : string | number,
		v2       : string | number,
		compareFn: (v1: string, v2: string, options?: CompareOptions) => boolean,
		options ?: CompareOptions,
	): boolean {
		const vs1 = this.validate(v1);
		const vs2 = this.validate(v2);

		if (!vs1 || !vs2) {
			throw new Error(`Invalid version format detected. v1: "${v1}", v2: "${v2}" must be valid Semantic Versioning format.`);
		}

		const finalOptions = { ...this.defaultCompareOptions, ...options };

		return compareFn(vs1, vs2, finalOptions);
	}

	/**
	 * Protected implementation of greater-than comparison.
	 *
	 * @param   {string | number} v1        - First version to compare.
	 * @param   {string | number} v2        - Second version to compare.
	 * @param   {CompareOptions}  [options] - Comparison options.
	 * @returns {boolean}                     True if `v1 > v2` according to semver rules.
	 */
	protected static _gt(v1: string | number, v2: string | number, options?: CompareOptions): boolean {
		return this.compare(v1, v2, semver.gt, options);
	}

	/**
	 * Protected implementation of greater-than-or-equal comparison.
	 *
	 * @param   {string | number} v1        - First version to compare.
	 * @param   {string | number} v2        - Second version to compare.
	 * @param   {CompareOptions}  [options] - Comparison options.
	 * @returns {boolean}                     True if `v1 >= v2` according to semver rules.
	 */
	protected static _gte(v1: string | number, v2: string | number, options?: CompareOptions): boolean {
		return this.compare(v1, v2, semver.gte, options);
	}

	/**
	 * Protected implementation of less-than comparison.
	 *
	 * @param   {string | number} v1        - First version to compare.
	 * @param   {string | number} v2        - Second version to compare.
	 * @param   {CompareOptions}  [options] - Comparison options.
	 * @returns {boolean}                     True if `v1 < v2` according to semver rules.
	 */
	protected static _lt(v1: string | number, v2: string | number, options?: CompareOptions): boolean {
		return this.compare(v1, v2, semver.lt, options);
	}

	/**
	 * Protected implementation of less-than-or-equal comparison.
	 *
	 * @param   {string | number} v1        - First version to compare.
	 * @param   {string | number} v2        - Second version to compare.
	 * @param   {CompareOptions}  [options] - Comparison options.
	 * @returns {boolean}                     True if `v1 <= v2` according to semver rules.
	 */
	protected static _lte(v1: string | number, v2: string | number, options?: CompareOptions): boolean {
		return this.compare(v1, v2, semver.lte, options);
	}

	/**
	 * Protected implementation of equality comparison.
	 *
	 * @param   {string | number} v1        - First version to compare.
	 * @param   {string | number} v2        - Second version to compare.
	 * @param   {CompareOptions}  [options] - Comparison options.
	 * @returns {boolean}                     True if `v1 === v2` according to semver rules.
	 */
	protected static _eq(v1: string | number, v2: string | number, options?: CompareOptions): boolean {
		return this.compare(v1, v2, semver.eq, options);
	}

	/**
	 * Protected implementation of SemVer validity checking.
	 *
	 * Uses `validateStrict()`, not `validate()`: a validity check must judge
	 * the given value itself, not a value that `clean()`/`coerce()` has
	 * reshaped, fabricated, or truncated partway through normalization.
	 *
	 * @param   {unknown} version - The value to validate.
	 * @returns {boolean}           True if `version` is valid SemVer as given.
	 */
	protected static _isValidSemVer(version: unknown): boolean {
		return this.validateStrict(version);
	}
}

/**
 * Static class that centralizes public method calls and delegates actual
 * processing to `Implementation`. This ensures the public interface remains
 * consistent even if the underlying library changes.
 *
 * Holds no internal state, so it is exported and used directly as a static
 * class rather than as an instance. The constructor is private, so this
 * class can never be instantiated, from inside or outside this module.
 */
class CompareVersions extends Implementation {
	private constructor() {
		super();
	}

	/** @inheritDoc */
	public static gt(v1: string | number, v2: string | number, options?: CompareOptions): boolean {
		return this._gt(v1, v2, options);
	}

	/** @inheritDoc */
	public static gte(v1: string | number, v2: string | number, options?: CompareOptions): boolean {
		return this._gte(v1, v2, options);
	}

	/** @inheritDoc */
	public static lt(v1: string | number, v2: string | number, options?: CompareOptions): boolean {
		return this._lt(v1, v2, options);
	}

	/** @inheritDoc */
	public static lte(v1: string | number, v2: string | number, options?: CompareOptions): boolean {
		return this._lte(v1, v2, options);
	}

	/** @inheritDoc */
	public static eq(v1: string | number, v2: string | number, options?: CompareOptions): boolean {
		return this._eq(v1, v2, options);
	}

	/** @inheritDoc */
	public static isValidSemVer(version: unknown): boolean {
		return this._isValidSemVer(version);
	}
}



/*
	Compile-time-only check confirming `CompareVersions`'s static API still
	matches `CompareVersionsInterface`. A static class cannot use `implements`
	(it only checks the instance side), so this assignment is what catches a
	missing or mis-typed method instead. Never referenced at runtime.
*/
const _interfaceConformanceCheck: CompareVersionsInterface = CompareVersions;
void _interfaceConformanceCheck;

export {
	CompareVersions,
};
export type {
	CompareOptions
};
