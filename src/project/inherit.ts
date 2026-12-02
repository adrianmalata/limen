import { readFileSync, unlinkSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { testKnob } from "../config.ts";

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

export function removeHookCopies(root: string): readonly string[] {
	const removed: string[] = [];
	for (const path of HOOK_COPIES) {
		try {
			unlinkSync(join(root, path));
			removed.push(path);
		} catch {
			// Absent is the desired state.
		}
	}
	return removed;
}

export function readOptional(path: string): string | undefined {
	try {
		return readFileSync(path, "utf8");
	} catch {
		return undefined;
	}
}
