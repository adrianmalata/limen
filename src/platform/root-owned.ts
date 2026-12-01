// The one check of a root-owned path (A-025, R-128 Decision 1): a path is root's alone when it and every folder above
// it up to a top are owned by root and writable by neither group nor others, so that no other account can change what
// it holds or swap it for another file. A link is resolved first, so the parts checked are those of the file a reader
// opens. A folder whose contents a reader loads is root's alone with what it holds when, besides, every entry below it
// is owned by root and writable by neither group nor others, a link below it checked at its target as the folder
// itself is, since root copies such a folder by hand and a copy that keeps owners leaves files that another account
// can rewrite in place (A-025). A part that is missing, also one removed between a caller's read and the walk, is an
// answer of its own, apart from a part another account can change, since on the seat it is a real state (a removed
// extension, an install not made yet or one half swapped), which each caller refuses in its own words, never exit 5
// (T-01). The selected extensions of a job (src/runtime/worker-extensions.ts), the job agent folder and the engine's
// install (src/platform/job-agent-folder.ts, src/runtime/engine.ts) walk up to `/`, and so do root's seat tools that
// install the engine and deploy the release (seat/engine-setup.ts, seat/deploy.ts). No fixture can pass a walk up to
// `/`, which is uid 0's, while tests run as an ordinary user, so the tests give the uid that stands for root's and the
// folder where a walk to `/` stops through two test knobs, read only in test mode (T-03, R-128 Decision 4).
import { lstatSync, readdirSync, realpathSync, type Stats, statSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { testKnob } from "../config.ts";
import { missingPath } from "../system-error.ts";

/** Root's uid. */
const ROOT_UID = 0;
/** The top of a walk that must reach the file system's root. */
const SYSTEM_TOP = "/";
/** The file-mode bits that let a group or others write: in a folder they let them replace what it holds. */
const SHARED_WRITE = 0o022;

/**
 * Why a path is not root's alone: `missing`, a part that is not there, or `writable`, a part that another account than
 * root owns or that its group or others can write. `part` is that part, and `text` names it with the reason, as the end
 * of a sentence: `/opt/limen-engine is missing`, `/opt/x is writable by its group or by others (mode 775)`.
 */
export type RootOwnedProblem = {
	readonly kind: "missing" | "writable";
	readonly part: string;
	readonly text: string;
};

/** The uid accepted as root's: 0, or in test mode the test knob LIMEN_ROOT_UID's. */
function rootUid(): number {
	const knob = testKnob("LIMEN_ROOT_UID");
	return knob === undefined ? ROOT_UID : Number(knob);
}

/** The top of a walk that must reach `/`: `/`, or in test mode the test knob LIMEN_ROOT_TOP's folder. */
export function rootOwnedTop(): string {
	return testKnob("LIMEN_ROOT_TOP") ?? SYSTEM_TOP;
}

/** `read`'s value for a path, or undefined when the path is not there; any other error propagates (T-01). */
function present<T>(read: () => T): T | undefined {
	try {
		return read();
	} catch (error) {
		if (missingPath(error)) {
			return undefined;
		}
		throw error;
	}
}

/** The answer for the missing part `part`. */
function missing(part: string): RootOwnedProblem {
	return { kind: "missing", part, text: `${part} is missing` };
}

/**
 * The first part of `path` that is not there, from the top of the file system down: the folder or file whose stat,
 * through every link, fails while the folder above it is there, a link that names nothing included.
 */
function firstMissing(path: string): string {
	const target = resolve(path);
	let found = target;
	for (let part = target; present(() => statSync(part)) === undefined; part = dirname(part)) {
		found = part;
		if (part === dirname(part)) {
			break;
		}
	}
	return found;
}

/**
 * The answer for the part whose stats are `stats` when someone other than the root uid `root` can change it; undefined
 * when only root can.
 */
function writer(part: string, stats: Stats, root: number): RootOwnedProblem | undefined {
	if (stats.uid !== root) {
		const owner = root === ROOT_UID ? "root" : `uid ${root}`;
		return { kind: "writable", part, text: `${part} is owned by uid ${stats.uid}, not by ${owner}` };
	}
	if ((stats.mode & SHARED_WRITE) !== 0) {
		const mode = (stats.mode & 0o777).toString(8);
		return { kind: "writable", part, text: `${part} is writable by its group or by others (mode ${mode})` };
	}
	return undefined;
}

/**
 * Why `path` is not root's alone: the first part, from its real path up to the real path of `top`, or up to `/` when
 * `top` is not above it, that is missing, that root does not own or that its group or others can write; undefined
 * when every part is root's alone. A path that is not there names its first missing part, and so does a part removed
 * while the walk reads it; any other read error propagates (T-01).
 */
export function rootOwnedProblem(path: string, top: string): RootOwnedProblem | undefined {
	const root = rootUid();
	const real = present(() => realpathSync(path));
	if (real === undefined) {
		return missing(firstMissing(path));
	}
	const end = present(() => realpathSync(top)) ?? SYSTEM_TOP;
	for (let part = real; ; part = dirname(part)) {
		const stats = present(() => statSync(part));
		if (stats === undefined) {
			return missing(part);
		}
		const problem = writer(part, stats, root);
		if (problem !== undefined) {
			return problem;
		}
		if (part === end || part === dirname(part)) {
			return undefined;
		}
	}
}

/**
 * Why the folder `folder` with what it holds is not root's alone: the answer of `rootOwnedProblem` for the folder,
 * else the first entry below it, in the order of a walk by name, that is missing by the time it is read, that root
 * does not own or that its group or others can write; a link below it is checked at its target as the folder itself
 * is, the target's folders above it and, for a folder, every entry below it, each real folder walked once, so a link
 * back up ends. Undefined when every part is root's alone (A-025).
 */
export function rootOwnedTreeProblem(folder: string, top: string): RootOwnedProblem | undefined {
	return treeProblem(folder, top, rootUid(), new Set());
}

/** `rootOwnedTreeProblem` for the path `path`, below which the real folders of `walked` are already walked. */
function treeProblem(path: string, top: string, root: number, walked: Set<string>): RootOwnedProblem | undefined {
	const above = rootOwnedProblem(path, top);
	if (above !== undefined) {
		return above;
	}
	const real = present(() => realpathSync(path));
	if (real === undefined) {
		return missing(path);
	}
	return present(() => statSync(real))?.isDirectory() === true ? entriesProblem(real, top, root, walked) : undefined;
}

/** The first entry below the real folder `folder` that is not root's alone, unless `walked` holds the folder. */
function entriesProblem(folder: string, top: string, root: number, walked: Set<string>): RootOwnedProblem | undefined {
	if (walked.has(folder)) {
		return undefined;
	}
	walked.add(folder);
	const names = present(() => readdirSync(folder));
	if (names === undefined) {
		return missing(folder);
	}
	for (const name of names.sort()) {
		const entry = join(folder, name);
		const stats = present(() => lstatSync(entry));
		if (stats === undefined) {
			return missing(entry);
		}
		const problem = stats.isSymbolicLink()
			? treeProblem(entry, top, root, walked)
			: (writer(entry, stats, root) ?? (stats.isDirectory() ? entriesProblem(entry, top, root, walked) : undefined));
		if (problem !== undefined) {
			return problem;
		}
	}
	return undefined;
}
