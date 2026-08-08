/**
 * Loose MIME type validator: `type/subtype` syntax only.
 *
 * @file
 * @author       From E
 * @lastModified 2026-08-08
 */

import type { MimeTypeValidator } from "../types";

/**
 * `type/subtype` syntax check, looser than
 * {@link ./mimetype-strict!strictMimeTypeValidator}: only the first
 * character is restricted to alphanumeric (RFC 6838 `restricted-name-first`)
 * — `\w` alone would also accept a leading `_` (e.g. `_foo/_bar`), which
 * RFC 6838 does not allow. No top-level type check. See
 * doc/MimeTypeValidator.md.
 */
const LOOSE_MIME_TYPE_FORMAT_REGEX = /^[A-Za-z0-9][\w.+-]*\/[A-Za-z0-9][\w.+-]*$/;

/**
 * `type/subtype` syntax check only; does not confirm the top-level type is
 * IANA-registered. See doc/MimeTypeValidator.md.
 *
 * @param   {string}  mimeType - The MIME type string to validate.
 * @returns {boolean}            `true` if `mimeType` matches the `type/subtype` syntax.
 */
export const formatOnlyMimeTypeValidator: MimeTypeValidator = (mimeType: string): boolean => {
	// mimeType is typed as string, but non-string values can reach this at runtime — reject explicitly.
	if (typeof mimeType !== "string") {
		return false;
	}

	// Syntax check (RFC 6838 `restricted-name`, loosened per the comment above)
	const isLooseFormatValid = LOOSE_MIME_TYPE_FORMAT_REGEX.test(mimeType);
	return isLooseFormatValid;
};
