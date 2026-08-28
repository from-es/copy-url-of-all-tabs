/**
 * Tests for config domain sequence rules (migrationRules and patchRules)
 *
 * Verifies specific edge cases in rules such as boolean false default values
 * and defensive handling of malformed pre-save custom delay list items.
 *
 * @file
 *
 * @see {@link project/vitest.config.ts} - Global settings
 * @see {@link project/tests/shared/support/setup.ts} - Shared mocks
 * @see {@link project/tests/shared/support/TestRunner.ts} - Test execution engine
 * @see {@link project/tests/shared/types/validation.ts} - Standard type for validation tests
 */

import { describe, beforeEach, vi } from "vitest";
import { SequenceProcessor } from "@/assets/js/lib/SequenceProcessor";
import { migrationRules, patchRules } from "@/assets/js/app/SequenceProcessor/config/rules";
import { TestRunner, type TestCase } from "../shared/support/TestRunner";
import { type IntentionalAnyForValidation } from "../shared/types";

// =============================================================================
// 1. Test Data
// =============================================================================

const testData = {
	migrationCases: [
		{
			name: "should correctly assign methodLabel when context.Debug.methodLabel is false",
			input: {
				data: {
					Information: { version: "1.20.0" },
					Debug: {}
				},
				context: {
					Debug: {
						methodLabel: false
					}
				}
			},
			expected: {
				methodLabel: false,
				isApplied: true
			}
		},
		{
			name: "should correctly assign methodLabel when context.Debug.methodLabel is true",
			input: {
				data: {
					Information: { version: "1.20.0" },
					Debug: {}
				},
				context: {
					Debug: {
						methodLabel: true
					}
				}
			},
			expected: {
				methodLabel: true,
				isApplied: true
			}
		}
	],
	patchCases: [
		{
			name: "should filter out whitespace-only, empty, and non-string patterns defensively",
			input: {
				data: {
					Tab: {
						customDelay: {
							list: [
								{ pattern: "valid-pattern", delay: 100 },
								{ pattern: "   ", delay: 200 },
								{ pattern: "", delay: 300 },
								{ pattern: undefined as unknown as string, delay: 400 },
								{ pattern: 123 as unknown as string, delay: 500 },
								{ pattern: "  valid-with-spaces  ", delay: 600 }
							]
						}
					}
				}
			},
			expected: {
				remainingCount: 2,
				patterns: ["valid-pattern", "  valid-with-spaces  "]
			}
		}
	]
} as const satisfies Record<string, readonly TestCase[]>;

// =============================================================================
// 2. Orchestration
// =============================================================================

describe("configSequenceRules (app)", () => {
	beforeEach(() => {
		vi.clearAllMocks();
	});

	describe("migrationRules - Add Method Label Default", () => {
		const rule = migrationRules.find(r => r.meta.name === "Add Method Label Default")!;

		TestRunner.success(testData.migrationCases, null, async (input) => {
			const processor = new SequenceProcessor([rule]);
			const result = await processor.process(input.data as IntentionalAnyForValidation, input.context as IntentionalAnyForValidation);

			return {
				methodLabel: result.data.Debug?.methodLabel,
				isApplied: result.isApplied
			};
		});
	});

	describe("patchRules - Remove Empty Custom Delay Pattern", () => {
		TestRunner.success(testData.patchCases, null, async (input) => {
			const processor = new SequenceProcessor(patchRules);
			const result = await processor.process(input.data as IntentionalAnyForValidation, {});

			const list = result.data.Tab?.customDelay?.list ?? [];
			return {
				remainingCount: list.length,
				patterns: list.map((item: IntentionalAnyForValidation) => item.pattern)
			};
		});
	});
});
