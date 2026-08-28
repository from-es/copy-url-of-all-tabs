# SequenceProcessor Implementation Samples

**Last Updated:** August 27, 2026

This document presents various implementation samples showing how to use `SequenceProcessor` for different use cases.

## 1. Basic Data Transformation

This is the simplest example, transforming a property in the data.

```typescript
import { SequenceProcessor } from "@/assets/js/lib/SequenceProcessor";
import { cloneObject } from "@/assets/js/lib/CloneObject";
import type { SequenceRule } from "@/assets/js/lib/SequenceProcessor/types";

type UserData   = { name: string; age: number; };
type AppContext = { timestamp: number; };

const rules: SequenceRule<UserData, AppContext>[] = [
	{
		meta: {
			name       : "Uppercase Name",
			description: { reason: "To unify the display format", target: "name", action: "Convert name to uppercase" }
		},
		process: {
			condition: ({ data }) => data.name !== data.name.toUpperCase(),
			execute  : ({ data }) => {
				const next = cloneObject(data);
				next.name = next.name.toUpperCase();
				return next;
			}
		}
	}
];

const processor = new SequenceProcessor<UserData, AppContext>(rules);
const result = await processor.process({ name: "alice", age: 20 }, { timestamp: Date.now() });
console.log(result.data.name); // "ALICE"
```

## 2. Platform and Version Dependent Processing

This example switches operations depending on the execution environment or data version.

### Notes

The core `SequenceProcessor` library is platform-agnostic. Environment detection and version comparison are performed either inside `condition` or via domain-specific helper utilities (such as `configVersion.ts`), with any necessary environmental context supplied via `context`.

### Rule Definition Example

```typescript
import { isConfigVersionLess } from "@/assets/js/app/SequenceProcessor/config/utils/configVersion";
import type { SequenceRule } from "@/assets/js/lib/SequenceProcessor/types";
import type { Config, MigrationContext } from "@/assets/js/app/SequenceProcessor/config/types";

const rules: SequenceRule<Config, MigrationContext>[] = [
	{
		meta: {
			name       : "Apply Version Patch",
			description: { reason: "Update schema for configs earlier than 1.5.0", target: "config", action: "Add patch flag" }
		},
		process: {
			// Version check delegated to domain helper inside condition
			condition: ({ data }) => isConfigVersionLess(data, "1.5.0", { fallbackVersion: "1.0.0" }),
			execute  : ({ data }) => {
				const next = cloneObject(data);
				next.patchApplied = true;
				return next;
			}
		}
	}
];
```

## 3. Error Handling and Pipeline Policies (`onError`)

This example demonstrates how the pipeline handles errors using `onError: "abort"` (default) or `onError: "continue"`.

```typescript
import { SequenceProcessor } from "@/assets/js/lib/SequenceProcessor";
import type { SequenceRule } from "@/assets/js/lib/SequenceProcessor/types";

type Data = { count: number; step1?: boolean; step2?: boolean; };

const rules: SequenceRule<Data, void>[] = [
	{
		meta: { name: "Step One", description: { reason: "Initial step" } },
		process: {
			condition: () => true,
			execute: ({ data }) => ({ ...data, step1: true })
		}
	},
	{
		meta: { name: "Failing Step", description: { reason: "Step that throws error" } },
		process: {
			condition: () => true,
			execute: () => { throw new Error("Unexpected error occurred"); }
		}
	},
	{
		meta: { name: "Step Three", description: { reason: "Subsequent step" } },
		process: {
			condition: () => true,
			execute: ({ data }) => ({ ...data, step2: true })
		}
	}
];

const processor = new SequenceProcessor(rules);

// Pattern A: "abort" (default) -> Completely rolls back to initial data, status is "failed"
const abortResult = await processor.process({ count: 1 }, undefined, { onError: "abort" });
console.log(abortResult.status); // "failed"
console.log(abortResult.data);   // { count: 1 } (initial snapshot)

// Pattern B: "continue" -> Discards Failing Step, applies Step 1 and Step 3, status is "partial_success"
const continueResult = await processor.process({ count: 1 }, undefined, { onError: "continue" });
console.log(continueResult.status); // "partial_success"
console.log(continueResult.data);   // { count: 1, step1: true, step2: true }
```

## 4. Bulk Loading Rules with `loadRules` and `import.meta.glob`

This is the recommended pattern to automatically load and validate multiple rule files in a directory.

```typescript
// app/SequenceProcessor/config/rules/index.ts
import { loadRules } from "@/assets/js/lib/SequenceProcessor/loadRules";
import type { Config, MigrationContext } from "../types";

// Import all *.rules.ts files inside the directory synchronously
const modules = import.meta.glob("./**/*.rules.ts", { eager: true });
export const allRules = loadRules<Config, MigrationContext>(modules);

// main.ts
import { SequenceProcessor } from "@/assets/js/lib/SequenceProcessor";
import { allRules } from "@/assets/js/app/SequenceProcessor/config/rules";

const processor = new SequenceProcessor(allRules);
const result = await processor.process(currentConfig, migrationContext, { onError: "continue" });
```

## 5. Usage as Multi-Stage Validation

This example demonstrates using the library as a data integrity check pipeline rather than for transformations.

```typescript
import { SequenceProcessor } from "@/assets/js/lib/SequenceProcessor";
import type { SequenceRule } from "@/assets/js/lib/SequenceProcessor/types";

type FormState = { email: string; acceptedTerms: boolean; };

const rules: SequenceRule<FormState, void>[] = [
	{
		meta: { name: "Check Email", description: { reason: "Format check" } },
		process: {
			condition: ({ data }) => !data.email.includes("@"),
			execute  : () => { throw new Error("Invalid Email"); }
		}
	},
	{
		meta: { name: "Check Terms", description: { reason: "Terms acceptance check" } },
		process: {
			condition: ({ data }) => !data.acceptedTerms,
			execute  : () => { throw new Error("Terms not accepted"); }
		}
	}
];

const processor = new SequenceProcessor(rules);

// Set onError: "continue" to collect all validation errors without halting at the first failure
const result = await processor.process({ email: "invalid", acceptedTerms: false }, undefined, { onError: "continue" });
if (result.status === "partial_success") {
	console.log("Validation errors:", result.errors.map(e => e.error.message));
	// Output: ["Invalid Email", "Terms not accepted"]
}
```

## 6. Sample Rule Sets for Verification and Testing

Sample rule sets for verifying library operations (adding, deleting, rewriting, moving properties, and conditional skipping) are provided in synchronous, asynchronous, and mixed implementations.

**Note:** Thanks to internal asynchronous resolution control (sequential execution), these three patterns (synchronous, asynchronous, mixed) are guaranteed to **produce identical final processed objects**.

These samples are defined under `doc/code/` (`syncRules.ts`, `asyncRules.ts`, `mixedRules.ts`).

### Rule Set Import and Execution Example

```typescript
import { SequenceProcessor } from "@/assets/js/lib/SequenceProcessor";
import { syncRules } from "@/assets/js/lib/SequenceProcessor/doc/code/syncRules";

const processor = new SequenceProcessor(syncRules);

const testData = {
	status     : "initial",
	toBeDeleted: "existing_value",
	oldLocation: "data_to_move"
};

const result = await processor.process(testData);

console.log(result.data);
/*
Expected output:
{
	status     : "updated",      // Successfully rewritten
	addedProp  : "sync_value",   // Successfully added
	newLocation: "data_to_move"  // Successfully moved
	// toBeDeleted... has been deleted
	// skippedProp... does not exist (spec.enabled: false successfully skipped)
}
*/
```

---

This project is licensed under the MIT license. Please read the [LICENSE file](../../../../../../LICENSE.md "LICENSE file") for more information.
