// The one module policy (T-25 (1), G1.10): the six optional modules by their command word (T-18), whether one is on in
// a project, the refusal of a command or a job of a module that is off, and where the owner switches a module on. The
// other refusals that need a module on take that place from `switchPlace`, so each names the copy's limits file
// (R-137 Decision 10 F3). A module is off unless the limits file of the project's published copy switches it on
// (src/project/limits.ts), never the checkout's, which a job can write (A-011 (a)); an off module contributes no
// prompt text, no hook and no command or job (R-044). This module reads that one file only: it starts no process and
// writes nothing, so the context message's builder and the hooks read it as freely as a command does. The root of a
// project at a working directory, which takes git, is src/project/git.ts's.
import { refused } from "../outcome.ts";
import { ownerRequest } from "../owner/request.ts";
import { copyLimits, limitsFile, PROJECT_LIMITS, projectLimits } from "./limits.ts";

/**
 * The modules in their order, the order of the help and of a message's module parts. `research` has its roles, its
 * texts and `limen research submit`, which queues a question for the research account (R-200, R-201), whose runner
 * runs the question's two researchers and then its judge (R-210, R-214); the agents' seat sweep's research step files
 * their reports and judgment on the project's `main` and ends the question (R-202). `quality` has its role's spawn,
 * whose task Limen writes.
 */
export const MODULES = ["github", "group", "picture", "workspace", "research", "quality"] as const;
export type Module = (typeof MODULES)[number];

/** How a message heads a module's part, "<Title> module" (T-18: "the GitHub module"). */
const TITLES: Readonly<Record<Module, string>> = {
	github: "GitHub",
	group: "Group",
	picture: "Picture",
	workspace: "Workspace",
	research: "Research",
	quality: "Quality",
};

/** Whether `word`, such as a registry entry's object, names a module. */
export function isModule(word: string): word is Module {
	return MODULES.some((name) => name === word);
}

/** The heading's name of `module`'s part of a message: "GitHub module", "Group module". */
export function moduleTitle(module: Module): string {
	return `${TITLES[module]} module`;
}

/**
 * The modules the limits file of the published copy of the project at `root` switches on, read at each call (R-044
 * Decision 12); NO_PUBLISHED_COPY (exit code 4) while the project has no copy (D-181 (3)).
 */
export function modulesOn(root: string): ReadonlySet<Module> {
	return projectLimits(root).modules;
}

/** Whether `module` is on in the published copy of the project at `root`. */
export function moduleOn(root: string, module: Module): boolean {
	return modulesOn(root).has(module);
}

/**
 * Whether `module` is on in the published copy at `copy`, the stable path of `copyRootOf`: for the research account's
 * scan, which cannot reach the project's root (seat/research-account.ts, R-201).
 */
export function moduleOnInCopy(copy: string, module: Module): boolean {
	return copyLimits(copy).modules.has(module);
}

/**
 * Refuses with MODULE_OFF while `module` is off in the project at `root`. Only the owner switches a module on, in the
 * limits file through the owner channel's `land-owner` (R-135), so the line names the copy's file, the field and that
 * action, and `next` is the ready request for it that the coordinator asks with `limen ask` (T-03, T-21 (1), z. 12;
 * R-137 Change 3, R-068 Change 10).
 */
export function requireModule(root: string, module: Module): void {
	if (!moduleOn(root, module)) {
		const field = `"modules": {"${module}": true}`;
		throw refused(
			"MODULE_OFF",
			`the ${module} module is off in this project; the owner switches it on in ${limitsFile(root)} (${field}) through the owner channel's land-owner`,
			ownerRequest({
				need: `the ${module} module switched on: ${field} in ${PROJECT_LIMITS}`,
				without: `the ${module} module stays off, and the work goes on without it`,
				question: `Do you switch the ${module} module on?`,
			}),
		);
	}
}

/**
 * Where the owner switches `module` on, for a refusal that names it without reading the copy, since it may come before
 * the project's root is known: the published copy's limits file and its field, changed only through the owner
 * channel's `land-owner`, as MODULE_OFF names them with the copy's path (R-137 Decision 10 F3).
 */
export function switchPlace(module: Module): string {
	return (
		`the published copy's ${PROJECT_LIMITS} ("modules": {"${module}": true}),` +
		" which the owner changes through the owner channel's land-owner"
	);
}
