/**
 * Library for comparing version strings in Semantic Versioning format.
 *
 * Implemented using an adapter pattern to reduce library dependency
 * by separating public methods from the actual implementation and library-dependent logic.
 *
 * @file
 * @author       From E
 * @lastModified 2026-06-29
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

type ComparisonFunction = {
	(v1: string | number, v2: string | number, options?: CompareOptions): boolean;
};

/**
 * Defines the method signatures that CompareVersions should implement.
 */
interface CompareVersionsInterface {
	gt : ComparisonFunction;  // "v1 >   v2" : true, "v1  <  v2 or v1 === v2": false
	gte: ComparisonFunction;  // "v1 >=  v2" : true, "v1  <  v2"             : false
	lt : ComparisonFunction;  // "v1 <   v2" : true, "v1  >  v2 or v1 === v2": false
	lte: ComparisonFunction;  // "v1 <=  v2" : true, "v1  >  v2"             : false
	eq : ComparisonFunction;  // "v1 === v2" : true, "             v1 !== v2": false
}



/**
 * Class responsible for actual processing and library-dependent implementation.
 */
class Implementation {

	/**
	 * Default options passed to node-semver methods.
	 */
	private readonly defaultCompareOptions: CompareOptions = {
		loose            : false,
		includePrerelease: false
	};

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
	private validate(version: unknown): string | undefined {
		// Preliminary validation of the "version" input.
		if (version === undefined || version === null) {
			console.debug("DEBUG(version): Invalid: version is nullish in Implementation.validate", { version });
			return undefined;
		}
		if (typeof version !== "string" && typeof version !== "number") {
			console.debug("DEBUG(version): Invalid: version type is neither string nor number in Implementation.validate", { version, type: typeof version });
			return undefined;
		}

		/*
			Normalize version strings for comparison.
			Values normalized by steps 1-3 are finally validated against SemVer in step 4.

			Step 1. String()        >> cast to a string.
			Step 2. semver.clean()  >> normalize by removing leading "v", extra spaces, and invalid formatting.
			Step 3. semver.coerce() >> convert inputs like "1.2" or "1.2.3.4" into SemVer form.
			Step 4. semver.valid()  >> verify the normalized string conforms to SemVer format.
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

		const validVersion = semver.valid(vs);
		if (!validVersion) {
			console.debug("DEBUG(version): Invalid: normalized version is not valid SemVer in Implementation.validate", { original: version, normalized: vs });
			return undefined;
		}

		return validVersion;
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
	private compare(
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
	 * @param   {string | number} v1        - Left-hand version.
	 * @param   {string | number} v2        - Right-hand version.
	 * @param   {CompareOptions}  [options] - Comparison options.
	 * @returns {boolean}                     True if `v1 > v2` according to semver rules.
	 */
	protected _gt(v1: string | number, v2: string | number, options?: CompareOptions): boolean {
		return this.compare(v1, v2, semver.gt, options);
	}

	/**
	 * Protected implementation of greater-than-or-equal comparison.
	 *
	 * @param   {string | number} v1        - Left-hand version.
	 * @param   {string | number} v2        - Right-hand version.
	 * @param   {CompareOptions}  [options] - Comparison options.
	 * @returns {boolean}                     True if `v1 >= v2` according to semver rules.
	 */
	protected _gte(v1: string | number, v2: string | number, options?: CompareOptions): boolean {
		return this.compare(v1, v2, semver.gte, options);
	}

	/**
	 * Protected implementation of less-than comparison.
	 *
	 * @param   {string | number} v1        - Left-hand version.
	 * @param   {string | number} v2        - Right-hand version.
	 * @param   {CompareOptions}  [options] - Comparison options.
	 * @returns {boolean}                     True if `v1 < v2` according to semver rules.
	 */
	protected _lt(v1: string | number, v2: string | number, options?: CompareOptions): boolean {
		return this.compare(v1, v2, semver.lt, options);
	}

	/**
	 * Protected implementation of less-than-or-equal comparison.
	 *
	 * @param   {string | number} v1        - Left-hand version.
	 * @param   {string | number} v2        - Right-hand version.
	 * @param   {CompareOptions}  [options] - Comparison options.
	 * @returns {boolean}                     True if `v1 <= v2` according to semver rules.
	 */
	protected _lte(v1: string | number, v2: string | number, options?: CompareOptions): boolean {
		return this.compare(v1, v2, semver.lte, options);
	}

	/**
	 * Protected implementation of equality comparison.
	 *
	 * @param   {string | number} v1        - Left-hand version.
	 * @param   {string | number} v2        - Right-hand version.
	 * @param   {CompareOptions}  [options] - Comparison options.
	 * @returns {boolean}                     True if `v1 === v2` according to semver rules.
	 */
	protected _eq(v1: string | number, v2: string | number, options?: CompareOptions): boolean {
		return this.compare(v1, v2, semver.eq, options);
	}
}

/**
 * Class that centralizes public method calls and delegates actual processing to Implementation.
 *
 * This ensures the public interface remains consistent even if the underlying library changes.
 */
class CompareVersionsClass extends Implementation implements CompareVersionsInterface {
	/**
	 * Check whether `v1` is greater than `v2`.
	 *
	 * @param   {string | number} v1        - Left-hand version.
	 * @param   {string | number} v2        - Right-hand version.
	 * @param   {CompareOptions}  [options] - Optional comparison options.
	 * @returns {boolean}                     True if `v1 > v2` according to semver.
	 */
	public gt(v1: string | number, v2: string | number, options?: CompareOptions): boolean {
		return this._gt(v1, v2, options);
	}

	/**
	 * Check whether `v1` is greater than or equal to `v2`.
	 *
	 * @param   {string | number} v1        - Left-hand version.
	 * @param   {string | number} v2        - Right-hand version.
	 * @param   {CompareOptions}  [options] - Optional comparison options.
	 * @returns {boolean}                     True if `v1 >= v2` according to semver.
	 */
	public gte(v1: string | number, v2: string | number, options?: CompareOptions): boolean {
		return this._gte(v1, v2, options);
	}

	/**
	 * Check whether `v1` is less than `v2`.
	 *
	 * @param   {string | number} v1        - Left-hand version.
	 * @param   {string | number} v2        - Right-hand version.
	 * @param   {CompareOptions}  [options] - Optional comparison options.
	 * @returns {boolean}                     True if `v1 < v2` according to semver.
	 */
	public lt(v1: string | number, v2: string | number, options?: CompareOptions): boolean {
		return this._lt(v1, v2, options);
	}

	/**
	 * Check whether `v1` is less than or equal to `v2`.
	 *
	 * @param   {string | number} v1        - Left-hand version.
	 * @param   {string | number} v2        - Right-hand version.
	 * @param   {CompareOptions}  [options] - Optional comparison options.
	 * @returns {boolean}                     True if `v1 <= v2` according to semver.
	 */
	public lte(v1: string | number, v2: string | number, options?: CompareOptions): boolean {
		return this._lte(v1, v2, options);
	}

	/**
	 * Check whether `v1` is equal to `v2`.
	 *
	 * @param   {string | number} v1        - Left-hand version.
	 * @param   {string | number} v2        - Right-hand version.
	 * @param   {CompareOptions}  [options] - Optional comparison options.
	 * @returns {boolean}                     True if `v1 === v2` according to semver.
	 */
	public eq(v1: string | number, v2: string | number, options?: CompareOptions): boolean {
		return this._eq(v1, v2, options);
	}
}



// Export as a singleton instance.
const CompareVersions = new CompareVersionsClass();

export {
	CompareVersions,
};
export type {
	CompareOptions
};
