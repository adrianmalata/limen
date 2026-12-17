// The one check of the code of a thrown object (T-25 (1)): a scan in test/structure.test.ts bans every other check of
// an error's code by hand in src/, hook/, bin/ and seat/, beyond the listed lines that R-082 moves onto this one. The
// rule of a missing path lives here with it (`missingPath`), and so does the one read that gives a missing path as none
// (`unlessMissing`), which a scan holds the only function of its kind (R-228 review round 1, note 5), and the rule that
// tells a system's failure from Node's coded defect (`isSystemError`). It lives in a module that imports nothing,
// because the platform adapter (src/platform/) cannot import src/outcome.ts, the error module: its imports lead back to
// the adapter through src/lock.ts before the adapter has its value.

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
 * Whether `error` is a failure of the system the code runs on, not a defect of the code: one that names the system
 * call it came from (`syscall`), such as `EACCES` of a read, or one whose code is no Node `ERR_` code, such as a
 * tool's coded error. Node's own coded errors (`ERR_INVALID_ARG_TYPE`) say the code called Node wrongly (T-02).
 */
export function isSystemError(error: unknown): boolean {
	const code = codeOf(error);
	const call = typeof error === "object" && error !== null && "syscall" in error;
	return call || (code !== undefined && !code.startsWith("ERR_"));
}

/**
 * Whether `error` says a path is not there: no such file or folder (`ENOENT`), or a file where a folder of the path
 * should be (`ENOTDIR`). The one rule of a missing path (T-25 (2)): the seat's registries, the root-owned check and the
 * read of an installed package's version take it, so an expected absence is one explicit condition (T-01).
 */
export function missingPath(error: unknown): boolean {
	return hasCode(error, "ENOENT") || hasCode(error, "ENOTDIR");
}

/**
 * What `read` gives, or undefined when the path it reads is not there (`missingPath`), the one expected absence of a
 * read (T-01); any other failure goes on, thrown by a synchronous read and rejected by an asynchronous one. The one
 * function of its kind (T-25 (1)): the root-owned walk, root's GitHub setup, the migration, the GitHub doctor and the
 * foreign-work rule each had one of their own.
 */
export function unlessMissing<T>(read: () => Promise<T>): Promise<T | undefined>;
export function unlessMissing<T>(read: () => T): T | undefined;
export function unlessMissing<T>(read: () => T | Promise<T>): T | undefined | Promise<T | undefined> {
	try {
		const value = read();
		return value instanceof Promise
			? value.catch((error: unknown) => {
					if (missingPath(error)) {
						return undefined;
					}
					throw error;
				})
			: value;
	} catch (error) {
		if (missingPath(error)) {
			return undefined;
		}
		throw error;
	}
}
