# SequenceRule Specification

**Last Updated:** August 27, 2026

## Overview

`SequenceRule<T, C>` is an object defining an individual processing step executed by `SequenceProcessor`. It encapsulates the processing logic, metadata, and execution condition control in a single place.

## Structure of a Rule

```typescript
type SequenceRule<T, C> = {
	// Metadata. Used for display, reporting, and debugging
	meta: SequenceRuleMeta;
	// Execution control. Controls whether the rule is enabled
	spec?: SequenceRuleSpec;
	// Core processing logic
	process: {
		condition: (arg: SequenceRuleArgument<T, C>) => Promise<boolean> | boolean;
		execute  : (arg: SequenceRuleArgument<T, C>) => Promise<T> | T;
	};
	// Application order
	order?: number;
};
```

### `meta` (Required: `SequenceRuleMeta`)

Information to help developers and tools understand the purpose and history of the rule.
- `name`: A concise, human-readable name for the rule.
  - **Naming Convention:** Use space-separated, natural English words (e.g., `"Rename Old Property"`, `"Add Method Label Default"`). Keeping it under **50 characters** is recommended.
- `description.reason`: Why this processing is necessary.
- `description.target`: What property or data structure is being modified.
- `description.action`: What operation is performed.
- `author` (optional): Author of the rule.
- `authored` (optional): Creation date (YYYY-MM-DD format).
- `version` (optional): Semantic version of the rule itself.

### `spec` (Optional: `SequenceRuleSpec`)

Controls the execution behavior of the rule.
- `enabled`: If set to `false`, the rule is completely skipped by `SequenceProcessor.shouldExecute()`. Defaults to `true` when omitted.

> [!NOTE]
> Environment/version checking (previously managed via `spec.lifecycle` or `spec.platforms`) is intentionally delegated to the `condition` predicate or domain-specific helper utilities. This keeps the core rule structure lightweight, domain-agnostic, and cleanly separated.

### `process` (Required)

Contains the core evaluation and transformation logic. Both methods receive a `SequenceRuleArgument<T, C>` object containing `{ data, context }`.

- `condition`: Pure predicate function. `execute` runs only when this function returns `true`.
  - Receives a deep-cloned copy of `data` so mutations inside `condition` do not affect subsequent operations.
- `execute`: Transforms the data and returns a new data object `T`.

### Binary Rule Outcome Principle

Rules must strictly follow a binary outcome contract:
1. **Success:** Return the modified data object `T`.
2. **Failure:** Throw an explicit exception (`throw new Error(...)`).

Rules must never perform ambiguous fallback values or silently swallow critical transformation failures.

---

## Recommended Directory Structure (Feature-Based)

When organizing sequence rules in an application with multiple data domains (e.g., configuration, DOM/HTML, text processing, media), adopt a **Feature-based encapsulation** structure under `app/SequenceProcessor/`:

```text
src/assets/js/app/SequenceProcessor/
├── config/                      // Domain 1: Configuration migration and patches
│   ├── rules/
│   │   ├── migrate/
│   │   │   └── v1.rules.ts
│   │   ├── patch/
│   │   │   └── preSaveCorrections.rules.ts
│   │   └── index.ts             // Aggregated rules for config domain
│   ├── context.ts               // Domain-specific context creation (e.g., createMigrationContext)
│   ├── types.ts                 // MigrationContext and domain-specific types
│   └── utils/                   // Domain-specific rule helpers (e.g., configVersion.ts)
│       └── configVersion.ts
│
├── dom/                         // Domain 2: HTML/DOM transformation (example)
│   ├── rules/
│   ├── types.ts
│   └── utils/
│
├── shared/                      // Cross-domain utilities and shared types (if any)
│   ├── types.ts
│   └── utils/
│
└── index.ts                     // Public entry point exporting domain rules and contexts
```

### Key Architectural Benefits

1. **Domain Isolation:** Rules, contexts, and helper utilities specific to a data type (e.g., `Config`) are encapsulated in their respective directory.
2. **Boilerplate Reduction:** Domain helpers (such as `configVersion.ts` for version checking on `data.Information.version`) eliminate repetitive property extraction in rule conditions.
3. **Scalability:** New domains (e.g., DOM parsing, text formatting) can be added without modifying existing domain structures or core library code.

---

## Implementation Example

Below is a standard rule example that renames a legacy property to a modern property in a configuration object.

```typescript
import { cloneObject } from "@/assets/js/lib/CloneObject";
import type { SequenceRule } from "@/assets/js/lib/SequenceProcessor/types";
import type { Config, MigrationContext } from "./types";

export const rules: SequenceRule<Config, MigrationContext>[] = [
	{
		meta: {
			name    : "Rename Old Property",
			author  : "From E",
			description: {
				reason: "Rename legacy 'oldProp' to 'newProp' to clarify naming convention",
				target: "config.newProp",
				action: "Transfer the value of oldProp to newProp and remove oldProp"
			},
			authored: "2026-06-17",
			version : "1.0.0"
		},
		spec: {
			enabled: true
		},
		order: 10,
		process: {
			condition: ({ data }) => {
				return Object.hasOwn(data, "oldProp");
			},
			execute: ({ data }) => {
				const nextData = cloneObject(data);
				nextData.newProp = nextData.oldProp;
				delete nextData.oldProp;
				return nextData;
			}
		}
	}
];
```

---

This project is licensed under the MIT license. Please read the [LICENSE file](../../../../../../LICENSE.md "LICENSE file") for more information.
