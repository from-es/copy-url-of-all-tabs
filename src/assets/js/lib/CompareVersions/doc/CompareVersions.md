# CompareVersions

**Last Updated**: 2026-08-24

A utility for comparing version strings in Semantic Versioning (SemVer) format. By encapsulating the external `node-semver` library and exposing a custom interface using the Adapter Pattern, it prevents the codebase from directly depending on specific third-party packages, reducing coupling.

## Overview

Determining the precedence or equality of versions is required in many scenarios, such as managing application updates or controlling feature flags. `CompareVersions` is a utility for executing such version comparison logic.

This utility is designed as a static class. It requires no initialization or state management, allowing version comparisons to be performed immediately after importing.

It also handles various notations, such as incomplete version strings (e.g., `"1.2"` or `"v2"`), leading/trailing whitespace, and uppercase prefixes, by normalizing them into SemVer format before comparison.

## Features

- **Dependency Encapsulation:** By adopting the Adapter Pattern, the dependency on `node-semver` is limited to this module, reducing the impact of external library changes on the application.
- **Clear Comparison Interface:** Provides five comparison methods: `gt` (greater than), `gte` (greater than or equal to), `lt` (less than), `lte` (less than or equal to), and `eq` (equal to).
- **Automatic Normalization:** Automatically applies cleanup (`clean`) and coercion (`coerce`) — both `node-semver` functions — to input strings before comparison, suppressing comparison errors caused by formatting inconsistencies.
- **Support for Multiple Types:** Accepts not only `string` but also `number` type (e.g., `2` or `1.5`) as version inputs.
- **Behavior Control via Options:** Allows specifying options such as `loose` (lax parsing rules) and `includePrerelease` (inclusion of prerelease versions in comparison) via `CompareOptions`.
- **Error Detection via Exception Throwing:** For inputs that cannot be interpreted as valid SemVer even after normalization, the utility throws an exception (`Error`) with a detailed error message instead of returning incorrect comparison results.
- **Strict Validity Checking:** `isValidSemVer(version)` checks whether a value is valid SemVer exactly as given, without the `clean`/`coerce` normalization (both are `node-semver` functions) used by the comparison methods. It never throws — an invalid value simply resolves to `false`.

## Design Philosophy

`CompareVersions` is designed primarily to keep the implementation details of an external library from spreading throughout the application.

- **Adapter Pattern:** The direct dependency on `node-semver` is confined to the internal `Implementation` class and reached only through the public `CompareVersionsInterface`. Switching to a different version-comparison library in the future would only affect this module.
- **Exported as a Static Class:** This module holds no state, so no instance is ever needed. Every method is `static`, and the constructor is `private`, so a mistaken `new CompareVersions()` is caught at type-check time; the class is also `abstract`-derived internally so it cannot be constructed even within this module.
- **Separate `validate` and `validateStrict` Paths:** `gt` / `gte` / `lt` / `lte` / `eq` prioritize caller convenience and normalize input through `clean`/`coerce` before comparing. `isValidSemVer`, by contrast, exists to answer "is the value itself valid?" — applying the same normalization would mean validating a different value than the one passed in, so it uses a separate, non-normalizing check (`validateStrict`) instead.

## Basic Usage

The following example shows basic usage of `CompareVersions`.

### Directory Structure and Import Relationships

```text
CompareVersions/
├── index.ts                  (CompareVersions)
├── ComparatorUtils.ts        (ComparatorUtils)
└── doc/
    ├── README.ja.md          (Index portal: Japanese)
    ├── README.md             (This file: Index portal)
    ├── CompareVersions.ja.md (CompareVersions spec: Japanese)
    ├── CompareVersions.md    (CompareVersions spec)
    ├── ComparatorUtils.ja.md (ComparatorUtils spec: Japanese)
    ├── ComparatorUtils.md    (ComparatorUtils spec)
    ├── Samples.ja.md         (Implementation samples: Japanese)
    └── Samples.md            (Implementation samples)
```

`ComparatorUtils.ts` imports `CompareVersions` from `index.ts` and performs no comparison logic of its own.

### Sample Code

```typescript
import { CompareVersions } from './CompareVersions';

// 1. Basic comparisons (greater than, less than, etc.)
console.log(CompareVersions.gt('2.0.0', '1.9.9'));  // true
console.log(CompareVersions.lt('1.0.0', '2.0.0'));  // true
console.log(CompareVersions.eq('1.2.3', '1.2.3'));  // true

// 2. Automatic normalization (removal of whitespace/v-prefix, auto-coercion)
console.log(CompareVersions.eq('  v1.0.0  ', '1.0.0'));  // true
console.log(CompareVersions.gte('2', '1.8.0'));          // true (coerced to 2.0.0)
console.log(CompareVersions.lt('1.2', '1.2.3'));         // true (coerced to 1.2.0)

// 3. Direct number input support
console.log(CompareVersions.gte(2, 1.5));  // true
```

## API Reference

The `CompareVersions` static class exposes the following methods. All comparison methods share the same signature and return a `boolean`.

### `CompareVersions.gt(v1, v2, options)`

Evaluates if `v1` is greater than `v2` (`v1 > v2`).

### `CompareVersions.gte(v1, v2, options)`

Evaluates if `v1` is greater than or equal to `v2` (`v1 >= v2`).

### `CompareVersions.lt(v1, v2, options)`

Evaluates if `v1` is less than `v2` (`v1 < v2`).

### `CompareVersions.lte(v1, v2, options)`

Evaluates if `v1` is less than or equal to `v2` (`v1 <= v2`).

### `CompareVersions.eq(v1, v2, options)`

Evaluates if `v1` is equal to `v2` (`v1 === v2`).

#### Common Parameters and Returns

- **`v1: string | number`**: The first version to compare.
- **`v2: string | number`**: The second version to compare.
- **`options?: CompareOptions`**: (Optional) An option object to customize comparison behavior.
- **Returns**: `boolean` — `true` if the comparison condition is met, otherwise `false`.
- **Throws**: `Error` — if `v1` or `v2` is not valid SemVer even after normalization. See [Error Handling](#error-handling).

### `CompareVersions.isValidSemVer(version)`

Checks whether `version` is valid as Semantic Versioning, exactly as given. See [Behavior Specification](#2-isvalidsemver-validation-process) for the full processing details.

- **`version: unknown`**: The value to check.
- **Returns**: `boolean` — `true` if `version` is valid SemVer as given, otherwise `false`.

```typescript
console.log(CompareVersions.isValidSemVer('1.2.3'));   // true
console.log(CompareVersions.isValidSemVer('v1.2.3'));  // true  (leading "v" and whitespace are still trimmed)
console.log(CompareVersions.isValidSemVer('1.2'));     // false (would need coercion, which isValidSemVer does not apply)
console.log(CompareVersions.isValidSemVer(null));      // false
```

### `CompareOptions` Type

Option type for customizing comparison behavior.

```typescript
interface CompareOptions {
  /**
   * Relaxes the version parsing rules, allowing strings that do not strictly conform to SemVer.
   * Defaults to `false`.
   */
  loose?: boolean;

  /**
   * Specifies whether to include prerelease versions (such as alpha, beta, rc) in evaluations.
   * Defaults to `false`.
   */
  includePrerelease?: boolean;
}
```

## Behavior Specification

### 1. Version Normalization Process

`CompareVersions` applies a 4-step normalization process to input versions, calling on `node-semver`'s own `clean`/`coerce`/`valid` functions for steps 2-4. This ensures that the comparisons yield the intended results even with formatting inconsistencies or incomplete inputs.

1. **String Casting:** Converts input values to strings using `String()` (to accept `number` inputs).
2. **Cleanup (`clean`):** Removes leading/trailing spaces and prefixes like `"v"` or `"V"`.
3. **Coercion (`coerce`):** Coerces incomplete or non-standard inputs—such as `"1"`, `"1.2"`, or `"1.2.3.4"`—into SemVer-compliant formats (e.g., `"1.0.0"`, `"1.2.0"`, `"1.2.3"`).
4. **Syntax Validation (`valid`):** Validates whether the final string conforms to the Semantic Versioning specification, passing only compliant strings to the internal comparison engine.

This process applies to `gt` / `gte` / `lt` / `lte` / `eq` only.

### 2. isValidSemVer Validation Process

`isValidSemVer` deliberately skips steps 2 and 3 of the process above. It casts the input to a string and passes it directly to `semver.valid()`, without calling `clean()` or `coerce()` first.

This means it judges the value as given, aside from the whitespace/`"v"`-prefix handling that `semver.valid()` performs on its own — answering "is this value itself valid SemVer?" rather than "can some version be coerced out of this?". A value such as `"1.2"` or `"2"` is therefore considered invalid here, even though the comparison methods above would accept it after coercion. `isValidSemVer` never throws: an unrecognized type (neither `string` nor `number`), `null`, or `undefined` simply resolves to `false`.

## Error Handling

If any version input cannot be resolved to a valid SemVer format even after the normalization process, the utility throws an `Error`. This prevents unexpected comparison results caused by invalid formats, allowing for early detection of issues.

```typescript
try {
  // Attempting to compare invalid formats
  CompareVersions.gt('invalid-version-text', '1.0.0');
} catch (error) {
  console.error(error.message);
  // Output:
  // "Invalid version format detected. v1: "invalid-version-text", v2: "1.0.0" must be valid Semantic Versioning format."
}
```

When input reliability cannot be guaranteed, it is recommended to wrap comparisons in a `try...catch` block as shown above or validate inputs beforehand.

## Execution Context

This module consists of pure logic functions and does not depend on the DOM or any browser-specific API. It is therefore expected to work in the following environments.

- ✓ Browser (main thread)
- ✓ Web Worker / Service Worker
- ✓ Content Script / Background Script / Popup / Options page, and any other extension context
- ✓ Node.js

There are no environment-specific restrictions on where this module can be used.

## Related Documents

- **[ComparatorUtils.md](./ComparatorUtils.md)**: A more intuitive comparison helper (`isGreater`, `isLess`, `isEqual`, `isInRange`) built on top of `CompareVersions`.
- **[Samples.md](./Samples.md)**: Practical implementation samples covering basic comparisons, range checks, settings migration, and error handling.

## Dependencies

- **External Dependencies:**
	- `semver` (node-semver): Provides the underlying normalization (`clean`, `coerce`) and comparison (`gt`, `gte`, `lt`, `lte`, `eq`, `valid`) logic that this module wraps.

## References

- [Semantic Versioning](https://semver.org/)
- semver
	- [semver (npm)](https://www.npmjs.com/package/semver)
	- [node-semver (GitHub)](https://github.com/npm/node-semver)

## License

This project is licensed under the [MIT License](../../../../../../LICENSE.md).
