/**
 * A factory function for creating a reactive, type-safe store using Svelte 5 runes.
 *
 * Supports property-level write protection and dynamic state merging.
 *
 * @file
 * @author       From E
 * @lastModified 2026-06-12
 *
 * @dependency lodash-es (https://www.npmjs.com/package/lodash-es)
 */

// Import Svelte
import { SvelteMap } from "svelte/reactivity";

// Import NPM Package
import { mergeWith, cloneDeep } from "lodash-es";



// eslint-disable-next-line @typescript-eslint/no-explicit-any
type StateObject = Record<string, any>;

/**
 * Recursively freezes an object or array to ensure absolute immutability.
 *
 * @template U
 * @param    {U} obj - The object or array to freeze.
 * @returns  {U}     - The frozen object or array.
 *
 * @see {@link https://github.com/lodash/lodash/issues/4295}
 */
function deepFreeze<U>(obj: U): U {
	if (obj === null || typeof obj !== "object") {
		return obj;
	}

	if (Object.isFrozen(obj)) {
		return obj;
	}

	const propNames = Reflect.ownKeys(obj);
	for (const name of propNames) {
		const value = (obj as Record<string | symbol, unknown>)[name];
		if (value && typeof value === "object") {
			deepFreeze(value);
		}
	}

	return Object.freeze(obj);
}

/**
 * Defines the structure for initializing or updating a state property within the store.
 */
type StateOption = {
	/**
	 * The name of the state property.
	 */
	name: string;
	/**
	 * Determines the mutability and reactivity of the state property.
	 * - `true` : The property is frozen and immutable after initialization; its initial value is retained.
	 * - `false`: The property is mutable and reactive, allowing subsequent changes to trigger updates.
	 */
	freeze: boolean;
	/**
	 * The value of the state property. This can be any object.
	 */
	value: StateObject;
};

/**
 * Defines the type for the function that updates the store's state.
 *
 * @param {StateOption[]} newStates - An array of {@link StateOption} objects used to update the store.
 */
type UpdateState = (newStates: StateOption[]) => void;

/**
 * Defines the interface for the store created by {@link createStore}.
 *
 * @template T - The type of the state object.
 */
type StateManagerStore<T extends StateObject> = {
	/**
	 * A reactive proxy object representing the current state of the store.
	 */
	shareStatus: T;
	/**
	 * Updates the store's state using an array of {@link StateOption} objects.
	 */
	updateState: UpdateState;
	/**
	 * Updates the store's state using multiple {@link StateOption} objects as arguments.
	 */
	setSharedState: (...args: StateOption[]) => void;
};

/**
 * A factory function to create a type-safe, reactive store using Svelte 5 runes.
 * The store supports dynamic properties and property-level write protection.
 *
 * @template T                               - The type of the state object.
 * @param    {StateOption[]} [initialStates] - An optional array of state options to initialize the store.
 * @returns  {StateManagerStore<T>}          - A reactive `shareStatus` proxy object and update functions.
 */
function createStore<T extends StateObject>(initialStates: StateOption[] = []): StateManagerStore<T> {
	// Internal reactive state managed by a single $state object.
	const internalState = $state<StateObject>({});
	const freezeMap     = new SvelteMap<string, boolean>();

	/**
	 * An internal function to initialize or merge new state options into the store.
	 *
	 * @param {StateOption[]} states - An array of state options.
	 */
	function upsertStates(states: StateOption[]): void {
		for (const option of states) {
			const { name, freeze, value } = option;

			// Deny updates to properties that are already frozen.
			if (freezeMap.get(name)) {
				console.warn("WARN(state): Invalid: attempted to update frozen property, operation denied", { name });
				continue;
			}

			// Set the freeze status for new properties.
			if (freeze && !freezeMap.has(name)) {
				freezeMap.set(name, true);
			}

			// Merge the new value with the existing state or set it if new.
			if (Object.prototype.hasOwnProperty.call(internalState, name)) {
				if (Array.isArray(internalState[name]) || Array.isArray(value)) {
					// Replace the entire value if it or the existing state is an array.
					internalState[name] = value;
				} else {
					// Use mergeWith to replace nested arrays instead of merging them by index.
					mergeWith(internalState[name], value, (objValue, srcValue) => {
						if (Array.isArray(objValue)) {
							return srcValue;
						}
					});
				}
			} else {
				internalState[name] = freeze ? deepFreeze(cloneDeep(value)) : value;

				// If freeze status is not set, default to the provided value (or false).
				if (freezeMap.get(name) === undefined) {
					freezeMap.set(name, freeze);
				}
			}
		}
	}

	// Initialize the store with the provided initial states.
	upsertStates(initialStates);

	/**
	 * A proxy to expose the state and control access.
	 * This is the `shareStatus` object.
	 */
	const shareStatusProxy = new Proxy<T>(internalState as T, {
		get(target, property, receiver) {
			return Reflect.get(target, property, receiver);
		},
		set(target, property, value) {
			const propName = String(property);

			// Deny assignments to properties marked as frozen.
			if (freezeMap.get(propName)) {
				console.warn("WARN(state): Invalid: attempted to write to frozen property, operation denied", { propName });
				return false;
			}

			// Allow assignment and trigger reactivity via the $state object.
			return Reflect.set(target, property, value);
		}
	});

	/**
	 * Updates the reactive store by merging the new state.
	 *
	 * @param {StateOption[]} newStates - An array of state options to update.
	 */
	function updateState(newStates: StateOption[]): void {
		upsertStates(newStates);
	}

	/**
	 * Updates the reactive store by merging the new state using rest parameters.
	 *
	 * @param {...StateOption[]} args - A rest parameter of state options to update.
	 */
	function setSharedState(...args: StateOption[]): void {
		updateState([ ...args ]);
	}

	return {
		shareStatus: shareStatusProxy,
		updateState,
		setSharedState,
	};
}



export {
	createStore
};
export type {
	StateOption,
	UpdateState,
	StateManagerStore
};
