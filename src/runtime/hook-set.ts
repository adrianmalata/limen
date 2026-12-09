// The one function that names a session's hooks (R-044, A-082): the job wrapper passes a job's set to Pi, and the
// coordinator's start tool, the one way a coordinator starts, passes every hook a coordinator can hold by its absolute
// path in the start tool's own install (`coordinatorHooks`, src/runtime/coordinator-session.ts; D-178 (2), R-130); and
// the one function that names the file Pi gets for a hook, its entry in `hook/entry/` (R-194). Each hook that a
// session may not need gates itself: it asks for its set in its factory and registers nothing outside it, so the start
// tool's list stays the same whatever the module switches say (R-044 Decision 7). A coordinator gets the group hook,
// with its lead file and its one-second timer, only with the group module on (G1.10); steering acts only in a job; the
// owner's Polish status line and the handoff load only in a coordinator (A-047, R-052). Which hooks load in a session
// is fixed when its factories run: at its start, at `/reload` and at `/new` (E-11).
import { fileURLToPath } from "node:url";
import { transport } from "../config.ts";
import { moduleOn } from "../project/modules.ts";

/** A hook of the package, by its file `hook/<name>.ts`. */
export type Hook =
	| "wake"
	| "communication"
	| "statusline"
	| "handoff"
	| "steering"
	| "group-peer"
	| "finish"
	| "rate-limit";
/**
 * A session as its hooks depend on it: the owner-facing coordinator's, with the group module on or off in its project,
 * or a job's, a group's member or not.
 */
export type HookSession =
	| { readonly session: "coordinator"; readonly group: boolean }
	| { readonly session: "job"; readonly member: boolean };

/** The hooks of `session`, in the order Pi loads them. */
export function hookSet(session: HookSession): readonly Hook[] {
	if (session.session === "coordinator") {
		return ["wake", "communication", "statusline", "handoff", ...(session.group ? (["group-peer"] as const) : [])];
	}
	return ["finish", "steering", "communication", "rate-limit", ...(session.member ? (["group-peer"] as const) : [])];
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
 * `context.cwd` in a handler). It asks git nothing, so a hook's factory starts no process, and a coordinator's hooks
 * and its message read the same switches (R-044 Decision 19 F3).
 */
export function sessionRoot(cwd: string): string {
	return transport("LIMEN_CONTEXT_ROOT") || cwd;
}

/**
 * The hooks of the session this process runs, for a hook's factory, which gets no context: a job's (`LIMEN_JOB`), a
 * member when its environment names its group (`LIMEN_GROUP_ID`), else the coordinator's, with the group switch of its
 * `sessionRoot`'s published copy (R-044 Decision 18 (3), Decision 19 F3); with no copy the factory throws
 * NO_PUBLISHED_COPY, which Pi reports as an extension error (R-137).
 */
export function ownHooks(cwd: string): readonly Hook[] {
	if (transport("LIMEN_JOB") === "1") {
		return hookSet({ session: "job", member: Boolean(transport("LIMEN_GROUP_ID")) });
	}
	return hookSet({ session: "coordinator", group: moduleOn(sessionRoot(cwd), "group") });
}
