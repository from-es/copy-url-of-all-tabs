/**
 * Signature for a MIME type format validator. Any function satisfying this
 * type can be passed to `ClipboardManager.apply()` in place of the built-in
 * implementations. See doc/MimeTypeValidator.md for the required contract.
 *
 * @param   {string}  mimeType - The MIME type string to validate.
 * @returns {boolean}            `true` if `mimeType` is considered valid.
 */
type MimeTypeValidator = (mimeType: string) => boolean;

/**
 * Selects which MIME type format validator `ClipboardManager.apply()` adopts.
 * See doc/MimeTypeValidator.md for what each mode checks.
 *
 * - "strict"     : the built-in `strictMimeTypeValidator` (RFC 6838 syntax + IANA top-level type check).
 * - "format-only": the built-in `formatOnlyMimeTypeValidator` (`type/subtype` syntax only).
 * - "custom"     : the function supplied via `ApplyOptions["validator"]["validator"]`.
 */
type MimeTypeValidatorMode = "strict" | "format-only" | "custom";



export type {
	MimeTypeValidator,
	MimeTypeValidatorMode
};
