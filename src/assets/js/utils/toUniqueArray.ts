/**
 * Removes duplicate elements from an array.
 *
 * @file
 * @lastModified 2026-09-08
 */

/**
 * Removes duplicate elements from an array.
 *
 * Accepts arrays containing values of any (possibly mixed) type. Element type
 * safety is intentionally not enforced — this function guarantees only that
 * `list` is an Array and that duplicates are removed via SameValueZero
 * comparison. Callers relying on a specific element type must validate
 * elements themselves before or after calling this function.
 *
 * @template T                   - The type of elements in the input array
 * @param    {readonly T[]} list - The input array from which duplicates are removed
 * @returns  {T[]}                 A new array with duplicates removed
 * @throws   {TypeError}           Thrown if the argument is not an array
 */
export function toUniqueArray<T>(list: readonly T[]): T[] {
	if (!Array.isArray(list)) {
		console.debug("DEBUG(util): Invalid: expected an array as argument", { list });

		throw new TypeError(`Invalid: expected an array as argument, but received ${typeof list}`);
	}

	return Array.from(new Set(list));
}
