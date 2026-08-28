/**
 * Tests for ComparatorUtils library
 *
 * Verifies the high-level semantic version comparison helper methods provided by
 * `lib/CompareVersions/ComparatorUtils.ts` (isGreater, isLess, isEqual, isInRange, isValidSemVer).
 *
 * @file
 *
 * @see {@link project/vitest.config.ts} - Common settings in test.setupFiles (auto-run)
 * @see {@link project/tests/shared/support/setup.ts} - Definitions of common mocks (browser, etc.)
 * @see {@link project/tests/shared/support/TestRunner.ts} - Common test execution infrastructure
 * @see {@link project/tests/shared/types/validation.ts} - Standard type for validation tests
 */

import { describe, afterEach, vi } from "vitest";
import { ComparatorUtils } from "@/assets/js/lib/CompareVersions/ComparatorUtils";
import { TestRunner, type TestCase } from "../shared/support/TestRunner";
import { type IntentionalAnyForValidation } from "../shared/types";

// =============================================================================
// 1. Definition of test data
// =============================================================================

const testData = {
	isGreater: [
		{ name: "should return true when target > compare (default strict)", input: { target: "2.0.0", compare: "1.0.0" }, expected: true },
		{ name: "should return false when target < compare (default strict)", input: { target: "1.0.0", compare: "2.0.0" }, expected: false },
		{ name: "should return false when target === compare (default strict)", input: { target: "1.0.0", compare: "1.0.0" }, expected: false },
		{ name: "should return true when target === compare and orEqual: true", input: { target: "1.0.0", compare: "1.0.0", options: { orEqual: true } }, expected: true },
		{ name: "should return true when target > compare and orEqual: true", input: { target: "2.0.0", compare: "1.0.0", options: { orEqual: true } }, expected: true },
		{ name: "should return false when target < compare and orEqual: true", input: { target: "0.9.0", compare: "1.0.0", options: { orEqual: true } }, expected: false }
	],
	isLess: [
		{ name: "should return true when target < compare (default strict)", input: { target: "1.0.0", compare: "2.0.0" }, expected: true },
		{ name: "should return false when target > compare (default strict)", input: { target: "2.0.0", compare: "1.0.0" }, expected: false },
		{ name: "should return false when target === compare (default strict)", input: { target: "1.0.0", compare: "1.0.0" }, expected: false },
		{ name: "should return true when target === compare and orEqual: true", input: { target: "1.0.0", compare: "1.0.0", options: { orEqual: true } }, expected: true },
		{ name: "should return true when target < compare and orEqual: true", input: { target: "1.0.0", compare: "2.0.0", options: { orEqual: true } }, expected: true },
		{ name: "should return false when target > compare and orEqual: true", input: { target: "2.0.0", compare: "1.0.0", options: { orEqual: true } }, expected: false }
	],
	isEqual: [
		{ name: "should return true when target === compare", input: { target: "1.0.0", compare: "1.0.0" }, expected: true },
		{ name: "should return false when target !== compare", input: { target: "1.0.0", compare: "2.0.0" }, expected: false },
		{ name: "should return true when versions match with v prefix and spaces", input: { target: " v1.0.0 ", compare: "1.0.0" }, expected: true }
	],
	isInRange: [
		{ name: "should return true when target is between min and max (both inclusive by default)", input: { target: "1.5.0", range: { minVersion: "1.0.0", maxVersion: "2.0.0" } }, expected: true },
		{ name: "should return true when target equals minVersion (minInclusive: true by default)", input: { target: "1.0.0", range: { minVersion: "1.0.0", maxVersion: "2.0.0" } }, expected: true },
		{ name: "should return true when target equals maxVersion (maxInclusive: true by default)", input: { target: "2.0.0", range: { minVersion: "1.0.0", maxVersion: "2.0.0" } }, expected: true },
		{ name: "should return false when target < minVersion", input: { target: "0.9.0", range: { minVersion: "1.0.0", maxVersion: "2.0.0" } }, expected: false },
		{ name: "should return false when target > maxVersion", input: { target: "2.1.0", range: { minVersion: "1.0.0", maxVersion: "2.0.0" } }, expected: false },
		{ name: "should return false when target equals minVersion and minInclusive: false", input: { target: "1.0.0", range: { minVersion: "1.0.0", maxVersion: "2.0.0" }, options: { minInclusive: false } }, expected: false },
		{ name: "should return false when target equals maxVersion and maxInclusive: false", input: { target: "2.0.0", range: { minVersion: "1.0.0", maxVersion: "2.0.0" }, options: { maxInclusive: false } }, expected: false },
		{ name: "should return true when target is strictly inside range with both inclusive false", input: { target: "1.5.0", range: { minVersion: "1.0.0", maxVersion: "2.0.0" }, options: { minInclusive: false, maxInclusive: false } }, expected: true }
	],
	isValidSemVer: [
		{ name: "should return true for valid semver string", input: "1.2.3", expected: true },
		{ name: "should return true for semver with v prefix", input: "v1.0.0", expected: true },
		{ name: "should return false for invalid string", input: "invalid", expected: false },
		{ name: "should return false for null", input: null, expected: false },
		{ name: "should return false for undefined", input: undefined, expected: false },
		{ name: "should return false for number", input: 123, expected: false }
	],
	errorCases: [
		{ name: "should throw when targetVersion in isGreater is invalid", input: { fn: "isGreater", args: [ "invalid", "1.0.0" ] } },
		{ name: "should throw when compareVersion in isGreater is invalid", input: { fn: "isGreater", args: [ "1.0.0", null ] } },
		{ name: "should throw when targetVersion in isLess is invalid", input: { fn: "isLess", args: [ {}, "1.0.0" ] } },
		{ name: "should throw when targetVersion in isEqual is invalid", input: { fn: "isEqual", args: [ undefined, "1.0.0" ] } },
		{ name: "should throw when targetVersion in isInRange is invalid", input: { fn: "isInRange", args: [ "invalid", { minVersion: "1.0.0", maxVersion: "2.0.0" } ] } },
		{ name: "should throw when options in isGreater contains unknown keys", input: { fn: "isGreater", args: [ "1.0.0", "2.0.0", { unknownOption: true } ] } },
		{ name: "should throw when options in isGreater is not an object", input: { fn: "isGreater", args: [ "1.0.0", "2.0.0", "invalid_options" ] } },
		{ name: "should throw when options in isInRange contains unknown keys", input: { fn: "isInRange", args: [ "1.5.0", { minVersion: "1.0.0", maxVersion: "2.0.0" }, { invalidKey: true } ] } }
	]
} as const satisfies Record<string, readonly TestCase[]>;

// =============================================================================
// 2. Orchestration
// =============================================================================

describe("ComparatorUtils (lib)", () => {
	afterEach(() => {
		vi.clearAllMocks();
	});

	describe("isGreater", () => {
		TestRunner.success(testData.isGreater, null, (input: IntentionalAnyForValidation) => {
			return ComparatorUtils.isGreater(input.target, input.compare, input.options);
		});
	});

	describe("isLess", () => {
		TestRunner.success(testData.isLess, null, (input: IntentionalAnyForValidation) => {
			return ComparatorUtils.isLess(input.target, input.compare, input.options);
		});
	});

	describe("isEqual", () => {
		TestRunner.success(testData.isEqual, null, (input: IntentionalAnyForValidation) => {
			return ComparatorUtils.isEqual(input.target, input.compare, input.options);
		});
	});

	describe("isInRange", () => {
		TestRunner.success(testData.isInRange, null, (input: IntentionalAnyForValidation) => {
			return ComparatorUtils.isInRange(input.target, input.range, input.options);
		});
	});

	describe("isValidSemVer", () => {
		TestRunner.success(testData.isValidSemVer, null, (input: IntentionalAnyForValidation) => {
			return ComparatorUtils.isValidSemVer(input);
		});
	});

	describe("Error cases: Handling of invalid inputs and options", () => {
		TestRunner.error(testData.errorCases, null, (input: IntentionalAnyForValidation) => {
			// Arrange
			vi.spyOn(console, "debug").mockImplementation(() => {});

			// Act
			const fn = (ComparatorUtils as IntentionalAnyForValidation)[input.fn];
			return fn.apply(ComparatorUtils, input.args);
		});
	});
});
