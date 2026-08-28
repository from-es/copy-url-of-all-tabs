# CompareVersions Implementation Samples

**Last Updated:** August 23, 2026

This document presents implementation samples for various use cases of `CompareVersions` and `ComparatorUtils`.

---

## 1. Basic Comparison Operations

Standard comparisons using `CompareVersions`.

```typescript
import { CompareVersions } from "./CompareVersions";

// Greater / Lesser comparisons
console.log(CompareVersions.gt("2.0.0", "1.9.9"));  // true:  2.0.0 > 1.9.9
console.log(CompareVersions.gte("1.0.0", "1.0.0")); // true:  1.0.0 >= 1.0.0
console.log(CompareVersions.lt("1.0.0", "2.0.0"));  // true:  1.0.0 < 2.0.0
console.log(CompareVersions.lte("1.5.0", "1.5.0")); // true:  1.5.0 <= 1.5.0

// Equality comparison
console.log(CompareVersions.eq("1.2.3", "1.2.3"));  // true:  1.2.3 === 1.2.3
console.log(CompareVersions.eq("1.0.0", "2.0.0"));  // false: 1.0.0 !== 2.0.0
```

---

## 2. Intuitive Comparisons and Boundary Control (`ComparatorUtils`)

`ComparatorUtils` provides intuitive method names (`isGreater`, `isLess`, `isEqual`) and boundary control via the `orEqual` option.

```typescript
import { ComparatorUtils } from "./CompareVersions/ComparatorUtils";

// Strict Greater / Less than (default: boundary excluded)
console.log(ComparatorUtils.isGreater("2.0.0", "1.9.9")); // true  (> 1.9.9)
console.log(ComparatorUtils.isGreater("1.0.0", "1.0.0")); // false (> 1.0.0)
console.log(ComparatorUtils.isLess("1.0.0", "2.0.0"));    // true  (< 2.0.0)

// Inclusive Greater / Less than (orEqual: true)
console.log(ComparatorUtils.isGreater("1.0.0", "1.0.0", { orEqual: true })); // true (>= 1.0.0)
console.log(ComparatorUtils.isLess("1.0.0", "1.0.0", { orEqual: true }));    // true (<= 1.0.0)

// Equality
console.log(ComparatorUtils.isEqual("1.2.3", "1.2.3")); // true
```

---

## 3. Range Checking (`isInRange`)

`ComparatorUtils.isInRange` checks whether a target version falls within the specified `{ minVersion, maxVersion }` range.

```typescript
import { ComparatorUtils } from "./CompareVersions/ComparatorUtils";

const range = {
	minVersion: "1.0.0",
	maxVersion: "2.0.0"
};

// 1. Default: both minimum and maximum are inclusive (min <= target <= max)
console.log(ComparatorUtils.isInRange("1.0.0", range)); // true
console.log(ComparatorUtils.isInRange("1.5.0", range)); // true
console.log(ComparatorUtils.isInRange("2.0.0", range)); // true
console.log(ComparatorUtils.isInRange("2.0.1", range)); // false

// 2. Custom boundaries (e.g. min <= target < max)
console.log(ComparatorUtils.isInRange("1.0.0", range, { minInclusive: true, maxInclusive: false })); // true
console.log(ComparatorUtils.isInRange("2.0.0", range, { minInclusive: true, maxInclusive: false })); // false

// 3. Exclude both boundaries (min < target < max)
console.log(ComparatorUtils.isInRange("1.0.0", range, { minInclusive: false, maxInclusive: false })); // false
console.log(ComparatorUtils.isInRange("1.5.0", range, { minInclusive: false, maxInclusive: false })); // true
```

---

## 4. Auto Normalization and Coercion

Comparison methods automatically normalize and coerce input versions prior to evaluation.

```typescript
import { CompareVersions } from "./CompareVersions";

// 1. Surrounding whitespace trimming
console.log(CompareVersions.eq("  1.0.0  ", "1.0.0")); // true

// 2. "v" prefix handling
console.log(CompareVersions.eq("v1.0.0", "1.0.0"));   // true
console.log(CompareVersions.gt("v2.0.0", "1.9.9"));   // true

// 3. Incomplete version coercion
console.log(CompareVersions.eq("1", "1.0.0"));        // true (coerced to "1.0.0")
console.log(CompareVersions.eq("1.2", "1.2.0"));      // true (coerced to "1.2.0")
console.log(CompareVersions.lt("1.2", "1.2.1"));      // true (1.2.0 < 1.2.1)

// 4. Direct number type support
console.log(CompareVersions.gte(2, "1.9.0"));         // true (2.0.0 >= 1.9.0)
console.log(CompareVersions.eq(1.5, "1.5.0"));        // true (1.5.0 === 1.5.0)
```

---

## 5. Strict Validity Checking (`isValidSemVer`)

`isValidSemVer` checks if an input is strictly valid SemVer without applying coercion transformations. It returns a `boolean` and never throws an exception.

```typescript
import { CompareVersions } from "./CompareVersions";

// Valid SemVer (true)
console.log(CompareVersions.isValidSemVer("1.0.0"));          // true
console.log(CompareVersions.isValidSemVer("v1.0.0"));         // true (leading "v" and whitespace are accepted)
console.log(CompareVersions.isValidSemVer("1.2.3-alpha.1"));  // true (prerelease identifiers are valid)

// Invalid format (false): accepted by comparison methods via coercion, but false in isValidSemVer
console.log(CompareVersions.isValidSemVer("1.2"));            // false (requires 3 numeric identifiers)
console.log(CompareVersions.isValidSemVer(2));                // false (number is not a SemVer string)
console.log(CompareVersions.isValidSemVer("invalid"));        // false
console.log(CompareVersions.isValidSemVer(null));             // false
console.log(CompareVersions.isValidSemVer(undefined));        // false
```

---

## 6. Practical Use Cases

### Use Case A: Extension Settings Migration

Executing schema migrations sequentially across version ranges:

```typescript
import { ComparatorUtils } from "./CompareVersions/ComparatorUtils";

interface ConfigMigrationRule {
	targetRange: { minVersion: string; maxVersion: string; };
	migrate: (config: Record<string, unknown>) => Record<string, unknown>;
}

const migrationRules: ConfigMigrationRule[] = [
	{
		// Migrate from >= 1.0.0 and < 1.5.0
		targetRange: { minVersion: "1.0.0", maxVersion: "1.5.0" },
		migrate: (config) => {
			config.newFeatureEnabled = true;
			return config;
		}
	},
	{
		// Migrate from >= 1.5.0 and < 2.0.0
		targetRange: { minVersion: "1.5.0", maxVersion: "2.0.0" },
		migrate: (config) => {
			config.storageFormatVersion = 2;
			return config;
		}
	}
];

function applyMigrations(currentVersion: string, storedConfig: Record<string, unknown>): Record<string, unknown> {
	let config = { ...storedConfig };

	for (const rule of migrationRules) {
		const shouldApply = ComparatorUtils.isInRange(
			currentVersion,
			rule.targetRange,
			{ minInclusive: true, maxInclusive: false }
		);

		if (shouldApply) {
			config = rule.migrate(config);
		}
	}

	return config;
}
```

### Use Case B: Feature Gating by Version Threshold

Gating functionality based on minimum supported version:

```typescript
import { ComparatorUtils } from "./CompareVersions/ComparatorUtils";

function isFeatureAvailable(appVersion: string, requiredVersion: string): boolean {
	return ComparatorUtils.isGreater(appVersion, requiredVersion, { orEqual: true });
}

const currentAppVersion = "1.24.0";

if (isFeatureAvailable(currentAppVersion, "1.20.0")) {
	console.log("New popup menu feature is enabled.");
}
```

---

## 7. Error Handling

### Catching Invalid Version Formats

When an unparseable version string is provided to comparison methods, an `Error` is thrown.

```typescript
import { CompareVersions } from "./CompareVersions";

try {
	CompareVersions.gt("not-a-version", "1.0.0");
} catch (error) {
	if (error instanceof Error) {
		console.error("Comparison error:", error.message);
		// Output: Invalid version format detected. v1: "not-a-version", v2: "1.0.0" must be valid Semantic Versioning format.
	}
}
```

### Catching Invalid Options (`ComparatorUtils`)

When unknown keys or non-boolean types are passed in options, an `Error` is thrown immediately.

```typescript
import { ComparatorUtils } from "./CompareVersions/ComparatorUtils";

try {
	// @ts-expect-error: Typo in option key
	ComparatorUtils.isGreater("2.0.0", "1.0.0", { orEqal: true });
} catch (error) {
	if (error instanceof Error) {
		console.error("Option validation error:", error.message);
		// Output: Invalid ComparatorUtilsOptions detected. Unknown option(s): orEqal
	}
}
```

---

## License

This project is licensed under the [MIT License](../../../../../../LICENSE.md).
