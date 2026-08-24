/**
 * Helper that wraps `CompareVersions` as its comparison engine to provide
 * a more intuitive calling convention.
 *
 * Instead of calling the gt / gte / lt / lte / eq methods exposed by
 * `CompareVersions` directly, this wraps them so they can be invoked using
 * the vocabulary of "greater/less than", "range check", "equality", and
 * "validity check".
 *
 * All actual comparison and normalization logic is delegated entirely to
 * `CompareVersions` (and, by extension, node-semver); this file itself
 * contains no comparison logic of its own.
 *
 * This module holds no internal state, so it is designed as a static class
 * rather than a singleton instance: `ComparatorUtils` itself carries every
 * method as a static member, and its constructor is private to prevent
 * instantiation.
 *
 * @file
 * @author       From E
 * @lastModified 2026-08-24
 *
 * @dependency CompareVersions
 *
 * @see {@link ./index.ts|CompareVersions}
 */

import { CompareVersions, type CompareOptions } from "./index";



/**
 * The version type accepted as a comparison target.
 * Matches the type used by `CompareVersions` (string | number).
 */
type VersionString = string | number;

/**
 * Minimum and maximum versions used for a range check.
 */
type RangeVersion = {
	minVersion: VersionString;
	maxVersion: VersionString;
};

/**
 * Boundary-control options for isGreater / isLess.
 *
 * @property {boolean} [orEqual] - When true, includes the boundary value (the compared version itself).
 *                                  isGreater: true -> "greater than or equal to" (>=) / false (default) -> "greater than" (>)
 *                                  isLess   : true -> "less than or equal to" (<=)    / false (default) -> "less than" (<)
 */
type BoundaryOptions = {
	orEqual?: boolean;
};

/**
 * Boundary-control options for isInRange.
 *
 * @property {boolean} [minInclusive] - true (default) includes the minimum value (min <= target). false excludes it (min < target).
 * @property {boolean} [maxInclusive] - true (default) includes the maximum value (target <= max). false excludes it (target < max).
 */
type RangeBoundaryOptions = {
	minInclusive?: boolean;
	maxInclusive?: boolean;
};

/**
 * Options accepted by isGreater / isLess.
 * In addition to boundary control (orEqual), the `CompareOptions` from
 * `CompareVersions` (loose, includePrerelease) are passed through as-is.
 */
type ComparatorUtilsOptions = BoundaryOptions & CompareOptions;

/**
 * Options accepted by isInRange.
 * In addition to boundary control (minInclusive / maxInclusive),
 * `CompareOptions` is passed through as-is.
 */
type RangeComparatorOptions = RangeBoundaryOptions & CompareOptions;

/**
 * Interface for the version comparison helper.
 * This is the authoritative documentation for the public API; implementing
 * methods on `ComparatorUtils` reference this via `@inheritDoc` rather than
 * repeating it, so the description only needs to be maintained here.
 *
 * `ComparatorUtils` is a static class, so it cannot use `implements` (which
 * only checks a class's instance side). Conformance to this interface is
 * instead verified by a compile-time-only assignment check at the bottom of
 * this file.
 */
interface ComparatorUtilsInterface {
	/**
	 * Determine whether target is greater than compare.
	 *
	 * @param   {ComparatorUtilsOptions} [options] - `orEqual: true` includes the boundary value (>=).
	 * @returns {boolean}                             The comparison result.
	 * @throws  {Error}                               If either version is not valid SemVer.
	 */
	isGreater(targetVersion: VersionString, compareVersion: VersionString, options?: ComparatorUtilsOptions): boolean;

	/**
	 * Determine whether target is less than compare.
	 *
	 * @param   {ComparatorUtilsOptions} [options] - `orEqual: true` includes the boundary value (<=).
	 * @returns {boolean}                             The comparison result.
	 * @throws  {Error}                               If either version is not valid SemVer.
	 */
	isLess(targetVersion: VersionString, compareVersion: VersionString, options?: ComparatorUtilsOptions): boolean;

	/**
	 * Determine whether target is equal to compare.
	 *
	 * @returns {boolean} The comparison result.
	 * @throws  {Error}   If either version is not valid SemVer.
	 */
	isEqual(targetVersion: VersionString, compareVersion: VersionString, options?: CompareOptions): boolean;

	/**
	 * Determine whether target falls within the given range.
	 *
	 * @param   {RangeComparatorOptions} [options] - minInclusive / maxInclusive (both default to true), etc.
	 * @returns {boolean}                             The comparison result.
	 * @throws  {Error}                               If any version is not valid SemVer.
	 */
	isInRange(targetVersion: VersionString, rangeVersion: RangeVersion, options?: RangeComparatorOptions): boolean;

	/**
	 * Check whether a value is valid as Semantic Versioning.
	 * Reuses `CompareVersions`'s own normalization/validation logic, so it
	 * returns a boolean instead of throwing.
	 *
	 * @param   {unknown} version - The value to check.
	 * @returns {boolean}           True if the value is valid.
	 */
	isValidSemVer(version: unknown): boolean;
}



/**
 * Option keys accepted by the underlying `CompareOptions` (passed through to `CompareVersions`).
 */
const COMPARE_OPTION_KEYS = [ "loose", "includePrerelease" ] as const;

/**
 * Throws unless `value` is either `undefined` or a plain, non-array object.
 * Guards every options parameter against primitives, arrays, and `null`
 * before its individual keys are inspected.
 *
 * @param   {unknown} value - The value to check.
 * @param   {string}  label - Name used in the thrown error message.
 * @throws  {Error}           If `value` is neither `undefined` nor a plain object.
 */
function assertPlainObjectOrUndefined(value: unknown, label: string): asserts value is Record<string, unknown> | undefined {
	if (value === undefined) {
		return;
	}
	if (value === null || typeof value !== "object" || Array.isArray(value)) {
		throw new Error(`Invalid ${label} detected. Expected a plain object, but received: ${JSON.stringify(value)}`);
	}
}

/**
 * Throws if `value` is present but not a `boolean`.
 *
 * @param   {unknown} value - The value to check.
 * @param   {string}  key   - Option key name, used in the thrown error message.
 * @param   {string}  label - Options type name, used in the thrown error message.
 * @throws  {Error}           If `value` is neither `undefined` nor a `boolean`.
 */
function assertBooleanOption(value: unknown, key: string, label: string): void {
	if (value !== undefined && typeof value !== "boolean") {
		throw new Error(`Invalid ${label} detected. "${key}" must be a boolean, but received: ${JSON.stringify(value)}`);
	}
}

/**
 * Throws if `options` contains any key outside of `allowedKeys`.
 * Catches typos (e.g. `maxVesrsion`) and stray properties that would
 * otherwise be silently ignored or forwarded to `CompareVersions`.
 *
 * @param   {Record<string, unknown>} options     - The options object to check.
 * @param   {readonly string[]}       allowedKeys - Key names permitted on `options`.
 * @param   {string}                  label       - Options type name, used in the thrown error message.
 * @throws  {Error}                                 If `options` has any key not in `allowedKeys`.
 */
function assertKnownKeys(options: Record<string, unknown>, allowedKeys: readonly string[], label: string): void {
	const unknownKeys = Object.keys(options).filter((key) => !allowedKeys.includes(key));
	if (unknownKeys.length > 0) {
		throw new Error(`Invalid ${label} detected. Unknown option(s): ${unknownKeys.join(", ")}`);
	}
}

/**
 * Validates the shared `CompareOptions` fields (`loose`, `includePrerelease`)
 * on an already-known-to-be-a-plain-object value. Factored out so that
 * `validateCompareOptions`, `validateComparatorOptions`, and
 * `validateRangeComparatorOptions` don't each re-implement the same two
 * boolean checks — a new `CompareOptions` field only needs to be added here.
 *
 * @param   {CompareOptions} options - The options object to check (already validated as a plain object).
 * @param   {string}         label   - Options type name, used in thrown error messages.
 * @throws  {Error}                    If `loose` or `includePrerelease` is present but not a `boolean`.
 */
function assertCompareOptionFields(options: CompareOptions, label: string): void {
	assertBooleanOption(options.loose, "loose", label);
	assertBooleanOption(options.includePrerelease, "includePrerelease", label);
}

/**
 * Validates a `CompareOptions` value (or `undefined`).
 *
 * @param   {CompareOptions | undefined} options - The value to validate.
 * @param   {string}                     label   - Options type name, used in thrown error messages.
 * @throws  {Error}                                If `options` is malformed.
 */
function validateCompareOptions(options: CompareOptions | undefined, label: string): void {
	assertPlainObjectOrUndefined(options, label);
	if (!options) {
		return;
	}
	assertKnownKeys(options, COMPARE_OPTION_KEYS, label);
	assertCompareOptionFields(options, label);
}

/**
 * Validates a `ComparatorUtilsOptions` value (or `undefined`) passed to isGreater / isLess.
 *
 * @param   {ComparatorUtilsOptions | undefined} options - The value to validate.
 * @throws  {Error}                                        If `options` is malformed.
 */
function validateComparatorOptions(options: ComparatorUtilsOptions | undefined): void {
	const label = "ComparatorUtilsOptions";
	assertPlainObjectOrUndefined(options, label);
	if (!options) {
		return;
	}
	assertKnownKeys(options, [ "orEqual", ...COMPARE_OPTION_KEYS ], label);
	assertBooleanOption(options.orEqual, "orEqual", label);
	assertCompareOptionFields(options, label);
}

/**
 * Validates a `RangeComparatorOptions` value (or `undefined`) passed to isInRange.
 *
 * @param   {RangeComparatorOptions | undefined} options - The value to validate.
 * @throws  {Error}                                        If `options` is malformed.
 */
function validateRangeComparatorOptions(options: RangeComparatorOptions | undefined): void {
	const label = "RangeComparatorOptions";
	assertPlainObjectOrUndefined(options, label);
	if (!options) {
		return;
	}
	assertKnownKeys(options, [ "minInclusive", "maxInclusive", ...COMPARE_OPTION_KEYS ], label);
	assertBooleanOption(options.minInclusive, "minInclusive", label);
	assertBooleanOption(options.maxInclusive, "maxInclusive", label);
	assertCompareOptionFields(options, label);
}

/**
 * Static class implementing `ComparatorUtilsInterface`.
 * All checks are delegated to `CompareVersions` (gt / gte / lt / lte / eq).
 *
 * Holds no internal state, so it is exported and used directly as a static
 * class rather than as an instance. The constructor is private, so this
 * class can never be instantiated, from inside or outside this module.
 */
class ComparatorUtils {
	private constructor() {}

	/**
	 * Shared implementation for isGreater / isLess: validates `options`,
	 * extracts `orEqual`, and delegates to the strict or inclusive
	 * comparison as appropriate.
	 *
	 * `strictFn` / `orEqualFn` are passed as closures (not bare method
	 * references) so that `CompareVersions.gt` etc. are always invoked
	 * through `CompareVersions.xxx(...)` call syntax — extracting a bare
	 * reference (e.g. `CompareVersions.gt`) would detach it from its
	 * receiver and break at runtime, since `CompareVersions`'s methods
	 * rely on `this`.
	 *
	 * @param   {ComparatorUtilsOptions | undefined}                                    options   - Options as passed by the caller (validated here).
	 * @param   {(v1: VersionString, v2: VersionString, o?: CompareOptions) => boolean} strictFn  - Comparison used when `orEqual` is falsy.
	 * @param   {(v1: VersionString, v2: VersionString, o?: CompareOptions) => boolean} orEqualFn - Comparison used when `orEqual` is true.
	 * @returns {boolean}                                                                            The comparison result.
	 * @throws  {Error}                                                                              If either version is not valid SemVer.
	 */
	private static compareWithBoundary(
		targetVersion : VersionString,
		compareVersion: VersionString,
		options       : ComparatorUtilsOptions | undefined,
		strictFn      : (v1: VersionString, v2: VersionString, options?: CompareOptions) => boolean,
		orEqualFn     : (v1: VersionString, v2: VersionString, options?: CompareOptions) => boolean
	): boolean {
		validateComparatorOptions(options);

		const { orEqual, ...compareOptions } = options ?? {};

		return orEqual
			? orEqualFn(targetVersion, compareVersion, compareOptions)
			: strictFn(targetVersion, compareVersion, compareOptions);
	}

	/** @inheritDoc */
	public static isGreater(targetVersion: VersionString, compareVersion: VersionString, options?: ComparatorUtilsOptions): boolean {
		return this.compareWithBoundary(
			targetVersion,
			compareVersion,
			options,
			(v1, v2, o) => CompareVersions.gt(v1, v2, o),
			(v1, v2, o) => CompareVersions.gte(v1, v2, o)
		);
	}

	/** @inheritDoc */
	public static isLess(targetVersion: VersionString, compareVersion: VersionString, options?: ComparatorUtilsOptions): boolean {
		return this.compareWithBoundary(
			targetVersion,
			compareVersion,
			options,
			(v1, v2, o) => CompareVersions.lt(v1, v2, o),
			(v1, v2, o) => CompareVersions.lte(v1, v2, o)
		);
	}

	/** @inheritDoc */
	public static isEqual(targetVersion: VersionString, compareVersion: VersionString, options?: CompareOptions): boolean {
		validateCompareOptions(options, "CompareOptions");

		return CompareVersions.eq(targetVersion, compareVersion, options);
	}

	/** @inheritDoc */
	public static isInRange(targetVersion: VersionString, rangeVersion: RangeVersion, options?: RangeComparatorOptions): boolean {
		validateRangeComparatorOptions(options);

		const { minInclusive = true, maxInclusive = true, ...compareOptions } = options ?? {};
		const { minVersion, maxVersion }                                      = rangeVersion;

		const satisfiesMin = minInclusive
			? CompareVersions.gte(targetVersion, minVersion, compareOptions)
			: CompareVersions.gt(targetVersion, minVersion, compareOptions);

		const satisfiesMax = maxInclusive
			? CompareVersions.lte(targetVersion, maxVersion, compareOptions)
			: CompareVersions.lt(targetVersion, maxVersion, compareOptions);

		return satisfiesMin && satisfiesMax;
	}

	/** @inheritDoc */
	public static isValidSemVer(version: unknown): boolean {
		// Delegated entirely to CompareVersions; no normalization/validation
		// logic is duplicated here.
		return CompareVersions.isValidSemVer(version);
	}
}



/*
	Compile-time-only check confirming `ComparatorUtils`'s static API still
	matches `ComparatorUtilsInterface`. A static class cannot use `implements`
	(it only checks the instance side), so this assignment is what catches a
	missing or mis-typed method instead. Never referenced at runtime.
*/
const _interfaceConformanceCheck: ComparatorUtilsInterface = ComparatorUtils;
void _interfaceConformanceCheck;

export {
	ComparatorUtils
};
export type {
	VersionString,
	RangeVersion,
	BoundaryOptions,
	RangeBoundaryOptions,
	ComparatorUtilsOptions,
	RangeComparatorOptions,
	ComparatorUtilsInterface
};
