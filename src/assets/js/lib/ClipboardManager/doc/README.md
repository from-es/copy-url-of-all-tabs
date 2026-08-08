# ClipboardManager

**Last Updated**: 2026-08-08

Utility for reading from and writing to the system clipboard. Validates clipboard input/output against an allowed MIME type list and a data size limit.

## Overview

`ClipboardManager` is a singleton class that reads and writes text and arbitrary-MIME-type data via `navigator.clipboard` (the Async Clipboard API). It exports a single instance of `ClipboardManagerClass` as `ClipboardManager`, shared across every module that imports it.

It holds three settings — max data size, allowed MIME types, and a MIME type format validator — and `write()`/`read()` reject data that exceeds them or uses a disallowed MIME type. MIME type format validation is designed as a swappable component, selected via `apply()`'s `validator.mode` option: `"strict"` (default) and `"format-only"` pick between the two built-in implementations, and `"custom"` accepts any function satisfying the `MimeTypeValidator` type (`(mimeType: string) => boolean`).

All argument/option validation for `ClipboardManagerClass`'s public methods lives in a separate module, `argument-validation.ts`, as pure functions that take the needed state as parameters rather than reading it off `this`. `index.ts` itself holds only state and orchestration. See "Design Notes" in [index.md](./index.md) for why.

This document is a project overview and an index into the documents below. See "Document Index" for the behavior specification of each file.

## Requirements

Depends on the Async Clipboard API (`navigator.clipboard`).

- A browser environment implementing `navigator.clipboard`
- A secure context (HTTPS, etc.) — required by the Clipboard API
- A user gesture (transient activation, e.g. a click) for most operations

Browser/version support varies over time; check [MDN Clipboard API](https://developer.mozilla.org/en-US/docs/Web/API/Clipboard_API) and [caniuse](https://caniuse.com/async-clipboard) for the current compatibility table.

## Key Features

- **Size limit:** Rejects clipboard data that exceeds a configured size limit
- **MIME type allow-list:** Restricts readable/writable MIME types to a pre-registered list
- **Swappable MIME type format validation:** `apply()`'s `validator` option (`{ mode, validator? }`) selects `strictMimeTypeValidator`, `formatOnlyMimeTypeValidator`, or a `"custom"` function satisfying the `MimeTypeValidator` type — both built-ins are reachable this way
- **Partial update and full reset:** `apply()` updates settings while keeping omitted properties at their current value; `reset()` restores all of them to the built-in defaults
- **Validation logic separated from the class:** All argument/option validation is implemented as `static` methods of a single `ArgumentValidator` class in `argument-validation.ts`, independent of `ClipboardManagerClass`'s instance state — `ArgumentValidator` is never instantiated

## Basic Usage

The following shows basic usage.

### Directory Structure and Import Relationships

```text
ClipboardManager/
├── index.ts                     ClipboardManager - class core, ApplyOptions (state retention and processing bridge only)
├── argument-validation.ts       ArgumentValidator - static class bundling all argument/option validation logic
├── types.ts                     Type definitions - MimeTypeValidator, MimeTypeValidatorMode
├── validator/
│   ├── mimetype-format-only.ts  Simple MIME type format validation checking syntax only (mode: "format-only")
│   └── mimetype-strict.ts       Standard MIME type format validation (RFC 6838 syntax + IANA top-level type matching) (mode: "strict")
└── doc/
    ├── README.md                Overview + document index
    ├── README.ja.md
    ├── index.md                 Behavior specification document for index.ts
    ├── index.ja.md
    ├── MimeTypeValidator.md     Behavior specification document for MimeTypeValidator
    └── MimeTypeValidator.ja.md
```

- `index.ts` imports both `strictMimeTypeValidator` (from `./validator/mimetype-strict`) and `formatOnlyMimeTypeValidator` (from `./validator/mimetype-format-only`) — `apply()`'s `validator.mode` selects between them at call time — and imports the `ArgumentValidator` class and the `ValidatorOption` type from `./argument-validation`
- `argument-validation.ts` imports the `MimeTypeValidator` and `MimeTypeValidatorMode` types from `./types`. Every member of `ArgumentValidator` is a `static` method or property; the class has a private constructor and is never instantiated. None of them read instance state — the state each needs (size limits, the allowed MIME type set, the current validator mode, a `TextEncoder`) is passed in as a parameter by `index.ts`
- `validator/mimetype-format-only.ts` and `validator/mimetype-strict.ts` both import the `MimeTypeValidator` type from `../types`

### Sample Code

```typescript
import { ClipboardManager } from './index';

// Write text to the clipboard
await ClipboardManager.writeText('Hello, World!');

// Read text from the clipboard
const text = await ClipboardManager.readText();
console.log(text);
```

## Document Index

- [index.md](./index.md) / [index.ja.md](./index.ja.md): Behavior specification for `index.ts` (`ClipboardManagerClass`). Covers the API reference for `apply()`, `reset()`, `read()`, `readText()`, `write()`, `writeText()`, and `clear()`, size/MIME type validation, error handling, and execution context.
- [MimeTypeValidator.md](./MimeTypeValidator.md) / [MimeTypeValidator.ja.md](./MimeTypeValidator.ja.md): The behavior contract an implementation of the `MimeTypeValidator` type must satisfy. Read this before writing or swapping in a custom MIME type validator function. Also covers the two built-in implementations, `strictMimeTypeValidator` and `formatOnlyMimeTypeValidator`.

## Dependencies

- **Internal:**
	- `./argument-validation`: `ArgumentValidator` — all argument/option validation logic (static methods) — see above
	- `./types`: `MimeTypeValidator`, `MimeTypeValidatorMode` types
	- `./validator/mimetype-strict`: Standard MIME type format validator (`strictMimeTypeValidator`), used by default (`mode: "strict"`)
	- `./validator/mimetype-format-only`: Syntax-only MIME type format validator (`formatOnlyMimeTypeValidator`), selected via `validator: { mode: "format-only" }`
- **External:** None (neither built-in implementation has an external dependency)

## References

- [Clipboard API - MDN](https://developer.mozilla.org/en-US/docs/Web/API/Clipboard_API)
- [Async Clipboard API compatibility - caniuse](https://caniuse.com/async-clipboard)

## License

This project is released under the [MIT License](../../../../../../LICENSE.md).
