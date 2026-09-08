/**
 * Tests for toUniqueArray utility
 *
 * Verifies the functionality of removing duplicate elements from an array,
 *
 * @file
 *
 * @see {@link project/vitest.config.ts} - Common settings in test.setupFiles (auto-run)
 * @see {@link project/tests/shared/support/setup.ts} - Definitions of common mocks (browser, etc.)
 * @see {@link project/tests/shared/support/TestRunner.ts} - Common test execution infrastructure
 * @see {@link project/tests/shared/types/validation.ts} - Standard type for validation tests
 */

import { describe, afterEach, vi } from "vitest";
import { toUniqueArray } from "@/assets/js/utils/toUniqueArray";
import { TestRunner, type TestCase } from "../shared/support/TestRunner";
import { type IntentionalAnyForValidation } from "../shared/types";

// =============================================================================
// 1. Definition of test data
// =============================================================================

const testData = {
	toUniqueArray: {
		success: [
			{ name: "should return a numeric array without duplicates as is", input: [ 1, 2, 3 ], expected: [ 1, 2, 3 ] },
			{ name: "should remove duplicates from a numeric array with duplicates", input: [ 1, 2, 2, 3, 1 ], expected: [ 1, 2, 3 ] },
			{ name: "should remove duplicates from a string array with duplicates", input: [ "a", "b", "a", "c" ], expected: [ "a", "b", "c" ] },
			{ name: "should return an empty array for an empty array", input: [], expected: [] },
			{ name: "should remove duplicates of object references", input: (() => {
				const obj = { id: 1 };
				return [ obj, obj, { id: 1 } ];
			})(), expected: [ { id: 1 }, { id: 1 } ] } // Objects with the same reference are removed, while objects with the same content but different references remain.
		],
		error: [
			{ name: "should throw an error if non-array (null) is passed", input: null as IntentionalAnyForValidation, expected: /Invalid: expected an array/ },
			{ name: "should throw an error if non-array (number) is passed", input: 123 as IntentionalAnyForValidation, expected: /Invalid: expected an array/ }
		]
	}
} as const satisfies Record<string, Record<string, readonly TestCase[]>>;

// =============================================================================
// 2. Orchestration
// =============================================================================

describe("toUniqueArray Utility", () => {
	afterEach(() => {
		vi.clearAllMocks();
	});

	describe("toUniqueArray", () => {
		describe("Success cases", () => {
			TestRunner.success(testData.toUniqueArray.success, null, (input) => {
				return toUniqueArray(input);
			});
		});

		describe("Error handling", () => {
			TestRunner.error(testData.toUniqueArray.error, null, (input) => {
				return toUniqueArray(input);
			});
		});
	});
});
