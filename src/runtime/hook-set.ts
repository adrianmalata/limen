// The one function that names a session's hooks (R-044, A-082): the job wrapper passes a job's set to Pi, the research
// runner a research run's (src/research/engine-run.ts, R-210), and the coordinator's start tool, the one way a
// coordinator starts, passes every hook a coordinator holds by its absolute path in the start tool's own install
// (`coordinatorHooks`, src/runtime/coordinator-session.ts; D-178 (2), R-130); and the one function that names the file
// Pi gets for a hook, its entry in `hook/entry/` (R-194). Each hook that a session may not need gates itself: it asks
// for its set in its factory and registers nothing outside it (R-044 Decision 7). A coordinator never gets the group
// hook: it leads a group as the project's registered coordinator and hears it once, by the project's wake of the wake
// hook (A-080, A-082, R-206 Change 4), so no module switch changes its set; a job gets the group hook only as a group's
// member; steering acts only in a job; the owner's Polish status line and the handoff load only in a coordinator
// (A-047, R-052). A group's member and a research run load `fixed-text`, since their tasks hold text of Limen's that no
// context message does, the member's packet and the run's role text, which a compaction summarises away and the hook
// sends again from the job folder's `fixed.md` (D-267 (3), (4), R-220); any other job's task holds none, so it does not
// load it. A research run, which works in a job-shaped folder of its own and in no project, loads besides only
// `steering`, for its deadline steer, and `rate-limit`, for the reset time of a limit (B9 (b)); each is in a job's set
// too, so its factory, which reads `LIMEN_JOB`, registers in a run, and `fixed-text` asks for no set, since its job
// folder's file is what it sends. It loads no `finish`, since the runner takes its report from its final message alone
// and never reads the handoff `finish` writes (A-114, D-262 (2)). Which hooks load in a session is fixed when its
// factories run: at its start, at `/reload` and at `/new` (E-11).
import { fileURLToPath } from "node:url";
import { transport } from "../config.ts";

/** A hook of the package, by its file `hook/<name>.ts`. */
export type Hook =
	| "wake"
	| "communication"
	| "statusline"
	| "handoff"
	| "steering"
	| "group-peer"
	| "finish"
	| "rate-limit"
	| "fixed-text";
/**
 * A session as its hooks depend on it: the owner-facing coordinator's, a job's, a group's member or not, or a research
 * run's.
 */
export type HookSession =
	| { readonly session: "coordinator" }
	| { readonly session: "job"; readonly member: boolean }
	| { readonly session: "research" };

/** The hooks of `session`, in the order Pi loads them. */
export function hookSet(session: HookSession): readonly Hook[] {
	if (session.session === "coordinator") {
		return ["wake", "communication", "statusline", "handoff"];
	}
	if (session.session === "research") {
		return ["steering", "rate-limit", "fixed-text"];
	}
	// A member's fixed text comes after its context message, so communication loads before fixed-text.
	const member = session.member ? (["group-peer", "fixed-text"] as const) : [];
	return ["finish", "steering", "communication", "rate-limit", ...member];
}

/**
 * The absolute path of the file Pi gets for `hook`: its entry in this package, `hook/entry/<name>-entry.ts`, which
 * loads the hook module by Node's own require, so that Pi's jiti, which keeps no module cache, transpiles only the
 * entry and the process loads Limen's code once for every hook (R-194, A-107). The suffix keeps every TypeScript
 * basename of the repository unique.
 */
export function hookEntry(hook: Hook): string {
	return fileURLToPath(new URL(`../../hook/entry/${hook}-entry.ts`, import.meta.url));
}

/**
 * The project root of a session, from which its hooks and its context message find the published copy whose files they
 * read, the module switches among them (`promptRoot`, R-133, R-137), and the `.limen/` they keep in the checkout: a
 * job's project (`LIMEN_CONTEXT_ROOT`), else the session's working directory, `cwd` (`process.cwd()` in a factory,
 * `context.cwd` in a handler). It asks git nothing, so a hook's factory starts no process (R-044 Decision 19 F3).
 */
export function sessionRoot(cwd: string): string {
	return transport("LIMEN_CONTEXT_ROOT") || cwd;
}

/**
 * The hooks of the session this process runs, for a hook's factory, which gets no context: a job's (`LIMEN_JOB`), a
 * member when its environment names its group (`LIMEN_GROUP_ID`), else the coordinator's (R-044 Decision 18 (3)), which
 * no module switch changes (R-206 Change 4), so a factory reads no file to know its set.
 */
export function ownHooks(): readonly Hook[] {
	if (transport("LIMEN_JOB") === "1") {
		return hookSet({ session: "job", member: Boolean(transport("LIMEN_GROUP_ID")) });
	}
	return hookSet({ session: "coordinator" });
}
