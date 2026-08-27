/**
 * Core module for executing a sequence of rules on a data object.
 * Provides a structured way to apply transformations, handle errors, and manage rule execution.
 *
 * @file
 * @lastModified 2026-08-25
 */

// Import Module
import { loadRules } from "./loadRules";

// Import Types
import type { ImportModules } from "./loadRules";
import type {
	SequenceRule,
	SequenceProcessorResult,
	SequenceProcessorOptions,
	SequenceProcessorStatus,
	SequenceProcessorError,
	SequenceRuleArgument
} from "./types";

/**
 * Class that manages and executes a sequence of rules.
 *
 * @template T - The type of the data object being processed.
 * @template C - The type of the context object used by the rules.
 */
export class SequenceProcessor<T, C> {
	/**
	 * Array of rules to be executed.
	 */
	private rules: SequenceRule<T, C>[];

	/**
	 * Initializes a new instance of the SequenceProcessor.
	 *
	 * @param {SequenceRule<T, C>[] | ImportModules<T, C>} rules - An array of sequence rules or a module map.
	 */
	constructor(rules: SequenceRule<T, C>[] | ImportModules<T, C>) {
		this.rules = loadRules(rules);
	}

	/**
	 * Resolves the clone function from options.
	 * Defaults to the native `structuredClone` method.
	 *
	 * @param   {SequenceProcessorOptions<T>} options - Execution options.
	 * @returns {(data: T) => T}                        The resolved cloning function.
	 */
	private getCloneFn(options: SequenceProcessorOptions<T>): (data: T) => T {
		return options.cloneFn ?? structuredClone;
	}

	/**
	 * Executes the sequence of rules on the provided data.
	 *
	 * @param   {T}                                      data    - The data to be processed.
	 * @param   {C}                                      context - The context object to be passed to rules.
	 * @param   {SequenceProcessorOptions<T>}            options - Configuration options for the execution.
	 * @returns {Promise<SequenceProcessorResult<T, C>>}           The result of the processing sequence.
	 */
	public async process(
		data   : T,
		context: C,
		options: SequenceProcessorOptions<T> = {}
	): Promise<SequenceProcessorResult<T, C>> {
		const finalOptions: SequenceProcessorOptions<T> = {
			onError              : "abort",
			captureErrorSnapshots: true,
			immutableInput       : true,
			...options
		};
		const clone = this.getCloneFn(finalOptions);

		// 1. Backup the "original" input data for a full rollback in case of failure.
		// If immutableInput is false, keep the input data as a direct reference (memory saving).
		const originalData = finalOptions.immutableInput !== false ? clone(data) : data;
		const result       = await this.runRules(originalData, context, finalOptions, clone);

		return result;
	}

	/**
	 * Orchestrates the execution of all rules.
	 *
	 * @param   {T}                                      originalData - The initial state of the data.
	 * @param   {C}                                      context      - The context object.
	 * @param   {SequenceProcessorOptions<T>}            options      - Execution options.
	 * @param   {(data: T) => T}                         clone        - The resolved cloning function.
	 * @returns {Promise<SequenceProcessorResult<T, C>>}                The processing result.
	 */
	private async runRules(
		originalData: T,
		context     : C,
		options     : SequenceProcessorOptions<T>,
		clone       : (data: T) => T
	): Promise<SequenceProcessorResult<T, C>> {
		const state: SequenceProcessorResult<T, C> = {
			// 2. Keep originalData immutable and create a "working copy" for actual processing.
			data        : clone(originalData),
			status      : "success",
			isApplied   : false,
			appliedRules: [],
			errors      : []
		};

		for (const rule of this.rules) {
			const shouldAbort = await this.executeRuleStep(rule, state, context, options, originalData, clone);

			if (shouldAbort) {
				break;
			}
		}

		return state;
	}

	/**
	 * Executes a single rule step.
	 *
	 * @param   {SequenceRule<T, C>}            rule         - The rule to execute.
	 * @param   {SequenceProcessorResult<T, C>} state        - The current execution state.
	 * @param   {C}                             context      - The context object.
	 * @param   {SequenceProcessorOptions<T>}   options      - Execution options.
	 * @param   {T}                             originalData - The initial data for rollback.
	 * @param   {(data: T) => T}                clone        - The resolved cloning function.
	 * @returns {Promise<boolean>}                             True if the sequence should be aborted.
	 */
	private async executeRuleStep(
		rule        : SequenceRule<T,   C>,
		state       : SequenceProcessorResult<T, C>,
		context     : C,
		options     : SequenceProcessorOptions<T>,
		originalData: T,
		clone       : (data: T) => T
	): Promise<boolean> {
		if (!this.shouldExecute(rule)) {
			return false;  // Skip due to rule disabled
		}

		const dataBeforeRule = clone(state.data);

		const arg: SequenceRuleArgument<T, C> = {
			data: state.data,
			context,
			defaultValues: context
		};

		return this.applyRule(rule, state, arg, dataBeforeRule, options, originalData, clone);
	}

	/**
	 * Invokes the rule's process logic and handles the outcome.
	 *
	 * @param   {SequenceRule<T, C>}            rule           - The rule to apply.
	 * @param   {SequenceProcessorResult<T, C>} state          - The current execution state.
	 * @param   {SequenceRuleArgument<T, C>}    arg            - The argument for the rule's process functions.
	 * @param   {T}                             dataBeforeRule - The data state before applying the rule.
	 * @param   {SequenceProcessorOptions<T>}   options        - Execution options.
	 * @param   {T}                             originalData   - The initial data for rollback.
	 * @param   {(data: T) => T}                clone          - The resolved cloning function.
	 * @returns {Promise<boolean>}                               True if the sequence should be aborted.
	 */
	private async applyRule(
		rule          : SequenceRule<T, C>,
		state         : SequenceProcessorResult<T, C>,
		arg           : SequenceRuleArgument<T, C>,
		dataBeforeRule: T,
		options       : SequenceProcessorOptions<T>,
		originalData  : T,
		clone         : (data: T) => T
	): Promise<boolean> {
		try {
			// Isolate condition evaluation: clone data so that mutations in condition
			// cannot leak into the execute phase or pollute the processing state.
			const conditionArg: SequenceRuleArgument<T, C> = { ...arg, data: clone(arg.data) };

			if (typeof rule.process.condition === "function" && !(await rule.process.condition(conditionArg))) {
				state.data = dataBeforeRule;  // Safety net: restore in case of unexpected reference leaks

				return false;  // Skip due to condition check
			}

			// Execute 'execute'. Condition's side effects are discarded; execute receives clean state.
			state.data      = await rule.process.execute(arg);
			state.isApplied = true;

			state.appliedRules.push(rule.meta);

			return false;  // Rule applied successfully, proceed to the next rule
		} catch (error) {
			const { errorEntry, shouldAbort, nextStatus } = this.handleRuleFailure(rule, error, dataBeforeRule, options);

			state.errors.push(errorEntry);
			state.status = nextStatus;

			if (shouldAbort) {
				state.data         = originalData;  // Full rollback (restore to input state or initial clone)
				state.isApplied    = false;         // Reset state
				state.appliedRules = [];            // Reset state

				return true;  // Abort the loop
			}

			state.data = dataBeforeRule;  // Partial rollback
			console.error(`Rule '${rule.meta.name}' failed, continuing...`, error);

			return false;  // Failure was non-critical, continue with the restored state
		}
	}

	/**
	 * Determines if a rule should be executed based on the rule's specs.
	 *
	 * @param   {SequenceRule<T, C>} rule - The rule to check.
	 * @returns {boolean}                   True if the rule is enabled.
	 */
	private shouldExecute(rule: SequenceRule<T, C>): boolean {
		return rule.spec?.enabled !== false;
	}

	/**
	 * Handles a rule execution failure based on the onError policy.
	 *
	 * @param   {SequenceRule<T, C>}          rule            - The failed rule.
	 * @param   {unknown}                     error           - The thrown error.
	 * @param   {T}                           dataBeforeError - The state of data before failure.
	 * @param   {SequenceProcessorOptions<T>} options         - Execution options.
	 * @returns {object}                                        An object containing the error report and control flags.
	 */
	private handleRuleFailure(
		rule           : SequenceRule<T, C>,
		error          : unknown,
		dataBeforeError: T,
		options        : SequenceProcessorOptions<T>
	): {
		errorEntry : SequenceProcessorError<T, C>;
		shouldAbort: boolean;
		nextStatus : SequenceProcessorStatus;
	} {
		const errorEntry: SequenceProcessorError<T, C> = {
			rule,
			error: error instanceof Error ? error : new Error(String(error))
		};

		if (options.captureErrorSnapshots !== false) {
			errorEntry.dataBeforeError = dataBeforeError;
		}

		const shouldAbort                         = (options.onError ?? "abort") === "abort";
		const nextStatus: SequenceProcessorStatus = shouldAbort ? "failed" : "partial_success";

		return {
			errorEntry,
			shouldAbort,
			nextStatus
		};
	}
}
