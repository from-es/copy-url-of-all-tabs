/**
 * Tests for generateUUIDv4 utility
 *
 * Verifies that generateUUIDv4 produces valid UUID v4 compliant strings
 * in both secure contexts (crypto.randomUUID) and non-secure contexts (fallback via generateID).
 *
 * @file
 *
 * @see {@link project/vitest.config.ts} - Common settings in test.setupFiles (auto-run)
 * @see {@link project/tests/shared/support/setup.ts} - Definitions of common mocks (browser, etc.)
 * @see {@link project/tests/shared/support/TestRunner.ts} - Common test execution infrastructure
 */

import { describe, it, afterEach, expect, vi } from "vitest";
import { generateUUIDv4 } from "@/assets/js/utils/generateUUIDv4";
import { TestRunner, type TestCase } from "../shared/support/TestRunner";

// =============================================================================
// 1. Definition of test data
// =============================================================================

const UUID_V4_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

const testData = {
	success: [
		{
			name: "should generate a valid UUID v4 string when crypto.randomUUID is available (secure context)",
			input: [],
			expected: UUID_V4_REGEX
		}
	]
} as const satisfies Record<string, readonly TestCase[]>;

// =============================================================================
// 2. Orchestration
// =============================================================================

describe("generateUUIDv4 Utility", () => {
	afterEach(() => {
		vi.restoreAllMocks();
	});

	describe("Success cases (Secure context)", () => {
		TestRunner.success(testData.success, null, () => {
			// Arrange & Act
			const uuid = generateUUIDv4();

			// Assert
			return UUID_V4_REGEX.test(uuid) ? UUID_V4_REGEX : uuid;
		});
	});

	// Note: Non-secure context testing requires spyOn(crypto, "randomUUID") dynamic mocking,
	// which is handled below using standard it block in accordance with section 2.6 of vitest.md (exceptional cases).
	describe("Success cases (Non-secure context fallback)", () => {
		it("should fallback to generateID and produce a valid UUID v4 string when crypto.randomUUID throws", () => {
			// Arrange
			vi.spyOn(crypto, "randomUUID").mockImplementation(() => {
				throw new Error("crypto.randomUUID is not available in non-secure context");
			});

			// Act
			const uuid = generateUUIDv4();

			// Assert
			expect(uuid).toMatch(UUID_V4_REGEX);
		});
	});
});
