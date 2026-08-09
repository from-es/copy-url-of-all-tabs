/**
 * Generates a UUID v4 string.
 *
 * Uses crypto.randomUUID() when available, otherwise falls back to generateID.
 *
 * @file
 * @author       From E
 * @lastModified 2026-08-09
 */

// Import Module
import { generateID } from "@/assets/js/utils/generateID";



/**
 * Check whether the supplied value is a valid UUID v4 string.
 *
 * @param   {unknown} value - The string to validate.
 * @returns {boolean}         True if the value matches UUID v4 format, otherwise false.
 */
function isUUIDv4(value: unknown): boolean {
	const regex_UUIDv4 = /^[0-9a-f]{8}-[0-9a-f]{4}-[4][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

	if (typeof value !== "string") {
		return false;
	}

	return regex_UUIDv4.test(value);
}

/**
 * Generates a UUID v4 string.
 *
 * @returns {string} Randomly generated string in UUID v4 format.
 * @throws  {Error}  If generated fallback UUID does not conform to UUID v4 specification.
 */
export function generateUUIDv4(): string {
	try {
		/**
		 * Available only in secure contexts
		 *  - url:
		 *     - HTTPS, http://localhost, http://127.0.0.1, http://[::1]
		 *  - browser extension:
		 *     - Service Worker / Background
		 *     - Popup / Options Page
		 *     - Custom pages under 'chrome-extension://' or 'moz-extension://'
		 */
		return crypto.randomUUID();
	} catch {
		const character = {
			hexDigit: {
				number: {
					enable   : true,
					character: "0123456789"
				},
				alphabet: {
					uppercase: {
						enable: false
					},
					lowercase: {
						enable: true,
						character: "abcdef"
					}
				},
				symbol: {
					enable: false
				}
			},
			clockSeqTop: {
				number: {
					enable   : true,
					character: "89"
				},
				alphabet: {
					uppercase: {
						enable: false
					},
					lowercase: {
						enable   : true,
						character: "ab"
					}
				},
				symbol: {
					enable: false
				}
			}
		};

		/**
		 * UUID v4 format: xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx
		 *   - x: any random hex digit.
		 *   - y: one of 8, 9, a, b.
		 */
		const block = {
			timeLow         :                                        generateID(8, character.hexDigit),  // time_low
			timeMid         :                                        generateID(4, character.hexDigit),  // time_mid
			timeHiAndVersion: "4"                                  + generateID(3, character.hexDigit),  // time_hi_and_version
			clockSeq        : generateID(1, character.clockSeqTop) + generateID(3, character.hexDigit),  // clock_seq_hi_and_reserved ＋ clock_seq_low
			node            :                                        generateID(12, character.hexDigit)  // node (random value)
		};
		const uuid = `${ block.timeLow }-${ block.timeMid }-${ block.timeHiAndVersion }-${ block.clockSeq }-${ block.node }`;

		if (!isUUIDv4(uuid)) {
			throw new Error(`Failed to generate a valid UUID v4: ${ uuid }`);
		}

		return uuid;
	}
}
