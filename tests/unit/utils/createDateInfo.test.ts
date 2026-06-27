/**
 * createDateInfo Tests
 *
 * Verifies that the returned object shares the same Date instance (same timestamp
 * and iso8601 string) within the same synchronous execution block/microtask,
 * and resets/updates across microtasks.
 *
 * Note: This file uses standard `it` blocks instead of the declarative `TestRunner` pattern
 * because the tests require stateful mocked global Date constructors, local time progression,
 * and precise control over async microtask execution.
 *
 * @file
 *
 * @see {@link project/vitest.config.ts} - Global settings
 * @see {@link project/tests/shared/support/setup.ts} - Shared mocks
 * @see {@link project/tests/shared/support/TestRunner.ts} - Test execution engine
 */

import { describe, it, beforeEach, afterEach, expect, vi } from "vitest";
import { createDateInfo } from "@/assets/js/define/utils/createDateInfo";

// =============================================================================
// 1. Test Data (Separation of Data and Logic)
// =============================================================================

const testData = {
	types: {
		timestamp: "number",
		iso8601: "string",
	},
	timeIncrementMs: 1000,
	initialTimeMs: 0,
} as const;

// =============================================================================
// 2. Orchestration (Structure)
// =============================================================================

describe("createDateInfo utility", () => {
	beforeEach(() => {
		vi.useFakeTimers();
	});

	afterEach(() => {
		vi.useRealTimers();
		vi.restoreAllMocks();
	});

	it("should return an object with timestamp and iso8601 properties", () => {
		// Act
		const dateInfo = createDateInfo();

		// Assert
		expect(typeof dateInfo.timestamp).toBe(testData.types.timestamp);
		expect(typeof dateInfo.iso8601).toBe(testData.types.iso8601);
		expect(new Date(dateInfo.timestamp).toISOString()).toBe(dateInfo.iso8601);
	});

	it("should reuse the same Date object when accessed synchronously (in the same microtask)", () => {
		// Arrange
		let callCount = 0;
		const originalDate = globalThis.Date;

		// Mock Date constructor to return different times for successive instantiations
		const MockDate = class extends originalDate {
			constructor(...args: any[]) {
				if (args.length === 0) {
					super(testData.initialTimeMs + callCount++ * testData.timeIncrementMs);
				} else {
					super(...(args as [any]));
				}
			}
		} as unknown as typeof Date;

		vi.stubGlobal("Date", MockDate);

		const dateInfo = createDateInfo();

		// Act
		const t1 = dateInfo.timestamp;
		const i1 = dateInfo.iso8601;
		const t2 = dateInfo.timestamp;

		// Assert
		expect(t1).toBe(testData.initialTimeMs);
		expect(i1).toBe(new MockDate(testData.initialTimeMs).toISOString());
		expect(t2).toBe(testData.initialTimeMs);
		expect(callCount).toBe(1); // Date was instantiated only once
	});

	it("should reset and create a new Date object in a different microtask", async () => {
		// Arrange
		let callCount = 0;
		const originalDate = globalThis.Date;

		const MockDate = class extends originalDate {
			constructor(...args: any[]) {
				if (args.length === 0) {
					super(testData.initialTimeMs + callCount++ * testData.timeIncrementMs);
				} else {
					super(...(args as [any]));
				}
			}
		} as unknown as typeof Date;

		vi.stubGlobal("Date", MockDate);

		const dateInfo = createDateInfo();

		// Act & Assert (Step 1)
		const t1 = dateInfo.timestamp;
		expect(t1).toBe(testData.initialTimeMs);
		expect(callCount).toBe(1);

		// Wait for microtask queue to clear (Promise.resolve().then)
		await Promise.resolve();

		// Act & Assert (Step 2)
		const t2 = dateInfo.timestamp;
		expect(t2).toBe(testData.initialTimeMs + testData.timeIncrementMs);
		expect(callCount).toBe(2); // Date was instantiated twice
	});
});