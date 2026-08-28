/**
 * Tests for CompareVersions library
 *
 * Verifies the semantic versioning comparison functionality
 * provided by `lib/CompareVersions/index.ts`.
 *
 * @file
 *
 * @see {@link project/vitest.config.ts} - Common settings in test.setupFiles (auto-run)
 * @see {@link project/tests/shared/support/setup.ts} - Definitions of common mocks (browser, etc.)
 * @see {@link project/tests/shared/support/TestRunner.ts} - Common test execution infrastructure
 * @see {@link project/tests/shared/types/validation.ts} - Standard type for validation tests
 */

import { describe, afterEach, vi } from "vitest";
import { CompareVersions } from "@/assets/js/lib/CompareVersions";
import { TestRunner, type TestCase } from "../shared/support/TestRunner";
import { type IntentionalAnyForValidation } from "../shared/types";

/**
 * Extended TestCase type for CompareVersions tests, allowing optional comparison operator specification (`op`).
 */
interface CompareVersionsTestCase extends TestCase {
	readonly op?: "gt" | "gte" | "lt" | "lte" | "eq";
}

// =============================================================================
// 1. Definition of test data
// =============================================================================

const testData = {
	gt: [
		{ name: "should return true when v1 > v2", input: [ "2.0.0", "1.9.9" ], expected: true },
		{ name: "should return false when v1 < v2", input: [ "1.9.9", "2.0.0" ], expected: false },
		{ name: "should return false when v1 === v2", input: [ "1.0.0", "1.0.0" ], expected: false }
	],
	gte: [
		{ name: "should return true when v1 > v2", input: [ "2.0.0", "1.9.9" ], expected: true },
		{ name: "should return true when v1 === v2", input: [ "1.0.0", "1.0.0" ], expected: true },
		{ name: "should return false when v1 < v2", input: [ "1.9.9", "2.0.0" ], expected: false }
	],
	lt: [
		{ name: "should return true when v1 < v2", input: [ "1.9.9", "2.0.0" ], expected: true },
		{ name: "should return false when v1 > v2", input: [ "2.0.0", "1.9.9" ], expected: false },
		{ name: "should return false when v1 === v2", input: [ "1.0.0", "1.0.0" ], expected: false }
	],
	lte: [
		{ name: "should return true when v1 < v2", input: [ "1.9.9", "2.0.0" ], expected: true },
		{ name: "should return true when v1 === v2", input: [ "1.0.0", "1.0.0" ], expected: true },
		{ name: "should return false when v1 > v2", input: [ "2.0.0", "1.9.9" ], expected: false }
	],
	eq: [
		{ name: "should return true when v1 === v2", input: [ "1.0.0", "1.0.0" ], expected: true },
		{ name: "should return false when v1 !== v2", input: [ "1.0.0", "2.0.0" ], expected: false }
	],
	coercion: [
		{ name: "should handle clean spaces", input: [ " 1.0.0 ", "1.0.0" ], expected: true },
		{ name: "should handle coerce v prefix", input: [ "v1.0.0", "1.0.0" ], expected: true },
		{ name: "should handle coerce partial versions", input: [ "1.0", "1.0.0" ], expected: true },
		{ name: "should handle coerce number input", input: [ 2, 2.0 ], expected: true },
		{ name: "should handle comparison between number and string", input: [ 2, "2.0.0" ], expected: true },
		{ name: "should handle coerce v prefix with gt", input: [ "v2.0.0", "1.9.9" ], op: "gt", expected: true },
		{ name: "should handle coerce partial version with lt", input: [ "1.0", "1.0.1" ], op: "lt", expected: true },
		{ name: "should handle coerce number input with gte", input: [ 3, "2.9.9" ], op: "gte", expected: true },
		{ name: "should handle coerce v prefix with lte", input: [ "v1.0.0", "1.0.0" ], op: "lte", expected: true }
	],
	error: [
		{ name: "should throw error if input1 is null", input: [ null, "1.0.0" ] },
		{ name: "should throw error if input2 is undefined", input: [ "1.0.0", undefined ] },
		{ name: "should throw error if input is an object", input: [ {}, "1.0.0" ] },
		{ name: "should throw error for completely invalid string", input: [ "invalid", "1.0.0" ] }
	],
	isValidSemVer: [
		{ name: "should return true for valid 3-segment semver string", input: "1.0.0", expected: true },
		{ name: "should return true for semver with v prefix", input: "v1.2.3", expected: true },
		{ name: "should return true for semver with spaces", input: "  1.0.0  ", expected: true },
		{ name: "should return true for semver with prerelease tag", input: "1.0.0-alpha.1", expected: true },
		{ name: "should return true for semver with build metadata", input: "1.0.0+20130313144700", expected: true },
		{ name: "should return false for partial 2-segment version", input: "1.0", expected: false },
		{ name: "should return false for single digit number string", input: "1", expected: false },
		{ name: "should return false for 4-segment version string", input: "1.0.0.0", expected: false },
		{ name: "should return false for number input", input: 1, expected: false },
		{ name: "should return false for null", input: null, expected: false },
		{ name: "should return false for undefined", input: undefined, expected: false },
		{ name: "should return false for empty string", input: "", expected: false },
		{ name: "should return false for object", input: {}, expected: false },
		{ name: "should return false for invalid string", input: "invalid", expected: false }
	]
} as const satisfies Record<string, readonly CompareVersionsTestCase[]>;

// =============================================================================
// 2. Orchestration
// =============================================================================

describe("CompareVersions (lib)", () => {
	afterEach(() => {
		vi.clearAllMocks();
	});

	describe("gt (Greater Than)", () => {
		TestRunner.success(testData.gt, null, (input) => {
			return CompareVersions.gt(input[0] as IntentionalAnyForValidation, input[1] as IntentionalAnyForValidation);
		});
	});

	describe("gte (Greater Than or Equal)", () => {
		TestRunner.success(testData.gte, null, (input) => {
			return CompareVersions.gte(input[0] as IntentionalAnyForValidation, input[1] as IntentionalAnyForValidation);
		});
	});

	describe("lt (Less Than)", () => {
		TestRunner.success(testData.lt, null, (input) => {
			return CompareVersions.lt(input[0] as IntentionalAnyForValidation, input[1] as IntentionalAnyForValidation);
		});
	});

	describe("lte (Less Than or Equal)", () => {
		TestRunner.success(testData.lte, null, (input) => {
			return CompareVersions.lte(input[0] as IntentionalAnyForValidation, input[1] as IntentionalAnyForValidation);
		});
	});

	describe("eq (Equal)", () => {
		TestRunner.success(testData.eq, null, (input) => {
			return CompareVersions.eq(input[0] as IntentionalAnyForValidation, input[1] as IntentionalAnyForValidation);
		});
	});

	describe("isValidSemVer (Semantic Versioning Validation)", () => {
		TestRunner.success(testData.isValidSemVer, null, (input) => {
			return CompareVersions.isValidSemVer(input as IntentionalAnyForValidation);
		});
	});

	describe("coercion features", () => {
		TestRunner.success(testData.coercion, null, (input, _ctx, caseData: IntentionalAnyForValidation) => {
			const op = caseData.op ?? "eq";
			return CompareVersions[op as "eq"](input[0] as IntentionalAnyForValidation, input[1] as IntentionalAnyForValidation);
		});
	});

	describe("Error cases: Handling of invalid inputs", () => {
		TestRunner.error(testData.error, null, (input) => {
			// Arrange
			vi.spyOn(console, "debug").mockImplementation(() => {});

			// Act
			const result = CompareVersions.eq(input[0] as IntentionalAnyForValidation, input[1] as IntentionalAnyForValidation);

			// Assert
			return result;
		});
	});
});
