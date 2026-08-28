/**
 * Tests for configVersion helper utilities
 *
 * Verifies version comparison helpers specifically designed for configuration data.
 *
 * @file
 *
 * @see {@link project/vitest.config.ts} - Common settings in test.setupFiles (auto-run)
 * @see {@link project/tests/shared/support/setup.ts} - Definitions of common mocks (browser, etc.)
 * @see {@link project/tests/shared/support/TestRunner.ts} - Common test execution infrastructure
 * @see {@link project/tests/shared/types/validation.ts} - Standard type for validation tests
 */

import { describe, afterEach, vi } from "vitest";
import {
	isConfigVersionGreater,
	isConfigVersionLess,
	isConfigVersionEqual,
	isConfigVersionInRange
} from "@/assets/js/app/SequenceProcessor/config/utils/configVersion";
import { TestRunner, type TestCase } from "../shared/support/TestRunner";
import { type IntentionalAnyForValidation } from "../shared/types";

// =============================================================================
// 1. Definition of test data
// =============================================================================

const testData = {
	isGreater: [
		{ name: "should return true when config version > compare version", input: { data: { Information: { version: "2.0.0" } }, compare: "1.0.0" }, expected: true },
		{ name: "should return false when config version < compare version", input: { data: { Information: { version: "1.0.0" } }, compare: "2.0.0" }, expected: false },
		{ name: "should return false when config version === compare version (strict)", input: { data: { Information: { version: "1.0.0" } }, compare: "1.0.0" }, expected: false },
		{ name: "should return true when config version === compare version and orEqual: true", input: { data: { Information: { version: "1.0.0" } }, compare: "1.0.0", options: { orEqual: true } }, expected: true },
		{ name: "should return false when version is invalid", input: { data: { Information: { version: "invalid" } }, compare: "1.0.0" }, expected: false },
		{ name: "should return false when Information is missing", input: { data: {}, compare: "1.0.0" }, expected: false },
		{ name: "should use fallbackVersion when version is missing", input: { data: {}, compare: "1.0.0", options: { orEqual: true, fallbackVersion: "1.0.0" } }, expected: true }
	],
	isLess: [
		{ name: "should return true when config version < compare version", input: { data: { Information: { version: "1.0.0" } }, compare: "2.0.0" }, expected: true },
		{ name: "should return false when config version > compare version", input: { data: { Information: { version: "2.0.0" } }, compare: "1.0.0" }, expected: false },
		{ name: "should return false when config version === compare version (strict)", input: { data: { Information: { version: "1.0.0" } }, compare: "1.0.0" }, expected: false },
		{ name: "should return true when config version === compare version and orEqual: true", input: { data: { Information: { version: "1.4.0" } }, compare: "1.4.0", options: { orEqual: true } }, expected: true },
		{ name: "should return false when version is missing without fallback", input: { data: {}, compare: "1.4.0", options: { orEqual: true } }, expected: false },
		{ name: "should return true when version is missing but fallbackVersion is used", input: { data: {}, compare: "1.4.0", options: { orEqual: true, fallbackVersion: "1.0.0" } }, expected: true },
		{ name: "should return false when version is invalid", input: { data: { Information: { version: "invalid" } }, compare: "1.4.0" }, expected: false }
	],
	isEqual: [
		{ name: "should return true when config version matches compare version", input: { data: { Information: { version: "1.0.0" } }, compare: "1.0.0" }, expected: true },
		{ name: "should return false when config version does not match", input: { data: { Information: { version: "1.0.0" } }, compare: "2.0.0" }, expected: false },
		{ name: "should return false when Information is missing without fallback", input: { data: {}, compare: "1.0.0" }, expected: false },
		{ name: "should return true when version is missing but fallback matches", input: { data: {}, compare: "1.0.0", options: { fallbackVersion: "1.0.0" } }, expected: true }
	],
	isInRange: [
		{ name: "should return true when config version is within range", input: { data: { Information: { version: "1.5.0" } }, range: { minVersion: "1.0.0", maxVersion: "2.0.0" } }, expected: true },
		{ name: "should return true when config version equals minVersion (minInclusive: true by default)", input: { data: { Information: { version: "1.0.0" } }, range: { minVersion: "1.0.0", maxVersion: "2.0.0" } }, expected: true },
		{ name: "should return false when config version is outside range", input: { data: { Information: { version: "2.5.0" } }, range: { minVersion: "1.0.0", maxVersion: "2.0.0" } }, expected: false },
		{ name: "should return false when version is missing without fallback", input: { data: {}, range: { minVersion: "1.0.0", maxVersion: "2.0.0" } }, expected: false },
		{ name: "should return true when version is missing but fallback is within range", input: { data: {}, range: { minVersion: "1.0.0", maxVersion: "2.0.0" }, options: { fallbackVersion: "1.2.0" } }, expected: true }
	]
} as const satisfies Record<string, readonly TestCase[]>;

// =============================================================================
// 2. Orchestration
// =============================================================================

describe("configVersion (app utils)", () => {
	afterEach(() => {
		vi.clearAllMocks();
	});

	describe("isConfigVersionGreater", () => {
		TestRunner.success(testData.isGreater, null, (input: IntentionalAnyForValidation) => {
			return isConfigVersionGreater(input.data, input.compare, input.options);
		});
	});

	describe("isConfigVersionLess", () => {
		TestRunner.success(testData.isLess, null, (input: IntentionalAnyForValidation) => {
			return isConfigVersionLess(input.data, input.compare, input.options);
		});
	});

	describe("isConfigVersionEqual", () => {
		TestRunner.success(testData.isEqual, null, (input: IntentionalAnyForValidation) => {
			return isConfigVersionEqual(input.data, input.compare, input.options);
		});
	});

	describe("isConfigVersionInRange", () => {
		TestRunner.success(testData.isInRange, null, (input: IntentionalAnyForValidation) => {
			return isConfigVersionInRange(input.data, input.range, input.options);
		});
	});
});
