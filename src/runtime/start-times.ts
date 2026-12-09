// The times of a session's start, which the communication hook appends to the session as one custom entry at Pi's
// start, so that seat step 5.10 names each step of a coordinator's and a job's start instead of one total (A-107): the
// process's start, then the start of each Limen hook's factory, in the order Pi called them; the entry's own time is
// the session's start as that hook saw it. The marks live on Node's performance timeline, which is one per process, so
// they hold whether or not the hooks share this module, as they do since each loads through its entry by Node's own
// require (R-194); they leave no trace outside the process and the entry (T-38).
import { performance } from "node:perf_hooks";

/** The custom type of the entry: Pi keeps a custom entry out of the model's context (E-11). */
export const START_TIMES_TYPE = "limen-start-times";
/** What starts the name of a hook's mark, by which `startTimes` tells it from a mark that Pi or a library makes. */
const MARK_PREFIX = "limen-hook-start:";

/** When a hook's factory began, in whole milliseconds since the epoch. */
export type HookStart = { readonly hook: string; readonly at: number };
/** When the process began and when each hook's factory began, in the order of their marks, in epoch milliseconds. */
export type StartTimes = { readonly process: number; readonly hooks: readonly HookStart[] };

/** Marks now as the start of the factory of `hook`, the hook's name in src/runtime/hook-set.ts. */
export function markHookStart(hook: string): void {
	performance.mark(`${MARK_PREFIX}${hook}`);
}

/**
 * The process's start, Node's `performance.timeOrigin`, and each hook's start from its mark, in the order the marks
 * were made, each on the epoch clock and rounded to whole milliseconds, as a session entry's time is written.
 */
export function startTimes(): StartTimes {
	const origin = performance.timeOrigin;
	const hooks = performance
		.getEntriesByType("mark")
		.filter((mark) => mark.name.startsWith(MARK_PREFIX))
		.map((mark) => ({ hook: mark.name.slice(MARK_PREFIX.length), at: Math.round(origin + mark.startTime) }));
	return { process: Math.round(origin), hooks };
}
