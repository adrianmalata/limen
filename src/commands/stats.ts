import { resolve } from "node:path";
import { projectSignals } from "../job/signals.ts";
import { projectStatistics } from "../job/statistics.ts";
import type { Success } from "../outcome.ts";
import type { Parsed } from "../parser.ts";

/**
 * `limen stats`: this project's jobs by route and role, its lands, its questions to the owner and its criteria runs,
 * or with `--signals` only the recurring patterns of its records, each from 3 events (R-138); with `--sessions <dir>`
 * the coordinator's sessions of that folder, from the caller's folder, then the failures by kind and what was not read
 * (D-073, D-098, R-076).
 */
export async function statsCommand(values: Parsed, cwd: string): Promise<Success> {
	const given = values.get("sessions");
	const sessions = given === undefined ? undefined : resolve(cwd, given);
	return {
		next: null,
		text: values.has("signals") ? await projectSignals(cwd, sessions) : await projectStatistics(cwd, sessions),
	};
}
