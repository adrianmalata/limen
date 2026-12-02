// The one check of the code of a thrown object (T-25 (1)): a scan in test/structure.test.ts bans every other check of
// an error's code by hand in src/, hook/, bin/ and seat/, beyond the listed lines that R-082 moves onto this one. The
// rule of a missing path lives here with it (`missingPath`). It lives in a module that imports nothing, because the platform adapter (src/platform/) cannot import src/outcome.ts,
// the error module: its imports lead back to the adapter through src/lock.ts before the adapter has its value.

/**
 * Whether `error` is an object whose `code` is `code`: a system error, such as `ENOENT` for a missing file, or a tool's
 * coded error, such as Herdr's `tab_not_found`. A value that is no object has no code. A check of two codes is two
 * calls.
 */
export function hasCode(error: unknown, code: string): boolean {
	return typeof error === "object" && error !== null && "code" in error && error.code === code;
}

/**
 * The code of `error` when it is an object whose `code` is a text, such as a system error's `EISDIR`, for a record that
 * names why a read failed; undefined otherwise.
 */
export function codeOf(error: unknown): string | undefined {
	return typeof error === "object" && error !== null && "code" in error && typeof error.code === "string"
		? error.code
		: undefined;
}

/**
 * Whether `error` says a path is not there: no such file or folder (`ENOENT`), or a file where a folder of the path
 * should be (`ENOTDIR`). The one rule of a missing path (T-25 (2)): the seat's registries, the root-owned check and the
 * read of an installed package's version take it, so an expected absence is one explicit condition (T-01).
 */
export function missingPath(error: unknown): boolean {
	return hasCode(error, "ENOENT") || hasCode(error, "ENOTDIR");
}
