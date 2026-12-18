/* PL: Moduł pomiaru kontekstu ról Limena, używany przez context-size.mjs. Rozpakowuje drzewo danego refa do katalogu
   tymczasowego, tworzy fiksturę projektu prawdziwym `limen init` (z atrapą `pi` na PATH, bo od R-020 init jej wymaga;
   od R-127, gdy init wymaga instalacji silnika roota, fiksturę robi projekt testowy refa, od R-259 `testProject`
   z `test/test-project.ts`, a w refach sprzed R-259 `plant` z `test/plant.ts`: instalacja na jej miejscu, init
   z atrapami testów i od R-133 kopia opublikowana, z której czytają prompty;
   opcjonalnie z plikami prawdziwego projektu, kopiowanymi tylko do odczytu) i bierze listę ról z szablonów refa (bez
   podręcznika, także `templates/manual.md` od R-040, bez reguły syntezy `templates/synthesis.md` od R-078, którą kod
   dokleja do zadania sędziego, i bez rejestrów z `templates/registers/`). Dla refa
   z `src/runtime/context-message.ts` (od R-039) mierzy wiadomość kontekstową każdej roli z tego modułu, z preambułą
   z `resolvePreamble` refa (od R-110 w `src/runtime/roles.ts`, wcześniej w `src/job/spawning.ts`) i z izolacją
   bridge'a, jaką `runsBridgeIsolated` refa daje trasie jobów seata (`pi-claude`; od R-048 włączoną, więc z `--project`
   wiadomość ma `AGENTS.md` projektu; ref bez tej funkcji: bez izolacji), oraz cue z pierwszego handlera
   `before_agent_start` hooka `communication` (od R-110 po nim idą powiadomienie o zmianach i skrót tablicy, których
   M-01 nie liczy); dla starszego refa, jak dotąd,
   prompt systemowy, cue i dodatki raz na sesję z hooków z atrapą API silnika; teksty notatki zadania (sprawdzenie
   przed `finish`, dopisek do steera) tylko dla refa z `src/job/task-note.ts`, czyli sprzed R-042. Atrapa API silnika
   ma od R-073 także `registerEntryRenderer`, który woła hook koordynatora, więc mierzy ref z rendererami wpisów czatu
   i bez nich. Fikstura działa w trybie testowym (`LIMEN_TEST_MODE=1`). Listę ról z nazw plików szablonów
   (`rolesOf`) eksportuje dla testu, który tak liczy role tagu a0.8.0 z listy gita. Stan: działa; test
   w tools/test-context-size.mjs. */
import { spawnSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

// `templates/coordinator.md` is the preamble of a group team, titled "# Group team".
export const GROUP_ROLES = ["coordinator"];
// The templates of a ref that are no role's preamble: the manual (`agents.md`, from R-040 on `manual.md`), the frame,
// the register or, from R-040 on, the cue sections, the project copies' sources, a group member's packet, from R-078 on
// the synthesis rule that code appends to the judge's task, and the Linear mirror of `rebuild-base`. The registers of
// R-040 lie in `templates/registers/`, which `rolesOf` never lists.
const NOT_ROLES = new Set([
	"agents",
	"manual",
	"capability",
	"communication",
	"styleguide",
	"group-member",
	"synthesis",
	"linear",
]);
// The module that builds a role's context message, from R-039 on; an older ref has none.
const CONTEXT_MODULE = "src/runtime/context-message.ts";
// The modules that export `resolvePreamble`, the newest first: from R-110 on the role table's, before it spawn's.
const PREAMBLE_MODULES = ["src/runtime/roles.ts", "src/job/spawning.ts"];
// The module that decides a route's bridge isolation (`engineRoute`, and `runsBridgeIsolated` from R-040 on).
const ENGINE_MODULE = "src/runtime/engine.ts";
// The route of the seat's jobs, all on the Claude bridge (R-048 Decision 3), whose isolation a job's message is
// built with.
const JOB_ROUTE = { provider: "pi-claude", model: "claude-opus-5-5" };
// The module of root's install of the engine, from R-127 on, whose `limen init` refuses without that install; the
// fixture of such a ref is the ref's own test project (`testProjectFixture`).
const ENGINE_INSTALL_MODULE = "src/platform/engine-install.ts";
/**
 * The module of a ref's own test project and the name of its function that makes one, the newest first: from R-259 on
 * `test/test-project.ts` with `testProject()`; the refs from R-127 to before R-259 hold `test/plant.ts` with `plant()`,
 * the older name (R-259 Decision 2).
 */
const TEST_PROJECT_MODULES = [
	{ path: "test/test-project.ts", make: "testProject" },
	{ path: "test/plant.ts", make: "plant" },
];
// The published copy's module; from R-133 on its `promptRoot` is where every prompt reader finds the project's text.
const COPY_MODULE = "src/project/published-copy.ts";
// The test project's variables that only its child processes use: their PATH of fakes and the import of the fetch sink.
const CHILD_ONLY = new Set(["PATH", "NODE_OPTIONS"]);
// The task note's module, up to R-042, which cut it; a later ref has none.
const NOTE_MODULE = "src/job/task-note.ts";
const JOB_ID = "2026-01-01-size-probe-00000000";
const TICKET = "spec/features/active/F001-probe/ticket.md";
// Project files the hooks read; copied from --project into the fixture, never written back.
const PROJECT_FILES = ["AGENTS.md", ".agents/limen", "spec/vision.md", "spec/build.md", ".limen/planning-source"];
const JOB_ENV = ["LIMEN_JOB", "LIMEN_JOB_ID", "LIMEN_CONTEXT_ROOT"];

function run(command, args, options) {
	const result = spawnSync(command, args, { maxBuffer: 1 << 30, ...options });
	if (result.status !== 0) {
		throw new Error(`${command} ${args.join(" ")} failed: ${result.stderr}`);
	}
	return result.stdout;
}

/**
 * The code paths a role's context depends on, extracted from `ref` into `dir/pkg`; `test` for the ref's own test
 * project, which makes the fixture of a ref from R-127 on (`testProjectFixture`).
 */
function extract(ref, dir) {
	const pkg = join(dir, "pkg");
	mkdirSync(pkg);
	const paths = ["bin", "src", "hook", "templates", "test", "package.json"];
	const tar = run("git", ["archive", "--format=tar", ref, "--", ...paths]);
	run("tar", ["-x", "-C", pkg], { input: tar });
	return pkg;
}

/**
 * The job roles among the names `files` of a ref's `templates/`, sorted, a group team's last: every `<role>.md` but
 * `NOT_ROLES`. The measurement lists the extracted folder; test-context-size.mjs lists a tag's with git.
 */
export function rolesOf(files) {
	const names = files
		.filter((name) => name.endsWith(".md"))
		.map((name) => name.slice(0, -".md".length))
		.filter((name) => !NOT_ROLES.has(name));
	const jobs = names.filter((name) => !GROUP_ROLES.includes(name)).sort();
	return [...jobs, ...GROUP_ROLES.filter((name) => names.includes(name))];
}

/**
 * A folder with a stub `pi`: since R-020 `limen init` refuses a host without `pi` on PATH, and the fixture runs no
 * job, so the stub only answers that it is there.
 */
function stubPi(dir) {
	const bin = join(dir, "bin");
	mkdirSync(bin);
	writeFileSync(join(bin, "pi"), "#!/bin/sh\necho 1.5.1\n", { mode: 0o755 });
	return bin;
}

/** Copies a real project's guidance files over the fixture at `root`, when `project` is given; never writes `project`. */
function copyProject(project, root) {
	for (const path of project ? PROJECT_FILES : []) {
		if (existsSync(join(project, path))) {
			cpSync(join(project, path), join(root, path), { recursive: true, force: true });
		}
	}
}

/** The folder of the probe job at `root`, with its task, which the hooks of a job session read. */
function probeJob(root) {
	const jobDir = join(root, ".limen/jobs", JOB_ID);
	mkdirSync(jobDir, { recursive: true });
	writeFileSync(join(jobDir, "task.md"), `Implement the ticket.\n\nTicket: ${TICKET}\n`);
	return jobDir;
}

/**
 * A fresh project made by the ref's own `limen init`, overlaid with copies of a real project's guidance files, for a
 * ref before R-127. `env` is the test mode the measurement runs in, in which alone Limen reads LIMEN_HOME and
 * LIMEN_HERDR (R-087); an older ref reads them without it.
 */
function fixture(pkg, dir, project) {
	const root = join(dir, "project");
	const home = join(dir, "home");
	mkdirSync(root);
	mkdirSync(home);
	run("git", ["init", "-q"], { cwd: root });
	const env = { HOME: home, LIMEN_TEST_MODE: "1", LIMEN_HOME: home, LIMEN_HERDR: "0" };
	const init = { ...process.env, ...env, PATH: `${stubPi(dir)}:${process.env.PATH ?? ""}`, HERDR_ENV: "" };
	run(process.execPath, [join(pkg, "bin/limen"), "init"], { cwd: root, env: { ...init, LIMEN_PACKAGE: pkg } });
	copyProject(project, root);
	return { root, jobDir: probeJob(root), env, cleanup: async () => undefined };
}

/**
 * The fixture of a ref from R-127 on, whose `limen init` refuses without root's install of the engine: the ref's own
 * test project (`testProjectModule`), which lays out an install in its place, runs `limen init` with the tests' fakes,
 * commits it and, from R-133 on, writes the published copy that the prompts read. A real project's guidance files are
 * copied over the test project and published again (`republish`), so the copy holds them. `env` is the test project's
 * environment, which the in-process reads of the ref's modules need (the install, root's account, the folder of the
 * copies), without its PATH and NODE_OPTIONS, which only the test project's child processes use.
 */
async function testProjectFixture(pkg, project) {
	const { path, make } = testProjectModule(pkg);
	const fixtures = await import(pathToFileURL(join(pkg, path)).href);
	const made = await fixtures[make]();
	const { root } = made;
	const env = Object.fromEntries(Object.entries(made.env).filter(([name]) => !CHILD_ONLY.has(name)));
	try {
		copyProject(project, root);
		if (project && (await promptsReadCopy(pkg))) {
			await publishAgain(fixtures, path, root, env.LIMEN_COPY_ROOT);
		}
		return { root, jobDir: probeJob(root), env, cleanup: made.cleanup };
	} catch (error) {
		await made.cleanup();
		throw error;
	}
}

/**
 * The first module of `TEST_PROJECT_MODULES` that the ref holds, with the name of its function that makes a test
 * project; a ref with none ends the measurement, which would otherwise have no fixture to measure.
 */
function testProjectModule(pkg) {
	const held = TEST_PROJECT_MODULES.find(({ path }) => existsSync(join(pkg, path)));
	if (held === undefined) {
		const paths = TEST_PROJECT_MODULES.map(({ path }) => path).join(", ");
		throw new Error(`the ref holds no module of its test project: none of ${paths}`);
	}
	return held;
}

/** Whether the ref's prompts read the published copy, by its `promptRoot` (from R-133 on). */
async function promptsReadCopy(pkg) {
	if (!existsSync(join(pkg, COPY_MODULE))) {
		return false;
	}
	const { promptRoot } = await import(pathToFileURL(join(pkg, COPY_MODULE)).href);
	return typeof promptRoot === "function";
}

/**
 * Publishes the test project's copy again with the ref's `republish` of the module `path`, so it holds the project's
 * files; a module without it ends the measurement, which would otherwise report every message without them (z. 1).
 */
async function publishAgain(fixtures, path, root, folder) {
	if (typeof fixtures.republish !== "function") {
		throw new Error(`${path} exports no republish, so the copy the prompts read would lack the project's files`);
	}
	await fixtures.republish(root, folder);
}

function setEnv(values) {
	for (const [name, value] of Object.entries(values)) {
		if (value === undefined) {
			delete process.env[name];
		} else {
			process.env[name] = value;
		}
	}
}

/** Installs a hook against a stub engine API; returns its handlers, by event in their order, and its tools. */
async function install(pkg, hook) {
	const handlers = new Map();
	const tools = [];
	const api = {
		on: (event, handler) => handlers.set(event, [...(handlers.get(event) ?? []), handler]),
		registerTool: (tool) => tools.push(tool),
		sendMessage: () => undefined,
		sendUserMessage: () => undefined,
		appendEntry: () => undefined,
		// Pi's `registerEntryRenderer`, which the communication hook calls from R-073 on; the stub draws no chat.
		registerEntryRenderer: () => undefined,
	};
	const module = await import(pathToFileURL(join(pkg, "hook", hook)).href);
	await module.default(api);
	return { handlers, tools };
}

/**
 * One session of the communication hook: the first prompt and a second ordinary prompt. The difference between the
 * two cues is what enters once per session (the job's note start, up to R-042); `system` is the system prompt the
 * first returned, which a ref from R-039 on never returns. The cue's handler is the hook's first for the event: from
 * R-110 on, the change notice's and the board digest's follow it (D-120), and M-01 counts only the context message and
 * the cue (`plan.md` → `## Measurement`), so they are not measured.
 */
async function session(pkg, root, prompt) {
	const { handlers } = await install(pkg, "communication.ts");
	const [start] = handlers.get("before_agent_start");
	const first = (await start({ prompt, systemPrompt: "" }, { cwd: root })) ?? {};
	const second = (await start({ prompt, systemPrompt: "" }, { cwd: root })) ?? {};
	const firstCue = first.message?.content ?? "";
	const cue = second.message?.content ?? "";
	return {
		system: first.systemPrompt ?? "",
		cue,
		once: firstCue.length > cue.length ? firstCue.slice(cue.length) : "",
	};
}

/**
 * The Limen block or a context message split at its `## Label (path)` headings; text before the first is
 * "(unlabelled)".
 */
export function sections(system) {
	return system
		.split(/\n\n(?=## )/)
		.filter(Boolean)
		.map((part) => ({ label: part.startsWith("## ") ? part.split("\n")[0].slice(3) : "(unlabelled)", text: part }));
}

async function finishTool(pkg) {
	const { tools } = await install(pkg, "finish.ts");
	return tools.map(({ name, description, parameters }) => JSON.stringify({ name, description, parameters })).join("");
}

/**
 * The job's task-note texts of one event each, the check before the finish and the steer's appendix, for a ref that
 * has the module; undefined for a ref from R-042 on, which cut it.
 */
async function noteEvents(pkg, jobDir) {
	if (!existsSync(join(pkg, NOTE_MODULE))) {
		return undefined;
	}
	const notes = await import(pathToFileURL(join(pkg, NOTE_MODULE)).href);
	return {
		noteCheck: typeof notes.noteCheck === "function" ? notes.noteCheck(jobDir, false) : undefined,
		noteSteer: typeof notes.noteSteer === "function" ? notes.noteSteer(jobDir) : undefined,
	};
}

function preamble(pkg, root, role) {
	for (const path of [join(root, ".agents/limen", `${role}.md`), join(pkg, "templates", `${role}.md`)]) {
		if (existsSync(path)) {
			return readFileSync(path, "utf8");
		}
	}
	return undefined;
}

/** The ref's `resolvePreamble`, from the first of `PREAMBLE_MODULES` that exports it. */
async function preambleResolver(pkg) {
	for (const path of PREAMBLE_MODULES.filter((path) => existsSync(join(pkg, path)))) {
		const { resolvePreamble } = await import(pathToFileURL(join(pkg, path)).href);
		if (typeof resolvePreamble === "function") {
			return resolvePreamble;
		}
	}
	throw new Error(`no module of ${PREAMBLE_MODULES.join(", ")} exports resolvePreamble`);
}

/**
 * Whether the ref runs the bridge of `JOB_ROUTE` isolated, by its own `runsBridgeIsolated`, as its spawn builds a job's
 * message (`jobAudience`): from R-048 on it does, so a project's AGENTS.md is a part of every job's message; a ref
 * without the function (before R-040) builds no such part.
 */
async function jobRouteIsolated(pkg) {
	if (!existsSync(join(pkg, ENGINE_MODULE))) {
		return false;
	}
	const { engineRoute, runsBridgeIsolated } = await import(pathToFileURL(join(pkg, ENGINE_MODULE)).href);
	if (typeof engineRoute !== "function" || typeof runsBridgeIsolated !== "function") {
		return false;
	}
	return runsBridgeIsolated(engineRoute(JOB_ROUTE.provider, JOB_ROUTE.model));
}

/**
 * The context message of the coordinator and of each role, from the ref's own module, each job role's preamble chosen
 * as its spawn chooses it (`resolvePreamble`) and its bridge's isolation as the seat's job route gives it
 * (`jobRouteIsolated`); the fixture without `--project` has no AGENTS.md, so each message stays its reference file of
 * test/runtime/context-message.test.ts. A ref before R-040 has no such field and ignores it.
 */
async function contextMessages(pkg, root, roles) {
	const { contextMessage } = await import(pathToFileURL(join(pkg, CONTEXT_MODULE)).href);
	const resolvePreamble = await preambleResolver(pkg);
	const bridgeIsolated = await jobRouteIsolated(pkg);
	const messages = { coordinator: contextMessage(root, { session: "coordinator" }) };
	for (const role of roles) {
		const preamble = resolvePreamble(root, role);
		messages[`job ${role}`] = contextMessage(root, { session: "job", role, preamble, bridgeIsolated });
	}
	return messages;
}

/**
 * Measures every role at `ref`; `project` optionally points at a real project to copy guidance files from. The form
 * is `message` for a ref with the context message module and `system` for an older one.
 */
export async function measureRoles(ref, project) {
	const dir = mkdtempSync(join(tmpdir(), "limen-size-"));
	let made;
	try {
		const pkg = extract(ref, dir);
		const roles = rolesOf(readdirSync(join(pkg, "templates")));
		const installed = existsSync(join(pkg, ENGINE_INSTALL_MODULE));
		made = installed ? await testProjectFixture(pkg, project) : fixture(pkg, dir, project);
		const { root, jobDir } = made;
		setEnv({ ...made.env, LIMEN_PACKAGE: pkg, ...Object.fromEntries(JOB_ENV.map((name) => [name, undefined])) });
		const form = existsSync(join(pkg, CONTEXT_MODULE)) ? "message" : "system";
		const messages = form === "message" ? await contextMessages(pkg, root, roles) : undefined;
		const coordinator = await session(pkg, root, "Hello.");
		const wake = await session(pkg, root, 'Limen job "probe" finished.');
		setEnv({ LIMEN_JOB: "1", LIMEN_JOB_ID: JOB_ID, LIMEN_CONTEXT_ROOT: root });
		const job = await session(pkg, root, "Implement the ticket.");
		const tool = await finishTool(pkg);
		const events = await noteEvents(pkg, jobDir);
		const preambles = Object.fromEntries(roles.map((role) => [role, preamble(pkg, root, role)]));
		const search = spawnSync("jg", ["--help"]).status === 0;
		return { form, roles, messages, coordinator, wake, job, tool, events, preambles, search };
	} finally {
		setEnv({ ...Object.fromEntries(JOB_ENV.map((name) => [name, undefined])) });
		try {
			await made?.cleanup();
		} finally {
			rmSync(dir, { recursive: true, force: true });
		}
	}
}
