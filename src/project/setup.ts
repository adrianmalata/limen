// The setup of a project (`limen init`), of a workspace outside Git (`limen workspace init`), and the drop of the files
// Limen no longer reads (`limen init --drop-leftovers`). The system requirements come first (T-12 (2)), so a missing
// tool refuses before anything is written. Each file it writes, keeps or removes is a line in `out`. It writes no file
// that loads Limen's Pi hooks: the coordinator's start tool passes them from its own install (R-130). In a Git
// repository it writes one git hook, the hook on `main` (src/project/main-guard.ts, R-156), whose place it checks before
// it writes anything, and the owner settings it proposes, asking nothing, and prints each value, which the owner checks
// before the commit (D-214 1 (b)); a workspace has no published copy, so no reader would take them there, and no hook.
import { access, appendFile, mkdir, readFile } from "node:fs/promises";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { atomicWrite } from "../atomic-write.ts";
import type { CommandText } from "../outcome.ts";
import { checkRequirements } from "../platform/requirements.ts";
import { BOARD, generateBoard } from "../spec/board.ts";
import { hasCommit, isGitRepository, NO_COMMIT, repoRoot, workspaceRoot } from "./git.ts";
import { removeHookCopies } from "./inherit.ts";
import { dropLeftovers, LEFTOVERS } from "./leftovers.ts";
import { PLANT_LIMITS } from "./limits.ts";
import { guardRefusal, installMainGuard, type MainGuard, mainGuardState } from "./main-guard.ts";
import { MODULES } from "./modules.ts";
import { PLANT_ROUTES, type ROUTE_ROLES } from "./routes.ts";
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
 * order: the gate command, the round limit and quality's N belong to the tickets that add them (D-214 (2)).
 */
const PROPOSED_ROUTES: readonly {
	readonly role: (typeof ROUTE_ROLES)[number];
	readonly thinking: string;
	readonly timeout?: string;
}[] = [
	{ role: "coordinator", thinking: "high" },
	{ role: "worker", thinking: "high", timeout: "90m" },
	{ role: "reviewer", thinking: "xhigh", timeout: "60m" },
	{ role: "keeper", thinking: "medium", timeout: "15m" },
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
		path: PLANT_LIMITS,
		text: ownerText(PROPOSED_LIMITS),
		shown: `maxJobs ${PROPOSED_LIMITS.maxJobs}, every module off`,
	},
	{
		path: PLANT_ROUTES,
		text: ownerText(
			Object.fromEntries(PROPOSED_ROUTES.map(({ role, ...level }) => [role, { ...PROPOSED_MODEL, ...level }])),
		),
		shown: `${PROPOSED_MODEL.provider}/${PROPOSED_MODEL.model}: ${PROPOSED_ROUTES.map(({ role, thinking, timeout }) =>
			[role, thinking, ...(timeout === undefined ? [] : [timeout])].join(" "),
		).join(", ")}`,
	},
];

/** `limen init`: sets up the project at `cwd`, or with `drop` removes the files Limen no longer reads. */
export async function initProject(cwd: string, drop: boolean, out: CommandText): Promise<void> {
	checkRequirements();
	if (drop) {
		const root = workspaceRoot(cwd) ?? (isGitRepository(cwd) ? repoRoot(cwd) : undefined);
		if (!root) {
			throw new Error("init --drop-leftovers requires a Limen project or workspace");
		}
		for (const path of removeHookCopies(root)) {
			out.line(`removed ${path}`);
		}
		const dropped = dropLeftovers(root, LEFTOVERS, (entry) => out.line(`dropped ${entry.path} (${entry.feature})`));
		if (!dropped.length) {
			out.line("no leftover files");
		}
		return;
	}
	if (!isGitRepository(cwd)) {
		throw new Error(
			"init requires a Git repository; run 'git init' first, or use 'limen workspace init' for a non-Git workspace",
		);
	}
	const root = repoRoot(cwd);
	for (const legacy of [
		".control",
		".agents/control",
		".pi/extensions/control-wake.ts",
		".pi/extensions/control-communication.ts",
	]) {
		if (await pathExists(`${root}/${legacy}`)) {
			throw new Error(`legacy ${legacy} exists; leftover Control path — rename or remove it by hand`);
		}
	}
	// The hook's place is checked before anything is written, so a hook of the project's own refuses the whole init (T-38).
	const guard = mainGuardState(root);
	if (guard.state === "foreign") {
		throw guardRefusal(guard, INIT);
	}
	await initialize(root, true, out);
	if (!hasCommit(root)) {
		out.line(NO_COMMIT);
	}
	out.line(
		`next: check ${PLANT_LIMITS} and ${PLANT_ROUTES}, write spec/vision.md and .agents/limen/styleguide.md, and commit them; Limen reads all four only from the published copy the owner channel writes after it publishes main; then start a coordinator for this folder (docs/setup.md)`,
	);
}
/** `limen workspace init`: sets up a folder outside Git whose child repositories its jobs work in; tools come first. */
export async function initWorkspace(cwd: string, out: CommandText): Promise<void> {
	checkRequirements();
	if (isGitRepository(cwd)) {
		throw new Error("workspace init requires a non-Git parent directory");
	}
	await initialize(resolve(cwd), false, out);
}
/**
 * Makes each project file that is not there, a template's copy, the board generated from the project's ticket folders,
 * empty in a new project (src/spec/board.ts, T-23), or, in a Git repository, an owner setting, and keeps every byte of
 * one that is; then the job folder, the registration and, in a repository, the ignore line.
 */
async function initialize(root: string, repository: boolean, out: CommandText): Promise<void> {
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
	for (const file of files) {
		const target = join(root, file.path);
		await mkdir(dirname(target), { recursive: true });
		const exists = await pathExists(target);
		if (!exists) {
			await atomicWrite(target, "text" in file ? file.text : await readFile(file.template), { exclusive: true });
		}
		const shown = exists || !("text" in file) || file.shown === undefined ? "" : ` (${file.shown})`;
		out.line(`${exists ? "kept" : "created"} ${file.path}${shown}`);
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
/** The command that runs `limen init` again, the next of its refusal of the hook's place. */
const INIT = "limen init";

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
async function pathExists(path: string): Promise<boolean> {
	return access(path).then(
		() => true,
		() => false,
	);
}
