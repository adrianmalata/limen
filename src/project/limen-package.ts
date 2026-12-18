// The Limen package that Limen reads its files from, the copies of its hooks that an older Limen left in a project, and
// the read of a file that may be absent.
import { readFileSync, unlinkSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { testKnob } from "../config.ts";
import { missingPath } from "../system-error.ts";

/**
 * The Limen package whose files Limen reads and names: the one this module runs from, root's install on the seat, so no
 * variable of the agents' account chooses it (A-025, R-130). A test that needs another package names it with a knob,
 * read only in test mode (T-03).
 */
export function packageRoot(): string {
	return testKnob("LIMEN_PACKAGE_ROOT")?.trim() || fileURLToPath(new URL("../..", import.meta.url));
}

const HOOK_COPIES = [
	".pi/extensions/limen-wake.ts",
	".pi/extensions/limen-communication.ts",
	".pi/extensions/limen-steering.ts",
	".omp/extensions/limen-wake.ts",
	".omp/extensions/limen-communication.ts",
	".omp/extensions/limen-steering.ts",
] as const;

/**
 * Removes each copy of an older Limen's hooks from the project at `root`, where Pi would load it, and gives the paths it
 * removed. An absent copy is the state it wants; a copy it cannot remove ends it with that failure (T-01), since the copy
 * would stay where Pi loads it.
 */
export function removeHookCopies(root: string): readonly string[] {
	const removed: string[] = [];
	for (const path of HOOK_COPIES) {
		try {
			unlinkSync(join(root, path));
			removed.push(path);
		} catch (error) {
			if (!missingPath(error)) {
				throw error;
			}
		}
	}
	return removed;
}

/** The text of the file at `path`, or undefined when nothing is there; any other failure of the read goes on (T-01). */
export function readOptional(path: string): string | undefined {
	try {
		return readFileSync(path, "utf8");
	} catch (error) {
		if (missingPath(error)) {
			return undefined;
		}
		throw error;
	}
}
