// The table of the package's job roles (R-044, A-081 "the role definition"): each role a job's record names, with the
// module it belongs to, or none, and the tools, skills and read-only flag of its engine (R-045). A job of a module's
// role starts only while its module is on (G1.10): spawn and continue check it in their validate (src/job/spawning.ts,
// src/job/continuation.ts), the two functions every job start passes, with the workspace module for a job in a
// workspace repository (`requireJobModules`). The table is the one list of job roles, so a role outside it starts no
// job (`resolvePreamble`), and a project file cannot widen a role (T-03); neither does a role no engine runs, a group's
// land job, which Limen makes done at its creation (R-205), nor a role the research runner alone starts, a researcher's
// and a judge's (D-251 (13), R-215): spawn and continue refuse it in their validate (`runnerRoleRefusal`), and the
// runner, which starts it, calls `resolvePreamble` alone. A job's context message takes its audience from here too
// (`jobAudience`), so spawn, continue and the communication hook build the same parts (T-25 (2)).
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { type Refusal, refused, usageError } from "../outcome.ts";
import { type Module, requireModule } from "../project/modules.ts";
import type { ContextAudience } from "./context-message.ts";
import { engineRoute, runsBridgeIsolated } from "./engine.ts";

/**
 * What a session's engine is given (A-081, E-5, E-6): Pi's `--tools` allowlist, which also filters the tools a hook
 * registers, so the list of a role a job's engine runs names `finish`, and is never empty, since a session with no Pi
 * tool gets Claude Code's own back; the package-relative paths of the `SKILL.md` files it loads beside `--no-skills`;
 * and whether its job may leave its worktree and its own branch only as it found them (src/job/read-only.ts).
 */
export type SessionTools = {
	readonly tools: readonly string[];
	readonly skills: readonly string[];
	readonly readOnly: boolean;
};

/**
 * One job role: its name, the role a record names and its preamble `templates/<name>.md`, its module and its tools;
 * `engine` false for a role no engine runs, which has neither (R-205); `startedBy` "runner" for a role of a research
 * question's runs, which the research runner alone starts (D-251 (13)).
 */
export type JobRole = SessionTools & {
	readonly name: string;
	readonly module?: Module;
	readonly engine?: false;
	readonly startedBy?: "runner";
};

/**
 * Where a role comes from, which words its refusal: a caller gave it on the command line (a usage error, exit code 2),
 * or Limen read it from a job record, which an older version may have written (a refusal, exit code 1).
 */
export type NameSource = "argument" | "record";

/**
 * A role that only reads: Pi's defaults less `edit` and `write`, so `bash` stays for a reviewer's checks (R-045
 * Decision 3). The list is a noise guard, since bash can still write; the check of the job's end is the guarantee
 * (A-081, z. 14).
 */
const READS: SessionTools = { tools: ["read", "bash", "finish"], skills: [], readOnly: true };
/**
 * A role the research runner starts: read-only as `READS`, with `bash` for a researcher's fetches and the sources a
 * judge follows (R-045 Decision 3), and no `finish`, since the runner takes the report from the run's final message
 * alone and never reads `finish`'s handoff, so a report given there would be lost (A-114, D-262 (2)).
 */
const RESEARCH_READS: SessionTools = { tools: ["read", "bash"], skills: [], readOnly: true };
/** A role that writes its work: Pi's defaults and Limen's `finish`, named, so no settings file changes them (T-03). */
const WRITES: SessionTools = { tools: ["read", "bash", "edit", "write", "finish"], skills: [], readOnly: false };
/**
 * A role no engine runs (R-205): no tool, no skill, no route and no preamble. It is no read-only role, since its job
 * holds a tip of its own, whose criteria Limen runs at its done end (src/job/criteria-runs.ts).
 */
const NO_ENGINE = { tools: [], skills: [], readOnly: false, engine: false } as const;

/**
 * The job roles of the package. `team` is a group's team (`templates/team.md`), the word of its key in the routes
 * file, so that `coordinator` names only the project's coordinator, which is no job (T-18, R-208 Change 4); a record
 * or a run file of an older Limen that names a team's job `coordinator` reads as `team` (`recordedRole`,
 * src/job/record.ts); `group-member` is the contract every member reads (src/job/group-packet.ts);
 * `group-land` is the job `limen group land` makes of a group's final result (src/job/group-land.ts). The quality role
 * writes its findings file, so it writes (R-045 Decision 1).
 */
export const JOB_ROLES: readonly JobRole[] = [
	{ name: "worker", ...WRITES },
	{ name: "reviewer", ...READS },
	{ name: "judge", module: "research", startedBy: "runner", ...RESEARCH_READS },
	{ name: "researcher", module: "research", startedBy: "runner", ...RESEARCH_READS },
	{ name: "quality", module: "quality", ...WRITES },
	{ name: "team", module: "group", ...WRITES },
	{ name: "group-member", module: "group", ...WRITES },
	{ name: "group-land", module: "group", ...NO_ENGINE },
];
/** The roles of the table that an engine runs: each has its preamble and its tools (A-081, E-5). */
export const ENGINE_ROLES: readonly JobRole[] = JOB_ROLES.filter((role) => role.engine !== false);

/**
 * The coordinator's session (D-123): Pi's four default tools, the handoff hook's `handoff`, which Pi's allowlist would
 * filter out otherwise (R-052), and no skill. It is no table key, since the coordinator is no job; the coordinator's
 * start tool applies it (`coordinatorArgv`, src/runtime/coordinator-session.ts).
 */
export const COORDINATOR_SESSION: SessionTools = {
	tools: ["read", "bash", "edit", "write", "handoff"],
	skills: [],
	readOnly: false,
};

/** The table's entry of `role`, the role a record or a spawn names; undefined for a role outside the table. */
export function jobRole(role: string | null | undefined): JobRole | undefined {
	return JOB_ROLES.find((entry) => entry.name === role);
}

const PACKAGE_ROOT = fileURLToPath(new URL("../..", import.meta.url));
/**
 * The package's template of the role: role prompts always come from the package, so no file of the project `_root`
 * replaces or adds one (A-042). Only a role of the role table that an engine runs has one, so a part file of
 * `templates/` such as the manual is no role, and no job runs without its role's tools (R-045 Change 1). A role no
 * engine runs refuses with ROLE_NO_ENGINE, so no spawn or continue starts an engine for its job (R-205); any other role
 * refuses as unknown, one a cut removed included (T-18, R-085), by `source`: spawn's first word, or continue's parent
 * record. Spawn and continue call this in their validate, through `jobAudience`.
 */
export function resolvePreamble(_root: string, role: string, source: NameSource = "argument"): string {
	const entry = jobRole(role);
	if (entry?.engine === false) {
		const message = `${role} is the role of a job that no engine runs, which Limen makes done at its creation, so no spawn or continue starts one`;
		throw source === "argument" ? usageError("ROLE_NO_ENGINE", message) : refused("ROLE_NO_ENGINE", message);
	}
	if (entry) {
		return resolve(PACKAGE_ROOT, "templates", `${role}.md`);
	}
	const roles = ENGINE_ROLES.map((one) => one.name);
	const message = `${role} is no job role; a job runs as ${roles.slice(0, -1).join(", ")} or ${roles.at(-1)}`;
	throw source === "argument" ? usageError("ROLE_UNKNOWN", message) : refused("ROLE_UNKNOWN", message);
}

/**
 * The audience of the context message of a job in the project at `root` (A-086): its role, a worker's when `job` names
 * none, as a record from before roles does; the role's preamble (`resolvePreamble`, whose refusal `source` words); and
 * whether the bridge of the route that `job`'s provider and model give runs isolated (`runsBridgeIsolated`). Spawn
 * and continue save the message built for it with the job they create, and the communication hook builds it again from
 * the job's record, so the hook compares the parts the job's creation built (A-037).
 */
export function jobAudience(
	root: string,
	job: {
		readonly role: string | null | undefined;
		readonly provider: string | null | undefined;
		readonly model: string | null | undefined;
	},
	source: NameSource,
): ContextAudience {
	const role = job.role || "worker";
	return {
		session: "job",
		role,
		preamble: resolvePreamble(root, role, source),
		bridgeIsolated: runsBridgeIsolated(engineRoute(job.provider ?? undefined, job.model ?? undefined)),
	};
}

/** Whether a job of `role` is one the research runner alone starts (D-251 (13)), a researcher's or a judge's. */
export function startedByRunner(role: string): boolean {
	return jobRole(role)?.startedBy === "runner";
}

/**
 * ROLE_BY_RUNNER: the refusal of a job of `role`, one the research runner alone starts (`startedByRunner`, D-251 (13),
 * R-215 B15): of a spawn, `source` "argument", a usage error whose `next` is `next`; of a continuation of an older
 * record, "record", a refusal with no `next`, since no command starts such a job again. Spawn and continue throw it in
 * their validate before the module's switch and the routes file are read, so a researcher list of the routes file,
 * which no job route reads, gives no ROUTE_MISSING.
 */
export function runnerRoleRefusal(role: string, source: NameSource, next: string | null = null): Refusal {
	const message = `${role} is a role of a research question's runs, which the research runner alone starts after limen research submit queued the question, so no spawn or continue starts one`;
	return source === "argument" ? usageError("ROLE_BY_RUNNER", message, next) : refused("ROLE_BY_RUNNER", message);
}

/** Refuses with MODULE_OFF a job of `role` while its module is off in the project at `root`; any other role passes. */
export function requireRoleModule(root: string, role: string): void {
	const module = jobRole(role)?.module;
	if (module !== undefined) {
		requireModule(root, module);
	}
}

/**
 * Refuses with MODULE_OFF a job that needs a module that is off in the project at `root` (G1.10, AC-16): its role's
 * module, and the workspace module for a job in a workspace repository (`repo`). Spawn and continue call it before
 * their first write (T-38; R-044 Decision 19 F5, Decision 20 G1).
 */
export function requireJobModules(
	root: string,
	job: { readonly role: string; readonly repo?: string | undefined },
): void {
	requireRoleModule(root, job.role);
	if (job.repo) {
		requireModule(root, "workspace");
	}
}
