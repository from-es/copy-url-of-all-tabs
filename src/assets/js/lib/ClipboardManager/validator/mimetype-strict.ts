/**
 * Strict MIME type validator: RFC 6838 syntax plus a top-level type check.
 * See doc/MimeTypeValidator.md for the full specification.
 *
 * @file
 * @author       From E
 * @lastModified 2026-08-08
 */

import type { MimeTypeValidator } from "../types";

/**
 * `type/subtype` syntax check (RFC 6838 `restricted-name`). Syntax only —
 * does not confirm IANA registration. See doc/MimeTypeValidator.md.
 */
const MIME_TYPE_FORMAT_REGEX = /^[A-Za-z0-9][A-Za-z0-9!#$&^_.+-]{0,126}\/[A-Za-z0-9][A-Za-z0-9!#$&^_.+-]{0,126}$/;

/**
 * IANA-registered top-level media types. "example" is excluded — RFC 6838
 * reserves it for documentation/testing, not real data.
 *
 * @see {@link https://www.iana.org/assignments/media-types/media-types.xhtml|Media Types - IANA}
 */
const IANA_TOP_LEVEL_TYPES = new Set(
	[
		"application",
		"audio",
		"font",
		"haptics",
		"image",
		"message",
		"model",
		"multipart",
		"text",
		"video"
	]
);

/**
 * RFC 6838 syntax plus top-level type check. Does not confirm the subtype
 * itself is IANA-registered. See doc/MimeTypeValidator.md.
 *
 * @param   {string}  mimeType - The MIME type string to validate.
 * @returns {boolean}            `true` if the syntax is valid and the top-level type is registered.
 */
const strictMimeTypeValidator: MimeTypeValidator = (mimeType: string): boolean => {
	// mimeType is typed as string, but non-string values can reach this at runtime — reject explicitly.
	if (typeof mimeType !== "string") {
		return false;
	}

	// Syntax check (RFC 6838 `restricted-name`)
	if (!MIME_TYPE_FORMAT_REGEX.test(mimeType)) {
		return false;
	}

	// Top-level type check (IANA-registered)
	const topLevelType        = mimeType.slice(0, mimeType.indexOf("/")).toLowerCase();
	const isTopLevelTypeValid = IANA_TOP_LEVEL_TYPES.has(topLevelType);
	return isTopLevelTypeValid;
};



export {
	MIME_TYPE_FORMAT_REGEX,
	IANA_TOP_LEVEL_TYPES,
	strictMimeTypeValidator
};
