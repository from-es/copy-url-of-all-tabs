# ClipboardManager (index.ts)

**Last Updated**: 2026-08-08

Behavior specification for `ClipboardManagerClass`, implemented in `index.ts` and exported as a singleton named `ClipboardManager`.

## Overview

`ClipboardManagerClass` reads and writes text and arbitrary-MIME-type data via `navigator.clipboard` (the Async Clipboard API). It holds three settings — max data size, allowed MIME types, and a MIME type format validator function (any function satisfying the `MimeTypeValidator` type; see [MimeTypeValidator.md](./MimeTypeValidator.md)) — and `write()`/`read()` reject data that exceeds them or uses a disallowed MIME type.

An instance is always constructed with the built-in default settings. Project-specific settings are applied afterward via `apply()`.

## Key Features

- **Size limit:** `write()`, `writeText()`, and `read()` reject data whose size exceeds the configured limit (default: 10240 KB)
- **MIME type allow-list:** `write()` and `read()` reject a MIME type not in the allow-list
- **Selectable MIME type validator:** `apply()`'s `validator` option is `{ mode: "strict" | "format-only" | "custom", validator? }` — both built-in implementations are reachable through `mode`, and `"custom"` accepts any function satisfying `MimeTypeValidator`
- **Partial update:** `apply()` updates only the properties it is given; omitted properties — including `validator.mode` when `validator` is otherwise present — keep their current value
- **Full reset:** `reset()` restores max data size, allowed MIME types, and the validator (mode `"strict"`) to the built-in defaults
- **Validator self-test:** Before adopting the function `validator.mode` resolves to, `apply()` runs it against a fixed set of test cases (`ArgumentValidator.VALIDATOR_SELF_TEST_CASES`) to confirm it returns the expected value for each
- **Error handling:** On exception, logs to `console.error` and returns `false` from the calling method

## Design Notes

MIME type format validation is abstracted as the `MimeTypeValidator` type; `index.ts` has no knowledge of any concrete implementation beyond the two built-ins it imports. `apply()`'s `validator` option selects an implementation by mode rather than accepting a function directly: `mode: "strict"` (the default) uses `strictMimeTypeValidator`, `mode: "format-only"` uses `formatOnlyMimeTypeValidator`, and `mode: "custom"` uses the function passed as `validator.validator`. See [MimeTypeValidator.md](./MimeTypeValidator.md) for the full resolution table and the contract a custom function must satisfy.

Whichever function `mode` resolves to is run against `ArgumentValidator.VALIDATOR_SELF_TEST_CASES` before being adopted. A case that throws, or one that returns an unexpected boolean, causes `apply()` to throw a `TypeError` and reject it. This prevents a broken or unexpected validator from being silently adopted, which would otherwise disable MIME type validation for every subsequent call. Independently of the self-test, `apply()` also rejects a `validator.validator` function passed together with `mode: "strict"` or `mode: "format-only"` — that combination is contradictory regardless of whether the function itself is valid — and rejects `mode: "custom"` with no function when no custom validator is already configured.

`apply()` is a partial update: it keeps the current value of any property omitted from `ApplyOptions`, and only overwrites the properties explicitly passed. This extends into `validator`: omitting `validator` entirely keeps both the current mode and function, and passing `validator` without `mode` (e.g. `{}`) falls back to the current mode the same way. Calling `apply()` with no arguments therefore changes nothing. To reset all three settings to the built-in defaults at once, use `reset()`, which is implemented as an `apply()` call with those defaults (including `validator: { mode: "strict" }`) explicitly passed, so it goes through the same validation (including the validator self-test).

### Separation of Validation Logic from the Class

All argument/option validation for `ClipboardManagerClass`'s public methods — `apply()`'s `kbyte` / `mimetype` / `validator`, and `write()` / `writeText()` / `read()`'s payload and MIME type — is implemented in `argument-validation.ts` as static methods of a single class, `ArgumentValidator`, not as private methods on `ClipboardManagerClass`. This keeps the two concerns separate: `ArgumentValidator` answers "is this argument/option valid?" without any notion of a `ClipboardManagerClass` instance, and `index.ts` answers "what does the class do with a valid one?" — holding state (`#MAX_CLIPBOARD_DATA_SIZE_BYTES`, `#ALLOWED_MIME_TYPES`, `#mimeTypeValidatorMode`, `#mimeTypeFormatValidator`, `#textEncoder`) and wiring calls together.

None of `ArgumentValidator`'s static methods read `this` in the sense of relying on any stored state — each receives whatever it needs as an explicit parameter (e.g. `ArgumentValidator.assertValidClipboardPayload(data, type, { maxBytes, maxKB }, textEncoder)`, `ArgumentValidator.resolveMimeTypeValidator(validatorOption, current, builtins)`). `ArgumentValidator` is grouped as one class with a private constructor specifically because none of its members hold instance state — this lets `index.ts` import and reference the whole set as a single unit (`import { ArgumentValidator } from "./argument-validation"`) instead of a long named-import list, and is never instantiated. Consequences of this design:

- Every validation rule can be unit-tested by calling the relevant static method directly, with plain values, without constructing a `ClipboardManagerClass` instance.
- `index.ts` itself no longer contains conditional validation logic — its public methods are short: gather the current state into small parameter objects, call the relevant `ArgumentValidator.assert*`/`resolve*` method, and (if it didn't throw) commit the result.
- The two concerns can grow independently: adding a new validation rule touches only `argument-validation.ts`; adding a new field to the class's state touches only `index.ts`.

## Basic Usage

The following shows basic usage.

### Directory Structure and Import Relationships

`index.ts` imports both `strictMimeTypeValidator` (from `./validator/mimetype-strict`) and `formatOnlyMimeTypeValidator` (from `./validator/mimetype-format-only`) — `apply()`'s `validator.mode` selects between them at call time — and imports the `ArgumentValidator` class and the `ValidatorOption` type from `./argument-validation`. `argument-validation.ts` itself imports the `MimeTypeValidator` and `MimeTypeValidatorMode` types from `./types`. See [README.md](./README.md) for the project-wide directory structure.

### Sample Code

```typescript
import { ClipboardManager } from './index';

// Write text to the clipboard
await ClipboardManager.writeText('Hello, World!');

// Read text from the clipboard
const text = await ClipboardManager.readText();
console.log(text);
```

## API Reference

### `ClipboardManager.apply(options?)`

Changes the max data size, allowed MIME types, and MIME type format validator. Omitted properties keep their current value (partial update).

- **`options: ApplyOptions`**: The settings to change. Omitted properties keep their current value.
- **Returns**: `void`
- **Throws**: `TypeError` if `kbyte` is not a positive finite number; `mimetype` is an empty array or contains an entry that fails the resolved validator; `validator` is not an object of shape `{ mode?, validator? }`; `validator.mode` is not `"strict"` / `"format-only"` / `"custom"`; `validator.validator` is set together with `mode: "strict"` or `mode: "format-only"`; `mode: "custom"` is given with no `validator.validator` and no custom validator already configured; or the resolved validator function fails the self-test.

#### `ApplyOptions` Object / Interface

| Property | Type | Description |
| :--- | :--- | :--- |
| `kbyte` | `number` (optional) | Max allowed data size in KB. Defaults to the currently configured value (initial value: 10240 / 10 MB) when omitted. |
| `mimetype` | `string[]` (optional) | Allowed MIME types. Defaults to the current allow-list (initial value: the default allow-list) when omitted. |
| `validator` | `ValidatorOption` (optional) | MIME type format validator selection. Defaults to the currently configured mode and function (initial value: mode `"strict"`, `strictMimeTypeValidator`) when omitted. See [MimeTypeValidator.md](./MimeTypeValidator.md) for the full resolution table and the contract a `"custom"` function must satisfy. |

#### `ValidatorOption` Object / Interface

| Property | Type | Description |
| :--- | :--- | :--- |
| `mode` | `"strict" \| "format-only" \| "custom"` (optional) | Which validator to adopt. Defaults to the currently configured mode when omitted. |
| `validator` | `MimeTypeValidator` (optional) | The custom validator function. Only used — and only allowed — when `mode` is `"custom"`; passing it with `"strict"` or `"format-only"` throws. |

### `ClipboardManager.reset()`

Resets max data size, allowed MIME types, and the MIME type format validator to the built-in defaults. Implemented internally as an `apply()` call with those defaults explicitly passed, so it goes through the same validation.

- **Returns**: `void`

### `ClipboardManager.read()`

Reads all data currently on the clipboard. Returns it only after confirming every MIME type advertised by each `ClipboardItem` is in the allow-list and the corresponding Blob is within the size limit.

- **Returns**: `Promise<ClipboardItems | false>` — the clipboard's `ClipboardItems` on success; `false` on error, a disallowed MIME type, or a size limit violation.

### `ClipboardManager.readText()`

Reads text from the clipboard.

- **Returns**: `Promise<string | false>` — the clipboard's text on success; `false` on error.

### `ClipboardManager.write(data, mimeType)`

Writes data to the clipboard with the specified MIME type.

- **`data: BlobPart`**: The data to write (`string | Blob | ArrayBuffer | ArrayBufferView`).
- **`mimeType: string`**: The MIME type of `data`. Must be in the allow-list.
- **Returns**: `Promise<boolean>` — `true` on success; `false` on error.

### `ClipboardManager.writeText(data)`

Writes text to the clipboard.

- **`data: string`**: The text to write.
- **Returns**: `Promise<boolean>` — `true` on success; `false` on error.

### `ClipboardManager.clear()`

Clears the clipboard content.

- **Returns**: `Promise<boolean>` — `true` on success; `false` on error.

## Behavior Specification

### 1. Size Validation

`write()`, `writeText()`, and `read()` compare the byte length of the target data (a string's UTF-8-encoded byte length; a Blob/ArrayBuffer/ArrayBufferView's byte length) against the limit set via `apply()` (default: 10240 KB). Exceeding it throws a `TypeError`, and the caller receives `false`.

An ArrayBufferView backed by a `SharedArrayBuffer` is excluded from size validation and always treated as invalid.

### 2. MIME Type Validation

`write()` and `read()` confirm the target MIME type is in the allow-list (set via `apply()`'s `mimetype`; default: `application/json`, `text/plain`, `text/html`, `text/csv`, `text/xml`, `text/markdown`, `image/png`, `image/jpeg`, `image/gif`, `image/webp`). If it is not, a `TypeError` is thrown.

### 3. Validator Mode Resolution and Self-Test in `apply()`

When `apply()` is called, its `validator` option is first resolved to a single `{ mode, validatorFn }` pair (see "Validator Mode Resolution" in [MimeTypeValidator.md](./MimeTypeValidator.md) for the full table): `validator` omitted keeps the current mode and function; `mode: "strict"` / `"format-only"` select the matching built-in and reject a `validator.validator` set alongside them; `mode: "custom"` adopts `validator.validator`, or reuses the current custom function if omitted and the current mode is already `"custom"`; any other `mode` value is rejected.

The resolved `validatorFn` (the currently configured one when `validator` is omitted; initial value `strictMimeTypeValidator` under mode `"strict"`) is then run against each case in `ArgumentValidator.VALIDATOR_SELF_TEST_CASES`. A non-function value, a case that throws, or a case that returns an unexpected boolean causes `apply()` to throw a `TypeError` and abort. Only a validator that passes is adopted for validating `mimetype` entries and as the internal format validator. See [MimeTypeValidator.md](./MimeTypeValidator.md) for the contract this self-test enforces.

### 4. Partial Update in `apply()` and Full Reset via `reset()`

For any property omitted from the `ApplyOptions` passed to `apply()`, the instance's current value for that property is kept unchanged — this includes `validator.mode`, which falls back to the current mode even when the `validator` object itself is present but `mode` is left out. Calling `apply()` with no arguments therefore changes nothing. `reset()` is an `apply()` call with `kbyte`, `mimetype`, and `validator: { mode: "strict" }` all explicitly set to the built-in defaults, resetting all three at once.

## Error Handling

- **Invalid arguments to `apply()`:** Throws `TypeError` (when `kbyte` is not a positive finite number; `mimetype` is an empty array or contains an entry that fails the resolved validator; `validator` is not an object of shape `{ mode?, validator? }`; `validator.mode` is not `"strict"` / `"format-only"` / `"custom"`; `validator.validator` is set together with `mode: "strict"` or `mode: "format-only"`; `mode: "custom"` has no `validator.validator` and no custom validator is already configured; or the resolved validator function throws on, or returns an unexpected value for, any case in `ArgumentValidator.VALIDATOR_SELF_TEST_CASES`). `reset()` calls `apply()` internally and can throw under the same conditions, though this does not normally happen since it passes the built-in defaults.
- **An exception during `read()`, `readText()`, `write()`, `writeText()`, or `clear()`:** The exception is caught, a message of the form `ERROR(clipboard): Exception: failed to perform clipboard operation in ClipboardManager.{methodName} — {message}` is logged via `console.error`, and `false` is returned. A `DOMException` named `NotAllowedError` or `SecurityError` is converted to a "Permission denied" message; any other `DOMException` or `Error` logs its name/message (`error.message`). The stack trace is never logged.

## Execution Context

This module depends on `navigator.clipboard`, so it is intended for use in the following environments.

- Supported: the browser's main document context (where `navigator.clipboard` is accessible)
- Not supported: Web Workers (`navigator.clipboard` is not exposed there)
- Not supported: server-side environments without a `navigator` object, such as plain Node.js

## Advanced Usage

### Fully Resetting Settings to Defaults

To reset max data size, allowed MIME types, and the validator — everything changed via `apply()` — back to the built-in defaults, use `reset()`.

```typescript
import { ClipboardManager } from './index';

ClipboardManager.reset();
```

### Switching the Validator Mode

```typescript
import { ClipboardManager } from './index';

// Allow custom, IANA-unregistered MIME types
ClipboardManager.apply({ validator: { mode: 'format-only' } });

// Back to the standard RFC 6838 + IANA top-level type check
ClipboardManager.apply({ validator: { mode: 'strict' } });
```

See "Advanced Usage" in [MimeTypeValidator.md](./MimeTypeValidator.md) for how to implement and inject a `mode: "custom"` validator function, and for the full mode resolution table.

## Caveats

### `apply()` keeps omitted properties at their current value (partial update)

Each call to `apply()` overwrites only the properties explicitly passed in `ApplyOptions`. An omitted property keeps its current value unchanged — it is not reset to the built-in default. This also applies inside `validator`: passing `validator` without `mode` keeps the current mode, same as omitting `validator` entirely. Calling `apply()` from multiple call sites accumulates settings in call order. Use `reset()` to reset all three settings to the built-in defaults at once.

### `validator.validator` is rejected outside `mode: "custom"`

Passing `validator.validator` together with `mode: "strict"` or `mode: "format-only"` always throws — it is never silently ignored, even when the function itself would satisfy the `MimeTypeValidator` contract. Only `mode: "custom"` reads it.

### `mimetype` validation depends on the validator in effect at call time

Each entry in `apply()`'s `mimetype` array is validated by the `validator` specified in that same call (or the current default, if omitted). A format validator configured at an earlier point in time is not reused.

### Environments without `SharedArrayBuffer`

Size validation for a value backed by `SharedArrayBuffer` is guarded by `typeof SharedArrayBuffer !== "undefined"`, so no exception occurs in an environment where `SharedArrayBuffer` is not defined globally (e.g. a browser without cross-origin isolation).

## Dependencies

- **Internal:**
	- `./argument-validation`: `ArgumentValidator` — all argument/option validation logic, as static methods — see "Separation of Validation Logic from the Class" above
	- `./types`: `MimeTypeValidator`, `MimeTypeValidatorMode` types
	- `./validator/mimetype-strict`: Standard MIME type format validator (`strictMimeTypeValidator`), used as the default (`mode: "strict"`)
	- `./validator/mimetype-format-only`: Loose MIME type format validator (`formatOnlyMimeTypeValidator`), used for `mode: "format-only"`
- **External:** None

## References

- [Clipboard API - MDN](https://developer.mozilla.org/en-US/docs/Web/API/Clipboard_API)
- [Async Clipboard API compatibility - caniuse](https://caniuse.com/async-clipboard)
- [Clipboard API and events - W3C](https://w3c.github.io/clipboard-apis/)

## License

This project is released under the [MIT License](../../../../../../LICENSE.md).
