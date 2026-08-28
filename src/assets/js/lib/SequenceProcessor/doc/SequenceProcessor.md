# SequenceProcessor Specification

**Last Updated:** August 27, 2026

The `SequenceProcessor` class is the core component that manages and executes a sequence of processing steps (rules) to transform data objects.

## Design Principles

### Generics and Type Safety

`SequenceProcessor<T, C>` uses TypeScript generics, allowing you to define the following types:
- **`T` (Target):** The type of the data to be processed.
- **`C` (Context):** The type of the context referenced during execution (e.g., environment details, default configurations, or external state).

This flexibility makes it suitable not only for data migration but also for general-purpose data transformation, state management, and multi-stage validation pipelines.

### Transactional Execution

Although processing runs step-by-step for each rule, it includes a transactional rollback feature based on the `onError` configuration:
- **`onError: "abort"` (Default):** Restores the entire data object to its initial state (initial snapshot) upon encountering an error, maintaining complete data integrity and preventing corrupted or half-transformed states from remaining.
- **`onError: "continue"`:** Discards modifications from only the failing rule (restoring the state to immediately before that rule ran) and proceeds to subsequent rules.

## Execution Flow (`process` Method)

When `process(data, context, options)` is called, the following steps are executed:

1. **Initialization and Snapshot:**
	- Creates a deep copy of the input data if `immutableInput` is `true` (default). This copy is retained as the "initial snapshot" for rollback if an abort occurs.
2. **Rule Iteration:**
	- Evaluates all registered rules in ascending order based on their `order` property.
3. **Rule Filtering (`shouldExecute`):**
	- Determines whether to execute the rule based on `rule.spec?.enabled`. If explicitly set to `false`, the rule is skipped. (Defaults to `true` if omitted).
4. **Individual Rule Execution (`executeRuleStep`):**
	- **Condition Check (`condition`):** Evaluates whether the rule should run (e.g., checking property existence or matching conditions). The `condition` function receives a deep-cloned copy of the current data, ensuring any mutations inside `condition` are discarded and never leak into `execute`.
	- **Execution (`execute`):** Transforms the data and returns the updated object.
	- **Error Handling:** If an error/exception is thrown during `condition` or `execute`:
	  - **`onError: "abort"` (Default):** Instantly aborts processing, rolls back data to the initial snapshot, logs the error, and marks the result status as `"failed"`.
	  - **`onError: "continue"`:** Discards changes from only this rule (restoring the state to the end of the previous rule), records the error in the error report, and proceeds to the next rule. The overall status will be `"partial_success"`.
5. **Result Compilation:**
	- Returns a `SequenceProcessorResult<T, C>` object containing the final data, execution status (`"success"`, `"partial_success"`, or `"failed"`), applied rules history (`SequenceRuleMeta[]`), an error report array (`SequenceProcessorError<T, C>[]`), and a boolean flag `isApplied`.

## Execution Options (`SequenceProcessorOptions<T>`)

| Option | Type | Default | Description |
|---|---|---|---|
| **`onError`** | `"abort"` \| `"continue"` | `"abort"` | Pipeline error handling strategy when a rule throws an exception.<br>• `"abort"`: Immediately halts execution and rolls back data to the initial snapshot (status: `"failed"`).<br>• `"continue"`: Skips the failing rule, rolls back to the state just before that rule, and continues next rules (status: `"partial_success"`). |
| **`captureErrorSnapshots`** | `boolean` | `true` | Whether to record a snapshot of the data immediately preceding the error in the `SequenceProcessorError` report. |
| **`immutableInput`** | `boolean` | `true` | Whether to deep-clone the input data before processing to guarantee immutability. If `false`, references the input data directly (useful for performance/memory optimization when processing large binaries). |
| **`cloneFn`** | `(data: T) => T` | `structuredClone` | Custom deep clone function. Defaults to native `structuredClone`. |

> [!IMPORTANT]
> **Pipeline-Level Scope of `onError`:**
> `onError` is a global pipeline configuration. Per-rule granularity is not supported by design to maintain a clean separation of concerns between rule transformation logic and pipeline flow control.

## Error Behavior Matrix

| `onError` Setting | Behavior on Error | Rollback Target | Final `status` |
|---|---|---|---|
| `"abort"` (Default) | Halts pipeline immediately | Initial data (`initial snapshot`) | `"failed"` |
| `"continue"` | Skips failed rule and continues | State right before the rule (`previous state`) | `"partial_success"` (or `"success"` if all rules succeed) |

## Notes

### Condition Function Isolation

The `condition` function always receives a **deep-cloned copy** of the processing data. This means:

- Any mutations made to `data` inside `condition` are discarded regardless of the return value.
- The `execute` function always receives clean data from the previous processing state.
- Rule authors should treat `condition` as a **pure predicate** (read-only evaluation) and perform all data transformations exclusively in `execute`.

**Supplement — Definition and Implementation Notes for `pure predicate`:**

- A function that returns the same boolean value for the same input (deterministic).
- Must not modify external state or produce side effects (avoid destructive changes to the input object, external I/O, state writes, or long-running operations).
- Only read the input data; delegate any data transformation or side-effecting work to `execute`.
- Typically expected to return a synchronous `boolean`. If asynchronous implementations are permitted, explicitly return `Promise<boolean>` and document that behavior.

### Binary Rule Outcome Principle

Rules must strictly adhere to a binary outcome:
1. **Success:** Returns transformed data `T`.
2. **Failure:** Throws an explicit `Error` (`throw new Error(...)`).

Rules must not perform ambiguous fallbacks or silently swallow critical transformation failures.

### Deep Copying Objects

By default, this library uses the native `structuredClone` method for deep copying objects. However, the structured clone algorithm has the following limitations:

- **Unsupported Types**:
  - `Function`
  - `DOM nodes` (such as `Element`)
  - `Symbol`
  - Prototypes, property descriptors, getters, and setters are not cloned.
- **Error**: Attempting to clone an object containing unsupported types will throw a `DataCloneError`.

If you need to deep copy data that includes these unsupported types, implement a custom clone function or pass an external utility (such as `cloneDeep` from `lodash-es`) using the `options.cloneFn` option.

### Handling Large Binary Data

This library is designed to serve as a general-purpose pipeline that can process media data (such as `Blob`, `File`, or `Uint8Array` ranging from several MBs to hundreds of MBs).

Under the default configuration (the "3x model," where data-cloning processing expands memory consumption to roughly three times the original size, with error snapshots enabled), several deep clones occur to guarantee immutability and rollback safety. Consequently, when processing data in the hundreds of megabytes, memory consumption can swell to roughly three times (or more) the original size. This risks triggering out-of-memory (OOM) crashes in the browser or extension, or causing severe freeze due to garbage collection (GC) load.

To minimize memory footprint and cloning overhead when processing large binary files, it is highly recommended to combine the following options:

- **`options.immutableInput: false`**
  Skips the initial clone of the input data and starts processing directly on the reference.
- **`options.captureErrorSnapshots: false`**
  Disables storing data snapshots for the error history, preventing memory bloat.
- **`options.cloneFn: (d) => d`**
  Disables deep copying entirely, allowing in-place mutations. This also skips cloning for restoration at each step, minimizing CPU and memory load (※ Please ensure no side effects leak outside of your rules).

## Reference

- [Web APIs: structuredClone() method - MDN](https://developer.mozilla.org/en-US/docs/Web/API/Window/structuredClone)
- [Web APIs: The structured clone algorithm - MDN](https://developer.mozilla.org/en-US/docs/Web/API/Web_Workers_API/Structured_clone_algorithm)
- [Glossary: Deep copy - MDN](https://developer.mozilla.org/en-US/docs/Glossary/Deep_copy)

---

This project is licensed under the MIT license. Please read the [LICENSE file](../../../../../../LICENSE.md "LICENSE file") for more information.
