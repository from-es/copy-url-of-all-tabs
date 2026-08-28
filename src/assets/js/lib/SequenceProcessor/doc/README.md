# SequenceProcessor Library

**Last Updated:** August 27, 2026

## Overview

`SequenceProcessor` is a general-purpose pipeline library designed to sequentially apply a series of operations (rules) to transform and validate data objects.

It executes multiple independent operations—such as data transformation, state updates, migration, or multi-stage validation—in a specified order, providing unified error handling, rollback capabilities, and execution control throughout the pipeline.

Built with type-safe TypeScript generics (`T`, `C`), it is platform-agnostic and compatible with any data structure and execution context.

## Key Features

1. **Sequential Execution:**
	- Applies registered rules sequentially according to their designated `order` (execution order).
2. **Lightweight Filtering (`spec.enabled`):**
	- Simplifies rule execution toggling via `spec: { enabled: boolean }`, while delegating domain-specific conditions to pure predicate `condition` functions.
3. **Unified Pipeline Error Handling (`onError`):**
	- Choose between `"abort"` (full rollback to the initial snapshot) and `"continue"` (discard failing rule mutations and proceed with next rules) to cleanly manage pipeline failures.
4. **Context Injection:**
	- Pass a shared "Context (C)" to all rules, enabling access to environment details, default configurations, or external state.
5. **Immutability & Transactional Safety:**
	- Isolates predicate checks from execution transformations with deep cloning, preventing state contamination and enabling reliable rollbacks.

## Documentation

- **Specifications**
	- [SequenceProcessor.md](./SequenceProcessor.md): Core logic, execution flow, `onError` matrix, and options.
	- [SequenceRule.md](./SequenceRule.md): Rule structure (`meta`, `spec`, `process`), binary outcome principle, and feature-based directory structure.
	- [loadRules.md](./loadRules.md): Rule loader utility specifications, validation, and usage.
- **Implementation Guide**
	- [Samples.md](./Samples.md): Practical implementation samples from basic transformations to multi-stage validation and error handling.

## Directory Structure and Imports

The application organizes sequence rules using a feature-based architecture under `app/SequenceProcessor/`:

```text
src/
└── assets/
    └── js/
        ├── app/
        │   └── SequenceProcessor/
        │       ├── config/
        │       │   ├── rules/
        │       │   │   ├── index.ts             (Aggregated config rules via loadRules)
        │       │   │   ├── migrate/
        │       │   │   │   └── v1.rules.ts      (Migration rules)
        │       │   │   └── patch/
        │       │   │       └── preSaveCorrections.rules.ts
        │       │   ├── context.ts               (createMigrationContext)
        │       │   ├── types.ts                 (MigrationContext)
        │       │   └── utils/
        │       │       └── configVersion.ts     (Config version comparison helpers)
        │       └── index.ts                     (Public export for app SequenceProcessor)
        └── lib/
            ├── CloneObject.ts
            └── SequenceProcessor/
                ├── index.ts                     (Library core: SequenceProcessor class)
                ├── loadRules.ts                 (Rule loader and validator)
                └── types.ts                     (Core types)
```

## License

This project is released under the [MIT License](../../../../../../LICENSE.md).
