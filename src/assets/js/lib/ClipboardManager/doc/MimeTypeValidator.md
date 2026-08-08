# MimeTypeValidator

**Last Updated**: 2026-08-08

Behavior specification for the minimum contract an implementation of the `MimeTypeValidator` type (defined in `types.ts`) must satisfy. Use this as the specification when writing or swapping in a custom MIME type validator function.

## Overview

`MimeTypeValidator` is a function type with the signature `(mimeType: string) => boolean`. `ClipboardManager.apply()`'s `validator` option is a `{ mode, validator? }` object that selects which implementation of this type is adopted as the MIME type string format-validation logic. The caller (`index.ts`) has no knowledge of any concrete validation logic and depends only on this function signature.

Two built-in implementations under `validator/` satisfy this contract, selectable via `validator.mode`.

- `strictMimeTypeValidator` in `mimetype-strict.ts` (`mode: "strict"`, the default): the standard implementation, checking RFC 6838 syntax and confirming the top-level type is IANA-registered.
- `formatOnlyMimeTypeValidator` in `mimetype-format-only.ts` (`mode: "format-only"`): a looser implementation checking only `type/subtype` syntax.

A third mode, `mode: "custom"`, adopts an arbitrary function passed as `validator.validator`, for projects that need logic neither built-in provides (e.g. confirming registration via an external library).

## Key Features

- **Type contract:** any function with the signature `(mimeType: string) => boolean` can serve as an implementation
- **Mode-based selection:** `apply()`'s `validator` option is `{ mode: "strict" | "format-only" | "custom", validator? }` — `mode` picks the implementation; `validator` supplies the function only for `"custom"`
- **Runtime contract enforcement via self-test:** before `ClipboardManager.apply()` adopts the mode's resolved function, it runs it against a fixed set of test cases (`ArgumentValidator.VALIDATOR_SELF_TEST_CASES`, defined in `argument-validation.ts`) to confirm it satisfies the contract
- **Built-in reference implementations:** `strictMimeTypeValidator` (standard, RFC 6838-compliant) and `formatOnlyMimeTypeValidator` (syntax check only), both reachable by `mode` — neither is dead code
- **Partial update, mode included:** omitting `validator` from `apply()`'s options keeps both the current mode and the current resolved function; omitting `validator.mode` while still passing the `validator` object also keeps the current mode

## Design Notes

Projects differ in how strict their MIME type format validation needs to be — some want to allow custom, IANA-unregistered MIME types, while others want to confirm registration via an external library such as `mime-types`. To absorb that difference, validation logic is abstracted as the `MimeTypeValidator` function type and kept separate from `ClipboardManager` itself, and `apply()` exposes three ways to select an implementation via `validator.mode`: the two built-ins (`"strict"`, `"format-only"`) and an option (`"custom"`) to handle other cases.

Whichever function `mode` resolves to is run against `ArgumentValidator.VALIDATOR_SELF_TEST_CASES` before being accepted. This prevents a broken or unexpected validator from being silently adopted, which would otherwise disable MIME type validation for every subsequent call. Because of this runtime check, an implementation of `MimeTypeValidator` must satisfy the following two properties.

- **Must not throw for a non-string argument.** `ArgumentValidator.VALIDATOR_SELF_TEST_CASES` actually passes a variety of non-string values — `Symbol`, `null`, `undefined`, objects, arrays, and more. Even though the TypeScript signature declares the parameter as `string`, an implementation must assume these values can reach it at runtime.
- **Must return a strict boolean.** A value that is neither `true` nor `false` (including any other truthy/falsy value) causes the self-test to treat the case as a failure.

## Basic Usage

The following shows basic usage.

### Directory Structure and Import Relationships

```text
ClipboardManager/
├── types.ts                     Type definitions - MimeTypeValidator, MimeTypeValidatorMode
└── validator/
    ├── mimetype-format-only.ts  Simple MIME type format validation checking syntax only (mode: "format-only")
    └── mimetype-strict.ts       Standard MIME type format validation (RFC 6838 syntax + IANA top-level type matching) (mode: "strict")
```

`validator/mimetype-format-only.ts` and `validator/mimetype-strict.ts` both import the `MimeTypeValidator` type from `../types`.

### Sample Code

```typescript
import type { MimeTypeValidator } from './types';
import { ClipboardManager } from './index';

// A custom MimeTypeValidator implementation. Per the type contract below, it
// must still return true for a plain "text/plain" — see "Type Contract".
const myValidator: MimeTypeValidator = (mimeType) => {
  if (typeof mimeType !== 'string') {
    return false;
  }
  return /^[A-Za-z0-9][\w.+-]*\/[A-Za-z0-9][\w.+-]*$/.test(mimeType);
};

ClipboardManager.apply({ validator: { mode: 'custom', validator: myValidator } });
```

## API Reference

### `MimeTypeValidator` (type)

A function type with the signature `(mimeType: string) => boolean`, defined in `types.ts`.

- **`mimeType: string`**: The MIME type string to validate.
- **Returns**: `boolean` — `true` if `mimeType` is considered valid.

### `MimeTypeValidatorMode` (type)

`"strict" | "format-only" | "custom"`, defined in `types.ts`. Selects which `MimeTypeValidator` implementation `ClipboardManager.apply()`'s `validator.mode` adopts — see "Validator Mode Resolution" below.

### `strictMimeTypeValidator(mimeType)`

The standard `MimeTypeValidator` implementation, exported from `validator/mimetype-strict.ts`.

- **`mimeType: string`**: The MIME type string to validate.
- **Returns**: `boolean` — `true` if the syntax satisfies RFC 6838 and the top-level type is in the IANA-registered set.

`validator/mimetype-strict.ts` also exports the `MIME_TYPE_FORMAT_REGEX` (the syntax-check regular expression) and `IANA_TOP_LEVEL_TYPES` (the set of IANA-registered top-level types) it uses internally.

### `formatOnlyMimeTypeValidator(mimeType)`

A syntax-only `MimeTypeValidator` implementation, exported from `validator/mimetype-format-only.ts`.

- **`mimeType: string`**: The MIME type string to validate.
- **Returns**: `boolean` — `true` if `mimeType` matches the `type/subtype` syntax (the top-level type's registration is not checked).

## Behavior Specification

### 1. Type Contract

A function implementing `MimeTypeValidator` must satisfy the following.

- Given a non-string argument (`null`, `undefined`, a number, a boolean, an object, an array, a `Symbol`, a function, a `Date`, a `RegExp`, a `Map`, a `Set`, an `ArrayBuffer`, a `Blob`, a `Promise`, an `Error`, etc.), it must not throw and must return `false`.
- Its return value must be a strict `true` or `false` — the `boolean` type itself, not some other truthy/falsy value.
- It must be synchronous (an async implementation returning a `Promise` always fails the self-test's `result !== expected` comparison and is rejected).

### 2. Contract Verification via Self-Test (`ArgumentValidator.VALIDATOR_SELF_TEST_CASES`)

`ArgumentValidator.VALIDATOR_SELF_TEST_CASES`, defined in `argument-validation.ts`, is the set of test cases `ClipboardManager.apply()` runs before adopting the function that `validator.mode` resolves to — the two built-ins as well as a `"custom"` function. It is made up of three categories.

- **A correctly formatted `type/subtype` string** (`"text/plain"`): expected to return `true`.
- **Malformed strings** (`"textplain"`, `"text/plain/extra"`, `"text/"`, `"/plain"`, strings with leading/trailing/internal whitespace, etc.): expected to return `false`.
- **Non-string values** (`null`, `undefined`, a number, a boolean, an object, an array, a `Symbol`, a function, a `Date`, a `RegExp`, a `Map`, a `Set`, a `WeakMap`, a `WeakSet`, an `ArrayBuffer`, a `Uint8Array`, a `Blob`, a `DataView`, a `Promise`, an `Error`): expected to return `false` without throwing.

If any case throws, or returns a value other than the expected boolean, `ClipboardManager.apply()` throws a `TypeError` and rejects the validator. See "Validator Self-Test in `apply()`" in [index.md](./index.md) for exactly when this runs.

### 3. Validator Mode Resolution

`apply()`'s `validator` option has the shape `{ mode?: MimeTypeValidatorMode; validator?: MimeTypeValidator }`. Before the self-test runs, `apply()` resolves this option to a single `MimeTypeValidator` function according to the following rules.

| `options.validator` | `mode` | `validator` (function) | Result |
| :--- | :--- | :--- | :--- |
| Omitted entirely | — | — | Keeps the currently configured mode and function (partial update) |
| Present | omitted | — | Defaults to the currently configured mode, then continues down this table — so `{}` behaves the same as omitting `validator` entirely |
| Present | `"strict"` | omitted | Adopts `strictMimeTypeValidator` |
| Present | `"strict"` | set | **Rejected** — `TypeError`. A function is not accepted alongside `"strict"`/`"format-only"`, regardless of whether it is itself a valid `MimeTypeValidator` |
| Present | `"format-only"` | omitted | Adopts `formatOnlyMimeTypeValidator` |
| Present | `"format-only"` | set | **Rejected** — `TypeError`, same reason as above |
| Present | `"custom"` | set | Adopts the given function (still subject to the self-test) |
| Present | `"custom"` | omitted | Reuses the currently configured function, **but only if the current mode is already `"custom"`**; otherwise there is nothing to fall back to and `apply()` throws a `TypeError` |
| Present | anything else | — | **Rejected** — `TypeError`: unrecognized mode |
| Present | — | — (not an object, e.g. an array or a bare function) | **Rejected** — `TypeError`: wrong shape |

Passing a bare function as `validator` — the pre-mode API — is rejected as the wrong shape; wrap it as `{ mode: "custom", validator: fn }`.

The `"strict"`/`"validator" set` and `"format-only"`/`"validator" set` combinations are always rejected rather than silently ignoring the extra function, so a caller who mistakenly expects their function to be used is not misled by validation that appears to succeed.

### 4. What `strictMimeTypeValidator` Checks

It validates a MIME type string in two stages.

- The `type/subtype` syntax (RFC 6838 `restricted-name`: the first character must be alphanumeric; subsequent characters are limited to `ALPHA / DIGIT / "!" / "#" / "$" / "&" / "-" / "^" / "_" / "." / "+"`; type and subtype are each capped at 127 characters).
- The top-level type (the part before `/`) is in the set of IANA-managed top-level media types (`application`, `audio`, `font`, `haptics`, `image`, `message`, `model`, `multipart`, `text`, `video` — "example" is excluded, as it is reserved by RFC 6838 for documentation/testing only).

It does not confirm the subtype itself is actually registered with IANA.

### 5. What `formatOnlyMimeTypeValidator` Checks

It checks only the `type/subtype` syntax. The first character is restricted to alphanumeric, per RFC 6838's `restricted-name-first` (ALPHA / DIGIT), but the remaining characters are checked more loosely than `strictMimeTypeValidator`, and the top-level type's registration is not checked at all. Use this when a project needs to allow custom, IANA-unregistered MIME types (e.g. `application/vnd.example.widget+json`).

## Error Handling

- **`validator.mode` is `"strict"` or `"format-only"` together with `validator.validator` set:** `ClipboardManager.apply()` throws a `TypeError` without running the self-test — see "Validator Mode Resolution" above.
- **`validator.mode` is `"custom"` with no `validator.validator` and no custom validator already configured:** `ClipboardManager.apply()` throws a `TypeError`.
- **`validator.mode` is an unrecognized string:** `ClipboardManager.apply()` throws a `TypeError`.
- **`validator` is not an object of shape `{ mode?, validator? }`** (e.g. a bare function, an array, `null`): `ClipboardManager.apply()` throws a `TypeError`.
- **A self-test case throws:** `ClipboardManager.apply()` throws a `TypeError` and the resolved function is not adopted.
- **A self-test case returns an unexpected boolean:** Likewise, `ClipboardManager.apply()` throws a `TypeError` and the resolved function is not adopted.
- **`validator.validator` is set under `mode: "custom"` but is not a function:** The self-test's initial `typeof validator !== "function"` check throws a `TypeError`.

In every case, the previously adopted mode and validator function (or the built-in default) remain unchanged, and the entire `apply()` call — including any `kbyte`/`mimetype` changes in the same call — is aborted.

## Execution Context

An implementation of `MimeTypeValidator` is pure logic with no DOM or browser API dependency, so it can be used in any of the following environments.

- Supported: the browser's main document context
- Supported: Web Workers
- Supported: server-side environments such as Node.js

## Advanced Usage

### Implementing a Custom Validator

A custom validator can use an external library to confirm a MIME type is actually registered with IANA. In this case, a `typeof mimeType === "string"` guard must come first — `ClipboardManager.apply()`'s self-test passes non-string values, including a `Symbol`, so an implementation that unconditionally calls a string-only method will throw and be rejected.

```typescript
import mimeTypes from 'mime-types';

ClipboardManager.apply({
  kbyte: 10240,
  mimetype: ['text/plain', 'image/png'],
  validator: {
    mode: 'custom',
    validator: (mimeType) =>
      typeof mimeType === 'string' &&
      Object.prototype.hasOwnProperty.call(mimeTypes.extensions, mimeType.toLowerCase())
  }
});
```

`mime-types`' `lookup()` resolves a MIME type from a file path or extension — passing it a MIME type string directly does not work correctly (it always returns false). To check whether a MIME type is registered, check for its presence as a key in the `.extensions` table, as shown above.

### Swapping to `formatOnlyMimeTypeValidator`

To allow custom, IANA-unregistered MIME types, switch to the built-in loose implementation via `mode: "format-only"`. Unlike `"custom"`, no import of `formatOnlyMimeTypeValidator` is needed — `index.ts` already holds a reference to it.

```typescript
import { ClipboardManager } from './index';

ClipboardManager.apply({
  mimetype: ['application/vnd.example.widget+json'],
  validator: { mode: 'format-only' }
});
```

### Reusing a Custom Validator Across Calls

Once `mode: "custom"` has been adopted, a later `apply()` call can change `mimetype` or `kbyte` alone, omitting `validator` entirely (or passing `{ mode: "custom" }` with no function) to keep the same custom validator — see "Validator Mode Resolution" above.

```typescript
ClipboardManager.apply({ validator: { mode: 'custom', validator: myValidator } });

// Later: change only the allow-list; myValidator remains in effect.
ClipboardManager.apply({ mimetype: ['application/vnd.example.widget+json'] });
```

## Caveats

### Must not throw for non-string input

`ClipboardManager.apply()` runs the function that `validator.mode` resolves to against every case in `ArgumentValidator.VALIDATOR_SELF_TEST_CASES`. Because that set includes a variety of non-string values — a `Symbol`, a `Date`, a `Map`, and more — an implementation that calls a string-only method such as `mimeType.toLowerCase()` without a type guard will throw on those cases and be rejected by `apply()`. Always put a `typeof mimeType === "string"` guard first in a custom validator.

### `validator.validator` is rejected outside `mode: "custom"`

Setting `validator.validator` together with `mode: "strict"` or `mode: "format-only"` always throws, even if the function passed would itself satisfy the `MimeTypeValidator` contract — see "Validator Mode Resolution" above. Only `mode: "custom"` reads `validator.validator`.

## Dependencies

- **Internal:**
	- `../types` (relative to `validator/`): `MimeTypeValidator` type
- **External:**
	- None (neither built-in implementation has an external dependency)
	- `mime-types` (optional): used in the example above for a custom validator that confirms IANA registration

## References

- [RFC 6838: Media Type Specifications and Registration Procedures](https://www.rfc-editor.org/rfc/rfc6838)
- [Media Types - IANA](https://www.iana.org/assignments/media-types/media-types.xhtml)

## License

This project is released under the [MIT License](../../../../../../LICENSE.md).
