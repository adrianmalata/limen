// The owner's coordinator session as its start tool starts it (seat/coordinator.ts; A-033, A-025, A-094, D-179): one
// per project, in the project's own root, which the start fixes, so its hooks, its context message and the commands it
// runs read one root (D-179 (1)). Here are its id, from the project root, so a restart of a project takes the same id
// and two projects never share one; the unit of its systemd user scope, which the start queue's diagnosis names
// (A-029, A-036); its session folder in the account's Limen home; the audience of its context message; and the
// engine's argv the start gives Pi, as a job's (A-094): Pi from root's install on the Node that runs Limen, no project
// trust (E-3), no package install (E-4), the coordinator session's tools and no skill (D-123), every coordinator hook
// by the absolute path of its entry in this package (R-194), each of which asks for itself whether its session holds
// it, so a module switch takes effect at `/reload`, which keeps the argv (R-044 Decision 7, E-11), then the bridge, and
// the coordinator's
// route of the project's published routes file (T-03, A-030, src/project/routes.ts). The id is one function, which
// the published copy's folder takes too (D-181 (2)); so is the name of its Herdr tab, which the start tool gives the tab
// and the wake hook writes again with each change of the tab's tail (T-24, D-179 (6), R-067).
import { createHash } from "node:crypto";
import { basename, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { engineInstall } from "../platform/engine-install.ts";
import type { RoleRoute } from "../project/routes.ts";
import { seatDir } from "../project/seat.ts";
import type { ContextAudience } from "./context-message.ts";
import { ENGINES, engineCommand } from "./engine.ts";
import { hookEntry, hookSet } from "./hook-set.ts";
import { COORDINATOR_SESSION } from "./roles.ts";

/** The package's root, which a skill path is relative to: root-owned on the seat (A-025). */
const PACKAGE_ROOT = fileURLToPath(new URL("../..", import.meta.url));
/** How many hex digits of the project root's SHA-256 make the coordinator's id. */
const ID_DIGITS = 12;
/** The words around a coordinator's id in the unit of its scope. */
const SCOPE_PREFIX = "limen-coordinator-";
const SCOPE_SUFFIX = ".scope";
/** A coordinator's id, as `coordinatorId` makes it. */
const ID = new RegExp(`^[0-9a-f]{${ID_DIGITS}}$`);
/** The folder of the account's Limen home that holds each coordinator's Pi sessions, one folder per id. */
const SESSIONS = "coordinator-sessions";

/** The id of the coordinator of the project at the real path `root`: the first 12 hex digits of its SHA-256. */
export function coordinatorId(root: string): string {
	return createHash("sha256").update(root).digest("hex").slice(0, ID_DIGITS);
}

/**
 * The name of the Herdr tab of the coordinator of the project at `root`: the project folder's name, with no role word,
 * so the owner finds each project's conversation by it (D-179 (6)); a coordinator's rename of its tab lasts only until
 * the wake hook writes the tab's tail again (T-24, R-067).
 */
export function coordinatorTabName(root: string): string {
	return basename(root);
}

/** The unit of the systemd user scope of the coordinator `id`, which a reader of the seat's units can tell apart. */
export function coordinatorScope(id: string): string {
	return `${SCOPE_PREFIX}${id}${SCOPE_SUFFIX}`;
}

/** The coordinator whose scope is the unit `unit`, as `coordinatorScope` names it; undefined for any other unit. */
export function coordinatorOfScope(unit: string): string | undefined {
	if (!(unit.startsWith(SCOPE_PREFIX) && unit.endsWith(SCOPE_SUFFIX))) {
		return undefined;
	}
	const id = unit.slice(SCOPE_PREFIX.length, -SCOPE_SUFFIX.length);
	return ID.test(id) ? id : undefined;
}

/** The folder of the Pi sessions of the coordinator `id`, in the account's Limen home, never in the agent folder. */
export function coordinatorSessions(id: string): string {
	return join(seatDir(), SESSIONS, id);
}

/**
 * The audience of this coordinator session's context message: its bridge runs isolated when the variable the bridge
 * reads says so (E-15), as the start tool sets it. Then the bridge forwards no AGENTS.md and Claude Code, with the
 * start tool's agent folder, loads no CLAUDE.md (A-096), so the message carries both; a coordinator started by hand has
 * a bridge and a Claude Code that load them themselves.
 */
export function coordinatorAudience(): ContextAudience {
	return { session: "coordinator", bridgeIsolated: process.env.CLAUDE_BRIDGE_ISOLATED === "1" };
}

/**
 * The absolute paths of the entries of every hook a coordinator can hold, the group's included, from this package: each
 * asks for itself whether its session holds it (src/runtime/hook-set.ts), so the set follows the module switches at
 * `/reload`.
 */
export function coordinatorHooks(): readonly string[] {
	return hookSet({ session: "coordinator", group: true }).map((hook) => hookEntry(hook));
}

/**
 * The words that start the coordinator `id` on `route`: `engineCommand`, the Node that runs this process and Pi's CLI
 * file in root's install, then the words that tell Pi how to run it. `--no-approve` keeps the project's `.pi/`
 * untrusted, which a job's branch can land (E-3); `--offline` stops the installs of a settings file's packages, which
 * `--no-extensions` does not (E-4).
 */
export function coordinatorArgv(id: string, route: RoleRoute): readonly [string, ...string[]] {
	const args = ["--offline", "--no-extensions", "--no-approve"];
	// A-081, E-6: `--tools` replaces Pi's defaults and filters a hook's tools; `--no-skills` loads only `--skill` paths.
	args.push("--tools", COORDINATOR_SESSION.tools.join(","), "--no-skills");
	for (const skill of COORDINATOR_SESSION.skills) {
		args.push("--skill", resolve(PACKAGE_ROOT, skill));
	}
	for (const extension of [...coordinatorHooks(), engineInstall().bridge]) {
		args.push("--extension", extension);
	}
	args.push("--session-dir", coordinatorSessions(id));
	args.push("--provider", route.provider, "--model", route.model, "--thinking", route.thinking);
	return [...engineCommand(ENGINES.pi), ...args];
}
