// The one module of Git's names as Limen checks them (T-25 (1), R-227 Decision 1): the forms of an object id, the name
// of a project's folder, and `main`'s ref. A scan of test/structure.test.ts finds a copy of each outside this module.
// Each caller takes what it took before the fold (R-227 Change 2, R-055 Open point 6):
// - `OBJECT_ID`, 40 or 64 hex digits: the seat's `main` watcher (seat/main-watch.ts) and the read-only check
//   (src/job/read-only.ts), which read the ids git prints for a project's repository or its remote, whose hash the
//   project chose, not Limen.
// - `SHA1_ID`, 40 hex digits: the job record and the files Limen writes with a commit beside it (the published copy,
//   the check records, the project wake's keys, the research requests), the owner channel, whose tips meet the
//   record's `landed` markers, the deployment, the coverage rule's trailers, `resolveCommit`, and the GitHub poller and
//   review match, which read commits of GitHub's API, and Picture's revision of a project, in either case, lower-cased
//   first. None took a 64-digit id before the fold (R-055 F6 narrowed the owner channel's to 40), so taking one is a
//   change of its own, with its test.
// - `SHORT_ID`, 7 to 40 hex digits: the sha of a reviewer's first line, which the record keeps, and a research source's
//   revision, which a model or a person writes, so git's shortest abbreviation is enough.
// The module holds no I/O, so seat/ tools import it as freely as src/.

/** The text of a SHA-1 object id, for a pattern that holds one: 40 lower-case hex digits, as git prints it. */
export const SHA1_ID_TEXT = "[0-9a-f]{40}";
/** The text of a SHA-256 object id: 64 lower-case hex digits. */
const SHA256_ID_TEXT = "[0-9a-f]{64}";
/** The text of a short id, for a pattern that holds one: git's shortest abbreviation, 7 hex digits, up to a SHA-1 id. */
export const SHORT_ID_TEXT = "[0-9a-f]{7,40}";

/** A whole SHA-1 object id; upper case, a SHA-256 id and a short id are none. */
export const SHA1_ID = new RegExp(`^${SHA1_ID_TEXT}$`);
/** A whole object id of either hash, SHA-1 or SHA-256; upper case and a short id are none. */
export const OBJECT_ID = new RegExp(`^(?:${SHA1_ID_TEXT}|${SHA256_ID_TEXT})$`);
/** An id of 7 to 40 lower-case hex digits, short or a whole SHA-1 id; a SHA-256 id is none. */
export const SHORT_ID = new RegExp(`^${SHORT_ID_TEXT}$`);

/**
 * A project's name, the base name of its folder: a letter or a digit, then up to 63 letters, digits, `.`, `_` or `-`,
 * so it names one folder and starts no option. The published copy keeps it in its state, the owner channel names a
 * project's entries by it, and the `main` watcher its entry files and its copy.
 */
export const PROJECT_NAME = /^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$/;

/** The full name of `main`'s ref, which git names in a symbolic ref, a remote's listing and a hook's input. */
export const MAIN_REF = "refs/heads/main";
