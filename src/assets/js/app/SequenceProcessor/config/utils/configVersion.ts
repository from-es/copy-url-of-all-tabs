/**
 * Utilities for comparing and validating configuration version strings.
 *
 * Wraps `ComparatorUtils` specifically for evaluating `data.Information.version`
 * in sequence rule conditions.
 *
 * @file
 *
 * @dependency ComparatorUtils
 */

// Import Module
import {	ComparatorUtils } from "@/assets/js/lib/CompareVersions/ComparatorUtils";

// Import Types
import type { Config } from "@/assets/js/types";
import type {
	RangeVersion,
	ComparatorUtilsOptions,
	RangeComparatorOptions,
	CompareOptions
} from "@/assets/js/lib/CompareVersions/ComparatorUtils";



/**
 * Options for config version comparisons with optional fallback for undefined/missing versions.
 */
type ConfigVersionOptions = ComparatorUtilsOptions & {
	/** Fallback version string to use if data.Information.version is missing or undefined (e.g. "1.0.0", "0.0.0"). */
	fallbackVersion?: string;
};

type ConfigVersionRangeOptions = RangeComparatorOptions & {
	/** Fallback version string to use if data.Information.version is missing or undefined. */
	fallbackVersion?: string;
};

type ConfigVersionEqualOptions = CompareOptions & {
	/** Fallback version string to use if data.Information.version is missing or undefined. */
	fallbackVersion?: string;
};

/**
 * Extracts and strictly validates the version string from configuration data.
 * If version is undefined/missing and fallbackVersion is provided, returns fallbackVersion.
 * Returns undefined if the resolved version is not a string or invalid SemVer.
 *
 * @param   {Partial<Config>}  data              - Configuration object possibly containing Information.version.
 * @param   {string}           [fallbackVersion] - Optional fallback version to use when data.Information.version is missing.
 * @returns {string|undefined}                     The validated semver string or undefined when invalid/missing.
 */
function extractValidConfigVersion(data: Partial<Config>, fallbackVersion?: string): string | undefined {
	const version = data.Information?.version ?? fallbackVersion;

	if (typeof version !== "string" || !ComparatorUtils.isValidSemVer(version)) {
		return undefined;
	}

	return version;
}

/**
 * Evaluates whether the configuration version is greater than the compare version.
 *
 * @param   {Partial<Config>}      data           - The configuration data object containing Information.version.
 * @param   {string}               compareVersion - The version string to compare against.
 * @param   {ConfigVersionOptions} [options]      - `orEqual: true` includes boundary (>=). `fallbackVersion` provides default if version missing.
 * @returns {boolean}                               True if condition is met, false if version is invalid or condition is not met.
 */
function isConfigVersionGreater(
	data           : Partial<Config>,
	compareVersion : string,
	options       ?: ConfigVersionOptions
): boolean {
	const { fallbackVersion, ...comparatorOptions } = options ?? {};
	const version = extractValidConfigVersion(data, fallbackVersion);

	if (!version) {
		return false;
	}

	return ComparatorUtils.isGreater(version, compareVersion, comparatorOptions);
}

/**
 * Evaluates whether the configuration version is less than the compare version.
 *
 * @param   {Partial<Config>}      data           - The configuration data object containing Information.version.
 * @param   {string}               compareVersion - The version string to compare against.
 * @param   {ConfigVersionOptions} [options]      - `orEqual: true` includes boundary (<=). `fallbackVersion` provides default if version missing.
 * @returns {boolean}                               True if condition is met, false if version is invalid or condition is not met.
 */
function isConfigVersionLess(
	data           : Partial<Config>,
	compareVersion : string,
	options       ?: ConfigVersionOptions
): boolean {
	const { fallbackVersion, ...comparatorOptions } = options ?? {};
	const version = extractValidConfigVersion(data, fallbackVersion);

	if (!version) {
		return false;
	}

	return ComparatorUtils.isLess(version, compareVersion, comparatorOptions);
}

/**
 * Evaluates whether the configuration version is equal to the compare version.
 *
 * @param   {Partial<Config>}           data           - The configuration data object containing Information.version.
 * @param   {string}                    compareVersion - The version string to compare against.
 * @param   {ConfigVersionEqualOptions} [options]      - `CompareOptions` and optional `fallbackVersion`.
 * @returns {boolean}                                    True if condition is met, false if version is invalid or condition is not met.
 */
function isConfigVersionEqual(
	data           : Partial<Config>,
	compareVersion : string,
	options       ?: ConfigVersionEqualOptions
): boolean {
	const { fallbackVersion, ...compareOptions } = options ?? {};
	const version = extractValidConfigVersion(data, fallbackVersion);

	if (!version) {
		return false;
	}

	return ComparatorUtils.isEqual(version, compareVersion, compareOptions);
}

/**
 * Evaluates whether the configuration version falls within the specified { minVersion, maxVersion } range.
 *
 * @param   {Partial<Config>}           data      - The configuration data object containing Information.version.
 * @param   {RangeVersion}              range     - Object containing { minVersion, maxVersion }.
 * @param   {ConfigVersionRangeOptions} [options] - `minInclusive`, `maxInclusive`, and optional `fallbackVersion`.
 * @returns {boolean}                               True if version falls within range, false if version is invalid or outside range.
 */
function isConfigVersionInRange(
	data    : Partial<Config>,
	range   : RangeVersion,
	options?: ConfigVersionRangeOptions
): boolean {
	const { fallbackVersion, ...rangeOptions } = options ?? {};
	const version = extractValidConfigVersion(data, fallbackVersion);

	if (!version) {
		return false;
	}

	return ComparatorUtils.isInRange(version, range, rangeOptions);
}



export {
	isConfigVersionGreater,
	isConfigVersionLess,
	isConfigVersionEqual,
	isConfigVersionInRange
};
export type {
	ConfigVersionOptions,
	ConfigVersionRangeOptions,
	ConfigVersionEqualOptions
};
