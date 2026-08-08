/**
 * Tests for ClipboardManager
 *
 * ClipboardManager depends on the browser's `navigator.clipboard` API.
 * Since it is not available in the Node.js environment where Vitest runs,
 * the clipboard functionality is mocked using `vi.stubGlobal`.
 *
 * @file
 *
 * @see {@link project/vitest.config.ts} - Global settings
 * @see {@link project/tests/shared/support/setup.ts} - Shared mocks
 * @see {@link project/tests/shared/support/TestRunner.ts} - Test execution engine
 * @see {@link project/tests/shared/types/validation.ts} - Standard type for validation tests
 */

import { describe, it, beforeEach, afterEach, expect, vi } from "vitest";
import { ClipboardManager } from "@/assets/js/lib/ClipboardManager/index";
import { ArgumentValidator } from "@/assets/js/lib/ClipboardManager/argument-validation";
import { formatOnlyMimeTypeValidator } from "@/assets/js/lib/ClipboardManager/validator/mimetype-format-only";
import { strictMimeTypeValidator } from "@/assets/js/lib/ClipboardManager/validator/mimetype-strict";
import { TestRunner, type TestCase } from "../shared/support/TestRunner";
import { type IntentionalAnyForValidation } from "../shared/types";

// =============================================================================
// 1. Definition of test data
// =============================================================================

const mockClipboard = {
	readText: vi.fn(),
	writeText: vi.fn(),
	write: vi.fn(),
};

const testData = {
	readText: {
		success: [
			{ name: "should return the read string when reading text succeeds", input: "Hello, world!", expected: "Hello, world!" }
		],
		error: [
			{ name: "should return false when reading text fails", input: new Error("Read failed"), expected: false }
		]
	},
	writeText: {
		success: [
			{ name: "should return true when writing text succeeds", input: "Hello, world!", expected: true }
		],
		error: [
			{ name: "should return false when writing text fails", input: new Error("Write failed"), expected: false }
		]
	},
	write: {
		success: [
			{ name: "should return true when writing data succeeds", input: { data: "some data", mimetype: "text/plain" }, expected: true }
		],
		error: [
			{ name: "should return false when writing data fails", input: { data: "some data", mimetype: "text/plain" }, expected: false }
		]
	},
	clear: {
		success: [
			{ name: "should return true when clearing clipboard succeeds", input: null, expected: true }
		],
		error: [
			{ name: "should return false when clearing clipboard fails", input: new Error("Clear failed"), expected: false }
		]
	}
} as const satisfies Record<string, Record<string, readonly TestCase[]>>;

// =============================================================================
// 2. Orchestration
// =============================================================================

describe("ClipboardManager", () => {
	beforeEach(() => {
		ClipboardManager.reset();
		// Mock browser APIs used by ClipboardManager
		vi.stubGlobal("navigator", {
			clipboard: mockClipboard,
		});
		// Mock ClipboardItem and Blob as they are not fully available in JSDOM
		vi.stubGlobal(
			"ClipboardItem",
			vi.fn(function (item) {
				return item;
			}),
		);
		vi.stubGlobal(
			"Blob",
			vi.fn(function (content, options) {
				return {
					content,
					...options,
				};
			}),
		);
	});

	afterEach(() => {
		vi.unstubAllGlobals();
		vi.clearAllMocks();
	});

	describe("readText", () => {
		TestRunner.success(testData.readText.success, null, async (input) => {
			mockClipboard.readText.mockResolvedValue(input);
			return await ClipboardManager.readText();
		});

		TestRunner.success(testData.readText.error, null, async (input) => {
			mockClipboard.readText.mockRejectedValue(input);
			return await ClipboardManager.readText();
		});
	});

	describe("writeText", () => {
		TestRunner.success(testData.writeText.success, null, async (input) => {
			mockClipboard.writeText.mockResolvedValue(undefined);
			return await ClipboardManager.writeText(input);
		});

		TestRunner.success(testData.writeText.error, null, async (input) => {
			mockClipboard.writeText.mockRejectedValue(input);
			return await ClipboardManager.writeText(input);
		});
	});

	describe("write", () => {
		TestRunner.success(testData.write.success, null, async (input) => {
			mockClipboard.write.mockResolvedValue(undefined);
			return await ClipboardManager.write(input.data, input.mimetype);
		});

		TestRunner.success(testData.write.error, null, async (input) => {
			mockClipboard.write.mockRejectedValue(new Error("Write failed"));
			return await ClipboardManager.write(input.data, input.mimetype);
		});
	});

	describe("clear", () => {
		TestRunner.success(testData.clear.success, null, async () => {
			mockClipboard.writeText.mockResolvedValue(undefined);
			return await ClipboardManager.clear();
		});

		TestRunner.success(testData.clear.error, null, async (input) => {
			mockClipboard.writeText.mockRejectedValue(input);
			return await ClipboardManager.clear();
		});
	});
});

// =============================================================================
// 3. Adversarial Testing
//
// The 4 issues identified in ClipboardManager-adversarial-report.md have all been
// fixed in the current implementation. This section acts as a regression test
// suite verifying that these fixes operate correctly.
//
// References:
//   - docs/report/current/2. ClipboardManager/生成AIに聞いてみた/
//     ClipboardManager-adversarial-report.md (Analysis Report)
//   - docs/report/current/2. ClipboardManager/生成AIに聞いてみた/
//     ClipboardManager-adversarial.test.ts (Original test code; updated to match fixed expectations)
// =============================================================================

// ---------------------------------------------------------------------------
// Test Utility: Mock for navigator.clipboard (for adversarial testing)
// ---------------------------------------------------------------------------
function stubAdversarialClipboard(overrides: Partial<Record<string, unknown>> = {}) {
	const clipboardMock = {
		write    : vi.fn().mockResolvedValue(undefined),
		writeText: vi.fn().mockResolvedValue(undefined),
		read     : vi.fn(),
		readText : vi.fn(),
		...overrides
	};
	vi.stubGlobal("navigator", { clipboard: clipboardMock });
	return clipboardMock;
}

describe("ClipboardManager — Adversarial Testing", () => {
	beforeEach(() => {
		vi.unstubAllGlobals();
		vi.stubGlobal(
			"ClipboardItem",
			vi.fn(function (item) {
				return item;
			}),
		);
		ClipboardManager.reset();
	});

	// -----------------------------------------------------------------------
	// [Issue 1] Blob/ArrayBuffer spoofing via Symbol.toStringTag forgery
	//
	// <Fix Details>
	//   Added a post-check in write() to re-verify using the real size computed by
	//   the browser after Blob construction (index.ts L234-236).
	//   While isSupportedClipboardBlobPart() retains Symbol.toStringTag checks for
	//   cross-realm compatibility, the post-check in write() acts as a 2nd line of defense.
	// -----------------------------------------------------------------------
	describe("[Issue 1] Bypassing size limits via Symbol.toStringTag forgery (Fixed behavior)", () => {
		it("should classify Symbol.toStringTag spoofed objects as Blob in isSupportedClipboardBlobPart (intended cross-realm design)", () => {
			const encoder = new TextEncoder();
			const fakeBlob = {
				[Symbol.toStringTag]: "Blob",
				size: -Infinity // Spoofed self-reported size
			};

			// isSupportedClipboardBlobPart evaluates as Blob via Symbol.toStringTag.
			// This is an intentional design choice for cross-realm compatibility.
			// True size validation is handled by the post-check in write() after Blob construction.
			const result = ArgumentValidator.isSupportedClipboardBlobPart(fakeBlob, 1024, encoder);
			expect(result).toBe(true);
		});

		it("should also apply to ArrayBuffer detection for cross-realm compatibility", () => {
			const encoder = new TextEncoder();
			const fakeArrayBuffer = {
				[Symbol.toStringTag]: "ArrayBuffer",
				byteLength: -Infinity
			};

			const result = ArgumentValidator.isSupportedClipboardBlobPart(fakeArrayBuffer, 1024, encoder);
			expect(result).toBe(true);
		});

		it("should generate oversized content when Blob constructor converts spoofed object via toString()", async () => {
			const bigContent = "A".repeat(10_000);
			const fakeBlob = {
				[Symbol.toStringTag]: "Blob",
				size: -Infinity,
				toString() {
					return bigContent;
				}
			};

			const blob = new Blob([ fakeBlob as unknown as BlobPart ], { type: "text/plain" });
			const text = await blob.text();

			// Despite self-reporting -Infinity size, actual oversized data is constructed
			expect(blob.size).toBe(bigContent.length);
			expect(text).toBe(bigContent);
		});

		it("should capture oversized spoofed Blobs via post-check in write() and return false", async () => {
			stubAdversarialClipboard();

			ClipboardManager.apply({ kbyte: 1 }); // Upper limit 1KB = 1024 bytes

			const oversizedContent = "A".repeat(50_000); // Exceeds 1KB limit significantly (~50KB)
			const fakeBlob = {
				[Symbol.toStringTag]: "Blob",
				size: -Infinity,
				toString() {
					return oversizedContent;
				}
			};

			const ok = await ClipboardManager.write(fakeBlob as unknown as BlobPart, "text/plain");

			// Post-check (blob.size > MAX_CLIPBOARD_DATA_SIZE_BYTES) catches actual size
			// of spoofed Blob and returns false (rejecting due to size limit)
			expect(ok).toBe(false);
		});
	});

	// -----------------------------------------------------------------------
	// [Issue 2] Limit bypass caused by kbyte * BYTES_PER_KB overflow
	//
	// <Fix Details>
	//   Added bytes > Number.MAX_SAFE_INTEGER check in assertValidKByte()
	//   (argument-validation.ts L317-320). Values such as Number.MAX_VALUE that evaluate
	//   to Infinity upon multiplication are rejected by apply().
	// -----------------------------------------------------------------------
	describe("[Issue 2] Detection of kbyte overflow (Fixed behavior)", () => {
		it("should reject Number.MAX_VALUE in assertValidKByte due to Infinity multiplication result", () => {
			// Confirm multiplication results in Infinity
			expect(Number.isFinite(Number.MAX_VALUE * 1024)).toBe(false);

			// assertValidKByte detects multiplication overflow and throws TypeError
			expect(() => ArgumentValidator.assertValidKByte(Number.MAX_VALUE)).toThrow(TypeError);
		});

		it("should reject Number.MAX_VALUE in apply() with TypeError", () => {
			// apply() throws exception via assertValidKByte overflow check
			expect(() => ClipboardManager.apply({ kbyte: Number.MAX_VALUE })).toThrow(TypeError);
		});

		it("should reject values exceeding Number.MAX_SAFE_INTEGER / 1024 as overflow boundary", () => {
			// kbyte larger than Number.MAX_SAFE_INTEGER / 1024 exceeds MAX_SAFE_INTEGER after multiplication
			const overflowKbyte = Math.floor(Number.MAX_SAFE_INTEGER / 1024) + 1;
			expect(() => ArgumentValidator.assertValidKByte(overflowKbyte)).toThrow(TypeError);
		});

		it("should reject standard boundary values (NaN, Infinity, 0, negative, non-numeric types)", () => {
			const invalidValues: unknown[] = [
				NaN,
				Infinity,
				-Infinity,
				0,
				-1,
				"100",
				null,
				undefined,
				{},
				[],
				true,
				Symbol("100"),
				new Number(100) // boxed number
			];

			for (const value of invalidValues) {
				expect(() => ArgumentValidator.assertValidKByte(value), `kbyte=${String(value)} should throw`).toThrow(TypeError);
			}
		});
	});

	// -----------------------------------------------------------------------
	// [Issue 3] Missing upper limit on mimetype array length
	//
	// <Fix Details>
	//   Defined MAX_MIME_TYPE_ENTRIES = 256 and added a check throwing TypeError when
	//   exceeded in assertValidMimeTypeShape() (argument-validation.ts L329, L345-347).
	// -----------------------------------------------------------------------
	describe("[Issue 3] mimetype array element count limit (Fixed behavior)", () => {
		it("should reject mimetype arrays exceeding 256 entries in assertValidMimeTypeShape", () => {
			const hugeMimetypeList = Array.from({ length: 257 }, (_, i) => `text/x-type${i}`);
			expect(() => ArgumentValidator.assertValidMimeTypeShape(hugeMimetypeList)).toThrow(TypeError);
		});

		it("should pass shape check when mimetype array has exactly 256 entries (boundary limit)", () => {
			const maxList = Array.from({ length: 256 }, (_, i) => `text/x-type${i}`);
			expect(() => ArgumentValidator.assertValidMimeTypeShape(maxList)).not.toThrow();
		});

		it("should have MAX_MIME_TYPE_ENTRIES equal to 256", () => {
			expect(ArgumentValidator.MAX_MIME_TYPE_ENTRIES).toBe(256);
		});
	});

	// -----------------------------------------------------------------------
	// [Issue 4] Bypassing self-tests for custom validators
	//
	// <Fix Details>
	//   Added random probe cases to assertValidatorBehavesCorrectly() (argument-validation.ts L278-287).
	//   Rote-memorization validators return true for unknown random malformed probes (not in known cases),
	//   matching expected: false failure and being reliably detected.
	// -----------------------------------------------------------------------
	describe("[Issue 4] Malicious custom validator attempting to cheat self-test (Fixed behavior)", () => {
		it("should detect validator that memorizes known self-test cases via random probes", () => {
			const knownInputs = new Map(
				ArgumentValidator.VALIDATOR_SELF_TEST_CASES.map(({ input, expected }) => [ input, expected ])
			);

			const maliciousValidator = (mimeType: string): boolean => {
				if (knownInputs.has(mimeType as unknown as string)) {
					return knownInputs.get(mimeType as unknown as string) as boolean;
				}
				// Unconditionally allow non-test cases (the flaw)
				return true;
			};

			// For random probe malformed cases (expected: false), memorizing validator returns true,
			// causing TypeError to be thrown
			expect(() => ArgumentValidator.assertValidatorBehavesCorrectly(maliciousValidator)).toThrow(TypeError);
		});

		it("should successfully pass self-test for built-in strictMimeTypeValidator", () => {
			expect(() => ArgumentValidator.assertValidatorBehavesCorrectly(strictMimeTypeValidator)).not.toThrow();
		});

		it("should reject validator that throws exception during self-test", () => {
			const throwingValidator = () => {
				throw new Error("boom");
			};
			expect(() => ArgumentValidator.assertValidatorBehavesCorrectly(throwingValidator)).toThrow(TypeError);
		});

		it("should immediately reject non-functions (object, null, string, etc.)", () => {
			const nonFunctions: unknown[] = [ null, undefined, {}, "validator", 123, [] ];
			for (const value of nonFunctions) {
				expect(() => ArgumentValidator.assertValidatorBehavesCorrectly(value)).toThrow(TypeError);
			}
		});
	});

	// -----------------------------------------------------------------------
	// Encapsulation and Invariants (# private field brand check)
	// -----------------------------------------------------------------------
	describe("Encapsulation: # private fields cannot be tampered with even bypassing TS type checks", () => {
		it("should return undefined when accessing private fields directly via type assertion without reaching internal # fields", () => {
			const anyInstance = ClipboardManager as IntentionalAnyForValidation;
			anyInstance.ALLOWED_MIME_TYPES = new Set([ "application/x-evil" ]); // Only attaches a new unrelated property
			// Verify real #ALLOWED_MIME_TYPES is unaffected
			expect(anyInstance["#ALLOWED_MIME_TYPES"]).toBeUndefined();
		});

		it("should safely fail with TypeError when extracting method as standalone function and calling with unrelated this", () => {
			const detachedApply = ClipboardManager.apply;
			expect(() => detachedApply({ kbyte: 100 })).toThrow(TypeError);
		});

		it("should safely fail when invoking via call/apply/bind with unrelated object as this", () => {
			const detachedApply = ClipboardManager.apply;
			const fakeThis = {};
			expect(() => detachedApply.call(fakeThis, { kbyte: 100 })).toThrow(TypeError);
			expect(() => detachedApply.apply(fakeThis, [ { kbyte: 100 } ])).toThrow(TypeError);
			const bound = detachedApply.bind(fakeThis);
			expect(() => bound({ kbyte: 100 })).toThrow(TypeError);
		});
	});

	// -----------------------------------------------------------------------
	// State consistency after exceptions (apply() atomicity)
	// -----------------------------------------------------------------------
	describe("Atomicity of apply(): internal state remains unchanged upon validation failure", () => {
		it("should maintain existing mimetype allowlist and size limit when apply() fails with invalid kbyte", () => {
			ClipboardManager.apply({ kbyte: 500, mimetype: [ "text/plain" ] });

			expect(() => ClipboardManager.apply({ kbyte: -1, mimetype: [ "text/html" ] })).toThrow(TypeError);

			// Verify allowlist remains "text/plain" indirectly via write() results
			stubAdversarialClipboard();
			return Promise.all([
				expect(ClipboardManager.write("ok", "text/plain")).resolves.toBe(true),
				expect(ClipboardManager.write("ng", "text/html")).resolves.toBe(false)
			]);
		});

		it("should maintain existing kbyte limit when apply() fails with invalid mimetype format", async () => {
			const clipboardMock = stubAdversarialClipboard();
			ClipboardManager.apply({ kbyte: 1, mimetype: [ "text/plain" ] });

			expect(() => ClipboardManager.apply({ kbyte: 9999, mimetype: [ "not a valid type" ] })).toThrow(TypeError);

			const ok = await ClipboardManager.writeText("A".repeat(5000)); // Exceeds 1KB limit
			expect(ok).toBe(false);
			expect(clipboardMock.writeText).not.toHaveBeenCalled();
		});
	});

	// -----------------------------------------------------------------------
	// Prototype pollution resistance
	// -----------------------------------------------------------------------
	describe("Prototype pollution resistance", () => {
		it("should not pollute prototype when passing mimetype entries containing __proto__, constructor, or prototype", () => {
			expect(() =>
				ClipboardManager.apply({
					mimetype: [ "__proto__/polluted", "constructor/polluted", "text/plain" ]
				})
			).toThrow(TypeError); // Rejected as invalid MIME format

			// Verify global Object.prototype is not polluted
			expect(({} as IntentionalAnyForValidation).polluted).toBeUndefined();
		});

		it("should not pollute prototype when validatorOption contains __proto__", () => {
			const maliciousOption = JSON.parse('{"__proto__": {"polluted": true}, "mode": "strict"}');

			expect(() => ClipboardManager.apply({ validator: maliciousOption })).not.toThrow();
			expect(({} as IntentionalAnyForValidation).polluted).toBeUndefined();
		});
	});

	// -----------------------------------------------------------------------
	// Runtime type violation: side-effect injection during evaluation
	// -----------------------------------------------------------------------
	describe("Side-effect injection during evaluation (toString/valueOf/Symbol.toPrimitive)", () => {
		it("should reject objects with valueOf for kbyte immediately via typeof check", () => {
			const trickyKbyte = {
				valueOf()  { return 100; },
				toString() { return "100"; }
			};

			// Because typeof kbyte === "number" is false, valueOf() is not evaluated and TypeError is thrown
			expect(() => ArgumentValidator.assertValidKByte(trickyKbyte)).toThrow(TypeError);
		});

		it("should not treat objects with toString in mimetype entries as strings", () => {
			const trickyEntry = { toString: () => "text/plain" };
			expect(() =>
				ArgumentValidator.assertMimeTypesMatchValidator([ trickyEntry ], strictMimeTypeValidator)
			).toThrow(TypeError);
		});

		it("should throw TypeError when Symbol, function, null, undefined, or NaN is passed as mimetype entry", () => {
			const weirdEntries: unknown[] = [ Symbol("x"), () => {}, null, undefined, NaN, new Date() ];
			expect(() =>
				ArgumentValidator.assertMimeTypesMatchValidator(weirdEntries, strictMimeTypeValidator)
			).toThrow(TypeError);
		});
	});

	// -----------------------------------------------------------------------
	// Resource exhaustion & DoS resistance: Extreme inputs
	// -----------------------------------------------------------------------
	describe("Resource exhaustion resistance: Extreme inputs", () => {
		it("should reject multi-byte string when UTF-8 byte length exceeds limit", () => {
			// "あ" is 3 bytes in UTF-8. With maxBytes=5, 2 characters (6 bytes) exceed the limit
			const encoder = new TextEncoder();
			expect(() =>
				ArgumentValidator.assertValidClipboardPayload("ああ", "string", { maxBytes: 5, maxKB: 0.005 }, encoder)
			).toThrow(TypeError);

			expect(() =>
				ArgumentValidator.assertValidClipboardPayload("あ", "string", { maxBytes: 5, maxKB: 0.005 }, encoder)
			).not.toThrow();
		});

		it("should explicitly reject SharedArrayBuffer views", () => {
			if (typeof SharedArrayBuffer === "undefined") {
				return; // Skip if environment does not support SharedArrayBuffer
			}
			const encoder = new TextEncoder();
			const sab  = new SharedArrayBuffer(8);
			const view = new Uint8Array(sab);
			const result = ArgumentValidator.isSupportedClipboardBlobPart(view, 1024, encoder);
			expect(result).toBe(false);
		});

		it("should handle objects with circular references in mimetype without infinite recursion, throwing TypeError", () => {
			const circular: Record<string, unknown> = { a: 1 };
			circular.self = circular;
			expect(() => ArgumentValidator.assertMimeTypesMatchValidator([ circular ], strictMimeTypeValidator)).toThrow(TypeError);
		});
	});

	// -----------------------------------------------------------------------
	// Branch coverage for resolveMimeTypeValidator
	// -----------------------------------------------------------------------
	describe("resolveMimeTypeValidator: mode resolution logic boundary values", () => {
		const current  = { mode: "strict" as const, validatorFn: strictMimeTypeValidator };
		const builtins = { strict: strictMimeTypeValidator, formatOnly: formatOnlyMimeTypeValidator };

		it("should reject specifying validator alongside mode:'strict'", () => {
			expect(() =>
				ArgumentValidator.resolveMimeTypeValidator({ mode: "strict", validator: () => true }, current, builtins)
			).toThrow(TypeError);
		});

		it("should resolve built-in formatOnly validator when mode:'format-only' is specified", () => {
			const resolved = ArgumentValidator.resolveMimeTypeValidator({ mode: "format-only" }, current, builtins);
			expect(resolved.mode).toBe("format-only");
			expect(resolved.validatorFn).toBe(formatOnlyMimeTypeValidator);
		});

		it("should reject mode:'custom' when validator is unspecified and current mode is not custom", () => {
			expect(() => ArgumentValidator.resolveMimeTypeValidator({ mode: "custom" }, current, builtins)).toThrow(TypeError);
		});

		it("should reject unknown mode string", () => {
			expect(() => ArgumentValidator.resolveMimeTypeValidator({ mode: "evil-mode" as IntentionalAnyForValidation }, current, builtins)).toThrow(TypeError);
		});

		it("should reject validatorOption as shape error when passed array or null", () => {
			expect(() => ArgumentValidator.resolveMimeTypeValidator([] as IntentionalAnyForValidation, current, builtins)).toThrow(TypeError);
			expect(() =>
				ArgumentValidator.resolveMimeTypeValidator(null as IntentionalAnyForValidation, current, builtins)
			).toThrow(TypeError);
		});
	});

	// -----------------------------------------------------------------------
	// apply() with mode:'format-only'
	// -----------------------------------------------------------------------
	describe("apply() with mode:'format-only'", () => {
		it("should allow custom non-IANA top-level MIME types when mode is 'format-only'", () => {
			expect(() =>
				ClipboardManager.apply({
					mimetype: [ "custom/my-format", "text/plain" ],
					validator: { mode: "format-only" }
				})
			).not.toThrow();
		});

		it("should reject invalid MIME syntax even when mode is 'format-only'", () => {
			expect(() =>
				ClipboardManager.apply({
					mimetype: [ "invalid format" ],
					validator: { mode: "format-only" }
				})
			).toThrow(TypeError);
		});
	});
});

// =============================================================================
// 4. formatOnlyMimeTypeValidator Tests
// =============================================================================

describe("formatOnlyMimeTypeValidator", () => {
	it("should accept valid type/subtype formats, including non-IANA top-level types", () => {
		const validTypes = [
			"text/plain",
			"application/json",
			"image/png",
			"custom/type",
			"x-app/vnd.data+json",
			"foo123/bar.baz-456"
		];
		for (const mimeType of validTypes) {
			expect(formatOnlyMimeTypeValidator(mimeType), `mimeType=${mimeType} should be valid`).toBe(true);
		}
	});

	it("should reject invalid syntax or improperly formatted MIME types", () => {
		const invalidTypes = [
			"invalid",
			"text/",
			"/plain",
			"_foo/bar",
			"foo/_bar",
			"invalid/mime type",
			"text/plain/extra",
			"",
			" "
		];
		for (const mimeType of invalidTypes) {
			expect(formatOnlyMimeTypeValidator(mimeType), `mimeType=${mimeType} should be invalid`).toBe(false);
		}
	});

	it("should reject non-string runtime inputs", () => {
		const nonStrings: unknown[] = [ null, undefined, 123, {}, [], true, Symbol("text/plain") ];
		for (const input of nonStrings) {
			expect(formatOnlyMimeTypeValidator(input as IntentionalAnyForValidation)).toBe(false);
		}
	});
});
