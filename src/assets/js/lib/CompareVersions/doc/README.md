# CompareVersions Library

**Last Updated:** 2026-08-24

## Overview

`CompareVersions` is a library for comparing version strings in Semantic Versioning (SemVer) format.

By encapsulating the external `node-semver` library and exposing a custom interface using the Adapter Pattern, it prevents the codebase from directly depending on specific third-party packages, reducing coupling.

Additionally, `ComparatorUtils` built on top of this library provides comparisons with intuitive vocabulary (`isGreater`, `isLess`, `isInRange`, etc.) and flexible boundary controls.

## Key Features

1. **Dependency Encapsulation (Adapter Pattern):**
	- Confines direct dependency on `node-semver` within the internal `Implementation` class, minimizing the impact of future library changes.
2. **Auto Normalization:**
	- Automatically performs cleanup of surrounding whitespace/prefixes (`clean`) and coercion of incomplete versions like `"1.2"` or `"v2"` (`coerce`), absorbing notation inconsistencies.
3. **Intuitive Utilities (ComparatorUtils):**
	- Provides intuitive method names such as `isGreater`, `isLess`, `isEqual`, and `isInRange`, along with flexible boundary control options (`orEqual`, `minInclusive`, `maxInclusive`).
4. **Strict Validity Checking (isValidSemVer):**
	- Validates whether a value itself is strictly valid SemVer without applying coercion transformations.
5. **Strict Option Validation (Fail-Fast):**
	- Immediately throws an error when unknown keys or invalid option types are supplied, catching configuration mistakes early.
6. **Multiple Types Support:**
	- Accepts `number` type (e.g., `2` or `1.5`) in addition to `string` as version inputs.

## Documentation

- **Specifications**
	- [CompareVersions.md](./CompareVersions.md): Core version comparison methods (`gt`, `gte`, `lt`, `lte`, `eq`) and strict validation (`isValidSemVer`).
	- [ComparatorUtils.md](./ComparatorUtils.md): Intuitive comparison helper (`isGreater`, `isLess`, `isEqual`, `isInRange`) and boundary control options.
- **Implementation Guide**
	- [Samples.md](./Samples.md): Implementation samples covering basic comparisons, range checks, settings migration checks, and error handling.

## Directory Structure and Imports

The library has the following directory structure:

```text
CompareVersions/
├── index.ts           (CompareVersions core)
├── ComparatorUtils.ts (helper)
└── doc/
    ├── README.ja.md          (Index portal: Japanese)
    ├── README.md             (This file: Index portal)
    ├── CompareVersions.ja.md (CompareVersions spec: Japanese)
    ├── CompareVersions.md    (CompareVersions spec: English)
    ├── ComparatorUtils.ja.md (ComparatorUtils spec: Japanese)
    ├── ComparatorUtils.md    (ComparatorUtils spec: English)
    ├── Samples.ja.md         (Implementation samples: Japanese)
    └── Samples.md            (Implementation samples: English)
```

`ComparatorUtils.ts` imports `CompareVersions` from `index.ts` and contains no comparison logic of its own.

## License

This project is licensed under the [MIT License](../../../../../../LICENSE.md).
