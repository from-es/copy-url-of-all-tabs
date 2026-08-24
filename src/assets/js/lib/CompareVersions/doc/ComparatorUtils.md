# ComparatorUtils

**Last Updated**: 2026-08-24

`ComparatorUtils` is a helper built on top of [`CompareVersions`](./CompareVersions.md) that exposes version comparisons through a more intuitive vocabulary — "greater/less than", "range check", "equality", and "validity check" — instead of calling `gt` / `gte` / `lt` / `lte` / `eq` directly. It performs no comparison logic of its own; every check is delegated to `CompareVersions`.

## Overview

Determining whether one version is newer than another, or whether a version falls within a supported range, comes up often when gating features by version or validating dependency ranges. `ComparatorUtils` provides a small set of methods for that purpose, built directly on top of `CompareVersions`.

This utility is designed as a static class, matching the design of `CompareVersions`. It requires no initialization and holds no state.

## Features

- **Intuitive Method Names:** Exposes comparisons through `isGreater` / `isLess` / `isEqual` / `isInRange` / `isValidSemVer`, rather than requiring callers to remember `gt` / `gte` / `lt` / `lte` / `eq`.
- **Boundary Control via Options:** `isGreater` / `isLess` accept an `orEqual` option, and `isInRange` accepts `minInclusive` / `maxInclusive` options, to control whether comparison boundaries are inclusive or exclusive.
- **Range Checking:** `isInRange` evaluates whether a version falls within a `{ minVersion, maxVersion }` range, with independently configurable inclusive/exclusive bounds.
- **Delegated Comparison Logic:** All comparisons are delegated to `CompareVersions`; this module performs no comparison logic of its own.
- **Strict Options Validation:** Every option object is validated against a known set of keys and expected types, throwing an `Error` immediately on an unrecognized key or an incorrectly typed value.

## Design Philosophy

- **Delegation Only, No Owned Comparison Logic:** `ComparatorUtils` performs no comparison logic of its own. Every check is delegated to `CompareVersions`, so the two modules never need to be kept in sync manually.
- **Exported as a Static Class:** This module holds no state, so no instance is ever needed. Every method is `static`, and the constructor is `private`, so a mistaken `new ComparatorUtils()` is caught at type-check time.
- **Boundary Control via Options, Not Separate Methods:** Rather than exposing a method for every inclusive/exclusive combination, boundary inclusion is controlled through options (`orEqual`, `minInclusive`, `maxInclusive`), keeping the public method count small and predictable.
- **Fail-Fast Options Validation:** All option objects are validated against an explicit allow-list. An unrecognized key or a non-boolean value throws immediately, rather than being silently ignored or misinterpreted as a different, valid option.

## Basic Usage

The following example shows basic usage of `ComparatorUtils`.

### Sample Code

```typescript
import { ComparatorUtils } from './CompareVersions/ComparatorUtils';

// Greater than / less than, with optional inclusive boundary
console.log(ComparatorUtils.isGreater('2.0.0', '1.9.9'));                        // true  (> )
console.log(ComparatorUtils.isGreater('1.0.0', '1.0.0', { orEqual: true }));     // true  (>=)
console.log(ComparatorUtils.isLess('1.0.0', '2.0.0'));                           // true  (< )

// Equality
console.log(ComparatorUtils.isEqual('1.2.3', '1.2.3'));                          // true

// Range check, with independently inclusive/exclusive min and max
console.log(ComparatorUtils.isInRange(
  '1.5.0',
  { minVersion: '1.1.5', maxVersion: '2.0.0' },
  { minInclusive: true, maxInclusive: false }
));  // true  (1.1.5 <= 1.5.0 < 2.0.0)

// Validity check (same semantics as CompareVersions.isValidSemVer)
console.log(ComparatorUtils.isValidSemVer('1.2.3'));  // true
console.log(ComparatorUtils.isValidSemVer('1.2'));    // false
```

## API Reference

### `ComparatorUtils.isGreater(targetVersion, compareVersion, options)` / `ComparatorUtils.isLess(targetVersion, compareVersion, options)`

Evaluates whether `targetVersion` is greater than (or less than) `compareVersion`.

- **`targetVersion: VersionString`**: The version being evaluated.
- **`compareVersion: VersionString`**: The version to compare against.
- **`options?: ComparatorUtilsOptions`**: (Optional) `orEqual: true` includes the boundary value — `isGreater` becomes `>=`, `isLess` becomes `<=`. Also accepts `loose` / `includePrerelease` from `CompareOptions`.
- **Returns**: `boolean` — the comparison result.
- **Throws**: `Error` — if either version is not valid SemVer, or if `options` is malformed.

### `ComparatorUtils.isEqual(targetVersion, compareVersion, options)`

Evaluates whether `targetVersion` equals `compareVersion`.

- **`targetVersion: VersionString`**: The version being evaluated.
- **`compareVersion: VersionString`**: The version to compare against.
- **`options?: CompareOptions`**: (Optional) `loose` / `includePrerelease`.
- **Returns**: `boolean` — the comparison result.
- **Throws**: `Error` — if either version is not valid SemVer, or if `options` is malformed.

### `ComparatorUtils.isInRange(targetVersion, rangeVersion, options)`

Evaluates whether `targetVersion` falls within `{ minVersion, maxVersion }`.

- **`targetVersion: VersionString`**: The version being evaluated.
- **`rangeVersion: RangeVersion`**: `{ minVersion, maxVersion }`.
- **`options?: RangeComparatorOptions`**: (Optional) `minInclusive` (default `true`) and `maxInclusive` (default `true`) control whether each bound is inclusive. Also accepts `loose` / `includePrerelease`.
- **Returns**: `boolean` — the comparison result.
- **Throws**: `Error` — if any version is not valid SemVer, or if `options` is malformed.

### `ComparatorUtils.isValidSemVer(version)`

Identical in behavior to [`CompareVersions.isValidSemVer`](./CompareVersions.md#compareversionsisvalidsemverversion) — delegates directly to it.

- **`version: unknown`**: The value to check.
- **Returns**: `boolean` — `true` if the value is valid SemVer as given, otherwise `false`.

## Behavior Specification

### 1. isGreater / isLess Boundary Determination

Both methods validate `options`, then branch on `orEqual`: when `orEqual` is `true`, the inclusive comparison (`gte`/`lte`) is used; otherwise the strict comparison (`gt`/`lt`) is used. Both branches delegate to `CompareVersions`.

### 2. isInRange Range Determination

`isInRange` evaluates the minimum and maximum bounds independently: `minInclusive` (default `true`) selects between `gte`/`gt` for the lower bound, and `maxInclusive` (default `true`) selects between `lte`/`lt` for the upper bound. The method returns `true` only when both conditions are satisfied.

### 3. Option Validation Processing

Before any comparison runs, the supplied options object is checked in the following order.

1. The value must be a plain object or `undefined`.
2. Every key present must be part of the known set of keys for that method.
3. Every known boolean-typed key, if present, must actually be a `boolean`.

The first failing check throws an `Error`, and no comparison is attempted.

## Error Handling

- **Invalid version format:** When `targetVersion`, `compareVersion`, `rangeVersion.minVersion`, or `rangeVersion.maxVersion` is not valid SemVer (even after `CompareVersions`'s normalization), an `Error` is thrown by the underlying `CompareVersions` call.
- **Invalid options:** When an options object contains an unrecognized key or a non-boolean value for a boolean-typed option, an `Error` is thrown before any comparison is attempted. See [Option Validation Processing](#3-option-validation-processing) above.

```typescript
ComparatorUtils.isInRange('1.5.0', { minVersion: '1.0.0', maxVersion: '2.0.0' }, { maxVesrsion: true } as any);
// Throws: Invalid RangeComparatorOptions detected. Unknown option(s): maxVesrsion
```

## Execution Context

This module consists of pure logic functions and does not depend on the DOM or any browser-specific API. It is therefore expected to work in the following environments.

- ✓ Browser (main thread)
- ✓ Web Worker / Service Worker
- ✓ Content Script / Background Script / Popup / Options page, and any other extension context
- ✓ Node.js

There are no environment-specific restrictions on where this module can be used.

## Related Documents

- **[CompareVersions.md](./CompareVersions.md)**: Core version comparison methods (`gt`, `gte`, `lt`, `lte`, `eq`) and strict validation (`isValidSemVer`).
- **[Samples.md](./Samples.md)**: Practical implementation samples covering basic comparisons, range checks, settings migration, and error handling.

## Dependencies

- **Internal Dependencies:**
	- `./index` (`CompareVersions`): Used for every comparison and validity check; `ComparatorUtils` performs no comparison logic of its own.

## License

This project is licensed under the [MIT License](../../../../../../LICENSE.md).
