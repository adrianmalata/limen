// The one check of a root-owned path (A-025, R-128 Decision 1): a path is root's alone when it and every folder above
// it up to a top are owned by root and writable by neither group nor others, so that no other account can change what
// it holds or swap it for another file. A link is resolved first, so the parts checked are those of the file a reader
// opens. The selected extensions of a job (src/runtime/worker-extensions.ts) walk up to `/`; the job agent folder
// (src/platform/job-agent-folder.ts) walks from its settings file up to the folder itself, since the folders above it
// are R-049's install tree, which will use this check too. No fixture can pass a walk up to `/`, which is uid 0's,
// while tests run as an ordinary user, so the tests give the uid that stands for root's and the folder where a walk to
// `/` stops through two test knobs, read only in test mode (T-03, R-128 Decision 4).
import { realpathSync, type Stats, statSync } from "node:fs";
import { dirname } from "node:path";
import { testKnob } from "../config.ts";

/** Root's uid. */
const ROOT_UID = 0;
/** The top of a walk that must reach the file system's root. */
const SYSTEM_TOP = "/";
/** The file-mode bits that let a group or others write: in a folder they let them replace what it holds. */
const SHARED_WRITE = 0o022;

/** The uid accepted as root's: 0, or in test mode the test knob LIMEN_ROOT_UID's. */
function rootUid(): number {
	const knob = testKnob("LIMEN_ROOT_UID");
	return knob === undefined ? ROOT_UID : Number(knob);
}

/** The top of a walk that must reach `/`: `/`, or in test mode the test knob LIMEN_ROOT_TOP's folder. */
export function rootOwnedTop(): string {
	return testKnob("LIMEN_ROOT_TOP") ?? SYSTEM_TOP;
}

/**
 * Why the part whose stats are `stats` lets someone other than the root uid `root` change it, as the end of a sentence
 * that names the part; undefined when only root can.
 */
function writerProblem(stats: Stats, root: number): string | undefined {
	if (stats.uid !== root) {
		return `is owned by uid ${stats.uid}, not by ${root === ROOT_UID ? "root" : `uid ${root}`}`;
	}
	if ((stats.mode & SHARED_WRITE) !== 0) {
		return `is writable by its group or by others (mode ${(stats.mode & 0o777).toString(8)})`;
	}
	return undefined;
}

/**
 * Why `path` is not root's alone: the first part, from its real path up to the real path of `top`, or up to `/` when
 * `top` is not above it, that root does not own or that its group or others can write, named with the reason;
 * undefined when every part is root's alone. A part that cannot be read propagates its error (T-01): every caller has
 * read the path already, and `top` is a folder above it, `/` or a test's folder, so a missing one is no state of the
 * seat.
 */
export function rootOwnedProblem(path: string, top: string): string | undefined {
	const root = rootUid();
	const end = realpathSync(top);
	for (let part = realpathSync(path); ; part = dirname(part)) {
		const problem = writerProblem(statSync(part), root);
		if (problem !== undefined) {
			return `${part} ${problem}`;
		}
		if (part === end || part === dirname(part)) {
			return undefined;
		}
	}
}
