// The one check of a root-owned path (A-025, R-128 Decision 1), the one walk of root ownership (T-25 (1), R-228): a
// path is root's alone when it and every folder above it up to a top are owned by root and writable by neither group
// nor others, so that no other account can change what it holds or swap it for another file. A link is resolved first,
// so the parts checked are those of the file a reader opens. A caller may give the owners a walk accepts, root's uid
// alone by default, as the GitHub poller and the doctor's lines of the poller's key and state accept root's and the
// poller's own account's, and may start the walk at the folders above the real path, when a rule of its own judges the
// file itself; root's seat tools give root's uid and the folder that stands for `/` as their inputs say (R-228
// Decision 1). A scan in test/structure.test.ts finds the mask of a shared write in no mode test outside this module
// but the listed single files'. A folder whose contents a reader loads is root's alone with what it holds when,
// besides, every entry below it is owned by root and writable by neither group nor others, a link below it checked at
// its target as the folder itself is, since root copies such a folder by hand and a copy that keeps owners leaves files
// that another account can rewrite in place (A-025). The one exception is a link the caller gives with its exact
// target, root's own link of an agent folder to its store of logins, which the agents' account owns, since Pi locks the
// store at every read (D-202); which links those are, the agent folder module alone says. A part that is missing, also
// one removed between a caller's read and the walk, is an answer of its own, apart from a part another account can
// change, since on the seat it is a real state (a removed extension, an install not made yet or one half swapped),
// which each caller refuses in its own words, never exit 5 (T-01). The selected extensions of a job
// (src/runtime/worker-extensions.ts), the job agent folder and the engine's install (src/platform/job-agent-folder.ts,
// src/runtime/engine.ts) walk up to `/`, and so do root's seat tools that install the engine and deploy the release
// (seat/engine-setup.ts, seat/deploy.ts), and so does the Node that runs Limen (src/runtime/engine.ts, D-201). No
// fixture can pass a walk up to `/`, which is uid 0's, while tests run as an ordinary user, so the tests give the uid
// that stands for root's and the folder where a walk to `/` stops through two test knobs, and the folder where the
// Node's walk stops through a third, since that Node lies outside every fixture; each is read only in test mode (T-03,
// R-128 Decision 4, R-142 Decision 1).
import { lstatSync, readdirSync, readlinkSync, realpathSync, type Stats, statSync } from "node:fs";
import { basename, dirname, join, resolve } from "node:path";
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
export function rootOwnedUid(): number {
	const knob = testKnob("LIMEN_ROOT_UID");
	return knob === undefined ? ROOT_UID : Number(knob);
}

/** The top of a walk that must reach `/`: `/`, or in test mode the test knob LIMEN_ROOT_TOP's folder. */
export function rootOwnedTop(): string {
	return testKnob("LIMEN_ROOT_TOP") ?? SYSTEM_TOP;
}

/** The top of the walk of the Node that runs Limen: `/`, or in test mode the test knob LIMEN_NODE_TOP's folder. */
export function rootOwnedNodeTop(): string {
	return testKnob("LIMEN_NODE_TOP") ?? SYSTEM_TOP;
}

/**
 * How a walk judges a path: `owners`, the uids whose parts it accepts, root's alone (`rootOwnedUid`) when not given;
 * and `start`, `path` when not given, the real path and every folder above it, or `above`, the folders above the real
 * path alone, for a caller whose own rule judges the file, such as the poller's of its key (R-228 Change 1).
 */
export type RootOwnedWalk = {
	readonly owners?: readonly number[];
	readonly start?: "path" | "above";
};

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
 * The answer for the part whose stats are `stats` when an account outside `owners` can change it; undefined when only
 * those accounts can. Each owner is named `root` for uid 0, else by its uid.
 */
function writer(part: string, stats: Stats, owners: readonly number[]): RootOwnedProblem | undefined {
	if (!owners.includes(stats.uid)) {
		const named = owners.map((owner) => (owner === ROOT_UID ? "root" : `uid ${owner}`)).join(" or ");
		return { kind: "writable", part, text: `${part} is owned by uid ${stats.uid}, not by ${named}` };
	}
	if ((stats.mode & SHARED_WRITE) !== 0) {
		const mode = (stats.mode & 0o777).toString(8);
		return { kind: "writable", part, text: `${part} is writable by its group or by others (mode ${mode})` };
	}
	return undefined;
}

/**
 * Why `path` is not root's alone: the first part, from its real path up to the real path of `top`, or up to `/` when
 * `top` is not above it, that is missing, that no account of the walk's owners owns or that its group or others can
 * write; undefined when every part is root's alone. A walk that starts `above` judges the parts above the real path
 * alone, none when that path is the top. A path that is not there names its first missing part, and so does a part
 * removed while the walk reads it; any other read error propagates (T-01).
 */
export function rootOwnedProblem(path: string, top: string, walk: RootOwnedWalk = {}): RootOwnedProblem | undefined {
	const owners = walk.owners ?? [rootOwnedUid()];
	const real = present(() => realpathSync(path));
	if (real === undefined) {
		return missing(firstMissing(path));
	}
	const end = present(() => realpathSync(top)) ?? SYSTEM_TOP;
	for (let part = real; ; part = dirname(part)) {
		const problem = part === real && walk.start === "above" ? undefined : partProblem(part, owners);
		if (problem !== undefined) {
			return problem;
		}
		if (part === end || part === dirname(part)) {
			return undefined;
		}
	}
}

/** Why the part `part` of a walk is not root's alone: missing, or another account than `owners` can change it. */
function partProblem(part: string, owners: readonly number[]): RootOwnedProblem | undefined {
	const stats = present(() => statSync(part));
	return stats === undefined ? missing(part) : writer(part, stats, owners);
}

/**
 * Links a tree's walk accepts as they are, each path to the one target its link must name: the link of each agent
 * folder to its store of logins, which the agents' account owns (`storeLinks`, src/platform/job-agent-folder.ts, D-202),
 * the one place that says which they are, so no caller of the walk has an exception of its own.
 */
export type AcceptedLinks = ReadonlyMap<string, string>;

/** No link accepted: every link below a folder is checked at its target. */
const NO_LINKS: AcceptedLinks = new Map();

/** The walk's state: the top, the uid of root's, the links it accepts by their real paths, the real folders walked. */
type Walk = {
	readonly top: string;
	readonly root: number;
	readonly accepted: AcceptedLinks;
	readonly walked: Set<string>;
};

/**
 * Why the folder `folder` with what it holds is not root's alone: the answer of `rootOwnedProblem` for the folder,
 * else the first entry below it, in the order of a walk by name, that is missing by the time it is read, that root
 * does not own or that its group or others can write; a link below it is checked at its target as the folder itself
 * is, the target's folders above it and, for a folder, every entry below it, each real folder walked once, so a link
 * back up ends. A link of `accepted` is not followed when root owns it and it names exactly the target given with it:
 * the file it names is another account's by design. Undefined when every part is root's alone (A-025).
 */
export function rootOwnedTreeProblem(
	folder: string,
	top: string,
	accepted: AcceptedLinks = NO_LINKS,
): RootOwnedProblem | undefined {
	const walk = { top, root: rootOwnedUid(), accepted: byRealPath(accepted), walked: new Set<string>() };
	return treeProblem(folder, walk);
}

/**
 * `accepted` with each link's folder by its real path, as the walk names the entries it reads; a link whose folder is
 * missing keeps its path, which no entry then has.
 */
function byRealPath(accepted: AcceptedLinks): AcceptedLinks {
	return new Map(
		[...accepted].map(([link, target]) => {
			const folder = present(() => realpathSync(dirname(link))) ?? dirname(link);
			return [join(folder, basename(link)), target];
		}),
	);
}

/** `rootOwnedTreeProblem` for the path `path`, below which the real folders of the walk's `walked` are walked. */
function treeProblem(path: string, walk: Walk): RootOwnedProblem | undefined {
	const above = rootOwnedProblem(path, walk.top);
	if (above !== undefined) {
		return above;
	}
	const real = present(() => realpathSync(path));
	if (real === undefined) {
		return missing(path);
	}
	return present(() => statSync(real))?.isDirectory() === true ? entriesProblem(real, walk) : undefined;
}

/** Whether the entry `entry`, whose own stats are `stats`, is a link the walk accepts as it is. */
function acceptedLink(entry: string, stats: Stats, walk: Walk): boolean {
	const target = walk.accepted.get(entry);
	return target !== undefined && stats.uid === walk.root && present(() => readlinkSync(entry)) === target;
}

/** The first entry below the real folder `folder` that is not root's alone, unless the walk has walked the folder. */
function entriesProblem(folder: string, walk: Walk): RootOwnedProblem | undefined {
	if (walk.walked.has(folder)) {
		return undefined;
	}
	walk.walked.add(folder);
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
		if (stats.isSymbolicLink() && acceptedLink(entry, stats, walk)) {
			continue;
		}
		const problem = stats.isSymbolicLink()
			? treeProblem(entry, walk)
			: (writer(entry, stats, [walk.root]) ?? (stats.isDirectory() ? entriesProblem(entry, walk) : undefined));
		if (problem !== undefined) {
			return problem;
		}
	}
	return undefined;
}
