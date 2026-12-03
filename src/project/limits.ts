import { readFileSync } from "node:fs";
import { join } from "node:path";
import { type BadData, boolean, duration, eachField, numberIn, object, parseJson } from "../boundary.ts";
import { transport } from "../config.ts";
import { environmentError, LimenError } from "../outcome.ts";
import { hasCode } from "../system-error.ts";
// src/project/modules.ts reads the switches through this module, and this module takes the module names from it. So
// that either of the two can load first, neither uses the other's exports while it loads: here `MODULES` appears only
// inside a function, as src/boundary.ts and src/outcome.ts do; `promptRoot` too, since its module's imports lead back.
import { MODULES, type Module } from "./modules.ts";
import { promptRoot } from "./published-copy.ts";

// A project whose tools wait on shared work, such as a cargo build behind a Mac-wide queue, raises these limits in its
// limits file, an owner file. Limen reads the file of the project's published copy at each use, never the checkout,
// which every job can write, so no job raises its own limits or switches a module on (A-011 (a), T-03, z. 16): a
// published edit reaches a running job at its next read, and an edit made only in the checkout reaches none. The file
// is the only source: no environment variable overrides it (T-03, R-015). It also holds the module switches (G1.10,
// R-044), one boolean per module under `modules`.
export const PLANT_LIMITS = ".agents/limen/limits.json";
/**
 * Each limit and its validator: `prepare`, `toolStall` and `wakeGrace` in the `--timeout` form as milliseconds,
 * `toolCalls` a count, and `handoffPercent` the whole percent of the coordinator's context window at which its handoff
 * reminders begin. `wakeGrace` came with R-132 (A-033) and `handoffPercent` with R-052 (A-034), so a file of an older
 * form reads as it did and leaves each to its caller's default.
 */
const LIMITS = {
	prepare: duration,
	toolStall: duration,
	toolCalls: numberIn({ integer: true, min: 1 }),
	wakeGrace: duration,
	handoffPercent: numberIn({ integer: true, min: 1, max: 99 }),
};
type Duration = "prepare" | "toolStall" | "wakeGrace";
type Count = "toolCalls" | "handoffPercent";
type Limits = Partial<Record<keyof typeof LIMITS, number>>;
/** What the file sets: its limits, the modules it switches on, and the typed error of each entry Limen ignores. */
type PlantLimits = {
	readonly limits: Limits;
	readonly modules: ReadonlySet<Module>;
	readonly ignored: readonly BadData[];
};

/**
 * Milliseconds for one limit: the published copy's file of the project at `root`, else `fallback`. A job's wrapper
 * gives no root, so it reads its project's, which `LIMEN_CONTEXT_ROOT` names as the project root, from which
 * `promptRoot` finds the copy (R-137 Decision 4); without either, `fallback`.
 */
export function limitMs(limit: Duration, fallback: number, root = transport("LIMEN_CONTEXT_ROOT")): number {
	return (root ? plantLimits(root).limits[limit] : undefined) ?? fallback;
}

/**
 * A count for one limit, such as the tool-start cap of a job or the coordinator's handoff percent: the published
 * copy's file of the project at `root`, by default the job's project as for `limitMs`, else `fallback`.
 */
export function limitCount(limit: Count, fallback: number, root = transport("LIMEN_CONTEXT_ROOT")): number {
	return (root ? plantLimits(root).limits[limit] : undefined) ?? fallback;
}

/**
 * The limits and the module switches the limits file of the project at `root` sets in its published copy, and the
 * typed error of each entry Limen ignores (`limitsOf`); a file that cannot be read fails, and so does a project with no
 * copy (`limitsText`).
 */
export function plantLimits(root: string): PlantLimits {
	return limitsOf(limitsText(root));
}

/**
 * What a limits file whose text is `text` sets, and the typed error of each entry Limen ignores (T-27 (2)): an invalid
 * or unknown entry is ignored on its own, a switch of the `modules` object too (`modules.group`), and a text that is
 * not a JSON object as a whole. No file (`undefined`) sets nothing, and a module no valid switch sets true is off. It
 * reads no file: `plantLimits` gives it the copy's, and `limen migrate`'s report the checkout's, to compare the two
 * (src/project/owner-drift.ts).
 */
export function limitsOf(text: string | undefined): PlantLimits {
	if (text === undefined) {
		return { limits: {}, modules: new Set(), ignored: [] };
	}
	const fields = parseJson(PLANT_LIMITS, text, object());
	if (fields instanceof LimenError) {
		return { limits: {}, modules: new Set(), ignored: [fields] };
	}
	const { values, ignored } = eachField(PLANT_LIMITS, fields, { ...LIMITS, modules: object() });
	const { modules, ...limits } = values;
	if (modules === undefined) {
		return { limits, modules: new Set(), ignored };
	}
	const readers = Object.fromEntries(MODULES.map((name) => [name, boolean]));
	const switches = eachField(PLANT_LIMITS, modules, readers, "modules");
	const on = new Set(MODULES.filter((name) => switches.values[name] === true));
	return { limits, modules: on, ignored: [...ignored, ...switches.ignored] };
}

/**
 * The path of the limits file of the project at `root` in its published copy (`promptRoot`): the one file every
 * switch and limit comes from, and the one the refusals name (R-137 Change 3). With no copy it throws
 * NO_PUBLISHED_COPY (exit code 4), as a prompt's reader does, since no reader falls back to the checkout (D-181 (3)).
 */
export function limitsFile(root: string): string {
	return join(promptRoot(root), PLANT_LIMITS);
}

/**
 * The text of the limits file of the project at `root`, the one read of it (T-25 (1)): the copy's file (`limitsFile`);
 * undefined only when nothing is at its path (ENOENT) or a folder of the path is a file (ENOTDIR), the one expected
 * absence (T-01). Any other failure, such as a folder at the path or no right to read it, is the environment's,
 * LIMITS_UNREADABLE, named with the file and the way the owner changes it: a file Limen cannot read is no file that
 * switches every module off (R-044 Decision 19 F1).
 */
function limitsText(root: string): string | undefined {
	const file = limitsFile(root);
	try {
		return readFileSync(file, "utf8");
	} catch (error) {
		if (hasCode(error, "ENOENT") || hasCode(error, "ENOTDIR")) {
			return undefined;
		}
		const reason = error instanceof Error ? error.message : String(error);
		throw environmentError(
			"LIMITS_UNREADABLE",
			`${file} cannot be read: ${reason}; the owner changes it through the owner channel's land-owner`,
		);
	}
}
