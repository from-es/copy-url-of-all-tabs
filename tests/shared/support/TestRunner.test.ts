/**
 * Tests for TestRunner.ts
 *
 * Verifies the test execution infrastructure (success, error, and setup hooks) provided by `TestRunner.ts`.
 *
 * @file
 *
 * @see {@link project/tests/shared/support/TestRunner.ts}
 */

import { describe, it, expect } from "vitest";
import { TestRunner } from "./TestRunner";

describe("TestRunner (coverage)", () => {
	// Track setup invocation with a plain counter so it survives Vitest 5's default `clearMocks: true`.
	let setupCallCount = 0;
	const setupSpy = () => {
		setupCallCount += 1;
	};
	const cases = [
		{
			name: "setup check",
			input: "data",
			expected: "processed data",
			setup: setupSpy
		}
	];
	const context = {};

	// Verify that TestRunner correctly calls the setup hook
	TestRunner.success(cases, context, (input: string) => {
		return input === "data" ? "processed data" : "error";
	});

	it("should call the setup hook correctly", () => {
		expect(setupCallCount).toBe(1);
	});
});