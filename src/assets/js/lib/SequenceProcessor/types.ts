/**
 * Type definitions for the SequenceProcessor library.
 *
 * Distinctly separates control-side types (SequenceProcessor*) from
 * rule-side types (SequenceRule*).
 *
 * @file
 * @lastModified 2026-08-25
 */

// =============================================================================
// Rule-side Definitions
// =============================================================================

/**
 * Metadata for a sequence rule, containing basic identification information.
 */
type SequenceRuleMeta = {
	name     : string;
	author?  : string;
	authored?: string;
	version? : string;
	links?   : {
		homepage?: string;
		bugs    ?: string;
	};
};

/**
 * Detailed description of a sequence rule's purpose and action.
 */
type SequenceRuleDescription = {
	reason : string;
	target?: string;
	action?: string;
};

/**
 * Specification for the execution behavior of a rule.
 */
type SequenceRuleSpec = {
	/** Whether the rule is enabled. Defaults to true. */
	enabled?: boolean;
};

/**
 * Argument object passed to the condition and execute functions of a rule.
 *
 * @template T - The type of the data object.
 * @template C - The type of the context object.
 */
type SequenceRuleArgument<T, C> = {
	data   : T;
	context: C;
	/** @deprecated Use `context` instead. Provided for backward compatibility. */
	defaultValues?: C;
};

/**
 * Defines a single rule within a sequence.
 *
 * @template T - The type of the data object being processed.
 * @template C - The type of the context object.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any -- Generic context 'C' can be any user-defined shape.
type SequenceRule<T, C = any> = {
	meta    : SequenceRuleMeta & { description: SequenceRuleDescription };
	spec   ?: SequenceRuleSpec;
	process : {
		/**
		 * Determines if the rule should be applied to the current data and context.
		 *
		 * @param   {SequenceRuleArgument<T, C>} arg - The execution argument.
		 * @returns {Promise<boolean> | boolean}       True if the rule should be executed.
		 */
		condition: (arg: SequenceRuleArgument<T, C>) => Promise<boolean> | boolean;

		/**
		 * Executes the actual data transformation logic.
		 *
		 * @param   {SequenceRuleArgument<T, C>} arg - The execution argument.
		 * @returns {Promise<T> | T}                   The transformed data object.
		 */
		execute  : (arg: SequenceRuleArgument<T, C>) => Promise<T> | T;
	};
	order?: number;
};

// =============================================================================
// Control-side Definitions
// =============================================================================

/**
 * Configuration options for the sequence execution process.
 *
 * @template T - The type of the data object.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any -- The data structure 'T' is generic and its shape is determined by the consumer.
type SequenceProcessorOptions<T = any> = {
	cloneFn?: (data: T) => T;

	/**
	 * Error handling strategy when a rule throws an exception.
	 * - "abort" (default): Immediately aborts the sequence and rolls back data to the initial snapshot (status: "failed").
	 * - "continue": Discards mutations from the failed rule (restores to state before the rule) and continues with the next rule (status: "partial_success").
	 *
	 * Note: This is a pipeline-level policy. Per-rule granularity is not supported by design.
	 */
	onError?: "abort" | "continue";

	/** Whether to record a snapshot of data before error occurred in the error report. (Default: true) */
	captureErrorSnapshots?: boolean;

	/** Whether to deep-clone the input data before processing to guarantee immutability. (Default: true) */
	immutableInput?: boolean;
};

/**
 * Represents the status of the entire sequence execution.
 */
type SequenceProcessorStatus = "success" | "partial_success" | "failed";

/**
 * Information about an error that occurred during rule execution.
 *
 * @template T - The type of the data object.
 * @template C - The type of the context object.
 */
type SequenceProcessorError<T, C> = {
	rule           : SequenceRule<T, C>;
	error          : Error;
	dataBeforeError?: T;
};

/**
 * The final result object returned by the SequenceProcessor.
 *
 * @template T - The type of the data object.
 * @template C - The type of the context object.
 */
type SequenceProcessorResult<T, C> = {
	data        : T;
	status      : SequenceProcessorStatus;
	isApplied   : boolean;
	appliedRules: SequenceRuleMeta[];
	errors      : SequenceProcessorError<T, C>[];
};



export type {
	SequenceRuleMeta,
	SequenceRuleDescription,
	SequenceRuleSpec,
	SequenceRuleArgument,
	SequenceRule,
	SequenceProcessorOptions,
	SequenceProcessorStatus,
	SequenceProcessorError,
	SequenceProcessorResult
};
