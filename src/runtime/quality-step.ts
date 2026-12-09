// The seat sweep's quality step (G1.13, A-071, R-079 Change 3): the trigger of a quality pass in code, not in a prompt.
// Once per sweep and project it reads the window of `main` since the newest findings file (src/project/quality-window.ts)
// and, while the quality module is on and the window holds at least `qualityLandings` landings, leaves the coordinator
// the project's wake `quality` (src/project/project-wake.ts), keyed by the window's first closing commit, so one window
// leaves one wake whatever lands after the limit (Decision 4); the hook computes its header at delivery, which names
// `limen spawn quality`. It moves nothing and runs beside every job, so it needs no lock and no quiet project; with the
// module off, below the limit or with no published copy, it does nothing. A failure throws, for the sweep to name with
// the project's other failures, and the next sweep tries again.
import { realpathSync } from "node:fs";
import type { CommandText } from "../outcome.ts";
import { leaveProjectWake } from "../project/project-wake.ts";
import { dueWindow, windowStart } from "../project/quality-window.ts";

/**
 * The quality step of the project at `root`: nothing while no pass is due (`dueWindow`); else the wake `quality` of the
 * window's first closing commit, with a line in `out` when this run left it, none when a wake of that window is there
 * already, delivered or not.
 */
export async function qualityStep(root: string, out: CommandText): Promise<void> {
	const real = realpathSync(root);
	const due = dueWindow(real);
	if (due === undefined || !(await leaveProjectWake(real, "quality", due.first.sha))) {
		return;
	}
	const count = `${due.landings.length} landings since ${windowStart(due)}`;
	out.line(`${count} in ${real}, the limit qualityLandings ${due.limit}; its coordinator gets the wake quality`);
}
