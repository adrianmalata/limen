// The setup of a project (`limen init`), of a workspace outside Git (`limen workspace init`), and the drop of the files
// Limen no longer reads (`limen init --drop-leftovers`), each an operation of T-38 (R-232): its validate makes every
// check before the first write and refuses with a typed error, the system requirements first (T-12 (2)), so a missing
// tool refuses before anything is written. Each file it writes, keeps or removes is a line in `out`. It writes no file
// that loads Limen's Pi hooks: the coordinator's start tool passes them from its own install (R-130). In a Git
// repository it writes one git hook, the hook on `main` (src/project/main-guard.ts, R-156), whose place it checks before
// it writes anything, and the owner settings it proposes, asking nothing, and prints each value, which the owner checks
// before the commit (D-214 1 (b)); a workspace has no published copy, so no reader would take them there, and no hook.
// A setup's validate holds what it found at each path it writes, and its apply reads those again under the setup's lock
// before its first write, so a path another process changed in between ends it in STATE_CHANGED.
import { access, appendFile, mkdir, readFile } from "node:fs/promises";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { atomicWrite } from "../atomic-write.ts";
import type { Guarded } from "../lock.ts";
import { type Operation, runOperation, type StateView } from "../operation.ts";
import { type CommandText, refused } from "../outcome.ts";
import { checkRequirements } from "../platform/requirements.ts";
import { BOARD, generateBoard } from "../spec/board.ts";
import { missingPath } from "../system-error.ts";
import { hasCommit, isGitRepository, NO_COMMIT, repoRoot, workspaceRoot } from "./git.ts";
import { dropLeftovers, LEFTOVERS } from "./leftovers.ts";
import { removeHookCopies } from "./limen-package.ts";
import { PROJECT_LIMITS } from "./limits.ts";
import { guardRefusal, installMainGuard, type MainGuard, mainGuardState } from "./main-guard.ts";
import { MODULES } from "./modules.ts";
import { PROJECT_ROUTES, type ROUTE_ROLES } from "./routes.ts";
import { registerProject } from "./seat.ts";

const ROOT = fileURLToPath(new URL("../..", import.meta.url));

/**
 * A file `limen init` makes when nothing is at its path, by its path in the project: a copy of a package template, or
 * a text it writes, an owner setting it proposes with the values its line names, or the generated board.
 */
type ProjectFile =
	| { readonly path: string; readonly template: string }
	| { readonly path: string; readonly text: string; readonly shown?: string };

/** The limits file `limen init` proposes: one job at a time (A-014) and every module off (G1.10); no optional field. */
const PROPOSED_LIMITS = { maxJobs: 1, modules: Object.fromEntries(MODULES.map((name) => [name, false])) };
/** The provider and the model `limen init` proposes for every role it writes (D-214 (2)). */
const PROPOSED_MODEL = { provider: "pi-claude", model: "claude-opus-5-5" } as const;
/**
 * The reasoning level of each role `limen init` writes a route for, and a job role's time limit (A-030), in the file's
 * order: the gate command and the round limit belong to the tickets that add them (D-214 (2)).
 */
const PROPOSED_ROUTES: readonly {
	readonly role: (typeof ROUTE_ROLES)[number];
	readonly thinking: string;
	readonly timeout?: string;
}[] = [
	{ role: "coordinator", thinking: "high" },
	{ role: "worker", thinking: "high", timeout: "90m" },
	{ role: "reviewer", thinking: "xhigh", timeout: "60m" },
];

/** `value` as an owner file holds it: JSON indented by two spaces, with a final newline. */
function ownerText(value: unknown): string {
	return `${JSON.stringify(value, null, 2)}\n`;
}

/**
 * The two owner settings files, each with its line read from the same constants as its text, so the line cannot say
 * other than the file.
 */
const OWNER_SETTINGS: readonly ProjectFile[] = [
	{
		path: PROJECT_LIMITS,
		text: ownerText(PROPOSED_LIMITS),
		shown: `maxJobs ${PROPOSED_LIMITS.maxJobs}, every module off`,
	},
	{
		path: PROJECT_ROUTES,
		text: ownerText(
			Object.fromEntries(PROPOSED_ROUTES.map(({ role, ...level }) => [role, { ...PROPOSED_MODEL, ...level }])),
		),
		shown: `${PROPOSED_MODEL.provider}/${PROPOSED_MODEL.model}: ${PROPOSED_ROUTES.map(({ role, thinking, timeout }) =>
			[role, thinking, ...(timeout === undefined ? [] : [timeout])].join(" "),
		).join(", ")}`,
	},
];

/**
 * `limen init`: sets up the project at `cwd` (`initOperation`), or with `drop` removes the files Limen no longer reads
 * (`dropLeftoversOperation`); `again` is its command line, the `next` of its STATE_CHANGED, and null for a caller that
 * is no command, such as a setup script (bin/limen-group-fixture.mjs), whose STATE_CHANGED then names no `next`.
 */
export async function initProject(
	cwd: string,
	drop: boolean,
	out: CommandText,
	again: string | null = null,
): Promise<void> {
	if (drop) {
		await runOperation(dropLeftoversOperation(cwd, out));
		return;
	}
	await runOperation(initOperation(cwd, out, again));
}

/**
 * `limen workspace init`: sets up a folder outside Git whose child repositories its jobs work in; tools come first.
 * `again` is as `initProject` takes it.
 */
export async function initWorkspace(cwd: string, out: CommandText, again: string | null = null): Promise<void> {
	await runOperation(workspaceInitOperation(cwd, out, again));
}

/**
 * The command that runs `limen init` again, the `next` of its refusals of the hook's place and of a Control path, and
 * the setup of a Git repository, which the refusal of `limen workspace init` there names.
 */
const INIT = "limen init";

/** The paths an older Control left in a project, which Limen neither reads nor replaces, so init refuses them. */
const LEGACY_PATHS: readonly string[] = [
	".control",
	".agents/control",
	".pi/extensions/control-wake.ts",
	".pi/extensions/control-communication.ts",
];

/**
 * What the setup of a project or a workspace decided (T-38 (1)): its root, whether it is a Git repository, and each
 * project file, with whether something is at its path.
 */
type Setup = {
	readonly root: string;
	readonly repository: boolean;
	readonly files: readonly PlannedFile[];
};
/** A project file of a setup, and whether something was at its path when its validate looked. */
type PlannedFile = ProjectFile & { readonly exists: boolean };

/**
 * The lock a setup's apply runs under (T-38 (2)): a file of the project's own `.limen/`, which the setup makes, so two
 * setups of one folder write it in turn.
 */
function setupLock(root: string): Guarded {
	return { file: join(root, ".limen", "init") };
}

/**
 * The operation of `limen init` in a Git repository (T-38). Validate refuses, before anything is written: a missing
 * system tool (T-12 (2)); a folder outside every Git repository, NOT_A_REPOSITORY, with `limen workspace init` in
 * `next`; a path an older Control left, LEGACY_CONTROL_PATH; and a place of the hook on `main` that holds a hook of the
 * project's own or lies in the tree (`guardRefusal`). It holds the Control paths, the hook's place and what is at each
 * project file's path, which apply reads again under `setupLock` before it writes (`initialize`), then says what comes
 * next.
 */
export function initOperation(cwd: string, out: CommandText, again: string | null = null): Operation<Setup, void> {
	return {
		again,
		validate: async (view) => {
			checkRequirements();
			if (!isGitRepository(cwd)) {
				throw refused(
					"NOT_A_REPOSITORY",
					`${resolve(cwd)} is no Git repository, so limen init has no project to set up there; run git init first, or set the folder up as a workspace of the Git repositories in it with limen workspace init`,
					"limen workspace init",
				);
			}
			const root = repoRoot(cwd);
			const legacy = await view.hold(`the paths Control left in ${root}`, () =>
				LEGACY_PATHS.filter((path) => view.exists(join(root, path))),
			);
			if (legacy.length > 0) {
				throw refused(
					"LEGACY_CONTROL_PATH",
					`${root} holds ${legacy.join(", ")}, left over from Control, which Limen neither reads nor replaces; rename or remove ${legacy.length === 1 ? "it" : "them"} by hand, then run ${INIT}`,
					INIT,
				);
			}
			// The hook's place is checked before anything is written, so a hook of the project's own refuses the whole
			// init (T-38).
			const guard = await view.hold(`the place of the hook on main in ${root}`, () => mainGuardState(root));
			if (guard.state === "foreign") {
				throw guardRefusal(guard, INIT);
			}
			return { root, repository: true, files: await plannedFiles(view, root, true) };
		},
		lock: ({ root }) => setupLock(root),
		apply: async (setup) => {
			await initialize(setup, out);
			if (!hasCommit(setup.root)) {
				out.line(NO_COMMIT);
			}
			out.line(
				`next: check ${PROJECT_LIMITS} and ${PROJECT_ROUTES}, write spec/vision.md and .agents/limen/styleguide.md,` +
					" and commit them; Limen reads all four only from the published copy the owner channel writes after it" +
					" publishes main; then start a coordinator for this folder (docs/setup.md)",
			);
		},
	};
}

/**
 * The operation of `limen workspace init` (T-38). Validate refuses a missing system tool (T-12 (2)) and a folder inside
 * a Git repository, WORKSPACE_IN_GIT, with `limen init` in `next`, before anything is written, and holds what is at
 * each project file's path, which apply reads again under `setupLock` before it writes (`initialize`).
 */
export function workspaceInitOperation(
	cwd: string,
	out: CommandText,
	again: string | null = null,
): Operation<Setup, void> {
	return {
		again,
		validate: async (view) => {
			checkRequirements();
			if (isGitRepository(cwd)) {
				throw refused(
					"WORKSPACE_IN_GIT",
					`${resolve(cwd)} is in a Git repository, and a workspace is a folder outside Git whose child repositories its jobs work in; run limen workspace init in such a folder, or set this repository up as a project with ${INIT}`,
					INIT,
				);
			}
			const root = resolve(cwd);
			return { root, repository: false, files: await plannedFiles(view, root, false) };
		},
		lock: ({ root }) => setupLock(root),
		apply: (setup) => initialize(setup, out),
	};
}

/**
 * The operation of `limen init --drop-leftovers` (T-38): validate refuses a missing system tool and a folder in no
 * project and no workspace, NOT_A_PROJECT, before anything is removed; apply removes the old hook copies and the files
 * Limen no longer reads, each a line in `out`. It holds no fact, since each removal reads its file as it removes it,
 * so it takes no lock.
 */
function dropLeftoversOperation(cwd: string, out: CommandText): Operation<{ readonly root: string }, void> {
	return {
		validate: async () => {
			checkRequirements();
			const root = workspaceRoot(cwd) ?? (isGitRepository(cwd) ? repoRoot(cwd) : undefined);
			if (root === undefined) {
				throw refused(
					"NOT_A_PROJECT",
					`${resolve(cwd)} is in no Limen project or workspace, so limen init --drop-leftovers has no files to drop there`,
				);
			}
			return { root };
		},
		apply: async ({ root }) => {
			for (const path of removeHookCopies(root)) {
				out.line(`removed ${path}`);
			}
			const dropped = dropLeftovers(root, LEFTOVERS, (entry) => out.line(`dropped ${entry.path} (${entry.feature})`));
			if (!dropped.length) {
				out.line("no leftover files");
			}
		},
	};
}

/**
 * Each file a setup of `root` makes when nothing is at its path, a template's copy, the board generated from the
 * project's ticket folders, empty in a new project (src/spec/board.ts, T-23), or, in a Git repository, an owner
 * setting, with whether something is at its path now, which `view` holds for apply's re-check.
 */
async function plannedFiles(view: StateView, root: string, repository: boolean): Promise<readonly PlannedFile[]> {
	const copy = (path: string, template = path): ProjectFile => ({ path, template: `${ROOT}/templates/${template}` });
	const files: readonly ProjectFile[] = [
		copy(".agents/limen/styleguide.md", "styleguide.md"),
		...(repository ? OWNER_SETTINGS : []),
		copy("spec/vision.md"),
		{ path: BOARD, text: await generateBoard(root) },
		...(repository ? [] : [copy("spec/workspace.md")]),
		copy("spec/features/_template/ticket.md"),
		...["planned", "active", "done", "dropped"].map((lane) => copy(`spec/features/${lane}/.gitkeep`)),
	];
	const found = await view.hold(`the project files of ${root}`, () =>
		files.map(({ path }) => view.exists(join(root, path))),
	);
	return files.map((file, index) => ({ ...file, exists: found[index] === true }));
}

/**
 * Makes each project file of `setup` that nothing was at, and keeps every byte of one that was; then the job folder,
 * the registration and, in a repository, the hook on `main` and the ignore line.
 */
async function initialize(setup: Setup, out: CommandText): Promise<void> {
	const { root, repository, files } = setup;
	for (const file of files) {
		const target = join(root, file.path);
		if (!file.exists) {
			await mkdir(dirname(target), { recursive: true });
			await atomicWrite(target, "text" in file ? file.text : await readFile(file.template), { exclusive: true });
		}
		const shown = file.exists || !("text" in file) || file.shown === undefined ? "" : ` (${file.shown})`;
		out.line(`${file.exists ? "kept" : "created"} ${file.path}${shown}`);
	}
	if (repository) {
		out.line(guardLine(root, await installMainGuard(root, INIT)));
	}
	for (const path of removeHookCopies(root)) {
		out.line(`removed ${path}`);
	}
	await mkdir(`${root}/.limen/jobs`, { recursive: true });
	await registerProject(root);
	if (repository) {
		await ensureIgnored(`${root}/.gitignore`);
	}
	out.line("ready .limen/jobs");
}

/**
 * The line of the hook on `main` that `limen init` found at `guard.path` and installed: `created` for no file,
 * `replaced` for an older text of Limen's, `kept` for this release's; the path from the project's root when it lies
 * below it, as each project file's line gives it, else whole.
 */
function guardLine(root: string, guard: MainGuard): string {
	const below = relative(root, guard.path);
	const path = below.startsWith("..") ? guard.path : below;
	const verb = guard.state === "installed" ? "kept" : guard.state === "stale" ? "replaced" : "created";
	return `${verb} ${path}${guard.state === "installed" ? "" : " (the hook on main)"}`;
}

async function ensureIgnored(path: string): Promise<void> {
	const exists = await pathExists(path);
	const content = exists ? await readFile(path, "utf8") : "";
	const relevant = content
		.split(/\r?\n/)
		.map((line) => line.trim())
		.filter((line) => [".limen/", "/.limen/", "!.limen/", "!/.limen/"].includes(line));
	if ([".limen/", "/.limen/"].includes(relevant.at(-1) ?? "")) {
		return;
	}
	const addition = `${content && !content.endsWith("\n") ? "\n" : ""}/.limen/\n`;
	if (exists) {
		await appendFile(path, addition);
	} else {
		await atomicWrite(path, addition);
	}
}
/** Whether something is at `path`; a missing path is the one absence (T-01), and any other failure to look throws. */
async function pathExists(path: string): Promise<boolean> {
	return access(path).then(
		() => true,
		(error: unknown) => {
			if (missingPath(error)) {
				return false;
			}
			throw error;
		},
	);
}
