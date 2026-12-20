// The repository as a whole: the scans of its code, its texts, its tests and its layout below its top folders.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import {
	chmod,
	lstat,
	mkdir,
	mkdtemp,
	readdir,
	readFile,
	realpath,
	rename,
	rm,
	symlink,
	writeFile,
} from "node:fs/promises";
import { tmpdir } from "node:os";
import { basename, dirname, join, posix, relative } from "node:path";
import test, { type TestContext } from "node:test";
import ts from "typescript";
import { object, parseJson, string } from "../src/boundary.ts";
import { ENVIRONMENT } from "../src/config.ts";
import { generalHelp } from "../src/help.ts";
import { limitMilliseconds } from "../src/limit-registry.ts";
import { SHARED_CODES, throughRunner } from "../src/operation.ts";
import { REGISTRY } from "../src/registry.ts";
import { coordinatorHooks } from "../src/runtime/coordinator-session.ts";
import { hookSet } from "../src/runtime/hook-set.ts";
import { checkedJson, stringsByName } from "./checked-json.ts";
import { testCases, thrownCodes } from "./coverage.ts";
import { type Indexes, identifierPattern, type KindName, readIndexes, resolves } from "./identifiers.ts";
import { importsOf } from "./imports.ts";
import { knownFiles, knownFilesBelow } from "./known-files.ts";

// The fixture's git and the listing of the repository must not depend on the laptop's own git configuration.
process.env.GIT_CONFIG_GLOBAL = "/dev/null";
process.env.GIT_CONFIG_NOSYSTEM = "1";

const root = new URL("..", import.meta.url).pathname;

/** The basename of every TypeScript file of the repository at `repo`. */
async function typeScriptNames(repo: string): Promise<string[]> {
	return (await knownFiles(repo)).filter((path) => path.endsWith(".ts")).map((path) => basename(path));
}

test("runtime remains dependency-free and TypeScript basenames stay unambiguous", async () => {
	// Read by a validator of src/boundary.ts, so no type rests on what JSON.parse gives (T-27 (2)).
	const text = await readFile(join(root, "package.json"), "utf8");
	const dependencies = parseJson("package.json", text, (value, field) => object()(value, field).get("dependencies"));
	assert.deepEqual(dependencies, {});
	const names = await typeScriptNames(root);
	assert.equal(new Set(names).size, names.length, "TypeScript basenames must be unique");
});

// A-098: with --test-force-exit, Node ends a file's process once its last test has finished, while its reports can
// still wait in that process's stdout queue, so a run can pass with part of its tests unreported (R-158's outcome.md).
test("A-098: no node --test command among package.json's scripts carries --test-force-exit", async () => {
	const text = await readFile(join(root, "package.json"), "utf8");
	const scripts = checkedJson("package.json", text, (value, field) => {
		const named = object()(object()(value, field).get("scripts"), "scripts");
		return [...named].map(([name, script]) => string(script, `scripts.${name}`));
	});
	const commands = scripts.flatMap((script) => script.split("&&").map((part) => part.trim()));
	const forced = commands.filter(
		(command) => command.startsWith("node --test") && command.includes("--test-force-exit"),
	);
	assert.deepEqual(forced, []);
});

/** The repository's CI workflow, which runs the gate on GitHub's runner (A-120). */
const CI_WORKFLOW = ".github/workflows/check.yml";

/** A key of a YAML text: the value on the key's own line, and the lines of the block below it. */
type YamlKey = { readonly value: string; readonly lines: readonly string[] };

/** The number of spaces that start `line`. */
function indentOf(line: string): number {
	return line.length - line.trimStart().length;
}

/**
 * The key at `path` in the YAML text `text`, or undefined when a key of the path is not there. It reads a mapping in
 * block form by indentation alone, past blank lines, comment lines and a value's trailing comment, which is the form
 * of the CI workflow; one file of configuration needs no YAML parser (T-12).
 */
function yamlKey(text: string, path: readonly string[]): YamlKey | undefined {
	let lines = text.split("\n").filter((line) => line.trim() !== "" && !line.trimStart().startsWith("#"));
	let value = "";
	for (const key of path) {
		const level = Math.min(...lines.map(indentOf));
		const at = lines.findIndex((line) => indentOf(line) === level && line.trimStart().startsWith(`${key}:`));
		if (at === -1) {
			return undefined;
		}
		const end = lines.findIndex((line, index) => index > at && indentOf(line) <= level);
		value = (lines[at] ?? "")
			.trimStart()
			.slice(key.length + 1)
			.replace(/\s#.*$/, "")
			.trim();
		lines = lines.slice(at + 1, end === -1 ? undefined : end);
	}
	return { value, lines };
}

test("the workflow reader gives a key's value and block by indentation, past comments, and no key of another block", () => {
	const text = [
		"on:",
		"  # Which pushes run the check.",
		"  push:",
		"    branches: [main] # one branch",
		"  pull_request:",
		"",
		"jobs:",
		"  check:",
		"    timeout-minutes: 30 # the job's limit",
		"    steps:",
		"      - run: npm ci",
	].join("\n");
	assert.deepEqual(
		[
			yamlKey(text, ["on", "push"]),
			yamlKey(text, ["on", "pull_request"]),
			yamlKey(text, ["jobs", "check", "timeout-minutes"]),
			yamlKey(text, ["push"]),
			yamlKey(text, ["jobs", "branches"]),
		],
		[
			{ value: "", lines: ["    branches: [main] # one branch"] },
			{ value: "", lines: [] },
			{ value: "30", lines: [] },
			undefined,
			undefined,
		],
	);
});

// AU-228: a person, an agent and CI run one gate command, after an install from the lockfile alone.
test("A-120: the CI workflow's job runs npm ci and then npm run check, a script of package.json", async () => {
	const workflow = await readFile(join(root, CI_WORKFLOW), "utf8");
	const steps = yamlKey(workflow, ["jobs", "check", "steps"])?.lines ?? [];
	const runs = steps.flatMap((line) => /^\s*(?:-\s+)?run:\s*(.+)$/.exec(line)?.[1] ?? []);
	const text = await readFile(join(root, "package.json"), "utf8");
	const scripts = checkedJson("package.json", text, (value, field) =>
		stringsByName(object()(value, field).get("scripts"), "scripts"),
	);
	// The step that makes the installed Node its owner's alone runs no npm command (A-123).
	assert.deepEqual(
		{ runs: runs.filter((run) => run.startsWith("npm ")), check: Object.hasOwn(scripts, "check") },
		{ runs: ["npm ci", "npm run check"], check: true },
	);
});

// D-285 (3): a push of any branch, the rebuild's included, runs the check, so the runner's time and result are known
// before main moves, and a branch made after the rebuild is checked on its push (R-269, Decision 2).
test("A-120: the CI workflow's push trigger has no filter, so a push of any branch runs the check", async () => {
	const workflow = await readFile(join(root, CI_WORKFLOW), "utf8");
	assert.deepEqual(yamlKey(workflow, ["on", "push"]), { value: "", lines: [] });
});

// D-284: the tests took up to 32.8 minutes on 12 cores, and the runner of a public repository has 4, so the job's
// limit leaves room for about three and a half times as long (R-269, Decision 1).
test("A-120: the CI workflow's job may run for at least 120 minutes", async () => {
	const workflow = await readFile(join(root, CI_WORKFLOW), "utf8");
	const limit = yamlKey(workflow, ["jobs", "check", "timeout-minutes"])?.value;
	assert.ok(Number(limit) >= 120, `timeout-minutes is ${limit}`);
});

/** The name of the CI workflow's step that takes the write right of group and others from the installed Node. */
const NODE_STEP = "Make the installed Node writable by its owner alone";

/**
 * The steps of the CI workflow's job in their order, each a YAML mapping of its own that the workflow reader reads: the
 * lines of its item in the list of steps, with the item's dash made a space.
 */
function workflowSteps(workflow: string): string[] {
	const lines = yamlKey(workflow, ["jobs", "check", "steps"])?.lines ?? [];
	const level = Math.min(...lines.map(indentOf));
	const steps: string[][] = [];
	for (const line of lines) {
		if (indentOf(line) === level && line.trimStart().startsWith("- ")) {
			steps.push([line.replace("- ", "  ")]);
		} else {
			steps.at(-1)?.push(line);
		}
	}
	return steps.map((step) => step.join("\n"));
}

/** The index in `steps` of the first step whose key `key` has a value that `holds` accepts, or -1 when none has. */
function stepIndex(steps: readonly string[], key: string, holds: (value: string) => boolean): number {
	return steps.findIndex((step) => {
		const value = yamlKey(step, [key])?.value;
		return value !== undefined && holds(value);
	});
}

// A-025 refuses a Node that its group or others can write, and the Node that setup-node installs on GitHub's runner is
// mode 777, so every test that runs a Limen process failed there with ENGINE_UNSAFE (A-123).
test("A-123: the CI workflow makes the installed Node writable by its owner alone after setup-node and before npm run check", async () => {
	const steps = workflowSteps(await readFile(join(root, CI_WORKFLOW), "utf8"));
	const setup = stepIndex(steps, "uses", (value) => value.startsWith("actions/setup-node@"));
	const node = stepIndex(steps, "name", (value) => value === NODE_STEP);
	const check = stepIndex(steps, "run", (value) => value === "npm run check");
	assert.deepEqual([setup >= 0, setup < node, node < check], [true, true, true], `steps ${setup}, ${node}, ${check}`);
});

/** The mode bits of every entry below `folder`, by its path relative to `folder`, as octal text. */
async function modesBelow(folder: string): Promise<Record<string, string>> {
	const paths = (await readdir(folder, { recursive: true })).toSorted();
	const modes = paths.map(
		async (path) => [path, ((await lstat(join(folder, path))).mode & 0o777).toString(8)] as const,
	);
	return Object.fromEntries(await Promise.all(modes));
}

// A-123: the step finds the installed Node from the real path of the node on PATH, not from a fixed folder, and takes
// the right from that Node's folder alone, so it reaches no other file of the runner.
test("A-123: the CI workflow's Node step takes the write right of group and others from the folder of the Node that node's real path names, and from nothing outside it", async (t) => {
	const steps = workflowSteps(await readFile(join(root, CI_WORKFLOW), "utf8"));
	const step = steps[stepIndex(steps, "name", (value) => value === NODE_STEP)] ?? "";
	const block = yamlKey(step, ["run"])?.lines ?? [];
	const script = block.map((line) => line.slice(Math.min(...block.map(indentOf)))).join("\n");
	const top = await realpath(await mkdtemp(join(tmpdir(), "limen-structure-node-")));
	t.after(() => rm(top, { recursive: true, force: true }));
	for (const folder of ["cache", "cache/node", "cache/node/24", "cache/node/24/x64", "cache/node/24/x64/bin", "path"]) {
		await mkdir(join(top, folder));
		await chmod(join(top, folder), 0o777);
	}
	for (const file of ["cache/node/24/x64/bin/node", "cache/node/24/notes"]) {
		await writeFile(join(top, file), "");
		await chmod(join(top, file), 0o777);
	}
	await symlink(join(top, "cache/node/24/x64/bin/node"), join(top, "path/node"));
	execFileSync("bash", ["-e", "-c", script], { cwd: top, env: { PATH: `${join(top, "path")}:/usr/bin:/bin` } });
	assert.deepEqual(await modesBelow(top), {
		cache: "777",
		"cache/node": "777",
		"cache/node/24": "777",
		"cache/node/24/notes": "777",
		"cache/node/24/x64": "755",
		"cache/node/24/x64/bin": "755",
		"cache/node/24/x64/bin/node": "755",
		path: "777",
		"path/node": "777",
	});
});

/** A new git repository in the OS temporary folder, removed after the test, with `files` written into it. */
async function fixtureRepo(t: TestContext, files: readonly string[]): Promise<string> {
	const repo = await realpath(await mkdtemp(join(tmpdir(), "limen-structure-")));
	t.after(() => rm(repo, { recursive: true, force: true }));
	execFileSync("git", ["init", "-q"], { cwd: repo });
	for (const path of files) {
		await mkdir(dirname(join(repo, path)), { recursive: true });
		await writeFile(join(repo, path), "export {};\n");
	}
	return repo;
}

test("an ignored TypeScript file whose basename repeats a tracked one is not counted by the basename check", async (t) => {
	const repo = await fixtureRepo(t, ["tracked/name.ts", "untracked/other.ts", "vendor/name.ts"]);
	await writeFile(join(repo, ".gitignore"), "vendor/\n");
	execFileSync("git", ["add", ".gitignore", "tracked/name.ts"], { cwd: repo });
	assert.deepEqual((await typeScriptNames(repo)).sort(), ["name.ts", "other.ts"]);
});

test("a tracked TypeScript file deleted from the working tree and an untracked one of the same basename count once", async (t) => {
	const repo = await fixtureRepo(t, ["old/name.ts"]);
	execFileSync("git", ["add", "old/name.ts"], { cwd: repo });
	// A plain `mv` leaves the old path in the index and the new one untracked.
	await mkdir(join(repo, "new"));
	await rename(join(repo, "old", "name.ts"), join(repo, "new", "name.ts"));
	assert.deepEqual(await typeScriptNames(repo), ["name.ts"]);
});

/** The files git knows below each of `folders` of the repository at `repo` (D-032, D-075). */
function filesIn(folders: readonly string[], repo = root): Promise<string[]> {
	return knownFilesBelow(repo, folders);
}

test("the walks of the scans read no file git ignores, such as an editor's swap file in a scanned folder", async (t) => {
	const repo = await fixtureRepo(t, ["seat/tool.ts", "seat/.tool.ts.swp", "src/a.ts", "src/.a.ts.swp", "docs/b.ts"]);
	await writeFile(join(repo, ".gitignore"), ".*.swp\n");
	execFileSync("git", ["add", ".gitignore", "seat/tool.ts"], { cwd: repo });
	assert.deepEqual((await filesIn(["seat", "src", "bin"], repo)).map((path) => relative(repo, path)).sort(), [
		"seat/tool.ts",
		"src/a.ts",
	]);
});

test("D-010: no file in seat/ or bin/ is a shell script ending in .sh", async () => {
	const scripts = (await filesIn(["seat", "bin"])).filter((path) => path.endsWith(".sh"));
	assert.deepEqual(scripts, [], `shell scripts: ${scripts.map((path) => relative(root, path)).join(", ")}`);
});

// Gate 2 §7 D3 (audit.md): with static imports only, a process loads all of its code when it starts, so one process
// runs one version of the code. A job's finalize path can start a new `bin/limen` (`src/job/record.ts:53`,
// `startGroupAdvance` of `src/job/group-registry.ts`), which loads what `/opt/limen` holds then, so the guard against a
// job that runs across a deployment is the running-job refusal of `seat/deploy.ts`, not this scan. `bin/limen` imports
// `src/main.ts` dynamically before any job code runs, and is outside the scan. The one exception is the seam of the
// core's ticket checks to the Picture module (A-048, R-061 Decision 2), which a job's end never reaches (the test
// below).
const DYNAMIC_IMPORT = "src/spec/map-check.ts";
test("no TypeScript file in src/ or hook/ loads a module with a dynamic import, but the Picture seam of the ticket checks", async () => {
	const dynamic: string[] = [];
	for (const path of (await filesIn(["src", "hook"])).filter((file) => file.endsWith(".ts"))) {
		if (/\bimport\s*\(/.test(await readFile(path, "utf8"))) {
			dynamic.push(relative(root, path));
		}
	}
	assert.deepEqual(dynamic, [DYNAMIC_IMPORT]);
});

// Gate 2 §7 D3 holds for the exception: the code a job's end runs (src/job/finalize.ts) never imports it.
test("a job's end reaches the Picture seam of the ticket checks through none of its imports", async () => {
	const sources = new Map((await knownSources(["src"])).map(({ path, text }) => [path, text]));
	const seen = new Set(["src/job/finalize.ts"]);
	for (const file of seen) {
		for (const { module, typeOnly } of importsOf(file, sources.get(file) ?? "")) {
			const target = module === undefined || typeOnly ? undefined : importedFile(file, module);
			if (target !== undefined && sources.has(target)) {
				seen.add(target);
			}
		}
	}
	assert.deepEqual([seen.size > 1, seen.has(DYNAMIC_IMPORT)], [true, false]);
});

// A-048: tickets and the board are core without Picture: no core file imports src/picture/, and the core reaches the
// Picture module's map check only through one import call, in the one file of src/spec/ that runs it when it is on.
const PICTURE = "src/picture/";
/** The files that may import the Picture module: its own, and its command. */
const PICTURE_SIDE = (path: string) => path.startsWith(PICTURE) || path === "src/commands/picture.ts";

/** Each import of a file of src/picture/ by a file of src/ or hook/, as `<file>: <form> <module>`. */
async function pictureImports(): Promise<{ readonly file: string; readonly form: string; readonly module: string }[]> {
	const found: { file: string; form: string; module: string }[] = [];
	for (const path of await filesIn(["src", "hook"])) {
		const file = relative(root, path);
		if (!file.endsWith(".ts")) {
			continue;
		}
		for (const { form, module } of importsOf(file, await readFile(path, "utf8"))) {
			const target = module?.startsWith(".") ? relative(root, join(dirname(path), module)) : undefined;
			if (target?.startsWith(PICTURE)) {
				found.push({ file, form, module: target });
			}
		}
	}
	return found;
}

test("A-048: no file of src/ outside the Picture module and its command, and no file of hook/, imports src/picture/ statically", async () => {
	const statics = (await pictureImports()).filter(({ file, form }) => form !== "call" && !PICTURE_SIDE(file));
	assert.deepEqual(statics, []);
});

test("A-048: the one import call of a Picture file stands in src/spec/map-check.ts", async () => {
	const calls = (await pictureImports()).filter(({ form }) => form === "call");
	assert.deepEqual(calls, [{ file: "src/spec/map-check.ts", form: "call", module: "src/picture/ticket-map.ts" }]);
});

/** The text of each file below `folders` that git knows and the working tree holds, by its path from the root. */
async function knownSources(
	folders: readonly string[],
	repo = root,
): Promise<ReadonlyArray<{ path: string; text: string }>> {
	const paths = await filesIn(folders, repo);
	return Promise.all(paths.map(async (path) => ({ path: relative(repo, path), text: await readFile(path, "utf8") })));
}

/** Whether the file at `path` is code a scan parses: TypeScript or JavaScript by its extension, or a script with none. */
function isCode(path: string): boolean {
	return /\.(?:ts|mts|js|mjs)$/.test(path) || !basename(path).includes(".");
}

/**
 * Each place `literal` stands in the text of `files`, as `<path>:<line>`, once for each time it stands on that line: a
 * scan that asserts none names every site it finds.
 */
function literalSites(files: readonly Code[], literal: string): string[] {
	return files.flatMap(({ path, text }) =>
		text.split("\n").flatMap((line, index) =>
			line
				.split(literal)
				.slice(1)
				.map(() => `${path}:${index + 1}`),
		),
	);
}

// D-028: a command that sets the exit code and returns would print the success line, and a timer that ends the
// process skips it, so only the wrapper (`main`) and the entry point decide the exit code, within T-02's classes.
test("T-02: process.exitCode and process.exit appear in src/, hook/ and bin/ only in src/main.ts and bin/limen, with literal codes 0-5", async () => {
	const elsewhere: string[] = [];
	const outside: string[] = [];
	for (const { path, text } of await knownSources(["src", "hook", "bin"])) {
		if (text.includes("process.exit") && path !== "src/main.ts" && path !== "bin/limen") {
			elsewhere.push(path);
		}
		for (const match of text.matchAll(/process\.exit(?:Code\s*=\s*|\(\s*)(\d+)/g)) {
			if (Number(match[1]) > 5) {
				outside.push(`${path}: ${match[0]}`);
			}
		}
	}
	assert.deepEqual({ elsewhere, outside }, { elsewhere: [], outside: [] });
});

// T-25: one module writes the final line, so its shape cannot drift between commands; the scan finds a writer
// elsewhere by the start of the object it serialises.
test("T-26 (4): only src/outcome.ts builds the final line in src/, hook/ and bin/", async () => {
	const builders = (await knownSources(["src", "hook", "bin"]))
		.filter(({ path, text }) => path !== "src/outcome.ts" && /JSON\.stringify\(\{ ?class/.test(text))
		.map(({ path }) => path);
	assert.deepEqual(builders, []);
});

// T-01, T-02: a refusal is a typed error with its class, code and next, so no code of src/ or hook/ throws a plain
// `Error`; a value that is no `LimenError` ends a command as `failureOf` of src/outcome.ts maps it, a system error the
// environment's and any other an internal error (D-269 (3), (5)).
test("T-01: no file of src/ or hook/ throws new Error(", async () => {
	assert.deepEqual(literalSites(await knownSources(["src", "hook"]), "throw new Error("), []);
});

// T-38, D-070 (2): every change command goes through the runner of src/operation.ts. The mark is read from the code: a
// handler goes through the runner when `operationHandler` made it, and that handler fails any run that returns without
// reaching the runner, so no command is exempt (D-039).
test("T-38: every change command goes through the runner", () => {
	const outside = REGISTRY.filter((entry) => entry.kind === "change" && !throughRunner(entry.handler)).map(
		(entry) => entry.name,
	);
	assert.deepEqual(outside.sort(), []);
});

/** The folders whose code runs as Limen. */
const RUNTIME = ["src", "hook", "bin", "seat"] as const;

// T-27 (2): data from outside becomes a typed value only in src/boundary.ts, through its validators.
test("T-27: no file of src/, hook/, bin/ or seat/ but src/boundary.ts holds JSON.parse", async () => {
	const files = (await knownSources(RUNTIME)).filter(({ path }) => path !== "src/boundary.ts");
	assert.deepEqual(literalSites(files, "JSON.parse"), []);
});

/** Finds the part of a regular expression's text that matches a digit: `\d`, or a class with `0-9`. */
const DIGIT = /\\d|0-9/;

/**
 * Whether the code of the file `path`, whose text is `text`, names the vision, by its path `spec/vision.md` in a string
 * or by a name that holds VISION, and whether it holds a regular expression that matches a digit, as a literal or as
 * the pattern given to RegExp; comments count for neither.
 */
function visionAndDigits(path: string, text: string): { readonly vision: boolean; readonly digits: boolean } {
	let vision = false;
	let digits = false;
	const visit = (node: ts.Node): void => {
		if (ts.isStringLiteral(node) || ts.isTemplateLiteralToken(node)) {
			vision ||= node.text.includes("spec/vision.md");
		} else if (ts.isIdentifier(node)) {
			vision ||= node.text.includes("VISION");
		} else if (ts.isRegularExpressionLiteral(node)) {
			digits ||= DIGIT.test(node.text);
		} else if (
			(ts.isNewExpression(node) || ts.isCallExpression(node)) &&
			ts.isIdentifier(node.expression) &&
			node.expression.text === "RegExp"
		) {
			const [pattern] = node.arguments ?? [];
			digits ||= pattern !== undefined && ts.isStringLiteralLike(pattern) && DIGIT.test(pattern.text);
		}
		ts.forEachChild(node, visit);
	};
	visit(ts.createSourceFile(path, text, ts.ScriptTarget.Latest, true));
	return { vision, digits };
}

// T-11 → Check: the test-line cap is the owner's `testLineCap` in the limits file, so no module takes a number out of
// the vision's text any more. The one module left that reads the old sentence's number is the migrate report (R-062
// Change 5), which prints it for the owner to set and takes no setting from it; the scan must still find that one.
const VISION_NUMBER_READER = "src/project/owner-drift.ts";
test("T-11: no module of src/, hook/, bin/ or seat/ but the migrate report names the vision and matches a digit with a regular expression", async () => {
	const readers = (await knownSources(RUNTIME))
		.filter(({ path, text }) => {
			const { vision, digits } = visionAndDigits(path, text);
			return vision && digits;
		})
		.map(({ path }) => path);
	assert.deepEqual(readers, [VISION_NUMBER_READER]);
});

/**
 * A cast in a file, a type assertion or a declared type that takes what `JSON.parse` gives (`typedParse`): where it is,
 * its text, and whether it is `as unknown as`.
 */
type Cast = { readonly path: string; readonly line: number; readonly text: string; readonly unknownAs: boolean };

/** The expression `node` stands for inside any parentheses. */
function unwrapped(node: ts.Expression): ts.Expression {
	let inner = node;
	while (ts.isParenthesizedExpression(inner)) {
		inner = inner.expression;
	}
	return inner;
}

/** `value as unknown as T`: an `as` whose operand, inside any parentheses, is an `as unknown`. */
function isUnknownAs(cast: ts.AsExpression | ts.TypeAssertion): boolean {
	const operand = unwrapped(cast.expression);
	return ts.isAsExpression(cast) && ts.isAsExpression(operand) && operand.type.kind === ts.SyntaxKind.UnknownKeyword;
}

/** Whether `node`, inside any parentheses, is a call of `JSON.parse`. */
function isJsonParse(node: ts.Expression | undefined): boolean {
	const call = node === undefined ? undefined : unwrapped(node);
	return (
		call !== undefined &&
		ts.isCallExpression(call) &&
		ts.isPropertyAccessExpression(call.expression) &&
		call.expression.getText() === "JSON.parse"
	);
}

/**
 * Whether the declared type `type` claims a type for what `JSON.parse` gives: any type but `unknown`, and for what an
 * async function gives, also any but `Promise<unknown>`, that function's `unknown`; a function that is not async and
 * declares `Promise<unknown>` claims a promise (R-082 Decision 3).
 */
function claimsType(type: ts.TypeNode | undefined, asyncReturn: boolean): boolean {
	if (type === undefined || type.kind === ts.SyntaxKind.UnknownKeyword) {
		return false;
	}
	const promised = asyncReturn && ts.isTypeReferenceNode(type) && type.typeName.getText() === "Promise";
	return !(promised && type.typeArguments?.[0]?.kind === ts.SyntaxKind.UnknownKeyword);
}

/** Whether the function `giver` is async, so what it returns is the value of the promise it gives. */
function isAsync(giver: ts.SignatureDeclaration): boolean {
	const modifiers = ts.canHaveModifiers(giver) ? ts.getModifiers(giver) : undefined;
	return (modifiers ?? []).some(({ kind }) => kind === ts.SyntaxKind.AsyncKeyword);
}

/**
 * The node by which a declared type takes the `any` of `JSON.parse` unchecked (R-256 Decision 1): a declaration of a
 * variable, a property or a parameter annotated so whose value is the call, a return of the call from the nearest
 * function declared so, or an arrow declared so whose body is the call; undefined for any other node.
 */
function typedParse(node: ts.Node): ts.Node | undefined {
	const declared = ts.isVariableDeclaration(node) || ts.isPropertyDeclaration(node) || ts.isParameter(node);
	if (declared && claimsType(node.type, false) && isJsonParse(node.initializer)) {
		return node;
	}
	if (ts.isReturnStatement(node) && isJsonParse(node.expression)) {
		const giver = ts.findAncestor(node.parent, ts.isFunctionLike);
		return giver !== undefined && claimsType(giver.type, isAsync(giver)) ? node : undefined;
	}
	const body = ts.isArrowFunction(node) && !ts.isBlock(node.body) && isJsonParse(node.body);
	return body && claimsType(node.type, isAsync(node)) ? node : undefined;
}

/**
 * Every cast of the TypeScript `text` at `path`: each `as` whose type is not `const`, each `<T>value`, and each
 * `JSON.parse` whose `any` a declared type takes (`typedParse`).
 */
function castsIn(path: string, text: string): Cast[] {
	const source = ts.createSourceFile(path, text, ts.ScriptTarget.Latest, true, ts.ScriptKind.TS);
	const casts: Cast[] = [];
	const add = (node: ts.Node, unknownAs: boolean): void => {
		const line = source.getLineAndCharacterOfPosition(node.getStart(source)).line + 1;
		casts.push({ path, line, text: node.getText(source), unknownAs });
	};
	const visit = (node: ts.Node): void => {
		if ((ts.isAsExpression(node) && !ts.isConstTypeReference(node.type)) || ts.isTypeAssertionExpression(node)) {
			add(node, isUnknownAs(node));
		}
		const typed = typedParse(node);
		if (typed !== undefined) {
			add(typed, false);
		}
		ts.forEachChild(node, visit);
	};
	visit(source);
	return casts;
}

/** A cast the scan does not count: its file, its text as written and the reason no validator or type guard serves. */
type CastException = { readonly path: string; readonly cast: string; readonly reason: string };
/**
 * The casts the scan does not count (T-27 (2)). The list is final and empty: R-254 and R-256 left no cast in the
 * code, so each cast scan below asserts none, and an entry whose cast its file no longer holds fails the staleness test.
 */
const CAST_EXCEPTIONS: readonly CastException[] = [];

/**
 * How a scan with a final exception list reads one file of it: `sites`, what the scan finds in the code `text` at
 * `path` with no exception; `keeps`, whether an entry of that file excuses a site; and `shown`, an entry in a finding.
 */
type ExceptionScan<Entry, Site> = {
	readonly sites: (path: string, text: string) => readonly Site[];
	readonly keeps: (entry: Entry, site: Site) => boolean;
	readonly shown: (entry: Entry) => string;
};

/**
 * Each entry of a final exception list whose site is gone, as `<path>: <entry>`: its file is not among `files`, the
 * code of each file by its path, or `scan` finds there no site the entry excuses. Such an entry excuses nothing, so it
 * would let a new site of its kind in its file pass unseen.
 */
function goneExceptions<Entry extends { readonly path: string }, Site>(
	files: ReadonlyMap<string, string>,
	exceptions: readonly Entry[],
	scan: ExceptionScan<Entry, Site>,
): string[] {
	return exceptions
		.filter((entry) => {
			const text = files.get(entry.path);
			return text === undefined || !scan.sites(entry.path, text).some((site) => scan.keeps(entry, site));
		})
		.map((entry) => `${entry.path}: ${scan.shown(entry)}`);
}

/** The cast scan as its staleness check reads it: an entry excuses each cast of its file whose text it names. */
const CAST_SCAN: ExceptionScan<CastException, Cast> = {
	sites: castsIn,
	keeps: (entry, cast) => entry.cast === cast.text,
	shown: (entry) => entry.cast,
};

/** The casts in the TypeScript files below `folders`. */
async function castsBelow(folders: readonly string[]): Promise<Cast[]> {
	return (await knownSources(folders))
		.filter(({ path }) => path.endsWith(".ts"))
		.flatMap(({ path, text }) => castsIn(path, text));
}

/** The casts the scan counts, those outside `CAST_EXCEPTIONS`, each as `<path>:<line>: <text>`. */
function counted(casts: readonly Cast[]): string[] {
	return casts
		.filter((cast) => !CAST_EXCEPTIONS.some((entry) => entry.path === cast.path && CAST_SCAN.keeps(entry, cast)))
		.map(({ path, line, text }) => `${path}:${line}: ${text}`);
}

test("the staleness check of a final exception list names an entry whose file is gone or holds no site it excuses, and skips one that does", () => {
	const files = new Map([["src/a.ts", "const n = said as number;\nconst s = said as string;\n"]]);
	const entry = (path: string, cast: string) => ({ path, cast, reason: "a fixture" });
	const entries = [
		entry("src/a.ts", "said as number"),
		entry("src/a.ts", "said as boolean"),
		entry("src/b.ts", "x as T"),
	];
	assert.deepEqual(goneExceptions(files, entries, CAST_SCAN), ["src/a.ts: said as boolean", "src/b.ts: x as T"]);
});

test("the cast scan finds as T, an angle-bracket assertion and as unknown as, and skips as const, import aliases and the word as in text", () => {
	const fixture = [
		'import { readFileSync as read } from "node:fs";',
		"// a comment that reads the value as a number",
		'const said = "the word as in a string";',
		'const fixed = ["a"] as const;',
		"const typed = JSON.parse(said) as number;",
		"const angled = <string>JSON.parse(said);",
		"const forced = said as unknown as number[];",
		"export { read as reader, fixed, typed, angled, forced };",
	].join("\n");
	assert.deepEqual(
		castsIn("fixture.ts", fixture).map(({ line, text, unknownAs }) => [line, text, unknownAs]),
		[
			[5, "JSON.parse(said) as number", false],
			[6, "<string>JSON.parse(said)", false],
			[7, "said as unknown as number[]", true],
			[7, "said as unknown", false],
		],
	);
});

// R-256 Decision 1: a declared type that takes what JSON.parse gives claims it unchecked, as `as` does, whether a
// declaration or a function's return declares it; a member read and an unannotated read claim no type. Promise<unknown>
// is the unknown of an async function alone: a function that is not async claims a promise (R-082 Decision 3).
test("the cast scan counts JSON.parse taken by a declared type, as a value or a return, a Promise<unknown> of a function that is not async included, and skips unknown, a member read and an unannotated read", () => {
	const fixture = [
		"const said = '[1]';",
		"const typed: number[] = JSON.parse(said);",
		"const wrapped: number[] = (JSON.parse(said));",
		"class Held { kept: number[] = JSON.parse(said); }",
		"function listed(): number[] {",
		"\treturn JSON.parse(said);",
		"}",
		"const arrow = (): number[] => JSON.parse(said);",
		"async function later(): Promise<number[]> {",
		"\treturn JSON.parse(said);",
		"}",
		"const open: unknown = JSON.parse(said);",
		"const member: number = JSON.parse(said).length;",
		"const bare = JSON.parse(said);",
		"function opened(): unknown {",
		"\treturn JSON.parse(said);",
		"}",
		"async function openLater(): Promise<unknown> {",
		"\treturn JSON.parse(said);",
		"}",
		"const inferred = () => JSON.parse(said);",
		"function outer(): number[][] {",
		"\treturn [said].map((text) => JSON.parse(text));",
		"}",
		"function promised(): Promise<unknown> {",
		"\treturn JSON.parse(said);",
		"}",
		"const pledged = (): Promise<unknown> => JSON.parse(said);",
		"export { typed, wrapped, Held, listed, arrow, later, open, member, bare, opened, openLater, inferred, outer };",
		"export { promised, pledged };",
	].join("\n");
	assert.deepEqual(
		castsIn("fixture.ts", fixture).map(({ line, text, unknownAs }) => [line, text, unknownAs]),
		[
			[2, "typed: number[] = JSON.parse(said)", false],
			[3, "wrapped: number[] = (JSON.parse(said))", false],
			[4, "kept: number[] = JSON.parse(said);", false],
			[6, "return JSON.parse(said);", false],
			[8, "(): number[] => JSON.parse(said)", false],
			[10, "return JSON.parse(said);", false],
			[26, "return JSON.parse(said);", false],
			[28, "(): Promise<unknown> => JSON.parse(said)", false],
		],
	);
});

// T-27 (2): only `as const` is free, and a cast is an `as` or `<T>value`, or a type annotation that takes what
// `JSON.parse` gives, `const x: T = JSON.parse(…)` or a return of it from a function declared to give a `T`, since
// both claim the same unchecked `any` (R-256 Decision 1). Data from outside goes through the validators of
// src/boundary.ts and test fixtures use `satisfies`, so the code holds no cast outside `CAST_EXCEPTIONS` (D-269 (3)).
test("T-27: no file of src/, hook/, bin/ or seat/ casts beyond as const, but the listed exceptions", async () => {
	assert.deepEqual(counted(await castsBelow(RUNTIME)), []);
});

test("T-27: no file of test/ casts beyond as const, but the listed exceptions", async () => {
	assert.deepEqual(counted(await castsBelow(["test"])), []);
});

test("T-27: each listed cast exception names a cast its file still holds", async () => {
	const files = new Map((await knownSources([...RUNTIME, "test"])).map(({ path, text }) => [path, text] as const));
	assert.deepEqual(goneExceptions(files, CAST_EXCEPTIONS, CAST_SCAN), []);
});

// `as unknown as` is never allowed, so the exception list does not apply to it.
test("T-27: no file in src/, hook/, bin/, seat/ or test/ casts a value as unknown as another type", async () => {
	const forced = (await castsBelow([...RUNTIME, "test"])).filter(({ unknownAs }) => unknownAs);
	assert.deepEqual(
		forced.map(({ path, line, text }) => `${path}:${line}: ${text}`),
		[],
	);
});

/** The module of T-01's best-effort functions, whose handlers the handler scan does not count. */
const SIDE_MODULE = "src/side.ts";
/** T-01's best-effort functions in `SIDE_MODULE`: `bestEffort`, and `bestEffortSync` for synchronous code (R-234 Decision 3). */
const BEST_EFFORT: ReadonlySet<string> = new Set(["bestEffort", "bestEffortSync"]);
/**
 * The codes of an expected condition (T-01): a missing path (`ENOENT`, `ENOTDIR`), a dead process (`ESRCH`), and an
 * exclusive claim that another process took (`EEXIST`, R-234 Decision 3 (3)).
 */
const ABSENCE_CODES: ReadonlySet<string> = new Set(["ENOENT", "ENOTDIR", "ESRCH", "EEXIST"]);
/**
 * The second code of a folder another process filled, which counts only beside `EEXIST` (R-236 Decision 3): rename(2)
 * and rmdir(2) give either for one, and an `ENOTEMPTY` alone says no more than that some folder is not empty.
 */
const FILLED = "ENOTEMPTY";
/** The mark of a `missingPath` term among the codes of a chain of terms. */
const MISSING = Symbol("missingPath");

/** Whether `node`, inside any parentheses, is the identifier `name`; never when `name` is undefined. */
function isNamed(node: ts.Expression | undefined, name: string | undefined): boolean {
	const inner = node === undefined ? undefined : unwrapped(node);
	return name !== undefined && inner !== undefined && ts.isIdentifier(inner) && inner.text === name;
}

/** Whether `node` reads the code of the error named `name`: `codeOf(name)` or `name.code`. */
function readsCode(node: ts.Expression, name: string | undefined): boolean {
	const inner = unwrapped(node);
	if (ts.isPropertyAccessExpression(inner)) {
		return inner.name.text === "code" && isNamed(inner.expression, name);
	}
	if (!(ts.isCallExpression(inner) && ts.isIdentifier(inner.expression) && inner.expression.text === "codeOf")) {
		return false;
	}
	return inner.arguments.length === 1 && isNamed(inner.arguments[0], name);
}

/**
 * The code the term `node` tests the caught error named `name` for: `hasCode(name, c)`, `codeOf(name) === c` or
 * `name.code === c`; undefined for any other term.
 */
function testedCode(node: ts.Expression, name: string | undefined): string | undefined {
	const literal = (code: ts.Expression | undefined): string | undefined => {
		const inner = code === undefined ? undefined : unwrapped(code);
		return inner !== undefined && ts.isStringLiteralLike(inner) ? inner.text : undefined;
	};
	if (ts.isBinaryExpression(node)) {
		const compares = node.operatorToken.kind === ts.SyntaxKind.EqualsEqualsEqualsToken && readsCode(node.left, name);
		return compares ? literal(node.right) : undefined;
	}
	if (!(ts.isCallExpression(node) && ts.isIdentifier(node.expression) && node.expression.text === "hasCode")) {
		return undefined;
	}
	const [error, code, ...rest] = node.arguments;
	return rest.length === 0 && isNamed(error, name) ? literal(code) : undefined;
}

/** Whether the term `node` is `missingPath(name)`. */
function isMissingPath(node: ts.Expression, name: string | undefined): boolean {
	if (!(ts.isCallExpression(node) && ts.isIdentifier(node.expression) && node.expression.text === "missingPath")) {
		return false;
	}
	const [error, ...rest] = node.arguments;
	return rest.length === 0 && isNamed(error, name);
}

/** The terms of `node`'s chain of the binary `operator` (`||` or `&&`), each inside its parentheses, in their order. */
function chainTerms(node: ts.Expression, operator: ts.SyntaxKind): ts.Expression[] {
	const inner = unwrapped(node);
	return ts.isBinaryExpression(inner) && inner.operatorToken.kind === operator
		? [...chainTerms(inner.left, operator), ...chainTerms(inner.right, operator)]
		: [inner];
}

/**
 * Whether the terms `terms`, joined by `||`, are an absence check of the caught error named `name`: each is
 * `missingPath(name)` or a test of a code of `ABSENCE_CODES`, or a test of `FILLED` while another term tests
 * `EEXIST`, the pair rename(2) and rmdir(2) give for a folder another process filled (R-236 Decision 3).
 */
function areAbsenceTerms(terms: readonly ts.Expression[], name: string | undefined): boolean {
	const codes = terms.map((term) => (isMissingPath(term, name) ? MISSING : testedCode(term, name)));
	const filled = codes.includes("EEXIST");
	return codes.every(
		(code) => code === MISSING || (code !== undefined && (ABSENCE_CODES.has(code) || (code === FILLED && filled))),
	);
}

/**
 * Whether `condition` is an absence check of the caught error named `name` (R-240 Decisions 1 and 3), the check of a
 * claim another process took (R-234 Decision 3 (3)), or of a folder another process filled (R-236 Decision 3):
 * `hasCode(name, c)`, `codeOf(name) === c` or `name.code === c` with `c` a code of `ABSENCE_CODES`, or
 * `missingPath(name)`, alone or joined by `||`, and `ENOTEMPTY` joined so to `EEXIST`.
 */
function isAbsenceCheck(condition: ts.Expression, name: string | undefined): boolean {
	return areAbsenceTerms(chainTerms(condition, ts.SyntaxKind.BarBarToken), name);
}

/**
 * Whether `condition` holds only while no absence check of the caught error named `name` holds: `!check`, or the
 * negations `!a && !b …` of the terms of one (De Morgan), as a handler that rethrows unless the error is expected
 * writes it.
 */
function isNegatedAbsenceCheck(condition: ts.Expression, name: string | undefined): boolean {
	const negations = chainTerms(condition, ts.SyntaxKind.AmpersandAmpersandToken);
	const operands = negations.flatMap((term) =>
		ts.isPrefixUnaryExpression(term) && term.operator === ts.SyntaxKind.ExclamationToken ? [term.operand] : [],
	);
	return (
		operands.length === negations.length &&
		areAbsenceTerms(
			operands.flatMap((operand) => chainTerms(operand, ts.SyntaxKind.BarBarToken)),
			name,
		)
	);
}

/**
 * When control reaches a point of a handler: `never`; `absent`, only while an absence check of the caught error
 * holds; or `any`, also without one.
 */
type Reach = "never" | "absent" | "any";

/** The wider of two reaches: `any` over `absent` over `never`. */
function wider(one: Reach, other: Reach): Reach {
	if (one === "any" || other === "any") {
		return "any";
	}
	return one === "absent" || other === "absent" ? "absent" : "never";
}

/**
 * How a statement of a handler ends: when control goes on after it (`next`), and whether it can leave the handler by a
 * way out other than a throw while no absence check holds (`leaves`).
 */
type Flow = { readonly next: Reach; readonly leaves: boolean };

/**
 * Whether the statement `node` holds a way out of the handler it stands in: a `return`, or a `break` or `continue`
 * whose loop, `switch` or label is not inside `node`. The body of a nested function or class is no way out.
 */
function holdsWayOut(node: ts.Node, targets: ReadonlySet<string> = new Set()): boolean {
	if (ts.isFunctionLike(node) || ts.isClassLike(node)) {
		return false;
	}
	if (ts.isReturnStatement(node)) {
		return true;
	}
	if (ts.isBreakStatement(node) || ts.isContinueStatement(node)) {
		return !targets.has(node.label?.text ?? (ts.isBreakStatement(node) ? "break" : "continue"));
	}
	// A label is never `break` or `continue`, which are keywords, so the three kinds of target share one set.
	const loop = ts.isIterationStatement(node, false) ? ["break", "continue"] : [];
	const own = ts.isSwitchStatement(node) ? ["break"] : ts.isLabeledStatement(node) ? [node.label.text] : loop;
	const inner = own.length === 0 ? targets : new Set([...targets, ...own]);
	return ts.forEachChild(node, (child) => holdsWayOut(child, inner) || undefined) ?? false;
}

/**
 * How the statement `node` of a handler ends when control reaches it as `reach` says; `name` is the caught error's.
 * The scan reads a throw, a way out, a block and an `if`, whose branch runs under an absence check when its condition
 * is one (`then`) or is one negated, `!check` or `!a && !b` (`else`). Any other statement, a loop or a `try` among
 * them, goes on as it was reached and leaves the handler when it holds a way out.
 */
function flowOf(node: ts.Statement, reach: Reach, name: string | undefined): Flow {
	if (reach === "never" || ts.isThrowStatement(node)) {
		return { next: "never", leaves: false };
	}
	if (ts.isReturnStatement(node) || ts.isBreakStatement(node) || ts.isContinueStatement(node)) {
		return { next: "never", leaves: reach === "any" };
	}
	if (ts.isBlock(node)) {
		return flowOfAll(node.statements, reach, name);
	}
	if (!ts.isIfStatement(node)) {
		return { next: reach, leaves: reach === "any" && holdsWayOut(node) };
	}
	const condition = unwrapped(node.expression);
	const thenReach = isAbsenceCheck(condition, name) ? "absent" : reach;
	const elseReach = isNegatedAbsenceCheck(condition, name) ? "absent" : reach;
	const then = flowOf(node.thenStatement, thenReach, name);
	const otherwise = node.elseStatement
		? flowOf(node.elseStatement, elseReach, name)
		: { next: elseReach, leaves: false };
	return { next: wider(then.next, otherwise.next), leaves: then.leaves || otherwise.leaves };
}

/** How the statements `nodes` of a handler end, run in their order from `reach`; `name` is the caught error's. */
function flowOfAll(nodes: readonly ts.Statement[], reach: Reach, name: string | undefined): Flow {
	let flow: Flow = { next: reach, leaves: false };
	for (const node of nodes) {
		const next = flowOf(node, flow.next, name);
		flow = { next: next.next, leaves: flow.leaves || next.leaves };
	}
	return flow;
}

/**
 * A handler of a caught error: the node it starts at, its block when it is a function with one, and the name it binds
 * the error to, when it binds a plain name.
 */
type Handler = { readonly at: ts.Node; readonly block: ts.Block | undefined; readonly name: string | undefined };

/** The name of `binding` when it is a plain name, not a pattern. */
function boundName(binding: ts.BindingName | undefined): string | undefined {
	return binding && ts.isIdentifier(binding) ? binding.text : undefined;
}

/** The handler `node` is, if any: a catch clause, or the handler `h` of a call `.catch(h)` or `.then(f, h)`. */
function handlerOf(node: ts.Node): Handler | undefined {
	if (ts.isCatchClause(node)) {
		return { at: node, block: node.block, name: boundName(node.variableDeclaration?.name) };
	}
	if (!(ts.isCallExpression(node) && ts.isPropertyAccessExpression(node.expression))) {
		return undefined;
	}
	const method = node.expression.name.text;
	const handler = method === "catch" ? node.arguments[0] : method === "then" ? node.arguments[1] : undefined;
	if (handler === undefined) {
		return undefined;
	}
	if ((ts.isArrowFunction(handler) || ts.isFunctionExpression(handler)) && ts.isBlock(handler.body)) {
		return { at: handler, block: handler.body, name: boundName(handler.parameters[0]?.name) };
	}
	return { at: handler, block: undefined, name: undefined };
}

/**
 * A function of one file whose handlers the scan does not count: how many of them it holds, and why each loses no
 * error.
 */
type HandlerException = {
	readonly path: string;
	readonly function: string;
	readonly count: number;
	readonly reason: string;
};

/**
 * The handlers the scan does not count, each by its file and the function it stands in, with how many that function
 * holds and why each ends without a throw and loses no error: R-240 Decision 1 lists a handler kept on a code that is
 * no absence, or one that gives its error back as a value, with its reason. The list is final, and so is each entry
 * (R-255): its count is the number of handlers the scan would count in its function, which the staleness test below
 * the scan holds both ways, so a second such handler there fails it as one fewer does, and its reason covers each of
 * them; outside the list the scan finds none.
 */
const HANDLER_EXCEPTIONS: readonly HandlerException[] = [
	{
		path: "src/boundary.ts",
		function: "attempt",
		count: 1,
		reason:
			"a validator reports a refused value only by throwing its Mismatch, and the one module of T-27 (2) gives it back as a value that checkValue makes BAD_DATA; any other error is thrown on",
	},
	{
		path: "src/boundary.ts",
		function: "parseJson",
		count: 1,
		reason:
			"JSON.parse reports a text that is no JSON only by throwing, and the one parse of T-27 (2) gives it back as BAD_DATA, the typed error its caller takes as a value, with the thrown error as its cause",
	},
	{
		path: "src/platform/linux.ts",
		function: "signalTarget",
		count: 1,
		reason:
			"kill(2) says that a process exists and another account owns it only by EPERM, which the adapter gives as denied, as ESRCH gives missing; any other failure is thrown on",
	},
	{
		path: "seat/tool-outcome.ts",
		function: "toolOutcome",
		count: 1,
		reason:
			"the one ending of every seat tool (T-02, D-269 (4) (a)): only a handler reads the value a tool's run threw, and this one gives it back as the tool's outcome, its message, its class's exit code and the final line (failureOutcome), which the entry point prints",
	},
	{
		path: "seat/registries.ts",
		function: "readRegistry",
		count: 1,
		reason:
			"a registry read reports a home closed to the reading account and a registry it cannot read only by throwing, and the one registry module gives each back as a kind of its read with the error, which every caller names, refuses or skips as not its own; a missing registry is the absence check",
	},
	{
		path: "seat/registries.ts",
		function: "closedTo",
		count: 1,
		reason:
			"stat(2) says that a folder on a registry's path is closed to the reading account only by EACCES, which the module gives as closed; any other failure leaves the registry unreadable, named with the read's own error",
	},
	{
		path: "seat/registries.ts",
		function: "rootLine",
		count: 1,
		reason:
			"a stat of a registered root's .limen reports a root the reading account cannot read only by throwing, and the module gives it back as an unreadable line with the error, which every caller names or refuses, but for a root the owner channel's entries name, whose publication reads that root itself; a missing .limen is the absence check",
	},
	{
		path: "seat/usage-poll.ts",
		function: "usageAnswer",
		count: 1,
		reason:
			"fetch reports a request to the usage endpoint that got no answer only by rejecting; the poll gives it back as ENDPOINT_UNREACHABLE, which usage.json keeps for the alerts before the run ends with it (exit 3)",
	},
	{
		path: "seat/usage-poll.ts",
		function: "loginText",
		count: 1,
		reason:
			"readFile reports a login file it cannot read only by rejecting; the poll gives it back as NO_CREDENTIALS for ENOENT and CREDENTIALS_UNREADABLE for any other failure, which usage.json keeps for the alerts' seat login line (R-192) before the run ends with it (exit 4)",
	},
	{
		path: "seat/main-watch.ts",
		function: "orWatchFailure",
		count: 1,
		reason:
			"the watch marks one watched project's local failure only by throwing its WatchFailure from any depth of its steps; the watch gives that class back as a value, which names the project's problem of the alerts' run (RUN_INCOMPLETE) while the other entries are still watched, and throws any other error on, so a bug ends the run as itself",
	},
	{
		path: "seat/owner-channel.ts",
		function: "publicationFailure",
		count: 1,
		reason:
			"the owner channel marks a failure of one project's publication only by throwing its ChannelFailure from any depth of its steps; the run gives that class back as a value, which it counts in the project's state file and names among the run's problems (RUN_INCOMPLETE) while the next project still publishes, and throws any other error on, so a bug ends the run as itself",
	},
	{
		path: "seat/egress-proxy.ts",
		function: "resolution",
		count: 1,
		reason:
			"the seat's resolver reports a name it cannot resolve only by rejecting; the proxy gives that back as the connection's refusal (403), whose log line names the reason, and serves on",
	},
	{
		path: "seat/research-account.ts",
		function: "researchRoutes",
		count: 1,
		reason:
			"the routes reader reports a route the published copy lacks only by throwing ROUTE_MISSING from any depth of its validators; the scan gives that code back as the request's refusal, which it writes for the agents' side, and throws any other failure on, so the request waits",
	},
	{
		path: "src/integrations/github-doctor.ts",
		function: "checkRead",
		count: 1,
		reason:
			"the GitHub doctor reports a check's read that fails as that check's FIX line, which names the failure, and fails with GITHUB_DOCTOR_FAILED (exit 4) after the rest of its report; only a handler reads the failure, and this one gives back Limen's typed error or a system error, the environment's, as its words, and throws any other error on, so a defect ends the doctor as itself (T-02)",
	},
	{
		path: "src/integrations/github-poller.ts",
		function: "orProjectFailure",
		count: 1,
		reason:
			"the poll marks one registered project's failure only by a throw from any depth of its checks or its poll; the pass gives it back as that project's failure, which its line names while the other projects are still polled (R-044 Decision 5), and the poll then fails with the most severe one's class, code and next (D-028), a defect's internal class included",
	},
	{
		path: "src/integrations/github-outbound.ts",
		function: "readVisibility",
		count: 1,
		reason:
			"the request function reports a repository answer it cannot give only by throwing Limen's typed error (the network, a credential, a status, BAD_DATA); the pass gives it back as a visibility that is unknown, which counts as public (A-026) and which the poll names on the project's line, and throws any other error on, so a defect ends the project's poll as itself",
	},
	{
		path: "src/integrations/coordinator-refusals.ts",
		function: "refusalIn",
		count: 1,
		reason:
			"the read of a refusal file reports a file it cannot take or read only by throwing; limen status gives that back as the file's BAD_DATA entry with the error's words, so the rest of the status prints (R-029 review round 3, note (2))",
	},
	{
		path: "src/integrations/coordinator-refusals.ts",
		function: "listedRefusals",
		count: 1,
		reason:
			"the listing of .limen/refusals reports a folder it cannot read only by throwing; limen status gives that back as one BAD_DATA entry, its pid unknown, with the error's words, so the rest of the status prints (R-102 review round 1, finding 3)",
	},
	{
		path: "src/project/project-wake.ts",
		function: "openedRegular",
		count: 1,
		reason:
			"open(2) with O_NOFOLLOW says that a wake's file is a symbolic link only by ELOOP, a code that is no absence; the read gives it back, as a missing path, as no regular file, which it never follows (R-052 Decision 8), and throws any other failure on",
	},
	{
		path: "src/project/project-wake.ts",
		function: "groupRunOf",
		count: 1,
		reason:
			"the run's read reports a run file that is gone, damaged, no regular file or unreadable only by throwing GROUP_NOT_FOUND, GROUP_RECORD or GROUP_UNREADABLE; the hook gives each back as a group wake with no header, which the wake's folder's log names by its kind's reason, so the delivery goes on to the project's other wakes (R-206 Decisions 11 and 12, review round 3 note 1); any other error is thrown on",
	},
	{
		path: "src/project/project-wake.ts",
		function: "dueQualityWindow",
		count: 1,
		reason:
			"the window's read reports a limits file of the copy or a history of main it cannot read only by throwing LIMITS_UNREADABLE or GIT_FAILED; the hook gives either back as a quality wake with no header, which the wake's folder's log names by its kind's reason, so the delivery goes on to the project's other wakes (R-079 Decision 11); any other error is thrown on",
	},
	{
		path: "src/project/project-wake.ts",
		function: "checkRecordOf",
		count: 1,
		reason:
			"the check record's read reports a record that is damaged, a link or too large only by throwing BAD_DATA; the hook gives it back as a check wake with no header, which the wake's folder's log names by its kind's reason, as for a record that is gone (R-122 Change 3); any other error is thrown on",
	},
	{
		path: "src/project/owner-view.ts",
		function: "readPart",
		count: 1,
		reason:
			"a part's read reports Limen's failure only by throwing; the owner parts give it back as the part's line <label>: unknown (<CODE>: <message>), so the other parts still print (T-01, R-189 Decision (2)), and throw any other error on as a defect",
	},
	{
		path: "src/project/model-prices.ts",
		function: "readPrices",
		count: 1,
		reason:
			"readFileSync reports a price file it cannot read only by throwing; the reader gives ENOENT back as no file and any other failure as PRICES_UNREADABLE, the environment's, which every reader names as the reason of each cost it leaves unknown",
	},
	{
		path: "src/project/provider-usage.ts",
		function: "readUsage",
		count: 1,
		reason:
			"readFile reports a usage file it cannot read only by rejecting; the reader gives ENOENT back as no reading and any other failure as USAGE_UNREADABLE, the environment's, which every caller names as it treats it as no reading",
	},
	{
		path: "src/research/fetch.ts",
		function: "requested",
		count: 1,
		reason:
			"fetch reports a request that got no answer only by rejecting, with a TypeError whose cause holds the system's code, or with the key's abort; the fetch gives either back as the key's reason, a source that failed, which the index names, and requestFailure throws any other error on",
	},
	{
		path: "src/research/fetch.ts",
		function: "nextChunk",
		count: 1,
		reason:
			"the read of an answer's body reports a body the network or the key's time cut only by rejecting; the fetch gives it back as the key's reason, as requested does, and requestFailure throws any other error on",
	},
	{
		path: "src/research/requests.ts",
		function: "researchHandle",
		count: 1,
		reason:
			'open(2) with O_NOFOLLOW says that a file of the research account is a symbolic link only by ELOOP, a code that is no absence; the read gives it back as the reason "a symbolic link", which names what the entry is and never what it holds, and throws any other failure on',
	},
	{
		path: "src/runtime/reap.ts",
		function: "orSweepFailure",
		count: 1,
		reason:
			"the seat sweep marks the failure of one of its items (a job, a research question, a reading of the account's foreign work, a step of a project or of the run) only by a throw from any depth of that item's work; the sweep gives it back as that item's failure, which it names with the item's place once every other item is done, and the run ends with the worst class among them, a defect's internal one included (runFailure, stepFailure; z. 10, R-032 review round 1, note 8)",
	},
	{
		path: "src/runtime/foreign-work.ts",
		function: "fileOwners",
		count: 1,
		reason:
			"lstat(2) and stat(2) report the owner of a unit file they cannot read only by throwing a system error; the timers' rule gives that one back as a reading that failed, whose timer the report lists and never drops, and whose words the report's unread lines name and the sweep names as FOREIGN_LISTING_FAILED (D-206, T-01); nothing at the path is unlessMissing's absence, and any other error, a defect, is thrown on (R-255 Decision 1)",
	},
	{
		path: "src/runtime/foreign-work.ts",
		function: "readForeignWork",
		count: 1,
		reason:
			"readFile reports a report it cannot read only by rejecting; the reader gives ENOENT back as no report yet and any other failure as REPORT_UNREADABLE, the environment's, which limen seat sweep --status throws and the alerts name",
	},
	{
		path: "src/runtime/pi-api.ts",
		function: "guardedCall",
		count: 2,
		reason:
			"a hook's handler reports a guard's refusal only by throwing or rejecting, at once or later; the adapter gives each back to Pi as a rejection with the same error once afterRefusal has written the refusal where the job's or the session's failure is named, and passes any other error through unchanged (T-32 (4)), so no handler it wraps ends without its error reaching Pi",
	},
	{
		path: "src/runtime/launcher.ts",
		function: "finalOutcome",
		count: 1,
		reason:
			"the client function reports a run that left no valid final line only by throwing Limen's typed error (T-26 (4), T-37 (2)); the launcher gives it back as the run's outcome, its class, code and next, which every caller reads as a failed run; any other error is thrown on",
	},
	{
		path: "src/runtime/wrapper.ts",
		function: "runningLimit",
		count: 1,
		reason:
			"the read of a limit reports a limits file it cannot read or a published copy that is gone only by throwing LIMITS_UNREADABLE or NO_PUBLISHED_COPY; the wrapper gives either back as no limit and ends the job failed, kind internal, with the message that names the file or the copy (D-095, R-044 Decision 20 G2); any other error is thrown on",
	},
	{
		path: "src/job/migration.ts",
		function: "readableRun",
		count: 1,
		reason:
			"the run's reader reports every failure of a group's run file only by throwing Limen's typed error (readRun, R-206 review round 3 note 3, R-208 Change 6); the migrate report gives it back as the run's line by its code, which says the run may be open, and goes on with the next run; any other error is thrown on",
	},
	{
		path: "src/job/criteria-runs.ts",
		function: "reasonOf",
		count: 1,
		reason:
			"a criteria run's worktree at its tip that git cannot make, and a command whose scope does not start, are reported only by a rejection from any depth of that work; the run gives each back as its own reason or that ID's, which it records with its outcome and the job's wake names (R-159), and goes on with the IDs after it",
	},
	{
		path: "src/job/criteria-runs.ts",
		function: "gateOf",
		count: 1,
		reason:
			"the gate's reads report a limits file they cannot read, a project with no published copy or a change git cannot list only by throwing Limen's typed error; the run gives it back as the gate's reason, which it records as a skipped gate, as for a project with no gate command (T-01); any other error is thrown on",
	},
	{
		path: "src/job/group-control.ts",
		function: "stopMemberJob",
		count: 1,
		reason:
			"a member's stop reports its failure only by throwing; the group stop gives it back as the member's line of stop-report.json with the class stopCause gives it, which the stop's own failure takes (GROUP_STOP_INCOMPLETE), so one member's failed stop keeps no member after it from its stop",
	},
	{
		path: "src/job/group-rounds.ts",
		function: "startRound",
		count: 1,
		reason:
			"a team's continuation reports a round it cannot start only by throwing; the advance gives any error back, a defect's too, as that team's file of the round, (round not started: <message>), which the next round and the group's result read as the team's, so one team's failed continuation, whatever its cause, stops no other team's round, and a defect still shows there with its words (R-255 Decision 1)",
	},
	{
		path: "src/job/read-only.ts",
		function: "readOnlyEffect",
		count: 1,
		reason:
			"a read-only role's check reports a start state, a worktree or a listed path it cannot read only by throwing; the job's end gives any error of the check back, a defect's too, as the effect unproven with its words, never same, since a check that throws would reject every end of the job (finalizeJob; R-045 Decision 12, Decision 17 F4), and a done end that is unproven fails the job with those words (R-255 Decision 1)",
	},
	{
		path: "src/job/read-only.ts",
		function: "takenState",
		count: 1,
		reason:
			"git and the reads of the paths a worktree's status lists report a state they cannot take only by throwing Limen's environment error (GIT_FAILED, WORKTREE_MISSING) or a system error; the read-only check gives that back as the words that end the job before its engine with kind launch at its start, and as unproven at its end (R-045 Decision 12), and any other error, a defect, is thrown on (R-255 Decision 1)",
	},
	{
		path: "src/job/land-conditions.ts",
		function: "blockingOf",
		count: 1,
		reason:
			"the land conditions' reading reports a failure of git's, which land would end in with exit 4, only by throwing Limen's environment error; the statement gives it back as what blocks the land, so one bad repository stops no wake of the hook (the note of R-071); any other error is thrown on",
	},
	{
		path: "src/job/result.ts",
		function: "readResult",
		count: 1,
		reason:
			"the rule of a job folder's file reports a result it refuses (a link, a file of another kind, a second name) only by throwing BAD_DATA (jobFolderFileStart); the result's reader gives it back as a value, which the wake's line and the review's reason name and limen show --result throws (R-051 Decision 8, R-064 Decisions 5 and 6); any other failure is thrown on",
	},
	{
		path: "src/job/landing.ts",
		function: "closingAgain",
		count: 1,
		reason:
			"the count of a ticket's rounds in a land run again after its merge reports a record or a records' folder it cannot read only by throwing Limen's environment error, BAD_DATA among them; the land gives it back as rounds that are unknown in the ticket's outcome, with the failure beside the land's result, since the merge is written (R-185 review round 1, F1); any other error is thrown on",
	},
	{
		path: "src/main.ts",
		function: "main",
		count: 1,
		reason:
			"the shared wrapper is the one ending of every command (D-028, T-02): only a handler reads what a command threw, and this one gives it back as the command's failure, its message, the stack of an internal one, its final line and its class's exit code",
	},
	{
		path: "src/main.ts",
		function: "internalRun",
		count: 1,
		reason:
			"the job wrapper's own run prints no final line (R-013): only a handler reads what it threw, and this one writes it into the job's record as the job's end, failed, kind internal (failInternalJob), prints its message and exits 1",
	},
	{
		path: "src/operation.ts",
		function: "cleanedUp",
		count: 1,
		reason:
			"a cleanup after a step that failed reports its own failure only by throwing; the one function gives both back as one error, the step's class and code with the cleanup's reason added and both thrown values as its cause, which every caller throws or wraps, so neither hides the other (T-01)",
	},
	{
		path: "src/parser.ts",
		function: "tryParse",
		count: 1,
		reason:
			"the shared parser reports words it refuses only by throwing its usage error (T-19); tryParse gives that " +
			"back as no values, for a caller that only asks whether a line parses, as the ticket hook's check of a " +
			"limen ticket new call does, and throws any other error on",
	},
];

/** A handler the scan counts: its line, and the function it stands in (`enclosingFunction`). */
type HandlerSite = { readonly line: number; readonly function: string };

/**
 * Each handler of the code `text` at `path` that can end without a throw (T-01, R-240 Decisions 1 and 3): a way out
 * of its block other than a throw, or the block's end, is reached while no absence check of the caught error holds. A
 * rejection handler that is no function with a block counts, since the scan cannot see whether it throws, and so does
 * every form `flowOf` does not read; a handler of a best-effort function in src/side.ts does not, and neither does one
 * of a function `exceptions` lists for that file.
 */
function throwlessSites(path: string, text: string, exceptions: readonly HandlerException[]): HandlerSite[] {
	const kind = path.endsWith(".ts") ? ts.ScriptKind.TS : ts.ScriptKind.JS;
	const source = ts.createSourceFile(path, text, ts.ScriptTarget.Latest, true, kind);
	const sites: HandlerSite[] = [];
	const visit = (node: ts.Node): void => {
		const handler = handlerOf(node);
		const within = handler ? enclosingFunction(node) : "";
		const listed = exceptions.some((entry) => entry.path === path && entry.function === within);
		if (handler && !listed && !(path === SIDE_MODULE && BEST_EFFORT.has(within))) {
			const flow = handler.block ? flowOfAll(handler.block.statements, "any", handler.name) : undefined;
			if (flow === undefined || flow.leaves || flow.next === "any") {
				sites.push({
					line: source.getLineAndCharacterOfPosition(handler.at.getStart(source)).line + 1,
					function: within,
				});
			}
		}
		ts.forEachChild(node, visit);
	};
	visit(source);
	return sites;
}

/** The line of each handler that `throwlessSites` counts in the code `text` at `path`. */
function throwlessHandlers(path: string, text: string, exceptions = HANDLER_EXCEPTIONS): number[] {
	return throwlessSites(path, text, exceptions).map((site) => site.line);
}

test("the handler scan counts a handler that can end without a throw, by its end, a way out, another code or error, a value, a name or a form it does not read", () => {
	const forms = [
		"try { run(); } catch {}",
		"try { run(); } catch (error) { log(error); }",
		"try { run(); } catch (error) { if (ready) { return; } throw error; }",
		"for (const x of xs) { try { run(x); } catch (error) { if (ready) { continue; } throw error; } }",
		'try { run(); } catch (error) { if (hasCode(error, "EACCES")) { return; } throw error; }',
		'try { run(); } catch (error) { if (missingPath(error) || hasCode(error, "ELOOP")) { return; } throw error; }',
		"try { run(); } catch (error) { if (missingPath(error) && ready) { return; } throw error; }",
		'try { run(); } catch (error) { if (hasCode(other, "ENOENT")) { return; } throw error; }',
		'try { run(); } catch { if (hasCode(error, "ENOENT")) { return; } throw error; }',
		"try { run(); } catch (error) { if (missingPath(error)) { return; } }",
		"try { run(); } catch (error) { for (const x of xs) { if (x) { return; } } throw error; }",
		'try { run(); } catch (error) { switch (codeOf(error)) { case "ENOENT": return; default: throw error; } }',
		"read().catch(() => {});",
		"read().catch((error) => Promise.reject(error));",
		"read().catch(failLog);",
		"read().then(use, () => undefined);",
		'read().then(use, (error) => { if (codeOf(error) === "EACCES") { return; } throw error; });',
		"function bestEffort() { try { run(); } catch {} }",
	];
	assert.deepEqual(
		forms.map((code) => [code, throwlessHandlers("src/a.ts", code).length]),
		forms.map((code) => [code, 1]),
	);
});

test("the handler scan does not count a handler whose every way out but a throw is under an absence check of the caught error", () => {
	const forms = [
		"try { run(); } catch (error) { log(error); throw new Wrapped(error); }",
		"try { run(); } catch (error) { if (ready) { throw error; } else { throw new Wrapped(error); } }",
		'try { run(); } catch (error) { if (hasCode(error, "ENOENT")) { return; } throw error; }',
		'try { run(); } catch (error) { if (hasCode(error, "EEXIST")) { return; } throw error; }',
		'try { run(); } catch (error) { if (hasCode(error, "EEXIST") || missingPath(error)) { return false; } throw error; }',
		'for (const x of xs) { try { run(x); } catch (error) { if (hasCode(error, "ESRCH")) { continue; } throw error; } }',
		'try { run(); } catch (error) { if (codeOf(error) === "ENOTDIR" || error.code === "ENOENT") { log(); return; } throw error; }',
		'try { run(); } catch (error) { if (!hasCode(error, "ENOENT")) { throw error; } }',
		"try { run(); } catch (failure) { if (!(missingPath(failure))) { throw failure; } gone = true; }",
		"try { run(); } catch (error) { if (missingPath(error)) { return undefined; } throw error; }",
		"try { run(); } catch (error) { const again = () => { return run(); }; for (const x of xs) { if (x) { break; } } throw error; }",
		"read().catch((error) => { throw new Wrapped(error); });",
		"read().then(use, function (error) { if (missingPath(error)) { return []; } throw error; });",
		"read().then(use);",
	];
	assert.deepEqual(
		forms.map((code) => [code, throwlessHandlers("src/a.ts", code).length]),
		forms.map((code) => [code, 0]),
	);
});

// R-236 Decision 3: rename(2) and rmdir(2) give EEXIST or ENOTEMPTY for a folder another process filled, so the pair is
// one explicit condition; ENOTEMPTY alone, or beside another condition, is none.
test("the handler scan does not count a handler whose way out is under EEXIST and ENOTEMPTY together, in either order or negated", () => {
	const forms = [
		'try { run(); } catch (error) { if (hasCode(error, "EEXIST") || hasCode(error, "ENOTEMPTY")) { return; } throw error; }',
		'try { run(); } catch (error) { if (hasCode(error, "ENOTEMPTY") || hasCode(error, "EEXIST") || missingPath(error)) { return false; } throw error; }',
		'try { run(); } catch (error) { if (!hasCode(error, "ENOTEMPTY") && !hasCode(error, "EEXIST")) { throw error; } }',
		'try { run(); } catch (error) { if (!(codeOf(error) === "EEXIST" || error.code === "ENOTEMPTY")) { throw error; } }',
	];
	assert.deepEqual(
		forms.map((code) => [code, throwlessHandlers("src/a.ts", code).length]),
		forms.map((code) => [code, 0]),
	);
});

test("the handler scan counts a handler whose way out is under ENOTEMPTY without EEXIST, or under a negated condition joined to another", () => {
	const forms = [
		'try { run(); } catch (error) { if (hasCode(error, "ENOTEMPTY")) { return; } throw error; }',
		'try { run(); } catch (error) { if (hasCode(error, "ENOTEMPTY") || missingPath(error)) { return; } throw error; }',
		'try { run(); } catch (error) { if (!hasCode(error, "ENOTEMPTY") && !missingPath(error)) { throw error; } }',
		'try { run(); } catch (error) { if (!hasCode(error, "EEXIST") && ready) { throw error; } }',
		'try { run(); } catch (error) { if (hasCode(error, "EEXIST") || hasCode(other, "ENOTEMPTY")) { return; } throw error; }',
	];
	assert.deepEqual(
		forms.map((code) => [code, throwlessHandlers("src/a.ts", code).length]),
		forms.map((code) => [code, 1]),
	);
});

test("the handler scan does not count a handler of bestEffort or bestEffortSync in src/side.ts, and counts one of another function there", () => {
	const side = [
		"export async function bestEffort() { try { run(); } catch {} }",
		"export function bestEffortSync() { try { run(); } catch {} }",
		"function other() { try { run(); } catch {} }",
	].join("\n");
	assert.deepEqual(throwlessHandlers(SIDE_MODULE, side), [3]);
});

// R-240 Decision 1: a handler kept on a code that is no absence is listed with its reason, by its file and function.
test("the handler scan does not count a handler of a function its exceptions list for that file, and counts one of another function or file", () => {
	const text = [
		'function listed() { try { run(); } catch (error) { if (hasCode(error, "EPERM")) { return; } throw error; } }',
		'function other() { try { run(); } catch (error) { if (hasCode(error, "EPERM")) { return; } throw error; } }',
		"const held = () => read().catch(() => undefined);",
	].join("\n");
	const exceptions = [{ path: "src/a.ts", function: "listed", count: 1, reason: "a fixture" }];
	assert.deepEqual(
		[throwlessSites("src/a.ts", text, exceptions), throwlessHandlers("src/b.ts", text, exceptions)],
		[
			[
				{ line: 2, function: "other" },
				{ line: 3, function: "held" },
			],
			[1, 2, 3],
		],
	);
});

/**
 * Each entry of `exceptions` whose function holds another number of handlers the scan would count in the code of its
 * file in `files` (by path) than the entry's count, a file that is not there holding none, as `<path>: <function>:
 * count <found>, entry <count>`; an entry whose function holds none exempts nothing, so it fails whatever its count.
 * R-255 pins each entry's count, so a second throwless handler in a listed function moves the check as one fewer does.
 */
function staleExceptions(files: ReadonlyMap<string, string>, exceptions: readonly HandlerException[]): string[] {
	return exceptions.flatMap((entry) => {
		const text = files.get(entry.path);
		const sites = text === undefined ? [] : throwlessSites(entry.path, text, []);
		const found = sites.filter((site) => site.function === entry.function).length;
		return found === entry.count && found > 0
			? []
			: [`${entry.path}: ${entry.function}: count ${found}, entry ${entry.count}`];
	});
}

test("the staleness check of the handler exceptions fails an entry whose function holds another number of throwless handlers than its count, a second one or one fewer", () => {
	const text = [
		"function one() { try { run(); } catch {} }",
		"function two() { try { run(); } catch {} try { run(); } catch {} }",
	].join("\n");
	const entry = (name: string, count: number) => ({ path: "src/a.ts", function: name, count, reason: "a fixture" });
	assert.deepEqual(
		staleExceptions(new Map([["src/a.ts", text]]), [entry("one", 1), entry("two", 1), entry("one", 2)]),
		["src/a.ts: two: count 2, entry 1", "src/a.ts: one: count 1, entry 2"],
	);
});

test("R-255: each listed handler exception names a function of its file that holds as many handlers the scan would count as its count", async () => {
	const files = new Map((await knownSources(RUNTIME)).map(({ path, text }) => [path, text]));
	assert.deepEqual(staleExceptions(files, HANDLER_EXCEPTIONS), []);
});

// T-01: an error on the main path propagates, and an expected absence is an explicit condition; a handler that can end
// without a throw, outside `bestEffort`, an absence check and `HANDLER_EXCEPTIONS`, loses the error (D-269 (2)). The
// failure names each handler by its file, its line and its function (D-269 (3)).
test("T-01: no handler in src/, hook/, bin/ or seat/ can end without a throw, but those of the listed exceptions", async () => {
	const found = (await knownSources(RUNTIME))
		.filter(({ path }) => isCode(path))
		.flatMap(({ path, text }) =>
			throwlessSites(path, text, HANDLER_EXCEPTIONS).map((site) => `${path}:${site.line}: ${site.function}`),
		);
	assert.deepEqual(found, []);
});

/** The codes of a missing path, the ones `missingPath` of src/system-error.ts reads (T-25 (2)). */
const MISSING_PATH_CODES: ReadonlySet<string> = new Set(["ENOENT", "ENOTDIR"]);

/** Whether one `||` term of `condition` tests the error named `name` for a missing path. */
function testsMissingPath(condition: ts.Expression, name: string | undefined): boolean {
	return chainTerms(condition, ts.SyntaxKind.BarBarToken).some(
		(term) => isMissingPath(term, name) || MISSING_PATH_CODES.has(testedCode(term, name) ?? ""),
	);
}

/** Whether `node` holds a `return` of its own, not one of a function inside it. */
function holdsReturn(node: ts.Node): boolean {
	if (ts.isFunctionLike(node)) {
		return false;
	}
	return ts.isReturnStatement(node) || (ts.forEachChild(node, (child) => holdsReturn(child) || undefined) ?? false);
}

/** Whether the block `block` of a handler of the error named `name` gives a value back under a missing-path check of it. */
function givesForMissingPath(block: ts.Block, name: string | undefined): boolean {
	const visit = (node: ts.Node): boolean => {
		if (ts.isFunctionLike(node)) {
			return false;
		}
		if (ts.isIfStatement(node) && testsMissingPath(node.expression, name) && holdsReturn(node.thenStatement)) {
			return true;
		}
		return ts.forEachChild(node, (child) => visit(child) || undefined) ?? false;
	};
	return visit(block);
}

/** Whether `node`, outside a function inside it, calls a function by one of the names `names`. */
function callsOneOf(node: ts.Node, names: ReadonlySet<string>): boolean {
	if (ts.isFunctionLike(node)) {
		return false;
	}
	if (ts.isCallExpression(node) && ts.isIdentifier(node.expression) && names.has(node.expression.text)) {
		return true;
	}
	return ts.forEachChild(node, (child) => callsOneOf(child, names) || undefined) ?? false;
}

/** The work whose failure the handler at `node` takes: a catch clause's try block, or the promise a rejection handler is called on. */
function guardedWork(node: ts.Node): ts.Node | undefined {
	if (ts.isCatchClause(node)) {
		return node.parent.tryBlock;
	}
	return ts.isCallExpression(node) && ts.isPropertyAccessExpression(node.expression)
		? node.expression.expression
		: undefined;
}

/**
 * Whether the function `fn` reads a missing path as none for a read it is given (T-25 (1), R-228 review round 1, note
 * 5): a handler of the failure of a call of one of its parameters, a catch clause or a rejection handler, gives a value
 * back under a missing-path check, or it returns a function that gives a value back under a missing-path check of the
 * error it takes, as a rejection handler of its caller.
 */
function readsMissingPathAsNone(fn: ts.FunctionLikeDeclaration): boolean {
	const parameters = new Set(fn.parameters.flatMap((parameter) => boundName(parameter.name) ?? []));
	const visit = (node: ts.Node): boolean => {
		if (ts.isFunctionLike(node)) {
			const held = ts.isArrowFunction(node) || ts.isFunctionExpression(node) ? node : undefined;
			const returned = held !== undefined && ts.isReturnStatement(held.parent) ? held : undefined;
			const error = returned === undefined ? undefined : boundName(returned.parameters[0]?.name);
			return (
				returned !== undefined &&
				error !== undefined &&
				ts.isBlock(returned.body) &&
				givesForMissingPath(returned.body, error)
			);
		}
		const handler = handlerOf(node);
		const work = guardedWork(node);
		if (handler?.block && work && callsOneOf(work, parameters) && givesForMissingPath(handler.block, handler.name)) {
			return true;
		}
		return ts.forEachChild(node, (child) => visit(child) || undefined) ?? false;
	};
	return fn.body !== undefined && visit(fn.body);
}

/** The name of the function `fn`: its own, or that of the variable that holds it; `(anonymous)` for none. */
function functionName(fn: ts.FunctionLikeDeclaration): string {
	if (fn.name && ts.isIdentifier(fn.name)) {
		return fn.name.text;
	}
	return ts.isVariableDeclaration(fn.parent) && ts.isIdentifier(fn.parent.name) ? fn.parent.name.text : "(anonymous)";
}

/** The name of each function of the code `text` at `path` that reads a missing path as none for a read it is given. */
function missingPathHelpers(path: string, text: string): string[] {
	const kind = path.endsWith(".ts") ? ts.ScriptKind.TS : ts.ScriptKind.JS;
	const source = ts.createSourceFile(path, text, ts.ScriptTarget.Latest, true, kind);
	const names: string[] = [];
	const visit = (node: ts.Node): void => {
		const fn = ts.isFunctionDeclaration(node) || ts.isFunctionExpression(node) || ts.isArrowFunction(node);
		if ((fn || ts.isMethodDeclaration(node)) && readsMissingPathAsNone(node)) {
			names.push(functionName(node));
		}
		ts.forEachChild(node, visit);
	};
	visit(source);
	return names;
}

test("the missing-path helper scan finds a function that gives a value back for a missing path of a read it is given, by a catch, a rejection handler or a handler it returns", () => {
	const forms = [
		"function present<T>(read: () => T): T | undefined { try { return read(); } catch (error) { if (missingPath(error)) { return undefined; } throw error; } }",
		'async function whenPresent<T>(read: () => Promise<T>) { try { return await read(); } catch (error) { if (hasCode(error, "ENOENT")) { return undefined; } throw error; } }',
		"async function unlessGone(path: string, read: (path: string) => Promise<Stats>) { try { return await read(path); } catch (error) { if (missingPath(error)) { return undefined; } throw wrapped(error); } }",
		'const ownerOf = (stat: () => Stats) => { try { return stat().uid; } catch (error) { if (missingPath(error) || hasCode(error, "ELOOP")) { return undefined; } throw error; } };',
		'function orNone(read: () => Promise<string>) { return read().catch((error: unknown) => { if (codeOf(error) === "ENOTDIR") { return undefined; } throw error; }); }',
		'function whenAbsent<T>(value: T): (error: unknown) => T { return (error) => { if (hasCode(error, "ENOENT")) { return value; } throw error; }; }',
	];
	assert.deepEqual(
		forms.map((code) => [code, missingPathHelpers("src/a.ts", code).length]),
		forms.map((code) => [code, 1]),
	);
});

test("the missing-path helper scan finds no function that checks a missing path of its own read, wraps every failure of a read it is given, checks another code or calls unlessMissing", () => {
	const forms = [
		'function text(path: string) { try { return readFileSync(path, "utf8"); } catch (error) { if (missingPath(error)) { return undefined; } throw error; } }',
		"async function readOf<T>(path: string, read: (path: string) => Promise<T>) { try { return await read(path); } catch (error) { throw wrapped(error); } }",
		'function closed<T>(read: () => T) { try { return read(); } catch (error) { if (hasCode(error, "EACCES")) { return undefined; } throw error; } }',
		"function info(read: () => Stats) { return unlessMissing(read); }",
		"function opened<T>(path: string, read: (fd: number) => T) { let fd: number; try { fd = openSync(path); } catch (error) { if (missingPath(error)) { return undefined; } throw error; } return read(fd); }",
	];
	assert.deepEqual(
		forms.map((code) => [code, missingPathHelpers("src/a.ts", code).length]),
		forms.map((code) => [code, 0]),
	);
});

/** The one function of a read that gives a missing path as none (T-25 (1)), which the scan below does not name. */
const MISSING_PATH_HELPER = { path: "src/system-error.ts", function: "unlessMissing" } as const;

// T-25 (1): one rule of a missing path for a read, so no module keeps a copy of its own, as five did (R-228 review
// round 1, note 5; the fifth, of src/runtime/foreign-work.ts, came to light with this scan).
test("T-25: no function of src/, hook/, bin/ or seat/ but unlessMissing of src/system-error.ts reads a missing path as none for a read it is given", async () => {
	const found = (await knownSources(RUNTIME))
		.filter(({ path }) => isCode(path))
		.flatMap(({ path, text }) =>
			missingPathHelpers(path, text)
				.filter((name) => !(path === MISSING_PATH_HELPER.path && name === MISSING_PATH_HELPER.function))
				.map((name) => `${path}: ${name}`),
		);
	assert.deepEqual(found, []);
});

/** The name of each function declaration in the TypeScript `text` at `path`, at any depth. */
function functionNames(path: string, text: string): string[] {
	const source = ts.createSourceFile(path, text, ts.ScriptTarget.Latest, true, ts.ScriptKind.TS);
	const names: string[] = [];
	const visit = (node: ts.Node): void => {
		if (ts.isFunctionDeclaration(node) && node.name) {
			names.push(node.name.text);
		}
		ts.forEachChild(node, visit);
	};
	visit(source);
	return names;
}

// T-25: one name, one function, so that a search finds the one it means; the scan covers the two modules R-016 wrote.
test("T-25: the functions of src/boundary.ts and src/outcome.ts have names no other file of src/, hook/, bin/ or seat/ declares", async () => {
	const files = (await knownSources(RUNTIME)).filter(({ path }) => path.endsWith(".ts"));
	const owned = ["src/boundary.ts", "src/outcome.ts"];
	const ours = new Set(
		files.filter(({ path }) => owned.includes(path)).flatMap((file) => functionNames(file.path, file.text)),
	);
	const shared = files
		.filter(({ path }) => !owned.includes(path))
		.flatMap(({ path, text }) =>
			functionNames(path, text)
				.filter((name) => ours.has(name))
				.map((name) => `${path}: ${name}`),
		);
	assert.ok(ours.size > 10, `${ours.size} function names in the two modules`);
	assert.deepEqual(shared, []);
});

/** The folders whose code must write and rename files only through src/atomic-write.ts (T-25 (1), A-022). */
const WRITERS = ["src", "hook", "seat"] as const;
/** The file system functions that write, append to, rename or link a file, or open one to write it. */
const WRITE_PRIMITIVES: ReadonlySet<string> = new Set([
	"writeFile",
	"writeFileSync",
	"appendFile",
	"appendFileSync",
	"rename",
	"renameSync",
	"copyFile",
	"copyFileSync",
	"link",
	"linkSync",
	"createWriteStream",
]);
/** The file system functions that open a file; for writing when their flags say so. */
const OPENS: ReadonlySet<string> = new Set(["open", "openSync"]);
/** Flags that open a file for writing: a string with `w`, `a` or `+`, or an `O_` constant that writes or creates. */
const WRITE_FLAGS = /^["'`][^"'`]*[wa+]|O_(?:WRONLY|RDWR|CREAT|APPEND|TRUNC)\b/;

/** A write the scan sees: where it is, its primitive, the named function it is in, and whether it is an import. */
type WriteSite = {
	readonly line: number;
	readonly primitive: string;
	readonly inside: string;
	readonly imported: boolean;
};

/**
 * Kept uses of primitives: the file, the named function they are in, the primitives it keeps (once per kept call), what
 * they write, and why they stay.
 */
type WriteException = {
	readonly path: string;
	readonly inside: string;
	readonly primitives: readonly string[];
	readonly what: string;
	readonly why: string;
};

/** Why the job's log is appended to (R-240 Decision 2), the reason of most kept appends. */
const JOB_LOG_APPEND =
	"the wrapper, the hooks and Herdr's close write lines to the job's log at once, and it is read line by line; an append keeps every writer's line, which a whole-file rename would lose";

/**
 * The write sites the scan does not count: the appends that stay (R-240 Decision 2). An append is the one write that
 * keeps the line another process writes at the same time, which a whole-file rename would lose. The list is final, and
 * a kept call that its function no longer makes fails the test below the scan.
 */
const WRITE_EXCEPTIONS: readonly WriteException[] = [
	{
		path: "hook/steering.ts",
		inside: "logLine",
		primitives: ["appendFileSync"],
		what: "a line of Limen's in the job's log",
		why: JOB_LOG_APPEND,
	},
	{
		path: "hook/wake.ts",
		inside: "dropFooter",
		primitives: ["appendFileSync"],
		what: "the note that the coordinator's status line is off, in the project's .limen/log",
		why: "the project's log is a log as the job's is, whose lines other writers append too",
	},
	{
		path: "src/integrations/herdr.ts",
		inside: "noteTabClose",
		primitives: ["appendFile"],
		what: "the line of a tab's close in the job's log",
		why: JOB_LOG_APPEND,
	},
	{
		path: "src/integrations/herdr.ts",
		inside: "skip",
		primitives: ["appendFile"],
		what: "the line of a skipped Herdr step in the job's log",
		why: JOB_LOG_APPEND,
	},
	{
		path: "src/job/record.ts",
		inside: "appendLimenLog",
		primitives: ["appendFile"],
		what: "a line of Limen's in the job's log",
		why: JOB_LOG_APPEND,
	},
	{
		path: "src/job/wake-delivery.ts",
		inside: "recordUnconfirmed",
		primitives: ["appendFileSync"],
		what: "one line per failed attempt of a wake claim",
		why: "competing subscribers record their failures at once, and each append keeps its line, where a rename would keep only the last",
	},
	{
		path: "src/clock.ts",
		inside: "signArmed",
		primitives: ["appendFileSync"],
		what: "a timer's milliseconds in the sign of a file clock, the tests' clock of test mode only",
		why: "one line per timer armed, which a test reads to see another process arm a limit before it moves the clock (R-266)",
	},
	{
		path: "src/lock.ts",
		inside: "waiting",
		primitives: ["appendFile"],
		what: "the lock's path in the waiter sign of the test knob LIMEN_LOCK_WAITERS, in test mode only",
		why: "one line per wait, which a test reads to see another process wait (D-029)",
	},
	{
		path: "src/project/setup.ts",
		inside: "ensureIgnored",
		primitives: ["appendFile"],
		what: "the line /.limen/ at the end of the project's .gitignore",
		why: "the file is the owner's, which Limen extends in place and never replaces",
	},
	{
		path: "src/research/engine-run.ts",
		inside: "watchEngine",
		primitives: ["appendFile"],
		what: "the research engine's stderr in its job's log",
		why: JOB_LOG_APPEND,
	},
	{
		path: "src/runtime/wrapper.ts",
		inside: "startEngine",
		primitives: ["appendFile"],
		what: "the engine's stderr in the job's log",
		why: JOB_LOG_APPEND,
	},
	{
		path: "src/runtime/wrapper.ts",
		inside: "recordEvents",
		primitives: ["appendFile", "appendFile", "appendFile", "appendFile"],
		what: "the engine's tool calls, activities, answers and other lines in the job's log",
		why: JOB_LOG_APPEND,
	},
];

/** The name of the innermost named function around `node`: a declaration, a method, or a function a `const` holds. */
function enclosingFunction(node: ts.Node): string {
	for (let current = node.parent; current; current = current.parent) {
		if ((ts.isFunctionDeclaration(current) || ts.isMethodDeclaration(current)) && current.name) {
			return current.name.getText();
		}
		const held = ts.isFunctionExpression(current) || ts.isArrowFunction(current);
		if (held && ts.isVariableDeclaration(current.parent) && ts.isIdentifier(current.parent.name)) {
			return current.parent.name.text;
		}
	}
	return "(top level)";
}

/** Whether the flags argument of an open call opens for writing; a name is read through its `const` in the file. */
function opensForWriting(flags: ts.Expression | undefined, constants: ReadonlyMap<string, string>): boolean {
	if (!flags) {
		return false;
	}
	const text = ts.isIdentifier(flags) ? constants.get(flags.text) : flags.getText();
	return text === undefined || WRITE_FLAGS.test(text);
}

/** The name a call calls: `name(…)` or `object.name(…)`. */
function calledName(call: ts.CallExpression): string | undefined {
	const callee = call.expression;
	if (ts.isIdentifier(callee)) {
		return callee.text;
	}
	return ts.isPropertyAccessExpression(callee) ? callee.name.text : undefined;
}

/** The write primitives an import declaration takes by name from `fs` or `fs/promises`, aliases by their own name. */
function importedPrimitives(node: ts.Node): ts.ImportSpecifier[] {
	const fromFs =
		ts.isImportDeclaration(node) && /^["'](?:node:)?fs(?:\/promises)?["']$/.test(node.moduleSpecifier.getText());
	const named = fromFs ? node.importClause?.namedBindings : undefined;
	if (!(named && ts.isNamedImports(named))) {
		return [];
	}
	return named.elements.filter((element) => WRITE_PRIMITIVES.has((element.propertyName ?? element.name).getText()));
}

/** Every import of a write primitive from `fs`, every call of one, and every open for writing, in the code `text`. */
function writeSites(path: string, text: string): WriteSite[] {
	const kind = path.endsWith(".ts") ? ts.ScriptKind.TS : ts.ScriptKind.JS;
	const source = ts.createSourceFile(path, text, ts.ScriptTarget.Latest, true, kind);
	const constants = new Map<string, string>();
	const sites: WriteSite[] = [];
	const at = (node: ts.Node) => source.getLineAndCharacterOfPosition(node.getStart(source)).line + 1;
	const visit = (node: ts.Node): void => {
		if (ts.isVariableDeclaration(node) && ts.isIdentifier(node.name) && node.initializer) {
			constants.set(node.name.text, node.initializer.getText(source));
		}
		for (const element of importedPrimitives(node)) {
			const primitive = (element.propertyName ?? element.name).getText(source);
			sites.push({ line: at(element), primitive, inside: "(import)", imported: true });
		}
		const name = ts.isCallExpression(node) ? calledName(node) : undefined;
		if (ts.isCallExpression(node) && name) {
			const writes = WRITE_PRIMITIVES.has(name) || (OPENS.has(name) && opensForWriting(node.arguments[1], constants));
			if (writes) {
				sites.push({ line: at(node), primitive: name, inside: enclosingFunction(node), imported: false });
			}
		}
		ts.forEachChild(node, visit);
	};
	visit(source);
	return sites;
}

/**
 * The sites of the file `path` that `exceptions` do not keep: an import is kept when an entry of the file keeps its
 * primitive; a call, while its function has calls of that primitive left in the entries, in the order of the file.
 */
function unkept(path: string, sites: readonly WriteSite[], exceptions: readonly WriteException[]): WriteSite[] {
	const entries = exceptions.filter((entry) => entry.path === path);
	const left = new Map<string, number>();
	for (const entry of entries) {
		for (const primitive of entry.primitives) {
			left.set(`${entry.inside} ${primitive}`, (left.get(`${entry.inside} ${primitive}`) ?? 0) + 1);
		}
	}
	return sites.filter((site) => {
		if (site.imported) {
			return !entries.some((entry) => entry.primitives.includes(site.primitive));
		}
		const key = `${site.inside} ${site.primitive}`;
		const count = left.get(key) ?? 0;
		left.set(key, count - 1);
		return count <= 0;
	});
}

/**
 * Each write site outside src/atomic-write.ts and outside `exceptions`, in the files git knows below `WRITERS` of the
 * repository at `repo`, as `<file>:<line>: <primitive>`, with `import ` before the primitive of an import.
 */
async function writeScan(repo: string, exceptions: readonly WriteException[]): Promise<string[]> {
	const findings: string[] = [];
	for (const path of await knownFiles(repo)) {
		const file = relative(repo, path);
		const code = /\.(?:ts|mts|js|mjs)$/.test(file) && WRITERS.some((folder) => file.startsWith(`${folder}/`));
		if (!code || file === "src/atomic-write.ts") {
			continue;
		}
		for (const site of unkept(file, writeSites(file, await readFile(path, "utf8")), exceptions)) {
			findings.push(`${file}:${site.line}: ${site.imported ? "import " : ""}${site.primitive}`);
		}
	}
	return findings;
}

// A-022: a file written in place is left truncated when the disk fills; the copies of the temp-and-rename policy drifted
// apart (eight writers, three with fsync, none of the folder). One module holds the policy, so the scan bans the rest.
test("T-25: outside src/atomic-write.ts no file of src/, hook/ or seat/ imports or calls a write primitive or opens a file for writing, except the listed sites", async () => {
	assert.deepEqual(await writeScan(root, WRITE_EXCEPTIONS), []);
});

test("the write scan finds named, aliased, namespace and method writes, appends and opens for writing, and skips the module, a kept call, reads, text, an ignored file and other folders", async (t) => {
	const repo = await realpath(await mkdtemp(join(tmpdir(), "limen-write-scan-")));
	t.after(() => rm(repo, { recursive: true, force: true }));
	execFileSync("git", ["init", "-q"], { cwd: repo });
	const files = {
		".gitignore": "src/ignored.ts\n",
		"src/atomic-write.ts":
			'import { rename, writeFile } from "node:fs/promises";\nawait writeFile(a, b);\nawait rename(a, b);\n',
		"src/named.ts":
			'import { writeFile as put } from "node:fs/promises";\nawait put(path, "x");\nawait handle.writeFile("x");\n',
		"hook/namespace.ts": 'import * as fs from "node:fs";\n\nfs.renameSync(from, to);\nfs.copyFileSync(a, b);\n',
		"seat/opened.ts": [
			'import { constants, open, openSync } from "node:fs";',
			"const flags = constants.O_RDONLY | constants.O_NOFOLLOW;",
			'open(path, "r");',
			"open(path, flags);",
			"open(path);",
			'open(path, "wx");',
			"openSync(path, constants.O_WRONLY | constants.O_CREAT);",
		].join("\n"),
		"src/locked.ts": [
			'import { writeFileSync } from "node:fs";',
			"function lock() {",
			"\twriteFileSync(owner, pid);",
			"\twriteFileSync(cursor, next);",
			"}",
			"const other = () => {",
			'\twriteFileSync(state, "done");',
			"};",
		].join("\n"),
		"src/stream.ts": 'import { createWriteStream } from "node:fs";\n',
		"hook/log.ts":
			'import { appendFile } from "node:fs/promises";\nawait appendFile(log, line);\nappendFileSync(log, line);\n',
		"src/text.ts": 'const said = "writeFile(path)";\n// rename(a, b)\n',
		"src/ignored.ts": 'import { writeFile } from "node:fs/promises";\nawait writeFile(a, b);\n',
		"bin/outside.mjs": 'import { writeFile } from "node:fs/promises";\nawait writeFile(a, b);\n',
		"test/outside.ts": 'import { writeFile } from "node:fs/promises";\nawait writeFile(a, b);\n',
	};
	for (const [path, text] of Object.entries(files)) {
		await mkdir(dirname(join(repo, path)), { recursive: true });
		await writeFile(join(repo, path), text);
	}
	const lock: WriteException = {
		path: "src/locked.ts",
		inside: "lock",
		primitives: ["writeFileSync"],
		what: "",
		why: "R-0",
	};
	assert.deepEqual((await writeScan(repo, [lock])).sort(), [
		"hook/log.ts:1: import appendFile",
		"hook/log.ts:2: appendFile",
		"hook/log.ts:3: appendFileSync",
		"hook/namespace.ts:3: renameSync",
		"hook/namespace.ts:4: copyFileSync",
		"seat/opened.ts:6: open",
		"seat/opened.ts:7: openSync",
		"src/locked.ts:4: writeFileSync",
		"src/locked.ts:7: writeFileSync",
		"src/named.ts:1: import writeFile",
		"src/named.ts:3: writeFile",
		"src/stream.ts:1: import createWriteStream",
	]);
});

// A kept call that is gone would let a new write in its function pass unseen once the old one went.
test("T-25: every primitive of the write exception list keeps a call in its file and function", async () => {
	const unused: string[] = [];
	for (const entry of WRITE_EXCEPTIONS) {
		const calls = writeSites(entry.path, await readFile(join(root, entry.path), "utf8")).filter(
			(site) => !site.imported && site.inside === entry.inside,
		);
		for (const primitive of new Set(entry.primitives)) {
			const listed = entry.primitives.filter((name) => name === primitive).length;
			const found = calls.filter((site) => site.primitive === primitive).length;
			if (found < listed) {
				unused.push(`${entry.path} ${entry.inside}: ${listed} ${primitive} kept, ${found} found (${entry.why})`);
			}
		}
	}
	assert.deepEqual(unused, []);
});

/** The one lock module (T-25 (1), A-018): the only file whose code names a lock file. */
const LOCK_MODULE = "src/lock.ts";
/** A lock file name outside the module that stays: its file, the literal's text and why it stays. */
type LockNameException = { readonly path: string; readonly text: string; readonly reason: string };
/**
 * The lock file names outside the module that stay: the locks cut features left, which only the leftover list names so
 * that `limen migrate` removes them. The list is final, and an entry whose literal its file no longer holds fails.
 */
const LOCK_NAME_EXCEPTIONS: readonly LockNameException[] = [
	{
		path: "src/project/leftovers.ts",
		text: ".limen/picture/tick.lock",
		reason: "the lock of one pass of the map jobs (R-007), a file left in a project that the migration removes",
	},
	{
		path: "src/project/leftovers.ts",
		text: ".limen/github/poll.lock",
		reason: "the poll lock of the claim mirror (R-057), a file left in a project that the migration removes",
	},
];

/** A literal of code whose text ends in `.lock`: its line, its text and the code that writes it. */
type LockName = { readonly line: number; readonly literal: string; readonly code: string };

/** Each string or template literal of the code `text` at `path` whose text ends in `.lock`, with no exception. */
function lockNameSites(path: string, text: string): LockName[] {
	const kind = path.endsWith(".ts") ? ts.ScriptKind.TS : ts.ScriptKind.JS;
	const source = ts.createSourceFile(path, text, ts.ScriptTarget.Latest, true, kind);
	const found: LockName[] = [];
	const visit = (node: ts.Node): void => {
		const plain = ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node);
		const literal = plain ? node.text : ts.isTemplateExpression(node) ? node.templateSpans.at(-1)?.literal.text : "";
		if (literal?.endsWith(".lock")) {
			const line = source.getLineAndCharacterOfPosition(node.getStart(source)).line + 1;
			found.push({ line, literal, code: node.getText(source) });
		}
		ts.forEachChild(node, visit);
	};
	visit(source);
	return found;
}

/** The lock-name scan as its staleness check reads it: an entry excuses each literal of its file with its text. */
const LOCK_NAME_SCAN: ExceptionScan<LockNameException, LockName> = {
	sites: lockNameSites,
	keeps: (entry, site) => entry.text === site.literal,
	shown: (entry) => entry.text,
};

/** Each lock file name of the code `text` at `path` that no listed exception keeps, as `<path>:<line>: <code>`. */
function lockNames(path: string, text: string): string[] {
	const listed = LOCK_NAME_EXCEPTIONS.filter((entry) => entry.path === path);
	return lockNameSites(path, text)
		.filter((site) => !listed.some((entry) => LOCK_NAME_SCAN.keeps(entry, site)))
		.map((site) => `${path}:${site.line}: ${site.code}`);
}

/** Each lock file name outside the lock module, in the files git knows below `WRITERS` of the repository at `repo`. */
async function lockNameScan(repo: string): Promise<string[]> {
	const findings: string[] = [];
	for (const path of await knownFiles(repo)) {
		const file = relative(repo, path);
		const code = /\.(?:ts|mts|js|mjs)$/.test(file) && WRITERS.some((folder) => file.startsWith(`${folder}/`));
		if (code && file !== LOCK_MODULE) {
			findings.push(...lockNames(file, await readFile(path, "utf8")));
		}
	}
	return findings;
}

// A-018, A-087: the copies of the lock policy drifted apart (a bare pid with no stale check, folder locks that a reused
// pid held for ever, a takeover keyed by an inode). One module names every lock file, so the scan bans the name elsewhere.
test("T-25: outside src/lock.ts no file of src/, hook/ or seat/ names a lock file, except the leftovers of cut features", async () => {
	assert.deepEqual(await lockNameScan(root), []);
});

test("T-25: each listed lock name exception names a literal its file still holds", async () => {
	const files = new Map((await knownSources(WRITERS)).map(({ path, text }) => [path, text] as const));
	assert.deepEqual(goneExceptions(files, LOCK_NAME_EXCEPTIONS, LOCK_NAME_SCAN), []);
});

test("the lock-name scan finds a string and template literals ending in .lock, and skips the module, the leftover, other text, an ignored file and other folders", async (t) => {
	const repo = await realpath(await mkdtemp(join(tmpdir(), "limen-lock-scan-")));
	t.after(() => rm(repo, { recursive: true, force: true }));
	execFileSync("git", ["init", "-q"], { cwd: repo });
	const files = {
		".gitignore": "src/ignored.ts\n",
		"src/lock.ts": `export const lock = (file: string) => \`\${file}.lock\`;\nconst poll = "poll.lock";\n`,
		"src/named.ts": 'const lock = join(dir, "poll.lock");\n',
		"hook/folder.ts": `\nconst lock = \`\${dir}/.lock\`;\n`,
		"seat/file.mjs": `const lock = \`\${file}.lock\`;\n`,
		"src/project/leftovers.ts": 'const left = [{ path: ".limen/picture/tick.lock" }];\n',
		"src/text.ts": 'const said = "a .lock folder";\n// poll.lock in a comment\nconst word = `lock`;\n',
		"src/ignored.ts": 'const lock = "x.lock";\n',
		"bin/outside.mjs": 'const lock = "x.lock";\n',
		"test/outside.ts": 'const lock = "x.lock";\n',
	};
	for (const [path, text] of Object.entries(files)) {
		await mkdir(dirname(join(repo, path)), { recursive: true });
		await writeFile(join(repo, path), text);
	}
	assert.deepEqual((await lockNameScan(repo)).sort(), [
		`hook/folder.ts:2: \`\${dir}/.lock\``,
		`seat/file.mjs:1: \`\${file}.lock\``,
		'src/named.ts:1: "poll.lock"',
	]);
});

/** The GitHub poller, which runs as the App's account and holds its key (A-063). */
const POLLER = "src/integrations/github-poller.ts";
/** The functions of node:child_process that start a program, whose first argument names it. */
const STARTS: ReadonlySet<string> = new Set(["spawn", "spawnSync", "execFile", "execFileSync", "exec", "execSync"]);

/** Each place the code `text` at `path` names `originRepository` or starts git, as `<path>:<line>: <code>`. */
function gitUses(path: string, text: string): string[] {
	const source = ts.createSourceFile(path, text, ts.ScriptTarget.Latest, true, ts.ScriptKind.TS);
	const found: string[] = [];
	const visit = (node: ts.Node): void => {
		const program = ts.isCallExpression(node) && STARTS.has(calledName(node) ?? "") ? node.arguments[0] : undefined;
		const plain = program !== undefined && (ts.isStringLiteral(program) || ts.isNoSubstitutionTemplateLiteral(program));
		const git = plain && /^git(?:\s|$)/.test(program.text);
		if (git || (ts.isIdentifier(node) && node.text === "originRepository")) {
			const line = source.getLineAndCharacterOfPosition(node.getStart(source)).line + 1;
			found.push(`${path}:${line}: ${node.getText(source)}`);
		}
		ts.forEachChild(node, visit);
	};
	visit(source);
	return found;
}

// A-063: git in a worker's tree runs the programs that tree's config names, as the account that runs it, and the poller
// holds the App's key; so the poller learns a project's repository from root's pin (D-170) and starts no git.
test("A-063: the GitHub poller names no originRepository and starts no git", async () => {
	assert.deepEqual(gitUses(POLLER, await readFile(join(root, POLLER), "utf8")), []);
});

test("the git-use scan finds originRepository and a start of git, and skips other programs and the words in text", () => {
	const code = [
		'import { originRepository } from "./github-review.ts";',
		"const repo = originRepository(root);",
		'spawnSync("git", ["remote", "get-url", "origin"]);',
		'execFileSync("git", ["status"]);',
		'spawnSync("id", ["-u", user]);',
		'const said = "originRepository and git";',
		"// originRepository in a comment",
	].join("\n");
	assert.deepEqual(gitUses("src/poller.ts", code), [
		"src/poller.ts:1: originRepository",
		"src/poller.ts:2: originRepository",
		'src/poller.ts:3: spawnSync("git", ["remote", "get-url", "origin"])',
		'src/poller.ts:4: execFileSync("git", ["status"])',
	]);
});

/** The record module and the migration: the only code that names a file of the job record (T-25 (1), D-057 (5)). */
const RECORD_MODULES: ReadonlySet<string> = new Set(["src/job/record.ts", "src/job/migration.ts"]);
/** The folders whose code reads job records only through the record module. */
const RECORD_READERS = ["src", "hook", "seat", "docs/seat"] as const;
/** `record.json`, `progress.json`, and every one-value file of the older record (R-021, D-057). */
const JOB_FILE_NAMES: ReadonlySet<string> = new Set([
	"record.json",
	"progress.json",
	"state",
	"pid",
	"born",
	"group-owner.json",
	"starting",
	"started-at",
	"finished-at",
	"label",
	"branch",
	"worktree",
	"base",
	"role",
	"repo",
	"candidate",
	"parent",
	"group",
	"team",
	"deadline",
	"origin-tab",
	"origin-pane",
	"origin-session",
	"spawner",
	"spawned-by",
	"priority",
	"engine",
	"model",
	"extensions.json",
	"tool-calls",
	"last-tool",
	"activity",
	"queued",
	"stop-requested",
	"advisory",
	"stop-reason",
	"open-checks",
	"commits",
	"tip",
	"versions",
	"hosted",
	"agent-name",
	"engine-binding",
	"ownership-uncertainty",
]);
/** A name of a job file outside the record modules that stays: its file, the name and why it names no job's file. */
type JobNameException = { readonly path: string; readonly name: string; readonly reason: string };
/**
 * The names of a job file outside the record modules that stay, each naming another thing that bears the name. The
 * list is final, and an entry whose name its file no longer holds in a path fails.
 */
const JOB_NAME_EXCEPTIONS: readonly JobNameException[] = [
	{ path: "src/integrations/github-settings.ts", name: "state", reason: "the GitHub poller's state folder" },
	{ path: "src/integrations/github-review.ts", name: "repo", reason: "root's pin of a project in the poller's state" },
	{ path: "seat/github-setup.ts", name: "group", reason: "the system's group file, which names the poller's group" },
];

/** A name of a job file in a path of code: its line and the name. */
type JobFileName = { readonly line: number; readonly name: string };

/** The job-file scan as its staleness check reads it: an entry excuses each path of its file that ends in its name. */
const JOB_NAME_SCAN: ExceptionScan<JobNameException, JobFileName> = {
	sites: jobFileSites,
	keeps: (entry, site) => entry.name === site.name,
	shown: (entry) => entry.name,
};

/** The job file a path literal ends in: the name after its last slash, when it is one of `JOB_FILE_NAMES`. */
function namedJobFile(literal: string): string | undefined {
	const name = literal.slice(literal.lastIndexOf("/") + 1);
	return literal.includes("/") && JOB_FILE_NAMES.has(name) ? name : undefined;
}

/**
 * Each place the code `text` at `path` names a job file in a path that `JOB_NAME_EXCEPTIONS` does not keep, as
 * `<path>:<line>: <name>` (`jobFileSites`).
 */
function jobFileNames(path: string, text: string): string[] {
	const listed = JOB_NAME_EXCEPTIONS.filter((entry) => entry.path === path);
	return jobFileSites(path, text)
		.filter((site) => !listed.some((entry) => JOB_NAME_SCAN.keeps(entry, site)))
		.map((site) => `${path}:${site.line}: ${site.name}`);
}

/**
 * Each place the code `text` at `path` names a job file in a path, with no exception: a string or template literal
 * that ends in `/<name>`, and a `join` or `resolve` call whose last argument is the literal `<name>`. A shell script is
 * read as text: `/<name>` before a quote, a space or the end of a line.
 */
function jobFileSites(path: string, text: string): JobFileName[] {
	if (!/\.(?:ts|mts|js|mjs)$/.test(path)) {
		return text
			.split("\n")
			.flatMap((line, index) =>
				[...line.matchAll(/\/([a-z][a-z.-]*)(?=["'\s]|$)/g)].flatMap((match) =>
					match[1] && JOB_FILE_NAMES.has(match[1]) ? [{ line: index + 1, name: match[1] }] : [],
				),
			);
	}
	const kind = path.endsWith(".ts") ? ts.ScriptKind.TS : ts.ScriptKind.JS;
	const source = ts.createSourceFile(path, text, ts.ScriptTarget.Latest, true, kind);
	const found: JobFileName[] = [];
	const add = (node: ts.Node, name: string | undefined) => {
		if (name) {
			found.push({ line: source.getLineAndCharacterOfPosition(node.getStart(source)).line + 1, name });
		}
	};
	const visit = (node: ts.Node): void => {
		if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) {
			add(node, namedJobFile(node.text));
		} else if (ts.isTemplateExpression(node)) {
			add(node, namedJobFile(node.templateSpans.at(-1)?.literal.text ?? ""));
		} else if (ts.isCallExpression(node) && ["join", "resolve"].includes(calledName(node) ?? "")) {
			const last = node.arguments.at(-1);
			if (last && node.arguments.length > 1 && (ts.isStringLiteral(last) || ts.isNoSubstitutionTemplateLiteral(last))) {
				add(last, JOB_FILE_NAMES.has(last.text) ? last.text : undefined);
			}
		}
		ts.forEachChild(node, visit);
	};
	visit(source);
	return found;
}

/** Each name of a job file outside the record modules, in the files git knows below `RECORD_READERS` of `repo`. */
async function jobFileScan(repo: string): Promise<string[]> {
	const findings: string[] = [];
	for (const path of await knownFiles(repo)) {
		const file = relative(repo, path);
		const code = /\.(?:ts|mts|js|mjs|sh)$/.test(file) && RECORD_READERS.some((folder) => file.startsWith(`${folder}/`));
		if (code && !RECORD_MODULES.has(file)) {
			findings.push(...jobFileNames(file, await readFile(path, "utf8")));
		}
	}
	return findings;
}

// T-25 (1), D-057 (5): a reader left on an older job file shows a job as missing once the migration removed the file,
// so outside the record module and the migration no code names a file of the job record.
test("T-25: outside the record module and the migration no file of src/, hook/, seat/ or docs/seat/ names a job record file", async () => {
	assert.deepEqual(await jobFileScan(root), []);
});

test("T-25: each listed job file name exception names a name its file still holds in a path", async () => {
	const files = new Map((await knownSources(RECORD_READERS)).map(({ path, text }) => [path, text] as const));
	assert.deepEqual(goneExceptions(files, JOB_NAME_EXCEPTIONS, JOB_NAME_SCAN), []);
});

test("the job-file scan finds a path literal, a template and a join that end in a job file, and skips other names, the record modules and other folders", async (t) => {
	const repo = await realpath(await mkdtemp(join(tmpdir(), "limen-job-file-scan-")));
	t.after(() => rm(repo, { recursive: true, force: true }));
	execFileSync("git", ["init", "-q"], { cwd: repo });
	/** The template literal of a path below a job folder that ends in `name`, as code writes it. */
	const below = (name: string) => `\`\${jobDir}/${name}\``;
	const files = {
		"src/job/record.ts": 'const record = join(jobDir, "record.json");\n',
		"src/job/migration.ts": `const old = ${below("state")};\n`,
		"src/reader.ts": [
			`const state = ${below("state")};`,
			'const pid = join(dir, "pid");',
			'const fixed = ".limen/jobs/x/record.json";',
			'const flag = { flag: "label", about: "the state" };',
			`const log = ${below("log")};`,
			'const tab = join(dir, "herdr", "tab");',
		].join("\n"),
		"hook/progress.ts": 'const progress = resolve(job, "progress.json");\n',
		"docs/seat/reader.sh": '#!/bin/sh\nstate=$(cat "$job/state")\nexec node "$here/reader.ts"\n',
		"src/integrations/github-settings.ts": 'const state = join(dir, "state");\n',
		"test/outside.ts": `const state = ${below("state")};\n`,
	};
	for (const [path, text] of Object.entries(files)) {
		await mkdir(dirname(join(repo, path)), { recursive: true });
		await writeFile(join(repo, path), text);
	}
	assert.deepEqual((await jobFileScan(repo)).sort(), [
		"docs/seat/reader.sh:2: state",
		"hook/progress.ts:1: progress.json",
		"src/reader.ts:1: state",
		"src/reader.ts:2: pid",
		"src/reader.ts:3: record.json",
	]);
});

/** The adapter of T-32 (1): the one file that declares the Pi API Limen uses. */
const PI_ADAPTER = "src/runtime/pi-api.ts";

/** Whether `node` holds, at any depth, a member `on` whose first parameter is `event`, as a method or a function type. */
function declaresOn(node: ts.Node): boolean {
	const isOn = (member: ts.Node): boolean => {
		const named = ts.isMethodSignature(member) || ts.isMethodDeclaration(member) || ts.isPropertySignature(member);
		if (!named || member.name.getText() !== "on") {
			return false;
		}
		const signature = ts.isPropertySignature(member) ? member.type : member;
		const parameters = signature && ts.isFunctionLike(signature) ? signature.parameters : undefined;
		return parameters?.[0]?.name.getText() === "event";
	};
	let found = false;
	const visit = (child: ts.Node): void => {
		found ||= isOn(child);
		if (!found) {
			ts.forEachChild(child, visit);
		}
	};
	ts.forEachChild(node, visit);
	return found;
}

/** Each type or interface of the TypeScript `text` at `path` that declares Pi's API: named PiApi, or with `on(event`. */
function piApiDeclarations(path: string, text: string): string[] {
	const source = ts.createSourceFile(path, text, ts.ScriptTarget.Latest, true, ts.ScriptKind.TS);
	const found: string[] = [];
	const visit = (node: ts.Node): void => {
		const declared = ts.isTypeAliasDeclaration(node) || ts.isInterfaceDeclaration(node);
		if (declared && (node.name.text === "PiApi" || declaresOn(node))) {
			const line = source.getLineAndCharacterOfPosition(node.getStart(source)).line + 1;
			found.push(`${path}:${line}: ${node.name.text}`);
		}
		ts.forEachChild(node, visit);
	};
	visit(source);
	return found;
}

test("the Pi API scan finds a type named PiApi and a type or interface with an on(event member at any depth, and skips other on members", () => {
	const fixture = [
		"type PiApi = { sendUserMessage(text: string): void };",
		"interface Api { on(event: string, handler: () => void): void }",
		"type Nested = { readonly pi: { on: (event: string) => void } };",
		"type Emitter = { on(name: string): void };",
		"type Context = { readonly cwd: string };",
		"const pi = { on(event: string) { return event; } };",
	].join("\n");
	assert.deepEqual(piApiDeclarations("fixture.ts", fixture), [
		"fixture.ts:1: PiApi",
		"fixture.ts:2: Api",
		"fixture.ts:3: Nested",
	]);
});

// T-32 (1): a hook that declares the part of Pi's API it uses can drift from Pi with no failing check; the adapter's
// declarations are the ones the contract of test/runtime/pi-contract.test.ts compares with Pi's own types.
test("T-32: no file of src/ or hook/ outside src/runtime/pi-api.ts declares a type named PiApi or with an on(event member", async () => {
	const files = (await knownSources(["src", "hook"])).filter(({ path }) => path.endsWith(".ts"));
	const elsewhere = files
		.filter(({ path }) => path !== PI_ADAPTER)
		.flatMap(({ path, text }) => piApiDeclarations(path, text));
	assert.deepEqual(elsewhere, []);
	const adapter = files.filter(({ path }) => path === PI_ADAPTER);
	assert.deepEqual(
		adapter.flatMap(({ path, text }) => piApiDeclarations(path, text)).map((found) => found.split(": ")[1]),
		["PiApi"],
		"the adapter declares PiApi",
	);
});

// T-16, R-051 Change 3: a wake sent with `sendUserMessage` had the owner's role in the coordinator's session, so it reset
// the owner's window and could pass for the owner's words (A-034); every Limen message there is a custom message.
test("T-16: no hook that the coordinator's session loads calls sendUserMessage", async () => {
	// Each entry the start tool passes loads its hook module by Node's own require (R-194), so both are read.
	const hooks = [
		...coordinatorHooks(),
		...hookSet({ session: "coordinator" }).map((hook) => join(root, "hook", `${hook}.ts`)),
	];
	const calling: string[] = [];
	for (const hook of hooks) {
		if ((await readFile(hook, "utf8")).includes("sendUserMessage")) {
			calling.push(relative(root, hook));
		}
	}
	assert.deepEqual([hooks.length > 0, calling], [true, []]);
});

/** Each call of `sendUserMessage` in the code `text`, as `<path>:<line>: <the named function it is in>`. */
function sendUserMessageCalls(path: string, text: string): string[] {
	const source = ts.createSourceFile(path, text, ts.ScriptTarget.Latest, true, ts.ScriptKind.TS);
	const found: string[] = [];
	const visit = (node: ts.Node): void => {
		if (ts.isCallExpression(node) && calledName(node) === "sendUserMessage") {
			const line = source.getLineAndCharacterOfPosition(node.getStart(source)).line + 1;
			found.push(`${path}:${line}: ${enclosingFunction(node)}`);
		}
		ts.forEachChild(node, visit);
	};
	visit(source);
	return found;
}

test("the sendUserMessage scan names each call with the function it is in, and skips the name in a type and in a comment", () => {
	const text = [
		"type Api = { sendUserMessage(text: string): void };",
		'// pi.sendUserMessage("/x") in a comment',
		"export function runs(pi: Api): void {",
		'\tpi.sendUserMessage("/x");',
		"}",
		'const other = (pi: Api) => pi.sendUserMessage("y");',
	].join("\n");
	assert.deepEqual(sendUserMessageCalls("src/a.ts", text), ["src/a.ts:4: runs", "src/a.ts:6: other"]);
});

// T-16, D-180: the scan above has one exception, the adapter's function that runs a hook's own command; it sends
// `/<name>` only when Pi lists that exact command, which Pi then runs with no prompt, so the session gains no user entry.
test("T-16: src/runtime/pi-api.ts calls sendUserMessage only once, in runOwnCommand", async () => {
	const text = await readFile(join(root, PI_ADAPTER), "utf8");
	assert.deepEqual(
		sendUserMessageCalls(PI_ADAPTER, text).map((found) => found.split(": ")[1]),
		["runOwnCommand"],
	);
});

/** The scope of Pi's packages, which Limen declares in its adapter and never loads (T-32 (1), D-174). */
const PI_SCOPE = "@earendil-works/";

/** Each import of a package of Pi's scope in `files`, as `<path>: <code>`; a type import, a re-export, a call count. */
function piPackageImports(files: readonly { path: string; text: string }[]): string[] {
	return files.flatMap(({ path, text }) =>
		importsOf(path, text)
			.filter(({ module }) => module?.startsWith(PI_SCOPE))
			.map(({ code }) => `${path}: ${code}`),
	);
}

test("the Pi package scan finds a type import, a re-export and an import call of Pi's scope, and skips a path that names it", () => {
	const files = [
		{ path: "hook/a.ts", text: 'import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";\n' },
		{ path: "src/b.ts", text: 'export { truncateToWidth } from "@earendil-works/pi-tui";\n' },
		{ path: "seat/c.ts", text: 'const ai = await import("@earendil-works/pi-ai");\n' },
		{ path: "src/d.ts", text: 'const cli = "node_modules/@earendil-works/pi-coding-agent/dist/bundle/cli.js";\n' },
	];
	assert.deepEqual(piPackageImports(files), [
		'hook/a.ts: import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";',
		'src/b.ts: export { truncateToWidth } from "@earendil-works/pi-tui";',
		'seat/c.ts: import("@earendil-works/pi-ai")',
	]);
});

// T-32 (1), D-174: Limen loads no Pi package; the adapter declares the part of Pi's API it uses, and the status line
// cuts its lines to the terminal's width itself. The seat's own handoff extension left docs/seat/ with R-052.
test("T-32: no file of src/, hook/, seat/ or bin/ imports a package of Pi", async () => {
	assert.deepEqual(piPackageImports(await knownSources(["src", "hook", "seat", "bin"])), []);
});

/**
 * The folder of the platform adapter (A-083), the only code that reads the operating system's process and load data,
 * starts or ends a systemd user scope, and reads the cgroup hierarchy (A-029).
 */
const PLATFORM = "src/platform/";

/**
 * Each operating-system read or signal in the code `text`, as `<path>:<line>: <match>`: a `/proc/` path, a `ps`
 * literal (the program a spawn names), a `cpus(` call, `process.kill`, the name `systemd-run`, a `systemctl` literal
 * whatever its arguments are, a line that names `systemctl` with `--user` (a command in a shell string), and a path of
 * the cgroup hierarchy. Prose that names `systemctl`, such as a fix a report gives root, is no call.
 */
function platformCalls(path: string, text: string): string[] {
	const calls =
		/\/proc\/|(["'`])ps\1|\bcpus\s*\(|\bprocess\.kill\b|\bsystemd-run\b|(["'`])systemctl\2|\/sys\/fs\/cgroup/g;
	return text.split("\n").flatMap((line, index) => {
		const user = /\bsystemctl\b/.test(line) && /--user\b/.test(line) ? ["systemctl --user"] : [];
		return [...[...line.matchAll(calls)].map((match) => match[0]), ...user].map(
			(match) => `${path}:${index + 1}: ${match}`,
		);
	});
}

test("the platform scan finds a /proc/ path, a ps literal, a cpus call, process.kill, systemd-run, a systemctl literal or systemctl with --user, and a cgroup path, and skips other text", () => {
	const fixture = [
		'readFileSync("/proc/meminfo");',
		'execFile("ps", ["-A"]);',
		"const cores = os.cpus();",
		"process.kill(pid, 0);",
		'const said = "ps discovery and steps";',
		"// the CPUs of the seat",
		"const options = { cpus: 2 };",
		"child.kill();",
		'spawn("systemd-run", ["--user", "--scope", "--", command]);',
		'exec("systemctl --user kill --signal=SIGKILL " + unit);',
		'readFile("/sys/fs/cgroup/user.slice/memory.peak");',
		'command("systemctl", ["is-active", "limen-github.timer"]);',
		"// the job's systemd user scope, which its end stops",
		'report(ok, "enabled timer", "systemctl daemon-reload && systemctl enable --now limen-github.timer");',
	].join("\n");
	assert.deepEqual(platformCalls("fixture.ts", fixture), [
		"fixture.ts:1: /proc/",
		'fixture.ts:2: "ps"',
		"fixture.ts:3: cpus(",
		"fixture.ts:4: process.kill",
		"fixture.ts:9: systemd-run",
		"fixture.ts:10: systemctl --user",
		"fixture.ts:11: /sys/fs/cgroup",
		'fixture.ts:12: "systemctl"',
	]);
});

/**
 * The one name the scan below finds outside the adapter on purpose: T-42's mistake guard refuses a Bash call that makes
 * a timer with systemd's runner, so it names that program, and runs nothing (R-060).
 */
const TIMER_GUARD = { path: "src/runtime/mistake-guard.ts", match: "systemd-run" } as const;

// A-083: the platform adapter is an interface with one implementation, Linux; a second operating system is a second
// implementation, so its reads and signals must not be spread over the code that calls them. A-029: the same holds for
// the systemd user scopes every job runs in. The timer guard's one line is the exemption, and it stays one.
test("A-083: outside src/platform/ no file of src/ or hook/ reads /proc/, names ps, calls cpus, signals with process.kill, runs systemd-run or systemctl, or reads the cgroup hierarchy, but the timer guard's one name", async () => {
	const found = (await knownSources(["src", "hook"]))
		.filter(({ path }) => !path.startsWith(PLATFORM))
		.flatMap(({ path, text }) => platformCalls(path, text));
	const guard = (line: string) => line.startsWith(`${TIMER_GUARD.path}:`) && line.endsWith(`: ${TIMER_GUARD.match}`);
	assert.deepEqual([found.filter((line) => !guard(line)), found.filter(guard).length], [[], 1]);
});

/** The one resolver of job references (T-20 (4), T-25 (1)): the only code that matches a job argument to a job. */
const RESOLVER = "src/job/reference.ts";
/**
 * The forms of an approximate match of a job, each with the files besides the resolver where it may stand: an id's
 * start or end compared with a word, a label's text matched or compared with a value, a label map, and a new job's id
 * made outside the resolver's draw of a unique token.
 */
const MATCHERS: ReadonlyArray<{ readonly pattern: RegExp; readonly allowed: readonly string[] }> = [
	{ pattern: /\b\w*(?:[iI]d|[iI]ds)\??\.(?:endsWith|startsWith)\((?!["'])/g, allowed: [] },
	{ pattern: /\blabel\??\.(?:toLowerCase|toUpperCase|startsWith|endsWith|includes)\(/g, allowed: [] },
	{ pattern: /\blabel\s*[!=]==?\s*(?!undefined\b|null\b|["'`])[\w?.]+/g, allowed: [] },
	{ pattern: /[!=]==?\s*(?:[\w?]+\.)*label\b/g, allowed: [] },
	{ pattern: /\blabels\[/g, allowed: [] },
	{ pattern: /\bmakeJobId\(/g, allowed: ["src/job/job.ts"] },
];
/** A line a line scan lets stay: its file, a text of the line that names it and why it stays. */
type LineException = { readonly path: string; readonly text: string; readonly reason: string };
/** A finding of a line scan: its line, the line's text and what matched in it. */
type LineSite = { readonly line: number; readonly text: string; readonly match: string };

/**
 * The label comparisons outside the resolver that stay, each of a label that names no job. The list is final, and an
 * entry whose line its file no longer holds fails.
 */
const MATCHER_EXCEPTIONS: readonly LineException[] = [
	{
		path: "src/integrations/herdr.ts",
		text: "listed.label === recorded.label || listed.label.startsWith(",
		reason:
			"a tab's label, not a job's: whether a recorded tab still carries the label Limen gave the job's tab, so a tab id Herdr gave again stays (R-101; the one close of a job's tabs since R-103)",
	},
	{
		path: "src/project/summary.ts",
		text: "label !== String(tab.number)",
		reason: "a tab's label, not a job's: Herdr's default label of a tab is its number, which names nothing",
	},
];

/** Each approximate matcher of a job in the code `text` at `path`, with no exception; the resolver holds none. */
function matcherSites(path: string, text: string): LineSite[] {
	if (path === RESOLVER) {
		return [];
	}
	return text
		.split("\n")
		.flatMap((line, index) =>
			MATCHERS.filter(({ allowed }) => !allowed.includes(path)).flatMap(({ pattern }) =>
				[...line.matchAll(pattern)].map((match) => ({ line: index + 1, text: line, match: match[0] })),
			),
		);
}

/** The job-matcher scan as its staleness check reads it: an entry excuses each finding on a line that holds its text. */
const MATCHER_SCAN: ExceptionScan<LineException, LineSite> = {
	sites: matcherSites,
	keeps: (entry, site) => site.text.includes(entry.text),
	shown: (entry) => entry.text,
};

/** Each approximate matcher of a job in the code `text` at `path` that `exceptions` do not keep, as `<path>:<line>: …`. */
function jobMatchers(path: string, text: string, exceptions = MATCHER_EXCEPTIONS): string[] {
	const listed = exceptions.filter((entry) => entry.path === path);
	return matcherSites(path, text)
		.filter((site) => !listed.some((entry) => MATCHER_SCAN.keeps(entry, site)))
		.map((site) => `${path}:${site.line}: ${site.match}`);
}

test("the job-matcher scan finds an id suffix, a label prefix, a label comparison, a label map and a new id, and skips the resolver, literals, absent values and the exceptions", () => {
	const fixture = [
		"const hit = ids.filter((id) => id.endsWith(`-` + needle));",
		"if (label.toLowerCase().startsWith(word)) {}",
		"if (record.label === needle) {}",
		"if (needle === record?.label) {}",
		'if (typeof label === "string") {}',
		"const label = labels[id];",
		"const id = makeJobId(label);",
		'if (id.startsWith(".")) {}',
		"const label = request.label === undefined ? undefined : request.label;",
		"if (record?.label === label) {}",
	].join("\n");
	const kept = [{ path: "src/job/spawning.ts", text: "record?.label === label", reason: "a fixture" }];
	assert.deepEqual(jobMatchers("src/job/spawning.ts", fixture, kept), [
		"src/job/spawning.ts:1: id.endsWith(",
		"src/job/spawning.ts:2: label.toLowerCase(",
		"src/job/spawning.ts:3: label === needle",
		"src/job/spawning.ts:4: === record?.label",
		"src/job/spawning.ts:6: labels[",
		"src/job/spawning.ts:7: makeJobId(",
	]);
	assert.deepEqual(jobMatchers(RESOLVER, fixture, kept), []);
	assert.deepEqual(jobMatchers("src/job/job.ts", "export function makeJobId(label: string) {}"), []);
});

// T-20: a reference is exact; an approximate match is a hint in the resolver's refusal, never an execution elsewhere.
test("T-20: outside src/job/reference.ts no file of src/ or hook/ matches a job by an id suffix or a label, or makes a new job id", async () => {
	const found = (await knownSources(["src", "hook"])).flatMap(({ path, text }) => jobMatchers(path, text));
	assert.deepEqual(found, []);
});

test("T-20: each listed label comparison exception names a line its file still holds", async () => {
	const files = new Map((await knownSources(["src", "hook"])).map(({ path, text }) => [path, text] as const));
	assert.deepEqual(goneExceptions(files, MATCHER_EXCEPTIONS, MATCHER_SCAN), []);
});

/** Whether the code `text` of the file `path` imports the one resolver and calls it. */
function resolvesJobs(path: string, text: string): boolean {
	const imported = importsOf(path, text).some(
		({ module }) => module !== undefined && importedFile(path, module) === RESOLVER,
	);
	return imported && /\bresolveJob\(/.test(text);
}

/** The modules of src/ outside src/commands that the code `text` of the file `path` imports. */
function domainModules(path: string, text: string): string[] {
	return importsOf(path, text).flatMap(({ module }) => {
		const file = module === undefined ? undefined : importedFile(path, module);
		return file?.startsWith("src/") && !file.startsWith("src/commands/") ? [file] : [];
	});
}

// T-26 (1): a handler reads its values and calls one domain operation, which resolves its job argument; the scan reads
// the handler's module and the domain modules it calls.
test("T-20 (4): the module of every handler that takes an argument of type job, or the domain module it calls, resolves it through src/job/reference.ts", async () => {
	const registry = await readFile(join(root, "src", "registry.ts"), "utf8");
	const modules = new Map(
		importsOf("src/registry.ts", registry).flatMap(({ module, names }) => {
			const file = module === undefined ? undefined : importedFile("src/registry.ts", module);
			return file === undefined ? [] : names.map((name) => [name, file] as const);
		}),
	);
	const typed = REGISTRY.filter((entry) =>
		entry.schema.some((part) => ("type" in part && part.type === "job") || ("value" in part && part.value === "job")),
	);
	const unresolved: string[] = [];
	for (const entry of typed) {
		const module = modules.get(entry.handler.name);
		const text = module === undefined ? "" : await readFile(join(root, module), "utf8");
		const called = module === undefined ? [] : domainModules(module, text);
		const read = await Promise.all(
			called.map(async (file) => ({ file, code: await readFile(join(root, file), "utf8") })),
		);
		const resolved =
			module !== undefined &&
			[{ file: module, code: text }, ...read].some(({ file, code }) => resolvesJobs(file, code));
		if (!resolved) {
			unresolved.push(entry.name);
		}
	}
	assert.deepEqual(
		{ count: typed.length, unresolved },
		{ count: 10, unresolved: [] },
		"continue, steer, stop, abandon, land, diff, show, open, criteria and file-review take a job",
	);
});

/**
 * The functions that change a job's state or write its record (A-019, T-04's Check): the record's one writer, the end
 * of a job, the markers, the first record, the reaper, the seat sweep's `stuck`, the owed wake that the wake hook
 * writes and the sweep releases (R-034), a Limen hook's refusal and rate limit, which src/job/record.ts writes
 * through `transition` (R-105), and the criteria runs and a review's filing that Limen's runners and the sweep write
 * after a job's end (R-159, R-070).
 */
const STATE_TRANSITIONS: ReadonlySet<string> = new Set([
	"transition",
	"finalizeJob",
	"writeMarker",
	"createRecord",
	"reapDeadJobs",
	"confirmDeadJobs",
	"writeStuck",
	"writeOwedWake",
	"recordRefusal",
	"recordRateLimit",
	"writeCriteriaRun",
	"writeFiling",
]);
/** The functions of the lock module that wait for a lock another process holds, up to the module's 60 s bound. */
const LOCK_WAITS: ReadonlySet<string> = new Set(["withLock", "moveLockedFolder"]);
/** The one clock of Limen's own time limits (T-25, R-258). */
const CLOCK_MODULE = "src/clock.ts";
/**
 * The functions of the clock module that wait or arm a timer, which count as a wait where a module imports them, as a
 * lock's waits do.
 */
const CLOCK_WAITS: ReadonlySet<string> = new Set(["heldWithin", "boundOn"]);
/** The members of a clock that arm a timer, which count as a wait where a module names them, on whatever value. */
const CLOCK_TIMERS: ReadonlySet<string> = new Set(["sleep", "after"]);
/**
 * The exports of the clock module that neither wait nor arm a timer: the clocks, their types, and where a file clock
 * leaves its signs, which a read command may reach for a clock's `now`, the one thing `limen seat queue` reads of it
 * (R-265). With `CLOCK_WAITS` they are every export of the module, which a test below holds, so a new export is sorted
 * into one of them before the walk trusts it (R-266 Decision 2 (b)).
 */
const CLOCK_READS: ReadonlySet<string> = new Set([
	"Clock",
	"clockOf",
	"systemClock",
	"armedFolder",
	"fileClock",
	"processClock",
	"Bound",
]);
/**
 * Node's module of timers that return a promise: each of its timers (`setTimeout`, `setInterval`, `scheduler.wait`) is
 * a wait when awaited, so any import of it counts, whatever it names. Its name is joined from its parts, so that no text
 * of test/ but an import names it, as the scan of real waiting in tests reads them (T-31 (4), R-246).
 */
const TIMERS_MODULE = ["timers", "promises"].join("/");
/** `TIMERS_MODULE` with and without its `node:` prefix. */
const TIMER_PROMISES: ReadonlySet<string> = new Set([`node:${TIMERS_MODULE}`, TIMERS_MODULE]);

/** A read command of the registry and the file of its handler. */
type ReadCommand = { readonly command: string; readonly file: string };
/**
 * What the walk of a read command's imports found in one module: an import of a state-transition function, a wait
 * (D-116 (1)), or an import the walk cannot follow, whose names or module it cannot see (`hidden`).
 */
type Reached = {
	readonly read: ReadCommand;
	readonly module: string;
	readonly kind: "transition" | "wait" | "hidden";
	readonly what: string;
};

/**
 * Each wait of the code `text` at `path` (D-116 (1)): an import from `TIMER_PROMISES`, by its names, its default, a
 * namespace or a star; a call of `setTimeout` or `setInterval` inside a `new Promise(…)`, which its caller awaits;
 * an import of a function of the lock module that waits for the lock; and an import of a function of the clock module
 * that waits or arms a timer, or a clock's member that arms one, named on any value (R-266 Decision 2 (b)). Each counts
 * whatever its bound, since a bound is the reason an exception names.
 */
function moduleWaits(path: string, text: string): string[] {
	const waits = new Set<string>();
	for (const { form, module, names, typeOnly } of importsOf(path, text)) {
		const timers = module !== undefined && TIMER_PROMISES.has(module);
		const from = module === undefined ? undefined : importedFile(path, module);
		if (timers && !typeOnly && (form === "namespace" || form === "star")) {
			waits.add(`imports every name of ${module}`);
		}
		for (const name of typeOnly ? [] : names) {
			if (timers) {
				waits.add(`imports ${name} from ${module}`);
			} else if ((from === LOCK_MODULE && LOCK_WAITS.has(name)) || (from === CLOCK_MODULE && CLOCK_WAITS.has(name))) {
				waits.add(`imports ${name} from ${from}`);
			}
		}
	}
	const source = ts.createSourceFile(path, text, ts.ScriptTarget.Latest, true, ts.ScriptKind.TS);
	const visit = (node: ts.Node, inPromise: boolean): void => {
		const callee = inPromise && ts.isCallExpression(node) ? calleeName(node) : undefined;
		if (callee === "setTimeout" || callee === "setInterval") {
			waits.add(`calls ${callee} in a promise`);
		}
		if (ts.isPropertyAccessExpression(node) && CLOCK_TIMERS.has(node.name.text)) {
			waits.add(`names a clock's ${node.name.text}`);
		}
		const promise = ts.isNewExpression(node) && ts.isIdentifier(node.expression) && node.expression.text === "Promise";
		ts.forEachChild(node, (child) => visit(child, inPromise || promise));
	};
	visit(source, false);
	return [...waits];
}

/** What one import of the file `path` reaches, of `Reached`'s kinds, and the file the walk goes on to, if any. */
function importReach(
	path: string,
	imported: ReturnType<typeof importsOf>[number],
	sources: ReadonlyMap<string, string>,
): { readonly found: ReadonlyArray<readonly [Reached["kind"], string]>; readonly next?: string } {
	if (imported.module === undefined) {
		return { found: [["hidden", `imports a module it computes: ${imported.code}`]] };
	}
	const target = importedFile(path, imported.module);
	if (target === undefined) {
		return { found: [] };
	}
	const found: Array<readonly [Reached["kind"], string]> = imported.names
		.filter((name) => STATE_TRANSITIONS.has(name))
		.map((name) => ["transition", `imports ${name}`] as const);
	if (imported.form === "namespace" || imported.form === "star") {
		found.push(["hidden", `imports every name of ${target}: ${imported.code}`]);
	}
	if (!sources.has(target)) {
		return { found: [...found, ["hidden", `imports ${target}, which is no file of src/ that git knows`]] };
	}
	return { found, next: target };
}

/**
 * What each read command of `reads` reaches through the imports of its handler's file, over the files of src/ that git
 * knows, `sources`, by their path from the root. The walk reads each file once, so a cycle ends, and follows every
 * import of a file, `import { type X, f }` and `export … from` included, but an `import type`, which runs no code, and
 * a `node:` module. It finds each import of a name of `STATE_TRANSITIONS`, each wait of `moduleWaits`, and each import
 * it cannot follow: a namespace or star import of a file, which hides the names it takes, a file `sources` lacks, and a
 * module the code computes. The clock module's own timers count where a module imports or names them
 * (`CLOCK_WAITS`, `CLOCK_TIMERS`), not in the module, so a read that reaches it only for a clock's `now` reaches no
 * wait there, and one that reaches its `sleep`, `after`, `heldWithin` or `boundOn` does (R-266 Decision 2 (b)).
 */
function readReach(reads: readonly ReadCommand[], sources: ReadonlyMap<string, string>): Reached[] {
	const found: Reached[] = [];
	for (const read of reads) {
		const seen = new Set([read.file]);
		const queue = [read.file];
		for (let module = queue.shift(); module !== undefined; module = queue.shift()) {
			const text = sources.get(module);
			if (text === undefined) {
				found.push({ read, module, kind: "hidden", what: "is no file of src/ that git knows" });
				continue;
			}
			const waits = module === CLOCK_MODULE ? [] : moduleWaits(module, text);
			found.push(...waits.map((what) => ({ read, module, kind: "wait" as const, what })));
			for (const imported of importsOf(module, text).filter(({ typeOnly }) => !typeOnly)) {
				const { found: reached, next } = importReach(module, imported, sources);
				found.push(...reached.map(([kind, what]) => ({ read, module, kind, what })));
				if (next !== undefined && !seen.has(next)) {
					seen.add(next);
					queue.push(next);
				}
			}
		}
	}
	return found;
}

/**
 * The modules with a wait that a read command reaches (D-116 (1)), each with its reason: a bounded reading of an
 * outside system that T-04 names (D-107 (3)), or a wait that only a change operation of the module runs, named with
 * that operation. A walk over modules cannot tell which function of a module a read calls, so a lock's entry is backed
 * at run time by the T-04 read test of test/registry.test.ts, whose read-only .limen/ and seat folder refuse any lock a
 * read takes. The list is final, and an entry that no read command reaches fails.
 */
const READ_WAITS: ReadonlyMap<string, string> = new Map([
	[
		"src/runtime/queue-reading.ts",
		"`readLoad`'s 2 s sample of the machine's CPU for `limen seat queue`, a bounded reading T-04 names (D-107 (3))",
	],
	[
		"src/integrations/herdr.ts",
		"the 1 s wait before the one retry of a job tab's close (`closeJobTab`) and the bound of a close's Herdr call, both on the process's clock (R-266)",
	],
	[
		"src/job/group-registry.ts",
		"`groupLock`, which a group's launch, events and rounds, a job's creation and a queued job's start take",
	],
	[
		"src/job/record.ts",
		"the job's lock that the record's writers take: `transition`, `writeMarker`, `writeStuck`, `writeOwedWake`, `writeCriteriaRun` and `writeFiling`",
	],
	["src/job/reference.ts", "the jobs lock under which `withNewJobId` names a new job"],
	[
		"src/lock.ts",
		"the poll of a lock another process holds and its bound on the process's clock, which only `withLock`, `moveLockedFolder` and `waitWhileHeld` run",
	],
	["src/operation.ts", "the lock under which a change command's `apply` checks its facts again and writes (T-38 (2))"],
	["src/platform/linux.ts", "the poll until a command it starts in a new user scope runs (`startInScope`)"],
	["src/project/seat.ts", "the registry's lock of `updateRegisteredProjects`: `limen init`, the wake hook, the sweep"],
	[
		"src/spec/ticket-moves.ts",
		"the ticket-number lock under which `renumberOperation`'s commit takes its number (R-166); `limen forecast` calls only `openTicketFolder`, which lists the lanes (R-146)",
	],
	[
		"src/runtime/coordinator-registration.ts",
		"the registration's lock of `registerCoordinator` and `addCoordinatorSession`: the start tool and the wake hook",
	],
]);

/** A finding of the walk as `<command>: <module> <what>`. */
const reachedText = ({ read, module, what }: Reached): string => `${read.command}: ${module} ${what}`;

/** The state-transition functions and hidden imports among the findings `reached`, each once, in order. */
function reachedTransitions(reached: readonly Reached[]): string[] {
	const found = reached.filter(({ kind }) => kind === "transition" || kind === "hidden");
	return [...new Set(found.map(reachedText))].sort();
}

/**
 * The waits of `reached` that `waits` does not cover, `unlisted`, and each entry of `waits` that no read command
 * reaches, `stale`.
 */
function unlistedWaits(
	reached: readonly Reached[],
	waits: ReadonlyMap<string, string>,
): { readonly unlisted: string[]; readonly stale: string[] } {
	const found = reached.filter(({ kind }) => kind === "wait");
	return {
		unlisted: [...new Set(found.filter(({ module }) => !waits.has(module)).map(reachedText))].sort(),
		stale: [...waits.keys()].filter((module) => !found.some((each) => each.module === module)),
	};
}

/** The read commands of the registry, each with the file of its handler, as src/registry.ts imports it. */
async function readCommands(): Promise<ReadCommand[]> {
	const registry = await readFile(join(root, "src", "registry.ts"), "utf8");
	const modules = new Map(
		importsOf("src/registry.ts", registry).flatMap(({ module, names }) => {
			const file = module === undefined ? undefined : importedFile("src/registry.ts", module);
			return file === undefined ? [] : names.map((name) => [name, file] as const);
		}),
	);
	return REGISTRY.filter(({ kind }) => kind === "read").map((entry) => {
		const file = modules.get(entry.handler.name);
		assert.ok(file, `the registry imports the handler of ${entry.name}`);
		return { command: entry.name, file };
	});
}

/** What the read commands of the registry reach, over the files of src/ that git knows. */
async function registryReach(): Promise<Reached[]> {
	const sources = new Map((await knownSources(["src"])).map(({ path, text }) => [path, text] as const));
	return readReach(await readCommands(), sources);
}

// T-04 → Check, R-032 Decision 16: a read command whose modules import nothing that writes a job's state cannot write
// it from its own code; the T-04 read test of test/registry.test.ts holds the rest. The walk proves the modules a read
// command's handler loads, not its process, which loads every command's module through src/main.ts's registry.
// R-065 split the last command file that held a read and a change command (D-116 (2)), so the walk excuses none.
test("T-04: no read command's handler reaches a state-transition function through its imports", async () => {
	assert.deepEqual(reachedTransitions(await registryReach()), []);
});

// T-04, D-116 (1): a read never waits without a bound, and each bound is named; no wall-clock test.
test("T-04: no read command's handler reaches a wait through its imports, but the named bounded readings and waits of change operations", async () => {
	assert.deepEqual(unlistedWaits(await registryReach(), READ_WAITS), { unlisted: [], stale: [] });
});

/** What the walk finds from the handler file src/commands/read.ts of the read command `read` over the files `files`. */
function walked(files: Readonly<Record<string, string>>): string[] {
	const read = { command: "read", file: "src/commands/read.ts" };
	return readReach([read], new Map(Object.entries(files))).map(
		({ module, kind, what }) => `${module}: ${kind}: ${what}`,
	);
}

test("the read walk finds a state-transition function two imports below the handler", () => {
	const files = {
		"src/commands/read.ts": 'import { a } from "../job/a.ts";\n',
		"src/job/a.ts": 'import { b } from "./b.ts";\n',
		"src/job/b.ts": 'import { transition } from "./record.ts";\n',
		"src/job/record.ts": "export function transition() {}\n",
	};
	assert.deepEqual(walked(files), ["src/job/b.ts: transition: imports transition"]);
});

test("the read walk reads each file of an import cycle once", () => {
	const files = {
		"src/commands/read.ts": 'import { a } from "../job/a.ts";\n',
		"src/job/a.ts": 'import { b } from "./b.ts";\nimport { finalizeJob } from "./finalize.ts";\n',
		"src/job/b.ts": 'import { a } from "./a.ts";\n',
		"src/job/finalize.ts": "export function finalizeJob() {}\n",
	};
	assert.deepEqual(walked(files), ["src/job/a.ts: transition: imports finalizeJob"]);
});

test("the read walk follows a re-export with export … from", () => {
	const files = {
		"src/commands/read.ts": 'export { a } from "../job/a.ts";\n',
		"src/job/a.ts": 'import { writeMarker } from "./record.ts";\n',
		"src/job/record.ts": "export function writeMarker() {}\n",
	};
	assert.deepEqual(walked(files), ["src/job/a.ts: transition: imports writeMarker"]);
});

test("the read walk skips an import type, which runs no code", () => {
	const files = {
		"src/commands/read.ts": 'import type { A } from "../job/a.ts";\n',
		"src/job/a.ts": 'import { transition } from "./record.ts";\n',
	};
	assert.deepEqual(walked(files), []);
});

test("the read walk follows an import whose names include an inline type specifier", () => {
	const files = {
		"src/commands/read.ts": 'import { type A, a } from "../job/a.ts";\n',
		"src/job/a.ts": 'import { transition } from "./record.ts";\n',
		"src/job/record.ts": "export function transition() {}\n",
	};
	assert.deepEqual(walked(files), ["src/job/a.ts: transition: imports transition"]);
});

test("the read walk finds a namespace import of a file of src/, which hides the names it takes", () => {
	const files = {
		"src/commands/read.ts": 'import * as a from "../job/a.ts";\n',
		"src/job/a.ts": "export const a = 1;\n",
	};
	assert.deepEqual(walked(files), [
		'src/commands/read.ts: hidden: imports every name of src/job/a.ts: import * as a from "../job/a.ts";',
	]);
});

test("the read walk skips a node: module and finds nothing in it", () => {
	const files = { "src/commands/read.ts": 'import * as fs from "node:fs";\nimport { join } from "node:path";\n' };
	assert.deepEqual(walked(files), []);
});

test("the read walk finds an import of a file git does not know", () => {
	const files = { "src/commands/read.ts": 'import { a } from "../job/untracked.ts";\n' };
	assert.deepEqual(walked(files), [
		"src/commands/read.ts: hidden: imports src/job/untracked.ts, which is no file of src/ that git knows",
	]);
});

// The fixtures of the read walk name Node's promise timers and its own timers through `TIMERS_MODULE` and `WAIT_WORDS`,
// as the scan of real waiting in tests reads them (R-246).
test("the read walk finds a wait in an import of setTimeout from Node's promise timers by its node: name", () => {
	const files = {
		"src/commands/read.ts": 'import { a } from "../job/a.ts";\n',
		"src/job/a.ts": `import { setTimeout as delay } from "node:${TIMERS_MODULE}";\n`,
	};
	assert.deepEqual(walked(files), [`src/job/a.ts: wait: imports setTimeout from node:${TIMERS_MODULE}`]);
});

test("the read walk finds a wait in every import from Node's promise timers, by either name, whatever its form or name", () => {
	const files = {
		"src/commands/read.ts": [
			'import { a } from "../job/a.ts";',
			'import { b } from "../job/b.ts";',
			'import { c } from "../job/c.ts";',
			'import { d } from "../job/d.ts";',
		].join("\n"),
		"src/job/a.ts": `import { scheduler, setInterval } from "${TIMERS_MODULE}";\n`,
		"src/job/b.ts": `import timers from "node:${TIMERS_MODULE}";\n`,
		"src/job/c.ts": `import * as timers from "${TIMERS_MODULE}";\n`,
		"src/job/d.ts": `export * from "node:${TIMERS_MODULE}";\n`,
	};
	assert.deepEqual(walked(files), [
		`src/job/a.ts: wait: imports scheduler from ${TIMERS_MODULE}`,
		`src/job/a.ts: wait: imports setInterval from ${TIMERS_MODULE}`,
		`src/job/b.ts: wait: imports default from node:${TIMERS_MODULE}`,
		`src/job/c.ts: wait: imports every name of ${TIMERS_MODULE}`,
		`src/job/d.ts: wait: imports every name of node:${TIMERS_MODULE}`,
	]);
});

test("the read walk finds a wait in a setTimeout called inside a promise, and none in a timer outside one", () => {
	const files = {
		"src/commands/read.ts": 'import { a } from "../job/a.ts";\nimport { b } from "../job/b.ts";\n',
		"src/job/a.ts": `export const a = () => new Promise((resolve) => ${WAIT_WORDS.timeout}(resolve, 10));\n`,
		"src/job/b.ts": "export const b = () => setInterval(() => {}, 10);\n",
	};
	assert.deepEqual(walked(files), ["src/job/a.ts: wait: calls setTimeout in a promise"]);
});

// The names are written out, not read from LOCK_WAITS, so a name that leaves the set fails its own case.
for (const name of ["withLock", "moveLockedFolder"]) {
	test(`the read walk finds a wait in an import of ${name} from the lock module`, () => {
		const files = {
			"src/commands/read.ts": 'import { a } from "../job/a.ts";\n',
			"src/job/a.ts": `import { type Guarded, lockPath, ${name} } from "../lock.ts";\n`,
			"src/lock.ts": `export function ${name}() {}\nexport function lockPath() {}\n`,
		};
		assert.deepEqual(walked(files), [`src/job/a.ts: wait: imports ${name} from src/lock.ts`]);
	});
}

// R-266 Decision 2 (b): R-265 listed the whole clock module for `limen seat queue`'s read of a clock's `now`, so a read
// that reached its sleep, a timer or a bounded wait went unseen. The names are written out, not read from the sets, so
// a name that leaves one fails its own case.
test("the read walk finds a wait in an import of heldWithin or boundOn from the clock module and in a clock's sleep or after, and none in a clock's now or in the module's own timers", () => {
	const files = {
		"src/commands/read.ts": ["a", "b", "c", "d", "e"]
			.map((name) => `import { ${name} } from "../job/${name}.ts";`)
			.join("\n"),
		"src/job/a.ts": 'import { heldWithin, processClock } from "../clock.ts";\n',
		"src/job/b.ts": 'import { boundOn, type Clock } from "../clock.ts";\n',
		"src/job/c.ts": "export const c = (clock) => clock.sleep(10);\n",
		"src/job/d.ts": "export const d = (clock) => clock.after(10, () => {}, () => {});\n",
		"src/job/e.ts": 'import { processClock } from "../clock.ts";\nexport const e = () => processClock().now();\n',
		"src/clock.ts": `export const heldWithin = () => new Promise((resolve) => ${WAIT_WORDS.timeout}(resolve, 10));\n`,
	};
	assert.deepEqual(walked(files), [
		"src/job/a.ts: wait: imports heldWithin from src/clock.ts",
		"src/job/b.ts: wait: imports boundOn from src/clock.ts",
		"src/job/c.ts: wait: names a clock's sleep",
		"src/job/d.ts: wait: names a clock's after",
	]);
});

/** The names a module exports, as its declarations and its export lists give them, its types included. */
function exportedNames(path: string, text: string): string[] {
	const source = ts.createSourceFile(path, text, ts.ScriptTarget.Latest, true, ts.ScriptKind.TS);
	const names: string[] = [];
	for (const statement of source.statements) {
		const exported = ts.canHaveModifiers(statement)
			? (ts.getModifiers(statement) ?? []).some((modifier) => modifier.kind === ts.SyntaxKind.ExportKeyword)
			: false;
		if (!exported) {
			continue;
		}
		if (ts.isVariableStatement(statement)) {
			names.push(...statement.declarationList.declarations.map((declared) => declared.name.getText(source)));
		} else if (
			(ts.isFunctionDeclaration(statement) ||
				ts.isClassDeclaration(statement) ||
				ts.isTypeAliasDeclaration(statement)) &&
			statement.name !== undefined
		) {
			names.push(statement.name.text);
		}
	}
	return names.sort();
}

// R-266 Decision 2 (b): the walk counts the clock module's timers where a module reaches them, so each export of the
// module is sorted as one that waits or one that does not; a new one fails here until it is.
test("every export of the clock module is a wait the read walk counts where a module imports it, or a clock or its reading, which waits for nothing", async () => {
	const text = await readFile(join(root, CLOCK_MODULE), "utf8");
	assert.deepEqual(exportedNames(CLOCK_MODULE, text), [...CLOCK_WAITS, ...CLOCK_READS].sort());
});

/** A finding of the read command `command`, whose handler is `src/commands/<file>.ts`, in `module`. */
function finding(command: string, file: string, module: string, kind: Reached["kind"], what: string): Reached {
	return { read: { command, file: `src/commands/${file}.ts` }, module, kind, what };
}

/**
 * Findings of each kind for the comparison's tests of the walk's findings, of `show`, `status` and `ticket check`; the
 * wait in src/job/e.ts is the one the wait test lists as an exception.
 */
const COMPARED: readonly Reached[] = [
	finding("show", "show", "src/job/a.ts", "transition", "imports transition"),
	finding("ticket check", "ticket-read", "src/job/b.ts", "transition", "imports writeMarker"),
	finding("status", "status", "src/job/c.ts", "wait", "imports withLock from src/lock.ts"),
	finding("ticket check", "ticket-read", "src/job/d.ts", "wait", "calls setTimeout in a promise"),
	finding("status", "status", "src/job/e.ts", "wait", "calls setTimeout in a promise"),
	finding("ticket check", "ticket-read", "src/job/f.ts", "hidden", "imports every name of src/job/g.ts"),
];

test("the comparison of the walk's findings names each transition and hidden import, and no wait", () => {
	assert.deepEqual(reachedTransitions(COMPARED), [
		"show: src/job/a.ts imports transition",
		"ticket check: src/job/b.ts imports writeMarker",
		"ticket check: src/job/f.ts imports every name of src/job/g.ts",
	]);
});

test("the comparison with the wait exceptions finds each wait that no exception covers", () => {
	const waits = new Map([["src/job/e.ts", "a reason"]]);
	assert.deepEqual(unlistedWaits(COMPARED, waits).unlisted, [
		"status: src/job/c.ts imports withLock from src/lock.ts",
		"ticket check: src/job/d.ts calls setTimeout in a promise",
	]);
});

test("the comparison with the wait exceptions finds an entry that no read command reaches", () => {
	const reached = [finding("status", "status", "src/job/c.ts", "wait", "imports withLock from src/lock.ts")];
	const waits = new Map([["src/job/d.ts", "a reason"]]);
	assert.deepEqual(unlistedWaits(reached, waits).stale, ["src/job/d.ts"]);
});

/** The one module of the job id's form (T-25 (2), T-20 (1), (6)): its date and slug, its token, its older 4-hex end. */
const JOB_ID_MODULE = "src/job/id.ts";
/** A pattern of the job id's form as source text: its date and slug, or a run of 8 or 4 hex characters. */
const JOB_ID_PATTERN = /\\d\{4\}-\\d\{2\}-\\d\{2\}-|\[0-9a-f\]\{[48]\}/g;
/**
 * The hex runs outside the job id's module that stay, each of a UUID, which is no job's id. The list is final, and an
 * entry whose line its file no longer holds fails.
 */
const JOB_ID_PATTERN_EXCEPTIONS: readonly LineException[] = [
	{ path: "src/platform/linux.ts", text: "export const BOOT_ID =", reason: "the kernel's boot id, a UUID" },
	{
		path: "src/job/group-registry.ts",
		text: "export const RUN_ID =",
		reason: "the id `limen group start` gives a run, a UUID, which keys the group's project wake (R-206 Change 1)",
	},
];

/** Each run of the job id's form in the code `text` at `path`, with no exception; its module holds none. */
function jobIdPatternSites(path: string, text: string): LineSite[] {
	if (path === JOB_ID_MODULE) {
		return [];
	}
	return text
		.split("\n")
		.flatMap((line, index) =>
			[...line.matchAll(JOB_ID_PATTERN)].map((match) => ({ line: index + 1, text: line, match: match[0] })),
		);
}

/** The job-id pattern scan as its staleness check reads it: an entry excuses each run on a line that holds its text. */
const JOB_ID_PATTERN_SCAN: ExceptionScan<LineException, LineSite> = {
	sites: jobIdPatternSites,
	keeps: (entry, site) => site.text.includes(entry.text),
	shown: (entry) => entry.text,
};

// T-25 (2): a copy of the id's form can drift from the ids Limen writes, so one module holds it.
test("T-25: outside src/job/id.ts no file of src/, hook/, bin/ or seat/ writes a pattern of a job id or its token, except the UUIDs of a boot and a group's run", async () => {
	const found = (await knownSources(RUNTIME)).flatMap(({ path, text }) => {
		const listed = JOB_ID_PATTERN_EXCEPTIONS.filter((entry) => entry.path === path);
		return jobIdPatternSites(path, text)
			.filter((site) => !listed.some((entry) => JOB_ID_PATTERN_SCAN.keeps(entry, site)))
			.map((site) => `${path}:${site.line}: ${site.match}`);
	});
	assert.deepEqual(found, []);
});

test("T-25: each listed job id pattern exception names a line its file still holds", async () => {
	const files = new Map((await knownSources(RUNTIME)).map(({ path, text }) => [path, text] as const));
	assert.deepEqual(goneExceptions(files, JOB_ID_PATTERN_EXCEPTIONS, JOB_ID_PATTERN_SCAN), []);
});

/** A line of code that holds a text a scan looks for: its file, its number and its text without the indentation. */
type HeldLine = { readonly path: string; readonly line: number; readonly text: string };

/** Each line of `files`, outside the file `module`, that holds one of `literals`. */
function linesHolding(files: readonly Code[], literals: readonly string[], module: string): HeldLine[] {
	return files
		.filter(({ path }) => path !== module)
		.flatMap(({ path, text }) =>
			text
				.split("\n")
				.flatMap((line, index) =>
					literals.some((literal) => line.includes(literal)) ? [{ path, line: index + 1, text: line.trim() }] : [],
				),
		);
}
/** A held line as a finding: `<path>:<line>: <text>`. */
const heldText = ({ path, line, text }: HeldLine) => `${path}:${line}: ${text}`;

/** The module of the ISO time (T-25 (1)): the one file that holds its form and its range check. */
const ISO_TIME_MODULE = "src/boundary.ts";
/** The start of the ISO time's pattern as source text: a date and the T before its time of day. */
const ISO_TIME_TEXT = String.raw`\d{4}-\d{2}-\d{2}T`;

/**
 * Each line of `files` outside the ISO time's module that holds the ISO time's pattern. Its one exception, the looser
 * `--until` of `limen rule`, went with the seat rules (R-102).
 */
function isoTimeCopies(files: readonly Code[]): string[] {
	return linesHolding(files, [ISO_TIME_TEXT], ISO_TIME_MODULE).map(heldText);
}

// T-25 (1): four copies of the form checked no range, so a day such as 2026-02-30 passed as a time; one module holds
// the form with its range check.
test("T-25: outside src/boundary.ts no file of src/, hook/, bin/ or seat/ holds the ISO time's pattern", async () => {
	assert.deepEqual(isoTimeCopies(await knownSources(RUNTIME)), []);
});

test("the ISO time scan finds a copy of the pattern outside its module and skips the module and a month", () => {
	const copy = `const ISO_TIME = /^${ISO_TIME_TEXT}\\d{2}:\\d{2}:\\d{2}\\.\\d{3}Z$/;`;
	const files = [
		{ path: "src/boundary.ts", text: copy },
		{ path: "src/job/record.ts", text: `const MONTH = /^\\d{4}-\\d{2}$/;\n${copy}` },
		{ path: "seat/tool.ts", text: `\t${copy}` },
	];
	assert.deepEqual(isoTimeCopies(files), [`src/job/record.ts:2: ${copy}`, `seat/tool.ts:1: ${copy}`]);
});

/** The module of the 429 rule, `isRateLimit` (T-25 (1)): the one file that holds the rule's pattern. */
const RATE_LIMIT_MODULE = "src/job/record.ts";
/** The 429 rule's pattern of the status code, as source text. */
const RATE_LIMIT_TEXT = String.raw`\b429\b`;

/** Each line of `files` outside the 429 rule's module that holds the rule's pattern. */
function rateLimitCopies(files: readonly Code[]): string[] {
	return linesHolding(files, [RATE_LIMIT_TEXT], RATE_LIMIT_MODULE).map(heldText);
}

// T-25 (1): the listing kept an older copy of the rule, which could drift from the failure kind's; one module holds it.
test("T-25: outside src/job/record.ts no file of src/, hook/, bin/ or seat/ holds the 429 rule's pattern", async () => {
	assert.deepEqual(rateLimitCopies(await knownSources(RUNTIME)), []);
});

test("the 429 scan finds a copy of the rule's pattern outside its module and skips the module and a text that names 429", () => {
	const copy = `if (!/${RATE_LIMIT_TEXT}/.test(reason)) {`;
	const files = [
		{ path: "src/job/record.ts", text: `return /${RATE_LIMIT_TEXT}/.test(text);` },
		{ path: "src/job/listing.ts", text: `return "rate limit (429)";\n${copy}` },
		{ path: "hook/wake.ts", text: copy },
	];
	assert.deepEqual(rateLimitCopies(files), [`src/job/listing.ts:2: ${copy}`, `hook/wake.ts:1: ${copy}`]);
});

/** The one module of Git's object ids, the project's name and `main`'s ref (T-25 (1), R-227 Decision 1). */
const GIT_NAMES_MODULE = "src/git-names.ts";
/** The one module of root's Node, where the engine's install declares it (R-227 Change 3). */
const ROOT_NODE_MODULE = "src/platform/engine-install.ts";
/**
 * What the Git-name scan looks for in a literal, each with the one module that may hold it: a class of hex digits, in
 * lower case or either case, whose count ends at 40 or 64, as long as an object id, which the SHA-1 id, the id of
 * either hash and the short id share; the project name's pattern; `main`'s ref; and root's Node.
 */
const GIT_NAME_FORMS: ReadonlyArray<{ readonly form: RegExp; readonly module: string }> = [
	{ form: /\[0-9a-f(?:A-F)?\]\{(?:\d+,)?(?:40|64)\}/, module: GIT_NAMES_MODULE },
	{ form: /\[A-Za-z0-9\]\[A-Za-z0-9._-\]\{0,63\}/, module: GIT_NAMES_MODULE },
	{ form: /refs\/heads\/main/, module: GIT_NAMES_MODULE },
	{ form: /\/usr\/bin\/node/, module: ROOT_NODE_MODULE },
];
/** A literal of a form of `GIT_NAME_FORMS` that stays outside its module: its file, its text, and why it stays. */
type GitNameException = { readonly path: string; readonly literal: string; readonly reason: string };
/** The literals that stay outside their module, each with why; the list is final, and the scan reads it both ways. */
const GIT_NAME_EXCEPTIONS: readonly GitNameException[] = [
	{
		path: "seat/owner-channel.ts",
		literal: "/^[0-9a-f]{12,40}$/",
		reason:
			"the commit the owner names to hold or to land, the alert's 12 hex digits or the whole id: a range no other caller takes",
	},
];

/**
 * The string, template and regular-expression literals of the code `text` at `path`, each with the line it starts on,
 * read through its syntax tree as `visionAndDigits` reads them, so a comment holds none; a regular expression's escaped
 * slashes read as slashes, so `\/usr\/bin\/node` is root's Node too.
 */
function literalsOf(path: string, text: string): HeldLine[] {
	const source = ts.createSourceFile(path, text, ts.ScriptTarget.Latest, true);
	const found: HeldLine[] = [];
	const visit = (node: ts.Node): void => {
		if (ts.isStringLiteral(node) || ts.isTemplateLiteralToken(node) || ts.isRegularExpressionLiteral(node)) {
			const said = ts.isRegularExpressionLiteral(node) ? node.text.replaceAll("\\/", "/") : node.text;
			found.push({ path, line: source.getLineAndCharacterOfPosition(node.getStart(source)).line + 1, text: said });
		}
		ts.forEachChild(node, visit);
	};
	visit(source);
	return found;
}

/**
 * Each literal of `files` that holds a form of `GIT_NAME_FORMS` outside that form's module and is not listed in
 * `exceptions`, as `<path>:<line>: <literal>`, and each listed literal that no file holds any more, as `<path>:
 * <literal>`.
 */
function gitNameCopies(
	files: readonly Code[],
	exceptions: readonly GitNameException[],
): { readonly added: string[]; readonly gone: string[] } {
	const held = files.flatMap(({ path, text }) =>
		literalsOf(path, text).filter((literal) =>
			GIT_NAME_FORMS.some(({ form, module }) => path !== module && form.test(literal.text)),
		),
	);
	const listed = (literal: HeldLine) =>
		exceptions.some((entry) => entry.path === literal.path && entry.literal === literal.text);
	return {
		added: held.filter((literal) => !listed(literal)).map(heldText),
		gone: exceptions
			.filter((entry) => !held.some((literal) => entry.path === literal.path && entry.literal === literal.text))
			.map((entry) => `${entry.path}: ${entry.literal}`),
	};
}

// T-25 (1): the copies of a Git id's pattern had drifted apart (40, 40 or 64, 7 to 40), and root's Node was written in
// eight places, so a move of it was eight changes; one module holds each, and each caller reads it there.
test("T-25: outside src/git-names.ts no file of src/, hook/, bin/ or seat/ holds Git's id, project name or main ref patterns, nor root's Node outside the engine's install, but the listed literals", async () => {
	assert.deepEqual(gitNameCopies(await knownSources(RUNTIME), GIT_NAME_EXCEPTIONS), { added: [], gone: [] });
});

test("the Git-name scan finds each form in a regular expression, a string and a template, skips each module, a comment and a listed literal, and names a listed literal no file holds", () => {
	const forms = ["[0-9a-f]{40}", "[0-9a-f]{64}", "[0-9a-f]{7,40}", "[A-Za-z0-9][A-Za-z0-9._-]{0,63}"];
	const code = [
		...forms.map((form) => `const a = /^${form}$/;`),
		...forms.map((form) => `const b = "^${form}$";`),
		...forms.map((form) => `const c = \`^\${x}${form}$\`;`),
		`const d = /^refs\\/heads\\/main$/, e = "refs/heads/main", f = \`\${x}refs/heads/main\`;`,
		`const g = /^\\/usr\\/bin\\/node$/, h = "/usr/bin/node", i = \`/usr/bin/node \${x}\`;`,
		"// [0-9a-f]{40}, refs/heads/main and /usr/bin/node in a comment",
		'const j = /^[0-9a-f]{32}$/, k = "[0-9a-f]{12}", l = /^[0-9a-fA-F]{40}$/;',
	].join("\n");
	const files = [
		{ path: "src/job/a.ts", text: code },
		{ path: GIT_NAMES_MODULE, text: 'const m = /^[0-9a-f]{40}$/, n = "refs/heads/main", o = "/usr/bin/node";' },
		{ path: ROOT_NODE_MODULE, text: 'const p = "/usr/bin/node", q = "refs/heads/main";' },
	];
	const exceptions = [
		{ path: "src/job/a.ts", literal: "/^[0-9a-fA-F]{40}$/", reason: "a fixture" },
		{ path: "seat/gone.ts", literal: "/^[0-9a-f]{12,40}$/", reason: "a fixture" },
	];
	const at = (line: number, literals: readonly string[]) =>
		literals.map((literal) => `src/job/a.ts:${line}: ${literal}`);
	assert.deepEqual(gitNameCopies(files, exceptions), {
		added: [
			...forms.flatMap((form, index) => at(index + 1, [`/^${form}$/`])),
			...forms.flatMap((form, index) => at(index + 5, [`^${form}$`])),
			...forms.flatMap((form, index) => at(index + 9, [`${form}$`])),
			...at(13, ["/^refs/heads/main$/", "refs/heads/main", "refs/heads/main"]),
			...at(14, ["/^/usr/bin/node$/", "/usr/bin/node", "/usr/bin/node "]),
			`${GIT_NAMES_MODULE}:1: /usr/bin/node`,
			`${ROOT_NODE_MODULE}:1: refs/heads/main`,
		],
		gone: ["seat/gone.ts: /^[0-9a-f]{12,40}$/"],
	});
});

/** The one walk of root ownership (T-25 (1), R-228): the only module whose mode tests take the shared-write mask. */
const ROOT_OWNED_MODULE = "src/platform/root-owned.ts";
/** The bits of a mode that let a group or others write, which every walk of root ownership tests. */
const SHARED_WRITE_MASK = 0o022;
/** A mode test against the shared-write mask outside the walk's module: its file, the test's text, and why it stays. */
type MaskException = { readonly path: string; readonly test: string; readonly reason: string };
/**
 * The mode tests against the shared-write mask that stay outside the walk's module, each a single file's own rule
 * beside a walk or in place of one; the list is final, and the scan compares it both ways (R-228 Change 6).
 */
const SHARED_WRITE_EXCEPTIONS: readonly MaskException[] = [
	{
		path: "src/integrations/github-doctor.ts",
		test: "service.mode & 0o022",
		reason:
			"the poller's unit file, which the doctor judges with its text and systemd's own record of the unit; systemd reads it from its fixed folder",
	},
	{
		path: "src/integrations/github-poller.ts",
		test: "file.mode & 0o022",
		reason:
			"the poller's own module file, which the worker's account may not own or write; the walk judges the folders above it",
	},
	{
		path: "src/integrations/github-settings.ts",
		test: "info.mode & SHARED_WRITE",
		reason:
			"root's settings file of the poller, judged through the one open file it reads, so what it checks is what it reads (T-03)",
	},
];

/** Whether `node`, inside any parentheses, is a number of the shared-write mask's value, in any notation. */
function isSharedWriteMask(node: ts.Expression | undefined): boolean {
	const inner = node === undefined ? undefined : unwrapped(node);
	return inner !== undefined && ts.isNumericLiteral(inner) && Number(inner.text) === SHARED_WRITE_MASK;
}

/**
 * The mode tests of the code `text` at `path` against the shared-write mask: each `&` one of whose operands, inside
 * any parentheses, is a number of the mask's value or a name the file sets to one, with the line it starts on and its
 * text; read through the syntax tree, so a comment, a text and a umask hold none.
 */
function sharedWriteTests(path: string, text: string): HeldLine[] {
	const source = ts.createSourceFile(path, text, ts.ScriptTarget.Latest, true);
	const masks = new Set<string>();
	const ands: ts.BinaryExpression[] = [];
	const visit = (node: ts.Node): void => {
		if (ts.isVariableDeclaration(node) && ts.isIdentifier(node.name) && isSharedWriteMask(node.initializer)) {
			masks.add(node.name.text);
		}
		if (ts.isBinaryExpression(node) && node.operatorToken.kind === ts.SyntaxKind.AmpersandToken) {
			ands.push(node);
		}
		ts.forEachChild(node, visit);
	};
	visit(source);
	const masked = (operand: ts.Expression) => {
		const inner = unwrapped(operand);
		return isSharedWriteMask(inner) || (ts.isIdentifier(inner) && masks.has(inner.text));
	};
	return ands
		.filter((node) => masked(node.left) || masked(node.right))
		.map((node) => ({
			path,
			line: source.getLineAndCharacterOfPosition(node.getStart(source)).line + 1,
			text: node.getText(source),
		}));
}

/**
 * Each mode test of `files` against the shared-write mask outside the walk's module that `exceptions` does not list,
 * as `<path>:<line>: <test>`, and each listed test that no file holds any more, as `<path>: <test>`.
 */
function sharedWriteCopies(
	files: readonly Code[],
	exceptions: readonly MaskException[],
): { readonly added: string[]; readonly gone: string[] } {
	const held = files
		.filter(({ path }) => path !== ROOT_OWNED_MODULE)
		.flatMap(({ path, text }) => sharedWriteTests(path, text));
	const listed = (entry: MaskException, found: HeldLine) => entry.path === found.path && entry.test === found.text;
	return {
		added: held.filter((found) => !exceptions.some((entry) => listed(entry, found))).map(heldText),
		gone: exceptions
			.filter((entry) => !held.some((found) => listed(entry, found)))
			.map((entry) => `${entry.path}: ${entry.test}`),
	};
}

// T-25 (1): three walks of root ownership had their own owner lists and tops (R-228); one module holds the walk, and a
// copy of its mode test outside it is a walk that has come back.
test("T-25: outside src/platform/root-owned.ts no file of src/, hook/, bin/ or seat/ tests a mode against the shared-write mask 0o022, but the listed single files' rules", async () => {
	assert.deepEqual(sharedWriteCopies(await knownSources(RUNTIME), SHARED_WRITE_EXCEPTIONS), { added: [], gone: [] });
});

test("the shared-write scan finds a walk's mode test against 0o022 and one through a constant, skips the walk's module, a umask, a comment, a text, another mask and a listed test, and names a listed test no file holds", () => {
	const walk = [
		"for (let part = real; ; part = dirname(part)) {",
		"	const stats = statSync(part);",
		"	if (!owners.includes(stats.uid) || (stats.mode & 0o022) !== 0) {",
		"		return part;",
		"	}",
		"}",
		"const SHARED = 0o22;",
		"const open = (mode & SHARED) !== 0;",
		"process.umask(0o022);",
		"// mode & 0o022 in a comment",
		'const said = "mode & 0o022";',
		"const group = (mode & 0o020) !== 0;",
	].join("\n");
	const files = [
		{ path: "src/job/a.ts", text: walk },
		{ path: ROOT_OWNED_MODULE, text: "const open = (stats.mode & 0o022) !== 0;" },
		{ path: "seat/b.ts", text: "if ((stats.mode & 18) !== 0) {}" },
	];
	const exceptions = [
		{ path: "seat/b.ts", test: "stats.mode & 18", reason: "a fixture" },
		{ path: "seat/gone.ts", test: "info.mode & 0o022", reason: "a fixture" },
	];
	assert.deepEqual(sharedWriteCopies(files, exceptions), {
		added: ["src/job/a.ts:3: stats.mode & 0o022", "src/job/a.ts:8: mode & SHARED"],
		gone: ["seat/gone.ts: info.mode & 0o022"],
	});
});

/** The one check of the code of a thrown object (T-25 (1)): `hasCode`, the only reader of an error's `code`. */
const SYSTEM_ERROR = "src/system-error.ts";
/** A check of an error's code by hand, and the type that lets a line read one. */
const CODE_CHECKS = ['"code" in', "NodeJS.ErrnoException"];
/**
 * Each line of `files` outside src/system-error.ts that checks or types an error's code (`CODE_CHECKS`), as
 * `<path>:<line>: <text>`. The ratchet of such lines (`ERRNO_TYPED`) reached none with R-238, each line through
 * `hasCode`, so the scan asserts none.
 */
function codeChecksByHand(files: readonly Code[]): string[] {
	return linesHolding(files, CODE_CHECKS, SYSTEM_ERROR).map(heldText);
}

// T-25 (1): the inline checks of a code had drifted apart (an Error only, a list of codes, a cast), so one function
// reads the code of any thrown object.
test("T-25: outside src/system-error.ts no file of src/, hook/, bin/ or seat/ checks an error's code by hand", async () => {
	assert.deepEqual(codeChecksByHand(await knownSources(RUNTIME)), []);
});

test("the code-check scan finds a check by hand and a typed error outside its module, and none through hasCode", () => {
	const typed = "(error: NodeJS.ErrnoException) => {";
	const files = [
		{ path: "src/system-error.ts", text: 'return typeof error === "object" && error !== null && "code" in error;' },
		{ path: "src/fixed.ts", text: 'if (hasCode(error, "ENOENT")) {' },
		{ path: "src/inline.ts", text: 'if ("code" in error && error.code === "ENOENT") {' },
		{ path: "seat/typed.ts", text: `server.once("error", ${typed}` },
	];
	assert.deepEqual(codeChecksByHand(files), [
		'src/inline.ts:1: if ("code" in error && error.code === "ENOENT") {',
		`seat/typed.ts:1: server.once("error", ${typed}`,
	]);
});

/** A reader of job folders or of the job archive: its file, the listings of the record module it imports, and why. */
type FolderReader = { readonly path: string; readonly listings: readonly string[]; readonly reason: string };
/**
 * The modules that take job ids from folder names, besides the record module that lists them (T-25 (1)), each with the
 * listings of it that the module imports: the job folders by name, and the job archive (A-002). The list is final, and
 * an entry whose file is gone, or whose file no longer imports a listing the entry names, fails the scan.
 */
const JOB_FOLDER_READERS: readonly FolderReader[] = [
	{
		path: "hook/wake.ts",
		listings: ["jobFoldersSync", "migrationRefusalSync"],
		reason: "the coordinator's wake hook reads its project's job folders (R-022 Open point 1, R-051 Change 4)",
	},
	{
		path: "src/job/reference.ts",
		listings: ["jobFolderNames", "archivedJobs"],
		reason: "the token draw, which takes no token that a job folder or a job of the archive ends in (T-20 (1))",
	},
	{
		path: "src/job/migration.ts",
		listings: ["jobFolderNames"],
		reason: "the running-job predicate of the seat's running-job check and the sweep's hold step (R-134 Decision 8)",
	},
	{
		path: "src/job/statistics.ts",
		listings: ["jobFolderNames", "archivedJobs"],
		reason: "`limen stats`, which counts the jobs of the job folders and of the archive (gate 2 §2)",
	},
	{
		path: "src/integrations/github-review.ts",
		listings: ["archivedJobs"],
		reason: "the GitHub claim's job lookup, which reads the job archive too (R-099's open point 2)",
	},
	{
		path: "seat/alerts.ts",
		listings: ["jobFolderNames"],
		reason: "the seat's alerts, which read the job folders of every registered project",
	},
];
/** An import of the record module: from src/job/, from another folder of src/, or from seat/. */
const RECORD_IMPORT = /import \{([^}]*)\} from "(?:\.\/|\.\.\/job\/|\.\.\/src\/job\/)record\.ts"/;

/**
 * Each reader of `readers` among `files` that lists a folder itself (`readdir`) or does not import from the record
 * module every listing it names, as `<path>: <what>`; a reader that `files` lacks imports none, so it is named too.
 */
function ownListings(files: readonly Code[], readers: readonly FolderReader[]): string[] {
	const listing: string[] = [];
	for (const { path, listings } of readers) {
		const text = files.find((file) => file.path === path)?.text ?? "";
		const imports = RECORD_IMPORT.exec(text)?.[1] ?? "";
		const missing = listings.filter((name) => !new RegExp(`\\b${name}\\b`).test(imports));
		if (/\breaddir(?:Sync)?\b/.test(text) || missing.length > 0) {
			listing.push(`${path}: ${missing.join(", ") || "readdir"}`);
		}
	}
	return listing;
}

// T-25 (1): the listing carries the rule for a missing folder (ENOENT), and the archive's its layout, so one module
// holds them.
test("T-25: the readers of job folders and of the job archive list them only through src/job/record.ts", async () => {
	assert.deepEqual(ownListings(await knownSources(RUNTIME), JOB_FOLDER_READERS), []);
});

/** A fixture entry of the listing scan: the reader at `path` and the listings of the record module it names. */
function fixtureReader(path: string, ...listings: string[]): FolderReader {
	return { path, listings, reason: "a fixture" };
}

test("the listing scan finds a reader that lists job folders itself, and takes the record module's import from src/ and seat/", () => {
	const readers = [
		fixtureReader("src/job/reference.ts", "jobFolderNames", "archivedJobs"),
		fixtureReader("src/integrations/github-review.ts", "archivedJobs"),
		fixtureReader("seat/alerts.ts", "jobFolderNames"),
		fixtureReader("seat/deploy.ts", "jobFolderNames"),
		fixtureReader("seat/sync.ts", "jobFolderNames"),
	];
	const files = [
		{ path: "src/job/reference.ts", text: 'import { archivedJobs, jobFolderNames } from "./record.ts";' },
		{ path: "src/integrations/github-review.ts", text: 'import { archivedJobs } from "../job/record.ts";' },
		{ path: "seat/alerts.ts", text: 'import { type JobRecord, jobFolderNames } from "../src/job/record.ts";' },
		{
			path: "seat/deploy.ts",
			text: 'import { readdir } from "node:fs/promises";\nimport { readRecord } from "../src/job/record.ts";',
		},
		{
			path: "seat/sync.ts",
			text: 'import { readdirSync } from "node:fs";\nimport { jobFolderNames } from "../src/job/record.ts";',
		},
	];
	assert.deepEqual(ownListings(files, readers), ["seat/deploy.ts: jobFolderNames", "seat/sync.ts: readdir"]);
});

test("the listing scan names a listed reader whose file is gone, and skips one whose file imports its listings", () => {
	const files = [{ path: "seat/alerts.ts", text: 'import { jobFolderNames } from "../src/job/record.ts";' }];
	const readers = [fixtureReader("seat/alerts.ts", "jobFolderNames"), fixtureReader("seat/gone.ts", "jobFolderNames")];
	assert.deepEqual(ownListings(files, readers), ["seat/gone.ts: jobFolderNames"]);
});

/** A file of code by its path from the repository root, for the scans of T-26 that also run on fixtures. */
type Code = { readonly path: string; readonly text: string };
const COMMANDS = "src/commands/";
/** The two files outside src/commands that import the commands: the wrapper and the registry (T-26 (3)). */
const COMMAND_IMPORTERS: ReadonlySet<string> = new Set(["src/main.ts", "src/registry.ts"]);

/** The file of the repository that the relative module path `module` in the file `path` names, else undefined. */
function importedFile(path: string, module: string): string | undefined {
	return /^\.{1,2}\//.test(module) ? posix.normalize(posix.join(posix.dirname(path), module)) : undefined;
}

/**
 * Each import of `files` against T-26 (3), as `<path>: <code>`: a command file that imports another command file or a
 * value of the registry, a file of src/ outside src/commands, but the wrapper and the registry, or of hook/ or bin/
 * that imports a command file, and a file of src/ that imports bin/.
 */
function commandImports(files: readonly Code[]): string[] {
	const found: string[] = [];
	for (const { path, text } of files) {
		for (const imported of importsOf(path, text)) {
			const target = imported.module === undefined ? undefined : importedFile(path, imported.module);
			if (target === undefined) {
				continue;
			}
			const command = target.startsWith(COMMANDS);
			const wrong = path.startsWith(COMMANDS)
				? command || (target === "src/registry.ts" && !imported.typeOnly)
				: (command && !COMMAND_IMPORTERS.has(path)) || (path.startsWith("src/") && target.startsWith("bin/"));
			if (wrong) {
				found.push(`${path}: ${imported.code}`);
			}
		}
	}
	return found;
}

test("T-26: no command file imports another or a value of the registry, and outside src/commands only the wrapper and the registry import one", async () => {
	const files = await knownSources(["src", "hook", "bin"]);
	assert.deepEqual(commandImports(files), []);
});

test("the command-import scan finds both directions and skips the wrapper, the registry and a type import", () => {
	const files: Code[] = [
		{ path: "src/commands/a.ts", text: 'import { b } from "./b.ts";\nimport type { Entry } from "../registry.ts";\n' },
		{ path: "src/commands/c.ts", text: 'import { REGISTRY } from "../registry.ts";\n' },
		{ path: "src/job/d.ts", text: 'import { b } from "../commands/b.ts";\n' },
		{ path: "src/job/e.ts", text: 'import { f } from "../../bin/f.mjs";\n' },
		{ path: "hook/g.ts", text: 'import { b } from "../src/commands/b.ts";\n' },
		{ path: "bin/h.mjs", text: 'import { b } from "../src/commands/b.ts";\n' },
		{ path: "src/main.ts", text: 'import { b } from "./commands/b.ts";\n' },
		{ path: "src/registry.ts", text: 'import { b } from "./commands/b.ts";\n' },
	];
	assert.deepEqual(commandImports(files), [
		'src/commands/a.ts: import { b } from "./b.ts";',
		'src/commands/c.ts: import { REGISTRY } from "../registry.ts";',
		'src/job/d.ts: import { b } from "../commands/b.ts";',
		'src/job/e.ts: import { f } from "../../bin/f.mjs";',
		'hook/g.ts: import { b } from "../src/commands/b.ts";',
		'bin/h.mjs: import { b } from "../src/commands/b.ts";',
	]);
});

/** The calls that print: the output methods of `console` and a write to either stream of the process. */
const PRINTS = /\bconsole\.(?:log|error|warn|info|debug)\(|\bprocess\.(?:stdout|stderr)\.write\(/g;
/** The one streaming command (D-061 (3)) and the module that prints while it runs, which the scan leaves out. */
const STREAMING = { command: "picture serve", module: "src/picture/picture-serve.ts" } as const;

/**
 * Each print in `files` outside the wrapper and the streaming command's module, as `<path>:<line>: <call>`: every other
 * command's text goes through the wrapper, which prints it at the command's end.
 */
function printCalls(files: readonly Code[]): string[] {
	return files
		.filter(({ path }) => path !== "src/main.ts" && path !== STREAMING.module)
		.flatMap(({ path, text }) =>
			text
				.split("\n")
				.flatMap((line, index) => [...line.matchAll(PRINTS)].map((match) => `${path}:${index + 1}: ${match[0]}`)),
		);
}

// D-061 (3): a command that prints as it goes leaves a half report when it fails, and its text interleaves with what
// it calls in-process, so the shared wrapper prints all of a command's text when the command ends.
test("T-26: no file of src/ prints but the wrapper and the module of the streaming picture serve", async () => {
	assert.ok(
		REGISTRY.some((entry) => entry.name === STREAMING.command),
		`${STREAMING.command} is a registry command`,
	);
	assert.deepEqual(printCalls(await knownSources(["src"])), []);
});

test("the print scan finds console output and stream writes, and skips the wrapper and the streaming module", () => {
	const files: Code[] = [
		{ path: "src/job/a.ts", text: 'const x = 1;\nconsole.log("a");\n' },
		{ path: "src/commands/b.ts", text: 'process.stdout.write("b");\nconsole.error("b");\n' },
		{ path: "src/main.ts", text: 'console.log("line");\n' },
		{ path: STREAMING.module, text: 'console.error("serving");\n' },
	];
	assert.deepEqual(printCalls(files), [
		"src/job/a.ts:2: console.log(",
		"src/commands/b.ts:1: process.stdout.write(",
		"src/commands/b.ts:2: console.error(",
	]);
});

/** The one module that starts Limen's own CLI and reads its final line (D-061 (4)). */
const LAUNCHER = "src/runtime/launcher.ts";
/**
 * The functions that start a process from its program and a list of its words: those of node:child_process, and the
 * launcher's `startOutsideJob`, which starts one in a user scope of its own (R-105).
 */
const STARTERS: ReadonlySet<string> = new Set([
	"spawn",
	"spawnSync",
	"exec",
	"execSync",
	"execFile",
	"execFileSync",
	"fork",
	"startOutsideJob",
]);
/**
 * The platform's start of a process in a user scope, which takes its program and words in one object; only the
 * launcher calls it, which names Limen's scopes (A-029), so every other call counts, whatever it starts (R-105).
 */
const SCOPE_START = "startInScope";
/**
 * What names Limen's own CLI in code: a path that ends in its entry point `bin/limen`, that path in parts, or the
 * setting of its path; a sentence that mentions `bin/limen` names no process to start.
 */
const LIMEN_CLI = /bin\/limen["'`]|["'`]bin["'`],\s*["'`]limen["'`]|LIMEN_GITHUB_LIMEN_BIN/;

/** The initializer of each variable the code declares, by its name. */
function declaredValues(source: ts.SourceFile): ReadonlyMap<string, string> {
	const values = new Map<string, string>();
	const visit = (node: ts.Node): void => {
		if (ts.isVariableDeclaration(node) && ts.isIdentifier(node.name) && node.initializer !== undefined) {
			values.set(node.name.text, node.initializer.getText(source));
		}
		ts.forEachChild(node, visit);
	};
	visit(source);
	return values;
}

/** The name of the function a call calls, as a name or as the last name of a property access. */
function calleeName(call: ts.CallExpression): string | undefined {
	const callee = call.expression;
	return ts.isIdentifier(callee) ? callee.text : ts.isPropertyAccessExpression(callee) ? callee.name.text : undefined;
}

/**
 * The starter of `STARTERS` that each local name stands for when the code imports one under another name, as
 * `startOutsideJob` for `start` in `import { startOutsideJob as start }`: a renamed starter starts a process all the
 * same.
 */
function starterAliases(source: ts.SourceFile): ReadonlyMap<string, string> {
	const aliases = new Map<string, string>();
	const visit = (node: ts.Node): void => {
		if (ts.isImportSpecifier(node) && node.propertyName !== undefined && STARTERS.has(node.propertyName.text)) {
			aliases.set(node.name.text, node.propertyName.text);
		}
		ts.forEachChild(node, visit);
	};
	visit(source);
	return aliases;
}

/** The name of the function a call calls, by `calleeName`, or the starter a called local name stands for. */
function startedName(call: ts.CallExpression, aliases: ReadonlyMap<string, string>): string | undefined {
	const name = calleeName(call);
	return name !== undefined && ts.isIdentifier(call.expression) ? (aliases.get(name) ?? name) : name;
}

/**
 * Each start of Limen's own CLI in the code `text` at `path`, as `<path>:<line>: <function>`: a call of a function that
 * starts a process, also under a name the file imports it as, whose program, or a word of its literal list of
 * arguments, names the CLI, itself or through a variable the file declares; and every call of the platform's start in
 * a user scope (`SCOPE_START`).
 */
function cliLaunches(path: string, text: string): string[] {
	const source = ts.createSourceFile(path, text, ts.ScriptTarget.Latest, true, ts.ScriptKind.TS);
	const values = declaredValues(source);
	const aliases = starterAliases(source);
	const found: string[] = [];
	const visit = (node: ts.Node): void => {
		const callee = ts.isCallExpression(node) ? startedName(node, aliases) : undefined;
		if (callee === SCOPE_START) {
			found.push(`${path}:${source.getLineAndCharacterOfPosition(node.getStart(source)).line + 1}: ${callee}`);
		}
		if (ts.isCallExpression(node) && callee !== undefined && STARTERS.has(callee)) {
			const [program, list] = node.arguments;
			const words = list !== undefined && ts.isArrayLiteralExpression(list) ? [...list.elements] : [];
			const parts = [...(program === undefined ? [] : [program]), ...words].flatMap((part) => [
				part.getText(source),
				ts.isIdentifier(part) ? (values.get(part.text) ?? "") : "",
			]);
			if (parts.some((part) => LIMEN_CLI.test(part))) {
				found.push(`${path}:${source.getLineAndCharacterOfPosition(node.getStart(source)).line + 1}: ${callee}`);
			}
		}
		ts.forEachChild(node, visit);
	};
	visit(source);
	return found;
}

// T-26 (4), D-061 (4): a caller that starts Limen's CLI by hand reads its text for people or nothing at all; one module
// starts it and reads the final line through the client function.
test("T-26: outside src/runtime/launcher.ts no file of src/ starts Limen's own CLI or a process in a user scope of the platform's", async () => {
	const found = (await knownSources(["src"]))
		.filter(({ path }) => path !== LAUNCHER && path.endsWith(".ts"))
		.flatMap(({ path, text }) => cliLaunches(path, text));
	assert.deepEqual(found, []);
});

test("the launch scan finds a start of bin/limen directly, through a variable and through the CLI path setting, and skips other processes and text", () => {
	const fixture = [
		'const limen = fileURLToPath(new URL("../../bin/limen", import.meta.url));',
		'spawn(process.execPath, [limen, "group", "advance", id], { detached: true });',
		'const command = exception("LIMEN_GITHUB_LIMEN_BIN") || "/opt/limen/bin/limen";',
		'spawnSync("sudo", ["-n", "-u", user, "--", command, "github", "ensure", root]);',
		'child_process.execFileSync(join(PACKAGE_ROOT, "bin", "limen"), ["status"]);',
		'spawnSync("git", ["status"], { cwd: root });',
		`const prompt = \`run \${PACKAGE_ROOT}/bin/limen github resolve\`;`,
		'spawnSync("herdr", ["agent", "prompt", pane, prompt]);',
	].join("\n");
	assert.deepEqual(cliLaunches("src/job/a.ts", fixture), [
		"src/job/a.ts:2: spawn",
		"src/job/a.ts:4: spawnSync",
		"src/job/a.ts:5: execFileSync",
	]);
});

test("the launch scan finds a start of bin/limen through the launcher's startOutsideJob, and skips one of another program", () => {
	const fixture = [
		'const limen = fileURLToPath(new URL("../../bin/limen", import.meta.url));',
		'await startOutsideJob(process.execPath, [limen, "group", "advance", id], { env: process.env });',
		'await startOutsideJob(process.execPath, ["--eval", closer], { env: process.env });',
	].join("\n");
	assert.deepEqual(cliLaunches("src/job/a.ts", fixture), ["src/job/a.ts:2: startOutsideJob"]);
});

test("the launch scan finds a start of bin/limen through startOutsideJob imported under another name", () => {
	const fixture = [
		'import { startOutsideJob as start } from "../runtime/launcher.ts";',
		'const limen = fileURLToPath(new URL("../../bin/limen", import.meta.url));',
		'await start(process.execPath, [limen, "group", "advance", id], { env: process.env });',
	].join("\n");
	assert.deepEqual(cliLaunches("src/job/a.ts", fixture), ["src/job/a.ts:3: startOutsideJob"]);
});

test("the launch scan finds every call of the platform's startInScope, whatever its object starts", () => {
	const fixture = [
		"const words = [cli, ...args];",
		'await platform.startInScope({ unit: "limen-run-1.scope", command: process.execPath, args: words, env });',
	].join("\n");
	assert.deepEqual(cliLaunches("src/job/a.ts", fixture), ["src/job/a.ts:2: startInScope"]);
});

/** The parser of command words (T-19, D-044), the one file that may read them. */
const PARSER = "src/parser.ts";
/**
 * The idioms that read command words: a comparison of a word with a flag (`--help`, `-h`, a lone `--`) or with the word
 * `help`, and the match of a command's name word by word against the words of a command line.
 */
const WORD_READS: readonly RegExp[] = [
	/[!=]==\s*(["'`])(?:--?[A-Za-z][\w-]*|--|help)\1/g,
	/(["'`])(?:--?[A-Za-z][\w-]*|--|help)\1\s*[!=]==/g,
	/\.split\(\s*["'`] ["'`]\s*\)\.every\(/g,
];

/** Each read of command words in the code `text` at `path` outside the parser, as `<path>:<line>: <match>`. */
function wordReads(path: string, text: string): string[] {
	if (path === PARSER) {
		return [];
	}
	return text
		.split("\n")
		.flatMap((line, index) =>
			WORD_READS.flatMap((pattern) => [...line.matchAll(pattern)].map((match) => `${path}:${index + 1}: ${match[0]}`)),
		);
}

// D-044: a word read outside the parser follows rules of its own, as the `--help` lookup and the old `jobs` words did.
test("T-19: outside src/parser.ts no file of src/ reads command words", async () => {
	const found = (await knownSources(["src"])).flatMap(({ path, text }) => wordReads(path, text));
	assert.deepEqual(found, []);
});

test("the word scan finds a flag or help comparison and a name matched word by word, and skips other dashes and the parser", () => {
	const fixture = [
		'if (!name || name === "--help" || name === "-h" || name === "help") {}',
		'const task = words.filter((word) => word !== "--");',
		'const named = names.filter((old) => old.name.split(" ").every((word, index) => words[index] === word));',
		'if (all[0]?.trimEnd() !== "---") {}',
		'const source = task === "-" ? "-" : undefined;',
		'if (ref.startsWith("-")) {}',
	].join("\n");
	assert.deepEqual(wordReads("src/a.ts", fixture), [
		'src/a.ts:1: === "--help"',
		'src/a.ts:1: === "-h"',
		'src/a.ts:1: === "help"',
		'src/a.ts:2: !== "--"',
		'src/a.ts:3: .split(" ").every(',
	]);
	assert.deepEqual(wordReads(PARSER, fixture), []);
});

// D-097 (4) (c), T-26 (2): before R-101 a job's setup pruned at its start, gated by LIMEN_SETUP_KEEP, and `limen prune`
// ran prune and retire; land and abandon remove only their own job's branch and worktree, through prune's functions.
test("R-101: the seat sweep is the one file of src/, hook/ and seat/ that imports prune's and retire's operations", async () => {
	const operations = ["pruneFinishedWorktrees", "retireMarkedJobs"];
	const callers = (await knownSources(["src", "hook", "seat"]))
		.filter(({ path }) => /\.ts$/.test(path))
		.filter(({ path, text }) =>
			importsOf(path, text).some((entry) => entry.names.some((name) => operations.includes(name))),
		)
		.map(({ path }) => path);
	assert.deepEqual(callers, ["src/runtime/sweeping.ts"]);
});

test("R-101: no file of src/ names LIMEN_SETUP_KEEP, the setup prune's knob", async () => {
	const named = (await knownSources(["src"])).filter(({ text }) => text.includes("LIMEN_SETUP_KEEP"));
	assert.deepEqual(
		named.map(({ path }) => path),
		[],
	);
});

/**
 * The owner channel's modules (R-055, R-134, R-135; D-182): the one place where "publish" names its thing, the
 * publication of `main` (A-006).
 */
const OWNER_CHANNEL_MODULES: ReadonlySet<string> = new Set([
	"seat/owner-channel.ts",
	"src/project/published-copy.ts",
	"src/project/coverage-rule.ts",
]);
/** The word of that publication in an identifier, in any case, as in `publishTask`, `PUBLISHING` or `Publication`. */
const PUBLISH_WORD = /publish|publication/i;

/**
 * Each identifier of the code `text` at `path` that holds the word of the owner channel's publication, outside its
 * modules, as `<path>:<line>: <name>`. A string and a comment hold no identifier, so the old prefix `.publishing-`,
 * which prune still reads, and the old form `group publish`, which exits 2, are not found.
 */
function publishNames(path: string, text: string): string[] {
	if (OWNER_CHANNEL_MODULES.has(path)) {
		return [];
	}
	const source = ts.createSourceFile(path, text, ts.ScriptTarget.Latest, true);
	const found: string[] = [];
	const visit = (node: ts.Node): void => {
		if ((ts.isIdentifier(node) || ts.isPrivateIdentifier(node)) && PUBLISH_WORD.test(node.text)) {
			const { line } = source.getLineAndCharacterOfPosition(node.getStart(source));
			found.push(`${path}:${line + 1}: ${node.text}`);
		}
		ts.forEachChild(node, visit);
	};
	visit(source);
	return found;
}

// T-18, D-184 (3): "publish" named three things, the owner channel's publication of main, the one rename that puts a
// job's folder in place and a group's finding told to the other teams; a job's folder is now created (`createJob`,
// `.creating-<id>`) and a finding shared (`limen group share`).
test("T-18: outside the owner channel's modules no identifier of src/, seat/ or hook/ holds the word publish or publication", async () => {
	const found = (await knownSources(["src", "seat", "hook"])).flatMap(({ path, text }) => publishNames(path, text));
	assert.deepEqual(found, []);
});

test("the publish scan finds the word in an identifier of any case, and skips the owner channel's modules, a string and a comment", () => {
	const fixture = [
		"export async function publishTask(): Promise<void> {}",
		'export const PUBLISHING = ".publishing-";',
		"type Publication = { readonly id: string };",
		"// A job is published; limen group publish exits 2.",
		'const old = { name: "group publish", next: "limen group share" };',
		"class Copy { #published = 0; }",
	].join("\n");
	assert.deepEqual(publishNames("src/job/a.ts", fixture), [
		"src/job/a.ts:1: publishTask",
		"src/job/a.ts:2: PUBLISHING",
		"src/job/a.ts:3: Publication",
		"src/job/a.ts:6: #published",
	]);
	assert.deepEqual(publishNames("src/project/published-copy.ts", fixture), []);
});

/** The Markdown files at the repository's root that the scans of its text read beside its folders (R-081 Change 7). */
const ROOT_DOCS = ["README.md", "SECURITY.md", "CONTRIBUTING.md"] as const;

/**
 * T-18's old words, each also with an `s`, which its plain words replaced (D-280, R-085 Change 6). The scan reads the
 * strings of this file too, so this is the one place of the scan that spells them, and its fixture puts its text
 * together from them.
 */
const OLD_WORDS = ["plant", "pulse", "cabinet", "doorbell", "bell", "keeper"] as const;
/** An old word or its plural as a whole word, in any case. */
const OLD_WORD = new RegExp(`^(?:${OLD_WORDS.join("|")})s?$`, "i");
/** The folders whose files the scan reads: those of T-18's Check, test/ (R-085 Change 6) and docs/ (R-263 Change 5). */
const OLD_WORD_FOLDERS = ["src", "hook", "seat", "bin", "templates", "test", "docs"] as const;
/** The cut spec role's name, an old word that the docs name where the code still recognises it (R-263 Change 3). */
const CUT_SPEC_ROLE = OLD_WORDS[5];

/** A top-level declaration of a file that holds an old word by need, with why. */
type OldWordHolder = { readonly path: string; readonly holder: string; readonly reason: string };
/**
 * The old-word constants (R-085 Change 6 and Decision 2), each by the top-level declaration of its file that holds it:
 * data an older Limen wrote, which Limen still reads, a test's fixture of such data, and the removed names that
 * `limen migrate` finds in a project's own text. The list is final, and a holder that holds no old word fails the scan.
 */
const OLD_WORD_CONSTANTS: readonly OldWordHolder[] = [
	{
		path: "src/integrations/github-review.ts",
		holder: "OLDER_GITHUB_MARKER",
		reason: "the words an older Limen put at the head of a GitHub job's task, by which a claim finds its job (R-260)",
	},
	{
		path: "src/picture/picture-model.ts",
		holder: "OLDER_PROJECT_KIND",
		reason: "the kind an older Limen gave the map's root node, which limen migrate rewrites (R-260 Decision 1)",
	},
	{
		path: "src/project/routes.ts",
		holder: "CUT_ROUTE",
		reason: "the cut spec role's route key in an older routes file, which limen migrate names (R-165 Change 4)",
	},
	{
		path: "src/project/leftovers.ts",
		holder: "ROLE_COPIES",
		reason: "the cut spec role's prompt copy an older limen init wrote, which the drop of leftovers deletes (R-165)",
	},
	{
		path: "src/project/removed-names.ts",
		holder: "REMOVED_NAMES",
		reason: "the cut spec role's command, which limen migrate names in a project's own text (R-085 Change 2)",
	},
	{
		path: "test/cli/migrate.test.ts",
		holder: "OLD_BOARD",
		reason: "an older board written by hand, whose prose limen migrate prints as it is (R-164, R-085 Decision 2)",
	},
	{
		path: "test/cli/migrate.test.ts",
		holder: "printedProse",
		reason: "the lines limen migrate prints of that older board, as it holds them (R-164, R-085 Decision 2)",
	},
	{
		path: "test/cli/stats.test.ts",
		holder: "CUT_ROLE",
		reason: "the role of the cut spec role in an archived record an older Limen wrote, which stats counts (R-165)",
	},
	{
		path: "test/hook/communication.test.ts",
		holder: "CUT_ROLE",
		reason: "the role of the cut spec role in a record an older Limen wrote, whose job gets no reminder (A-038, R-165)",
	},
	{
		path: "test/project/leftovers.test.ts",
		holder: "REMOVED_ROLES",
		reason: "the cut roles whose prompts an older limen init copied into a project, which the drop deletes (R-165)",
	},
];
/**
 * The scans that name the words they reject, which they must spell: T-18's own, and T-14's list of the author's
 * metaphors. The list is final, as the one above.
 */
const WORD_LISTS: readonly OldWordHolder[] = [
	{ path: "test/structure.test.ts", holder: "OLD_WORDS", reason: "the words T-18's scan rejects (R-085 Change 6)" },
	{ path: "test/templates.test.ts", holder: "METAPHORS", reason: "T-14's list of the author's metaphors and slogans" },
];
/** A phrase of a text file that holds an old word by need, with why: the old name that the code still recognises. */
type OldWordPhrase = { readonly path: string; readonly phrase: string; readonly reason: string };
/**
 * The sentences of the docs that name an old name the code still recognises (R-263 Change 3), each by the phrase of its
 * file that holds the old word, since a text file has no declaration to hold it. The scan blanks each phrase in its
 * file before it reads the words, as the names scan blanks a token of `ATTRIBUTION`. The list is final, and a phrase
 * that holds no old word, or that its file does not hold, fails the scan.
 */
const OLD_WORD_PHRASES: readonly OldWordPhrase[] = [
	{
		path: "docs/commands.md",
		phrase: `the cut roles \`${CUT_SPEC_ROLE}\``,
		reason: "the cut spec role's prompt copy an older limen init wrote, which limen status lists as a leftover (R-165)",
	},
	{
		path: "docs/commands.md",
		phrase: `an older ${CUT_SPEC_ROLE} job`,
		reason: "the branch an older job of the cut spec role made, whose short commit names no ticket number (R-262)",
	},
	{
		path: "docs/setup.md",
		phrase: `a \`${CUT_SPEC_ROLE}\` entry`,
		reason: "the cut spec role's route key in an older routes file, which limen migrate names (R-165 Change 4)",
	},
	{
		path: "docs/setup.md",
		phrase: `\`${CUT_SPEC_ROLE} route in`,
		reason: "the line limen migrate prints for that route key, as src/project/routes.ts writes it (R-165 Change 4)",
	},
];

/**
 * The words of `text`: each run of letters, split again where a small letter meets a capital and before the last
 * capital of a run that a small letter follows, so `planTicketMigration` is plan, Ticket and Migration, `HTMLParser`
 * is HTML and Parser, `PROJECT_LIMITS` is PROJECT and LIMITS, and `demo.project2` is demo and project. An escape of a
 * backslash and a letter, as in a regular expression, ends a word.
 */
function wordsOf(text: string): string[] {
	const runs = text.replace(/\\[A-Za-z]/g, " ").match(/[A-Za-z]+/g) ?? [];
	return runs.flatMap((run) => run.split(/(?<=[a-z])(?=[A-Z])|(?<=[A-Z])(?=[A-Z][a-z])/));
}

/** The old words of `text`, in their order. */
function oldWordsIn(text: string): string[] {
	return wordsOf(text).filter((word) => OLD_WORD.test(word));
}

/** An old word of a file: its line, the word, and the top-level statement of a code file it stands in. */
type OldWordSite = { readonly line: number; readonly word: string; readonly holder: string };

/**
 * The old words of the file `text` at `path`, by line. A code file gives those of its identifiers, its strings, the
 * parts of its templates, its regular expressions and its comments, each with the top-level statement it stands in,
 * whose leading comments are its own (`holderOf`); any other file, such as a package text or a fixture's JSON, gives
 * those of every line, with no holder.
 */
function oldWordSites(path: string, text: string): OldWordSite[] {
	if (!isCode(path)) {
		const lineSites = (line: string, index: number) => oldWordsIn(line).map((word) => ({ line: index + 1, word }));
		return text
			.split("\n")
			.flatMap(lineSites)
			.map((site) => ({ ...site, holder: "" }));
	}
	const source = codeTree(path, text);
	const holder = (pos: number): string => {
		const statement = source.statements.find((one) => one.pos <= pos && pos < one.end);
		return statement === undefined ? "the end of the file" : holderOf(statement, source);
	};
	const sites: OldWordSite[] = [];
	const add = (pos: number, worded: string, line = source.getLineAndCharacterOfPosition(pos).line + 1): void => {
		sites.push(...oldWordsIn(worded).map((word) => ({ line, word, holder: holder(pos) })));
	};
	const visit = (node: ts.Node): void => {
		const worded =
			ts.isIdentifier(node) ||
			ts.isPrivateIdentifier(node) ||
			ts.isStringLiteralLike(node) ||
			ts.isTemplateLiteralToken(node) ||
			ts.isRegularExpressionLiteral(node);
		if (worded) {
			add(node.getStart(source), node.text);
		}
		ts.forEachChild(node, visit);
	};
	visit(source);
	for (const comment of commentsOf(path, text)) {
		comment.text.split("\n").forEach((line, index) => {
			add(comment.pos, line, comment.line + index);
		});
	}
	return sites.sort((one, other) => one.line - other.line);
}

/** An old word as the scan names it: `<path>:<line>: <word> (<holder>)`, with no holder outside code. */
function oldWordText(path: string, { line, word, holder }: OldWordSite): string {
	return `${path}:${line}: ${word}${holder ? ` (${holder})` : ""}`;
}

/** Each old word of the file `text` at `path`, as `oldWordText` names it. */
function oldWords(path: string, text: string): string[] {
	return oldWordSites(path, text).map((site) => oldWordText(path, site));
}

// The fixture holds an old word in an identifier, a string, a template, a regular expression and a comment, in capitals
// and with an s, then plan and Ticket in one identifier and three longer words that start or end with one.
test("the old-word scan finds an old word in code and text with its holder, and skips a longer word", () => {
	const [one, two, three, four, five, six] = OLD_WORDS;
	const capital = (word: string) => `${word.charAt(0).toUpperCase()}${word.slice(1)}`;
	const code = [
		`export const ${one.toUpperCase()}_LIMITS = 1;`,
		`export function derive${capital(two)}(): void {}`,
		`// The group ${three}s hold a lock.`,
		`const said = \`the ${four} rang at \${0}\`;`,
		`const rang = /\\b${five}\\b/;`,
		`const role = { ${six}: "cut" };`,
		"export function planTicketMigration(): void {}",
		`const words = "${five}y house${six} ${one}ed";`,
	].join("\n");
	assert.deepEqual(oldWords("src/a.ts", code), [
		`src/a.ts:1: ${one.toUpperCase()} (${one.toUpperCase()}_LIMITS)`,
		`src/a.ts:2: ${capital(two)} (derive${capital(two)})`,
		`src/a.ts:3: ${three}s (said)`,
		`src/a.ts:4: ${four} (said)`,
		`src/a.ts:5: ${five} (rang)`,
		`src/a.ts:6: ${six} (role)`,
	]);
	assert.deepEqual(oldWords("templates/a.md", `The ${one} and its plan.\n${capital(six)}s keep it.\n`), [
		`templates/a.md:1: ${one}`,
		`templates/a.md:2: ${capital(six)}s`,
	]);
});

/** The files T-18's scan reads in the repository at `repo`: every file git knows below `OLD_WORD_FOLDERS`, and `ROOT_DOCS`. */
async function oldWordSources(repo = root): Promise<ReadonlyArray<{ path: string; text: string }>> {
	return [...(await knownSources(OLD_WORD_FOLDERS, repo)), ...(await rootSources(ROOT_DOCS, repo))];
}

/**
 * What T-18's scan finds in `sources`: each old word outside a holder of a code file that `kept` lists and outside a
 * phrase of a text file that `phrases` lists, which is blanked before the words are read, and, as `unused`, each
 * listed holder that holds no old word and each listed phrase that holds none or that its file does not hold.
 */
function oldWordFindings(
	sources: ReadonlyArray<{ path: string; text: string }>,
	kept: readonly OldWordHolder[],
	phrases: readonly OldWordPhrase[],
): { words: string[]; unused: string[] } {
	const blanked = (path: string, text: string) =>
		phrases
			.filter((one) => one.path === path)
			.reduce((rest, { phrase }) => rest.replaceAll(phrase, " ".repeat(phrase.length)), text);
	const sites = sources.flatMap(({ path, text }) =>
		oldWordSites(path, blanked(path, text)).map((site) => ({ path, ...site })),
	);
	const listed = (path: string, holder: string) => kept.some((one) => one.path === path && one.holder === holder);
	const held = ({ path, phrase }: OldWordPhrase) =>
		oldWordsIn(phrase).length > 0 && sources.some((one) => one.path === path && one.text.includes(phrase));
	return {
		words: sites.filter(({ path, holder }) => !listed(path, holder)).map((site) => oldWordText(site.path, site)),
		unused: [
			...kept
				.filter(({ path, holder }) => !sites.some((site) => site.path === path && site.holder === holder))
				.map(({ path, holder }) => `${path}: ${holder}`),
			...phrases.filter((one) => !held(one)).map(({ path, phrase }) => `${path}: ${phrase}`),
		],
	};
}

// The fixture holds an old word in a file of docs/, one inside a listed phrase there, one in a root doc, and one in a
// folder the scan does not read, and lists a phrase that its file does not hold.
test("the old-word scan reads docs/ and the root docs, blanks a listed phrase and names a listed phrase its file lacks", async (t) => {
	const [one, , , , , six] = OLD_WORDS;
	const repo = await fixtureRepo(t, ["docs/setup.md", "notes/b.md", ...ROOT_DOCS]);
	await writeFile(join(repo, "docs/setup.md"), `A ${one} stays here.\nThe \`${six}\` entry is named.\n`);
	await writeFile(join(repo, "CONTRIBUTING.md"), `# Contributing\n\nThe ${six} goes.\n`);
	await writeFile(join(repo, "notes/b.md"), `A ${one} outside the folders.\n`);
	const phrases: readonly OldWordPhrase[] = [
		{ path: "docs/setup.md", phrase: `\`${six}\` entry`, reason: "the fixture's phrase" },
		{ path: "docs/setup.md", phrase: `an older ${six} job`, reason: "a phrase the file does not hold" },
	];
	assert.deepEqual(oldWordFindings(await oldWordSources(repo), [], phrases), {
		words: [`docs/setup.md:1: ${one}`, `CONTRIBUTING.md:3: ${six}`],
		unused: [`docs/setup.md: an older ${six} job`],
	});
});

// T-18 (D-280, R-085 Change 6, R-263 Change 5, R-081 Change 7): plain words replaced the old words in identifiers and
// text, and R-260 renamed them in the code, so an old word stands only where Limen reads data an older Limen wrote, in a
// fixture of such data, in the removed names limen migrate finds, in a scan's own list of what it rejects, or in a
// sentence of the docs that names such an old name.
test("T-18: no code, package text, doc or line of limen --help holds an old word, but the listed holders and phrases", async () => {
	const { words, unused } = oldWordFindings(
		await oldWordSources(),
		[...OLD_WORD_CONSTANTS, ...WORD_LISTS],
		OLD_WORD_PHRASES,
	);
	assert.deepEqual(
		{ words, help: oldWords("limen --help", generalHelp()), unused },
		{ words: [], help: [], unused: [] },
	);
});

/**
 * T-29 (1), D-270 (2) (e): the test files that test the repository rather than a module, so no path of a subject names
 * them, each with why. The list is final, and the placement test compares it both ways.
 */
const REPOSITORY_TESTS: Readonly<Record<string, string>> = {
	"test/structure.test.ts": "it scans the code and the layout of the whole repository, not one module",
	"test/templates.test.ts": "it reads the package texts of templates/, which are text and no module",
};
/** What a test file can sit at: the files git knows, by their paths from the root, and the registry's command names. */
type Subjects = { readonly paths: ReadonlySet<string>; readonly commands: readonly string[] };

/** The names a test file of test/cli/ may take: each registry command and each group, its words joined by `-`. */
function cliNames(commands: readonly string[]): Set<string> {
	return new Set(
		commands.flatMap((name) =>
			name.includes(" ") ? [name.replaceAll(" ", "-"), name.slice(0, name.indexOf(" "))] : [name],
		),
	);
}

/**
 * Whether the test file at `path`, from the root, sits at its subject (T-29 (1), D-270 (2), (3)). Its path below
 * test/ less `.test.ts` names a module of src/ as a `.ts` file; a file of hook/, seat/ or bin/ as a `.ts` or `.mjs`
 * file, or with no extension in bin/, or a folder there; a test helper beside it in test/ as a `.ts` or `.mjs` file;
 * or, below test/cli/, a registry command or group, its words joined by `-`.
 */
function placed(path: string, subjects: Subjects): boolean {
	const subject = /^test\/(.+)\.test\.ts$/.exec(path)?.[1];
	if (subject === undefined) {
		return false;
	}
	const known = (candidate: string): boolean => subjects.paths.has(candidate);
	const runtime =
		/^(?:hook|seat|bin)\//.test(subject) &&
		(known(`${subject}.ts`) ||
			known(`${subject}.mjs`) ||
			(subject.startsWith("bin/") && known(subject)) ||
			[...subjects.paths].some((file) => file.startsWith(`${subject}/`)));
	const cli = /^cli\/([^/]+)$/.exec(subject)?.[1];
	return (
		known(`src/${subject}.ts`) ||
		runtime ||
		known(`test/${subject}.ts`) ||
		known(`test/${subject}.mjs`) ||
		(cli !== undefined && cliNames(subjects.commands).has(cli))
	);
}

test("the placement rule places each form of a subject and no near miss of one", () => {
	const subjects: Subjects = {
		paths: new Set([
			"src/job/job.ts",
			"src/spec/lanes.ts",
			"src/old-names.ts",
			"src/picture/tool.mjs",
			"hook/wake.ts",
			"hook/entry/coordinator.ts",
			"hook/notes.json",
			"seat/setup.mjs",
			"bin/limen",
			"bin/run.sh",
			"test/test-project.ts",
			"test/fake-engine.mjs",
		]),
		commands: ["spawn", "handoff show", "seat sweep"],
	};
	const forms = [
		"test/job/job.test.ts",
		"test/hook/wake.test.ts",
		"test/hook/entry.test.ts",
		"test/seat/setup.test.ts",
		"test/bin/limen.test.ts",
		"test/test-project.test.ts",
		"test/fake-engine.test.ts",
		"test/cli/spawn.test.ts",
		"test/cli/handoff-show.test.ts",
		"test/cli/handoff.test.ts",
		"test/cli/seat-sweep.test.ts",
	];
	const misses = [
		"test/project/lanes.test.ts",
		"test/cli/old-names.test.ts",
		"test/picture/tool.test.ts",
		"test/hook/notes.test.ts",
		"test/hook/missing.test.ts",
		"test/bin/run.test.ts",
		"test/seat/setup/one.test.ts",
		"test/cli/sweep.test.ts",
		"test/cli/show.test.ts",
		"test/cli/seat/sweep.test.ts",
		"test/s1-spawn.test.ts",
	];
	assert.deepEqual(
		[...forms, ...misses].filter((path) => !placed(path, subjects)),
		misses,
	);
});

test("T-29: every test file sits at its subject, but the files that test the repository", async () => {
	const paths = (await knownFiles(root)).map((path) => relative(root, path));
	const subjects: Subjects = { paths: new Set(paths), commands: REGISTRY.map((entry) => entry.name) };
	const unplaced = paths.filter(
		(path) => path.startsWith("test/") && path.endsWith(".test.ts") && !placed(path, subjects),
	);
	assert.deepEqual(unplaced.sort(), Object.keys(REPOSITORY_TESTS).sort());
});

/** The paths of `paths` whose file name starts with `s<N>-` or `u<N>-`, at any depth. */
function numberedFiles(paths: readonly string[]): string[] {
	return paths.filter((path) => /^[su]\d+-/.test(basename(path)));
}

test("the number scan finds an s<N>- or u<N>- file at any depth and skips a number elsewhere in a name", () => {
	const paths = [
		"test/s1-spawn.test.ts",
		"test/u10-git-status.test.ts",
		"test/cli/s2-herdr.test.ts",
		"test/seat/s3.test.ts",
		"test/su1-twice.test.ts",
		"test/runtime/stream-s1-.test.ts",
		"test/test-project.ts",
	];
	assert.deepEqual(numberedFiles(paths), [
		"test/s1-spawn.test.ts",
		"test/u10-git-status.test.ts",
		"test/cli/s2-herdr.test.ts",
	]);
});

// T-29 (6): the condition of stage 6 (D-270 (3)).
test("T-29: no test file is named s<N>- or u<N>-", async () => {
	const paths = (await filesIn(["test"])).map((path) => relative(root, path));
	assert.deepEqual(numberedFiles(paths), []);
});

/** The kinds of ID a test's name may hold: a rule's, a finding's, a decision's or a ticket's (T-29 (2)). */
const NAME_KINDS: readonly KindName[] = ["T", "A", "D", "R"];
/** A word that a declared code may be: capitals, digits and `_`, starting with a capital. */
const CODE_WORD = /\b[A-Z][A-Z0-9_]*\b/g;

/**
 * The identifiers of the test name `name`, each once (T-29 (2)): each T-NN, A-NNN, D-NNN or R-NNN that resolves in
 * `indexes`, and each code of `codes`. An environment name, a Git name or another constant is no identifier.
 */
function identifiersOf(name: string, indexes: Indexes, codes: ReadonlySet<string>): string[] {
	const references = (name.match(identifierPattern(NAME_KINDS)) ?? []).filter((id) =>
		resolves(indexes, id, NAME_KINDS),
	);
	const declared = (name.match(CODE_WORD) ?? []).filter((word) => codes.has(word));
	return [...new Set([...references, ...declared])];
}

test("the identifier scan counts each resolving ID and declared code once, and skips other constants and unknown IDs", () => {
	const indexes: Indexes = {
		audit: "# Audit\n### A-034 Answers\n",
		taste: "# Taste\n### T-29 Tests\n",
		plan: "# Plan\n- 2026-12-14 D-270 (settled)\n| R-083 | Tests |\n",
	};
	const codes = new Set(["BAD_ARGUMENT", "UNTYPED"]);
	const found = [
		"T-29: A-034, D-270 and R-083 each once, and T-29 again",
		"UNTYPED: exits 1 with code UNTYPED and LIMEN_WORKER_MODEL, MERGE_HEAD or EXIT_CODES in its text",
		"BAD_ARGUMENT: T-99, A-999, D-999 and R-999 resolve nowhere, and AU-210 is no rule's ID",
	].map((name) => identifiersOf(name, indexes, codes));
	assert.deepEqual(found, [["T-29", "A-034", "D-270", "R-083"], ["UNTYPED"], ["BAD_ARGUMENT"]]);
});

// T-29 (2): a source moves into a comment above the test, and a literal id becomes words.
test("T-29: no test name holds more than one identifier", async () => {
	const [code, tests] = await Promise.all([knownSources(["src", "hook"]), knownSources(["test"])]);
	const { thrown, unknownClass } = thrownCodes(code.filter(({ path }) => path.endsWith(".ts")));
	const codes = new Set([...SHARED_CODES, ...[...thrown, ...unknownClass].map((site) => site.code)]);
	const indexes = await readIndexes(root);
	const many = testCases(tests.filter(({ path }) => path.endsWith(".test.ts")))
		.filter((one) => identifiersOf(one.name, indexes, codes).length > 1)
		.map((one) => `${one.file}: ${one.name}`);
	assert.deepEqual([...new Set(many)].sort(), []);
});

/** The names of people the product never holds, each as a word in any case (T-21, R-084 Decision 1). */
const PEOPLE = ["Adam", "Gospodarczyk", "overment", "Adrian", "Malata"] as const;
const PERSON = new RegExp(String.raw`\b(?:${PEOPLE.join("|")})\b`, "gi");
/** A word that holds a name of `PEOPLE` by need, with why: a name that stands inside it names no person. */
type Attribution = { readonly token: string; readonly reason: string };
/**
 * T-21's attribution exceptions, the one list that the names scan and the comment scan read (R-084 Decision 4). The list
 * is final, and a token no file holds fails the names scan. T-39's pointer to the upstream joined it when the names scan
 * took the root docs (R-081 Change 7), since T-39 requires that pointer: the exact link, so that every other address of
 * the upstream still counts.
 */
const ATTRIBUTION: readonly Attribution[] = [
	{
		token: "adrian-rebuild",
		reason: "the rebuild's folder and branch, which the pointers of T-30 (1) and the seat's deployment name",
	},
	{
		token: "needs-adam",
		reason: "the old key of a ticket's question to the owner, which T-21 (2)'s migration reads and its tests write",
	},
	{ token: "needs-adam-on", reason: "the old key of the day that question was asked, read and written with it" },
	{
		token: "[`overment/limen`](https://github.com/overment/limen)",
		reason: "T-39's pointer to the upstream, whose README.md names it as the origin of this repository's Limen",
	},
];

/** Each name of `PEOPLE` in `line`, in its order, but a name that stands inside a token of `ATTRIBUTION`. */
function namesIn(line: string): string[] {
	const open = ATTRIBUTION.reduce((rest, { token }) => rest.replaceAll(token, " ".repeat(token.length)), line);
	return [...open.matchAll(PERSON)].map(([name]) => name);
}

/** The folders whose code the comment scan reads: T-30's and the other folders of code (R-084 Decision 1). */
const COMMENTED = ["src", "hook", "seat", "bin", "test"] as const;
/** The kinds of ID a comment may hold: a finding's, a rule's, a ticket's or a decision's (T-30 (2)). */
const COMMENT_KINDS: readonly KindName[] = ["A", "T", "R", "D"];
/** A hex string of 7 to 40 characters as a whole word, as long as a commit's short or full SHA. */
const HEX = /\b[0-9a-f]{7,40}\b/g;
/** The one comment a commit's SHA may stand in, in test/ (T-29 (4), T-30 (3)). */
const REGRESSION = /^\/\/ regression: [0-9a-f]{7,40}$/;
/** The words that mark code unfinished, in any case (T-30 (4), R-084 Decision 2). */
const DEBT = /\b(?:todo|fixme|xxx|hack|backlog|tbd)\b/gi;
/** A lint rule's suppression, whose rule and reason T-27 (1)'s suppression scan reads (`suppressionsOf`). */
const SUPPRESSION = /^\/[/*]\s*biome-ignore/;

/** A comment of the code: where it starts in the text, the line it starts on, from 1, and its text. */
type Comment = { readonly pos: number; readonly line: number; readonly text: string };

/**
 * The comments of the code `text` at `path`, in their order: the leading and trailing comments of every node and token
 * of its syntax tree, so the text of a string, a template or a regular expression is no comment. A doc comment is the
 * leading comment of the token after it, so the walk does not enter the tags parsed from it.
 */
function commentsOf(path: string, text: string): Comment[] {
	const source = ts.createSourceFile(path, text, ts.ScriptTarget.Latest, true);
	const ranges = new Map<number, ts.CommentRange>();
	const visit = (node: ts.Node): void => {
		if (ts.isJSDoc(node)) {
			return;
		}
		const leading = ts.getLeadingCommentRanges(text, node.pos) ?? [];
		for (const range of [...leading, ...(ts.getTrailingCommentRanges(text, node.end) ?? [])]) {
			ranges.set(range.pos, range);
		}
		for (const child of node.getChildren(source)) {
			visit(child);
		}
	};
	visit(source);
	return [...ranges.values()]
		.sort((one, other) => one.pos - other.pos)
		.map((range) => ({
			pos: range.pos,
			line: source.getLineAndCharacterOfPosition(range.pos).line + 1,
			text: text.slice(range.pos, range.end),
		}));
}

/** The faults of the comment line `line` at `at`, `<path>:<line>`, each naming the part of T-30 it breaks. */
function lineFaults(at: string, line: string, indexes: Indexes, regression: boolean): string[] {
	const unresolved = [...line.matchAll(identifierPattern(COMMENT_KINDS))]
		.map(([id]) => id)
		.filter((id) => !resolves(indexes, id, COMMENT_KINDS))
		.map((id) => `${at}: identifier ${id} resolves in no index`);
	const hexes = regression
		? []
		: [...line.matchAll(HEX)]
				.map(([hex]) => hex)
				.filter((hex) => /\d/.test(hex) && /[a-f]/.test(hex))
				.map((hex) => `${at}: hex ${hex} stands outside a regression comment of test/`);
	const debts = [...line.matchAll(DEBT)].map(([word]) => `${at}: debt marker ${word}`);
	const names = namesIn(line).map((name) => `${at}: person's name ${name}`);
	return [...unresolved, ...hexes, ...debts, ...names];
}

/**
 * Each fault of a comment of the code `text` at `path` (T-30 (2)-(4)), as `<path>:<line>: <part> <text>`: an A-, T-,
 * R- or D- identifier that resolves in no index of `indexes`, a hex string outside a regression comment of test/, a
 * debt marker, and a person's name outside a token of `ATTRIBUTION`. A lint rule's suppression is skipped, since its
 * reason is T-27 (1)'s.
 */
function commentFaults(path: string, text: string, indexes: Indexes): string[] {
	return commentsOf(path, text)
		.filter((comment) => !SUPPRESSION.test(comment.text))
		.flatMap((comment) => {
			const regression = path.startsWith("test/") && REGRESSION.test(comment.text);
			return comment.text
				.split("\n")
				.flatMap((line, index) => lineFaults(`${path}:${comment.line + index}`, line, indexes, regression));
		});
}

test("the comment scan finds an identifier that resolves nowhere, a hex string, a debt marker and a person's name, and skips a string, a regression comment of test/, a suppression and a listed token", () => {
	const indexes: Indexes = {
		audit: "# Audit\n### A-034 Answers\n",
		taste: "# Taste\n### T-30 Comments\n",
		plan: "# Plan\n- 2026-12-14 D-270 (settled)\n| R-084 | Comments |\n",
	};
	const code = [
		"// A-034, T-30, D-270 and R-084 resolve, and T-99 does not.",
		'const said = "T-98 at 9f247a5, a todo for Adrian";',
		"const url = /https?:\\/\\/[0-9a-f]{7}/;",
		`const shown = \`\${said} // T-97 1a2b3c4d\`;`,
		"/**",
		" * The fixture's token, 1a2b3c4d.",
		" */",
		"// regression: 9f247a5",
		"// biome-ignore lint/style/noParameterAssign: a todo reason, T-96",
		"function f(): void { // Fixme: the trailing one",
		"\t// A hack before the closing brace",
		"}",
		"// Adrian asked for this, in adrian-rebuild/plan.md.",
		"// The old keys needs-adam and needs-adam-on.",
	].join("\n");
	assert.deepEqual(commentFaults("test/a.test.ts", code, indexes), [
		"test/a.test.ts:1: identifier T-99 resolves in no index",
		"test/a.test.ts:6: hex 1a2b3c4d stands outside a regression comment of test/",
		"test/a.test.ts:10: debt marker Fixme",
		"test/a.test.ts:11: debt marker hack",
		"test/a.test.ts:13: person's name Adrian",
	]);
	assert.deepEqual(commentFaults("src/a.ts", "// regression: 9f247a5\n", indexes), [
		"src/a.ts:1: hex 9f247a5 stands outside a regression comment of test/",
	]);
});

// T-30 (2)-(4): an ID that resolves in no index sends its reader nowhere, a commit's SHA points into history instead of
// at the decision, a debt marker is a task parked in the code, and a person's name stands where a role belongs (T-21).
test("T-30: every comment in src/, hook/, seat/, bin/ and test/ resolves its identifiers, cites no commit, marks no debt and names no person", async () => {
	const [sources, indexes] = await Promise.all([knownSources(COMMENTED), readIndexes(root)]);
	const faults = sources
		.filter(({ path }) => /\.(?:ts|mjs)$/.test(path))
		.flatMap(({ path, text }) => commentFaults(path, text, indexes));
	assert.deepEqual(faults, []);
});

/** A suppression's rule and its reason after `: `, up to the end of a block comment. */
const SUPPRESSION_PARTS = /^\/[/*]\s*biome-ignore(?:-all|-start|-end)?\s+([^\s:]+): (.*?)(?:\*\/)?$/s;
/** The debt words of a suppression's reason, as whole words in any case (T-27 (1), with T-17's postponement words). */
const SUPPRESSION_DEBT = /\b(?:pending|todo|split|backlog|deferred|later|tbd)\b/i;

/**
 * The suppressions of the code `text` at `path` (T-27 (1)): each one that gives no rule or no reason after `: `, as
 * `<path>:<line>: <comment>`, and each one whose reason holds a debt word, as `<path>: <rule>`, once per comment.
 */
function suppressionsOf(path: string, text: string): { readonly unreasoned: string[]; readonly debts: string[] } {
	const unreasoned: string[] = [];
	const debts: string[] = [];
	for (const comment of commentsOf(path, text).filter(({ text: said }) => SUPPRESSION.test(said))) {
		const [, rule, reason] = SUPPRESSION_PARTS.exec(comment.text) ?? [];
		if (rule === undefined || reason === undefined || reason.trim() === "") {
			unreasoned.push(`${path}:${comment.line}: ${comment.text}`);
		} else if (SUPPRESSION_DEBT.test(reason)) {
			debts.push(`${path}: ${rule}`);
		}
	}
	return { unreasoned, debts };
}

test("the suppression scan finds a suppression with no reason and one whose reason holds a debt word in any case, and skips a reason, a longer word, a string and other comments", () => {
	const code = [
		"// biome-ignore lint/style/noNonNullAssertion: the map was filled two lines above",
		"// biome-ignore lint/complexity/noExcessiveCognitiveComplexity: split pending: the parser",
		"\t// biome-ignore lint/complexity/noExcessiveLinesPerFunction: same SPLIT as the line above",
		"/* biome-ignore lint/suspicious/noExplicitAny: Deferred */",
		"// biome-ignore lint/style/useConst",
		"// biome-ignore lint/style/useConst:",
		"// biome-ignore lint/style/useConst:   ",
		"// biome-ignore lint/style/useConst: a splitter and a pendant are no debt words",
		"// biome-ignore lint/style/useTemplate: TODO",
		"// biome-ignore lint/style/useTemplate: on the backlog",
		"// biome-ignore lint/style/useTemplate: tbd, see later",
		'const said = "// biome-ignore lint/style/useConst";',
		"// A pending split in a plain comment is the comment scan's.",
	].join("\n");
	assert.deepEqual(suppressionsOf("src/a.ts", code), {
		unreasoned: [
			"src/a.ts:5: // biome-ignore lint/style/useConst",
			"src/a.ts:6: // biome-ignore lint/style/useConst:",
			"src/a.ts:7: // biome-ignore lint/style/useConst:   ",
		],
		debts: [
			"src/a.ts: lint/complexity/noExcessiveCognitiveComplexity",
			"src/a.ts: lint/complexity/noExcessiveLinesPerFunction",
			"src/a.ts: lint/suspicious/noExplicitAny",
			"src/a.ts: lint/style/useTemplate",
			"src/a.ts: lint/style/useTemplate",
			"src/a.ts: lint/style/useTemplate",
		],
	});
});

/** The suppressions of the code files in src/, hook/, bin/, seat/ and test/ (`suppressionsOf`), each list joined. */
async function knownSuppressions(): Promise<{ readonly unreasoned: string[]; readonly debts: string[] }> {
	const files = (await knownSources(COMMENTED)).filter(({ path }) => isCode(path));
	const found = files.map(({ path, text }) => suppressionsOf(path, text));
	return { unreasoned: found.flatMap(({ unreasoned }) => unreasoned), debts: found.flatMap(({ debts }) => debts) };
}

// T-27 (1): a suppression without the reason why the rule is wrong at its place hides a finding.
test("T-27: every biome-ignore in src/, hook/, bin/, seat/ and test/ gives its rule and a reason", async () => {
	assert.deepEqual((await knownSuppressions()).unreasoned, []);
});

// T-27 (1): a reason that names a postponed change is a debt, which the stage 6 condition ends; R-254 removed the last
// ones (D-269 (3), R-082 Decision 2).
test("T-27: no biome-ignore in src/, hook/, bin/, seat/ and test/ gives a reason that holds a debt word", async () => {
	assert.deepEqual((await knownSuppressions()).debts, []);
});

/** The folders whose files the names scan reads whole: T-21's, `docs/` among them (R-263), and the other code. */
const NAMED = ["src", "hook", "seat", "bin", "templates", "docs"] as const;
/**
 * The files outside those folders that the names scan reads whole: the lint configuration, whose comments give the
 * reason of each rule (R-254), and the root docs (R-081 Change 7).
 */
const NAMED_FILES = ["biome.jsonc", ...ROOT_DOCS] as const;

/** The text of each file of `paths`, by its path from the root of the repository at `repo`. */
function rootSources(paths: readonly string[], repo = root): Promise<Array<{ path: string; text: string }>> {
	return Promise.all(paths.map(async (path) => ({ path, text: await readFile(join(repo, path), "utf8") })));
}

/** The files the names scan reads in the repository at `repo`: those below `NAMED` and those of `NAMED_FILES`. */
async function namedSources(repo = root): Promise<Array<{ path: string; text: string }>> {
	return [...(await knownSources(NAMED, repo)), ...(await rootSources(NAMED_FILES, repo))];
}

/**
 * Each name of `PEOPLE` in `text`, the file at `path`, as `<path>:<line>: <name>`, but a name that stands inside a
 * token of `ATTRIBUTION`.
 */
function personNames(path: string, text: string): string[] {
	return text.split("\n").flatMap((line, index) => namesIn(line).map((name) => `${path}:${index + 1}: ${name}`));
}

test("the names scan finds a name as a word in any case in a comment, a string and a path, and skips a name inside a listed token and a longer word", () => {
	const text = [
		"// Adrian asked for this.",
		'const keys = ["needs-adam", "needs-adam-on"];',
		'const scope = "@OVERMENT/limen";',
		'const words = "adamant malatas";',
		'const plan = "adrian-rebuild/plan.md, as Adam set";',
		'const branch = "adrian-main";',
		"See [`overment/limen`](https://github.com/overment/limen), cloned from https://github.com/overment/limen.git.",
	].join("\n");
	assert.deepEqual(personNames("src/a.ts", text), [
		"src/a.ts:1: Adrian",
		"src/a.ts:3: OVERMENT",
		"src/a.ts:5: Adam",
		"src/a.ts:6: adrian",
		"src/a.ts:7: overment",
	]);
});

// The fixture holds a name in a file of docs/, one in a root doc, and one in a folder the scan does not read.
test("the names scan reads the files of docs/ and the root docs", async (t) => {
	const repo = await fixtureRepo(t, ["docs/setup.md", "notes/b.md", ...NAMED_FILES]);
	await writeFile(join(repo, "docs/setup.md"), "# Setup\nClone overment/limen.\n");
	await writeFile(join(repo, "SECURITY.md"), "# Security\n\nWrite to Adam.\n");
	await writeFile(join(repo, "notes/b.md"), "Ask Adam.\n");
	const found = (await namedSources(repo)).flatMap(({ path, text }) => personNames(path, text));
	assert.deepEqual(found, ["docs/setup.md:2: overment", "SECURITY.md:3: Adam"]);
});

// T-21: the product names a role, never a person, since a model reads a person's name in its text as an instruction to
// ask that person.
test("T-21: no person's name in src/, hook/, seat/, bin/, templates/, docs/, biome.jsonc and the root docs, except the listed ones", async () => {
	const files = await namedSources();
	const found = files.flatMap(({ path, text }) => personNames(path, text));
	const unused = ATTRIBUTION.filter(({ token }) => !files.some(({ text }) => text.includes(token))).map(
		({ token }) => token,
	);
	assert.deepEqual({ found, unused }, { found: [], unused: [] });
});

/** The files that offer no e-mail address: the root docs and the package's manifest (T-21 (4), R-081 Change 7). */
const CONTACT_FREE = [...ROOT_DOCS, "package.json"] as const;
/** A `mailto:` link, or an e-mail address: a name, `@` and a host with a dot. */
const CONTACT = /mailto:|[\w.+-]+@[\w-]+(?:\.[\w-]+)+/gi;

/** Each `mailto:` link and e-mail address of `text`, the file at `path`, as `<path>:<line>: <match>`. */
function contactsIn(path: string, text: string): string[] {
	return text
		.split("\n")
		.flatMap((line, index) => [...line.matchAll(CONTACT)].map(([found]) => `${path}:${index + 1}: ${found}`));
}

test("the contact scan finds a mailto: link and an e-mail address, and skips a scoped package and a mention", () => {
	const text = [
		"Write [here](mailto:someone).",
		"Or to someone@example.com.",
		'"@types/node": "^24.0.0"',
		"Mention `@limen` on a pull request.",
	].join("\n");
	assert.deepEqual(contactsIn("SECURITY.md", text), ["SECURITY.md:1: mailto:", "SECURITY.md:2: someone@example.com"]);
});

// T-21 (4): SECURITY.md offers contact only through a private GitHub report, and no other root doc and no field of the
// manifest gives a person's address in its place.
test("T-21: no root doc and no package.json holds an e-mail address or a mailto: link", async () => {
	const found = (await rootSources(CONTACT_FREE)).flatMap(({ path, text }) => contactsIn(path, text));
	assert.deepEqual(found, []);
});

// T-31 (4), N2 and N4 of R-083, R-246: real waiting in tests, as the inventory of R-083 defines it (§1.3, §4 item 4).
// Time that passes by design, a poll on an interval, a busy spin and any import of Node's promise timers count; a bound
// counts unless it goes through `within`, a test's signal or the timeout of a synchronous child, which no test waits
// out; a FIFO gate counts when the test's own open of it waits for its other end. An idle child that stands in for a
// live process, a FIFO with no writer, a turn of the event loop and mocked timers are no waiting.

/** The code files of test/ the scan of real waiting reads: a shell fixture there is data no test runs. */
const WAIT_SCANNED = /\.(?:[cm]?ts|[cm]?js)$/;

/**
 * The kept helpers of test/test-project.ts, the only places of test/ that wait in real time, each with its reason: the
 * waits on real processes of the author's suite, which T-31 keeps (N2 of R-083, R-246 Decision 1). The list is final,
 * and a helper that no longer waits fails the scan.
 */
const KEPT_WAITS: ReadonlyArray<{ readonly path: string; readonly holder: string; readonly reason: string }> = [
	{
		path: "test/test-project.ts",
		holder: "WAITER",
		reason:
			"waitJob's child watches a job folder and reads the job's process every 50 ms, since an exit raises no file event",
	},
	{
		path: "test/test-project.ts",
		holder: "until",
		reason:
			"the wait on file events, bounded by the test's signal; its one-second re-check covers a watch that starts late",
	},
	{
		path: "test/test-project.ts",
		holder: "within",
		reason: "the one bound of a wait on file events, with the same re-check, for a test that names its bound",
	},
	{
		path: "test/test-project.ts",
		holder: "exitedWithin",
		reason:
			"the one poll of processes, every 50 ms and bounded, since an exit raises no file event: cleanup and a wrapper's end",
	},
];

/**
 * The words of the forms the scan counts, which its fixture puts together as it runs: the scan reads the strings of this
 * file as it reads a child's code, so a form spelled whole in a fixture here would count here.
 */
const WAIT_WORDS = {
	timeout: "setTimeout",
	interval: "setInterval",
	atomics: "Atomics",
	loop: "while",
	sleep: "sleep",
	fifo: "mkfifo",
} as const;

/** A site of real waiting: its line, what it does, and the top-level declaration or test call it stands in. */
type RealWait = { readonly line: number; readonly form: string; readonly holder: string };

/** The opens of a file by Node's `fs`, which on a FIFO wait for its other end unless they read and write or do not block. */
const FIFO_OPENS: ReadonlySet<string> = new Set([
	"open",
	"openSync",
	"writeFile",
	"writeFileSync",
	"appendFile",
	"appendFileSync",
	"createWriteStream",
	"readFile",
	"readFileSync",
	"createReadStream",
]);
/** The flags of an open that does not wait on a FIFO: to read and write, or not to block. */
const OPEN_AT_ONCE = /r\+|O_RDWR|O_NONBLOCK/;
/** The starts of a child that block until it ends. */
const SYNC_STARTS: ReadonlySet<string> = new Set(["execFileSync", "execSync", "spawnSync"]);
/** A string worth reading as code: it calls something and names a form the scan counts. */
const WAIT_TRIGGER = /\b(?:setTimeout|setInterval|timers|Atomics|while|do|mkfifo|sleep)\b/;

/** The syntax tree of the code `text` at `path`: TypeScript for `.ts`, `.mts` and `.cts`, else JavaScript. */
function codeTree(path: string, text: string): ts.SourceFile {
	const kind = /\.[cm]?ts$/.test(path) ? ts.ScriptKind.TS : ts.ScriptKind.JS;
	return ts.createSourceFile(path, text, ts.ScriptTarget.Latest, true, kind);
}

/** The text of a string or a template as the code of a child, each substitution as `_`; undefined for other nodes. */
function childCode(node: ts.Node): string | undefined {
	if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) {
		return node.text;
	}
	return ts.isTemplateExpression(node)
		? node.head.text + node.templateSpans.map((span) => `_${span.literal.text}`).join("")
		: undefined;
}

/**
 * The file name a path expression of `scope` ends in, as far as the code holds it: a string's or a template's last
 * part, the last argument of a call such as `join`, or what a name declared in `scope` holds, also through an array
 * pattern; undefined for any other.
 */
function pathName(node: ts.Node | undefined, scope: ts.Node): string | undefined {
	if (node === undefined) {
		return undefined;
	}
	if (ts.isStringLiteralLike(node)) {
		return posix.basename(node.text) || undefined;
	}
	if (ts.isTemplateExpression(node)) {
		return posix.basename(node.templateSpans.at(-1)?.literal.text ?? "") || undefined;
	}
	if (ts.isCallExpression(node)) {
		return pathName(node.arguments.at(-1), scope);
	}
	return ts.isIdentifier(node) ? pathName(declaredValue(node.text, scope), scope) : undefined;
}

/** The value `scope` gives the name `name` where it declares it: a declaration's, or an array pattern's element's. */
function declaredValue(name: string, scope: ts.Node): ts.Node | undefined {
	let value: ts.Node | undefined;
	const visit = (node: ts.Node): void => {
		if (value === undefined && ts.isVariableDeclaration(node) && node.initializer !== undefined) {
			if (ts.isIdentifier(node.name) && node.name.text === name) {
				value = node.initializer;
			} else if (ts.isArrayBindingPattern(node.name) && ts.isArrayLiteralExpression(node.initializer)) {
				const index = node.name.elements.findIndex(
					(element) => ts.isBindingElement(element) && ts.isIdentifier(element.name) && element.name.text === name,
				);
				value = index < 0 ? undefined : node.initializer.elements[index];
			}
		}
		ts.forEachChild(node, visit);
	};
	visit(scope);
	return value;
}

/** The file names of the FIFOs that `scope` makes with mkfifo, as `pathName` reads their paths. */
function fifoNames(scope: ts.Node): Set<string> {
	const names = new Set<string>();
	const visit = (node: ts.Node): void => {
		const made =
			ts.isCallExpression(node) &&
			node.arguments.some((arg) => ts.isStringLiteralLike(arg) && arg.text === WAIT_WORDS.fifo);
		const list = made ? node.arguments.find(ts.isArrayLiteralExpression) : undefined;
		const name = pathName(list?.elements[0], scope);
		if (name !== undefined) {
			names.add(name);
		}
		ts.forEachChild(node, visit);
	};
	visit(scope);
	return names;
}

/** Whether `node` holds an `await` outside the functions it declares. */
function awaits(node: ts.Node): boolean {
	if (ts.isAwaitExpression(node) || (ts.isForOfStatement(node) && node.awaitModifier !== undefined)) {
		return true;
	}
	return !ts.isFunctionLike(node) && (ts.forEachChild(node, awaits) ?? false);
}

/**
 * Whether the loop `loop` spins: it awaits nothing, and its body is empty or only assigns the result of a call to names
 * its condition reads, so it reads the outside again at once until something else changes it; a body that computes the
 * next value itself, as an unwrapping loop does, moves on by its own steps. A body cut off before its closing brace, as
 * in a child's code split over strings, is no body.
 */
function spins(loop: ts.WhileStatement | ts.DoStatement): boolean {
	const body = loop.statement;
	if (awaits(loop) || !(ts.isBlock(body) ? body.getText().endsWith("}") : ts.isEmptyStatement(body))) {
		return false;
	}
	const read = new Set<string>();
	const name = (node: ts.Node): void => {
		if (ts.isIdentifier(node)) {
			read.add(node.text);
		}
		ts.forEachChild(node, name);
	};
	name(loop.expression);
	const statements = ts.isBlock(body) ? body.statements : [];
	return statements.every(
		(statement) =>
			ts.isExpressionStatement(statement) &&
			ts.isBinaryExpression(statement.expression) &&
			statement.expression.operatorToken.kind === ts.SyntaxKind.EqualsToken &&
			ts.isIdentifier(statement.expression.left) &&
			read.has(statement.expression.left.text) &&
			ts.isCallExpression(statement.expression.right),
	);
}

/** Whether `node` is a function that does nothing, which a timer runs only to keep an idle process alive. */
function idleFunction(node: ts.Node | undefined): boolean {
	return (
		node !== undefined &&
		(ts.isArrowFunction(node) || ts.isFunctionExpression(node)) &&
		ts.isBlock(node.body) &&
		node.body.statements.length === 0
	);
}

/** What the call `call` of `scope` waits for in real time, of the forms the scan counts, or undefined for none. */
function callWait(call: ts.CallExpression, scope: ts.Node, fifos: ReadonlySet<string>): string | undefined {
	const name = calleeName(call) ?? "";
	const [first, second] = call.arguments;
	if (name === WAIT_WORDS.timeout || name === WAIT_WORDS.interval) {
		const turn = second === undefined || (ts.isNumericLiteral(second) && Number(second.text) === 0);
		return idleFunction(first) || turn ? undefined : `calls ${name}`;
	}
	const atomics =
		ts.isPropertyAccessExpression(call.expression) && call.expression.expression.getText() === WAIT_WORDS.atomics;
	if (atomics && name === "wait" && call.arguments.length >= 4) {
		return "sleeps in Atomics.wait";
	}
	if (SYNC_STARTS.has(name) && first !== undefined && ts.isStringLiteralLike(first) && /^sleep\b/.test(first.text)) {
		return `waits for a sleep in ${name}`;
	}
	const fifo = FIFO_OPENS.has(name) ? pathName(first, scope) : undefined;
	const atOnce = call.arguments.slice(1).some((arg) => OPEN_AT_ONCE.test(arg.getText()));
	return fifo !== undefined && fifos.has(fifo) && !atOnce ? `opens the FIFO ${fifo} in ${name} and waits` : undefined;
}

/** What `node` of `scope` waits for in real time, of the forms the scan counts, or undefined for none. */
function waitOf(node: ts.Node, scope: ts.Node, fifos: ReadonlySet<string>): string | undefined {
	if (ts.isStringLiteralLike(node) && TIMER_PROMISES.has(node.text)) {
		return `names ${node.text}`;
	}
	if (ts.isWhileStatement(node) || ts.isDoStatement(node)) {
		return spins(node) ? "spins on its condition" : undefined;
	}
	return ts.isCallExpression(node) ? callWait(node, scope, fifos) : undefined;
}

/** The name of the top-level statement `statement`: what it declares, or the call and title of a test or a suite. */
function holderOf(statement: ts.Statement, source: ts.SourceFile): string {
	if ((ts.isFunctionDeclaration(statement) || ts.isClassDeclaration(statement)) && statement.name !== undefined) {
		return statement.name.text;
	}
	const [declared] = ts.isVariableStatement(statement) ? statement.declarationList.declarations : [];
	if (declared !== undefined && ts.isIdentifier(declared.name)) {
		return declared.name.text;
	}
	const call = ts.isExpressionStatement(statement) ? statement.expression : undefined;
	const [title] = call !== undefined && ts.isCallExpression(call) ? call.arguments : [];
	if (call !== undefined && ts.isCallExpression(call) && title !== undefined && ts.isStringLiteralLike(title)) {
		return `${calleeName(call)} "${title.text}"`;
	}
	return `line ${source.getLineAndCharacterOfPosition(statement.getStart(source)).line + 1}`;
}

/**
 * Each site of real waiting in the code `text` at `path`, in its order. The scan reads the code and, as code, every
 * string and template of it that calls something and names a form (`WAIT_TRIGGER`), since a test runs such text as a
 * child's code (`WAITER`, a fake's script, a child's `-e`); a substitution reads as `_`. A FIFO counts when the
 * top-level statement of its open makes it, or a helper of test/ does (`shared`), as the fake engine makes its gate.
 */
function realWaits(path: string, text: string, shared: ReadonlySet<string> = new Set()): RealWait[] {
	const source = codeTree(path, text);
	const found: RealWait[] = [];
	for (const statement of source.statements) {
		const holder = holderOf(statement, source);
		const fifos = new Set([...shared, ...fifoNames(statement)]);
		const visit = (node: ts.Node, scope: ts.Node, line: number | undefined): void => {
			const at = line ?? source.getLineAndCharacterOfPosition(node.getStart(source)).line + 1;
			const form = waitOf(node, scope, fifos);
			if (form !== undefined) {
				found.push({ line: at, form, holder });
			}
			const code = line === undefined ? childCode(node) : undefined;
			if (code?.includes("(") && WAIT_TRIGGER.test(code)) {
				const child = codeTree("child.mjs", code);
				for (const name of fifoNames(child)) {
					fifos.add(name);
				}
				ts.forEachChild(child, (part) => visit(part, child, at));
			}
			ts.forEachChild(node, (part) => visit(part, scope, line));
		};
		visit(statement, statement, undefined);
	}
	return found;
}

test("the scan of real waiting counts a sleep, a poll, a bound, a spin, a timed Atomics.wait, a sleep child waited for, a promise timers import, a FIFO open that waits and each in a child's code, and skips the allowed forms", () => {
	const { timeout, interval, atomics, loop, sleep, fifo } = WAIT_WORDS;
	// The fake engine's gate, a FIFO a helper of test/ makes, which any test's open of it waits on.
	const gate = "fake-gate";
	const code = [
		`import { ${timeout} as delay } from "node:${TIMERS_MODULE}";`,
		`export const sleeps = () => new Promise((resolve) => ${timeout}(resolve, 20));`,
		`export const polls = (check) => ${interval}(() => check(), 50);`,
		`export const bounds = (done) => Promise.race([done, new Promise((resolve) => ${timeout}(() => resolve(0), 3000))]);`,
		`export function spins(read) { let seen = 0; ${loop} (seen === 0) { seen = read(); } }`,
		`export function idles(end) { ${loop} (Date.now() < end) {} }`,
		`export const stalls = (cell) => ${atomics}.wait(cell, 0, 0, 100);`,
		`export const naps = () => execFileSync("${sleep}", ["1"]);`,
		`export function gated(dir) { const gate = join(dir, "hold-gate"); execFileSync("${fifo}", [gate]); writeFileSync(gate, "go\\n"); }`,
		`export const released = (dir) => writeFile(join(dir, "${gate}"), "go\\n");`,
		`export const child = () => spawn(process.execPath, ["-e", "${interval}(() => poll(), 50)"]);`,
		`export const idle = () => spawn(process.execPath, ["-e", "${interval}(() => {}, 1 << 30)"]);`,
		`export const tail = () => spawn(process.execPath, ["-e", "${timeout}(() => {}, 1000)"]);`,
		`export const blocked = (cell) => ${atomics}.wait(cell, 0, 0);`,
		`export const stands = () => spawn("${sleep}", ["600"]);`,
		`export const bounded = (cli) => spawnSync(process.execPath, [cli], { timeout: 5000 });`,
		`export const turn = () => new Promise((resolve) => ${timeout}(resolve, 0));`,
		"export const step = () => new Promise((resolve) => setImmediate(resolve));",
		`export async function opened(dir) { const gate = join(dir, "open-gate"); execFileSync("${fifo}", [gate]); await (await open(gate, "r+")).close(); }`,
		`export function fixture(dir, cli) { execFileSync("${fifo}", [join(dir, "run.json")]); spawnSync(process.execPath, [cli], { timeout: 5000 }); }`,
		`export const plain = (dir) => writeFileSync(join(dir, "hold-gate"), "x");`,
		`export async function reads(read) { let writing = true; ${loop} (writing) { writing = await read(); } }`,
		`export function unwraps(node) { let inner = node; ${loop} (inner.inner) { inner = inner.inner; } return inner; }`,
		`export const mocked = (t) => t.mock.timers.enable({ apis: ["${timeout}"] });`,
		"export const watched = (dir, t) => until(dir, () => existsSync(dir), t.signal);",
		"export const named = (dir) => within(dir, () => existsSync(dir), 5000);",
	].join("\n");
	const sites = realWaits("test/a.test.ts", code, new Set([gate]));
	assert.deepEqual(
		sites.map(({ line, form, holder }) => `${line}: ${form} (${holder})`),
		[
			`1: names node:${TIMERS_MODULE} (line 1)`,
			"2: calls setTimeout (sleeps)",
			"3: calls setInterval (polls)",
			"4: calls setTimeout (bounds)",
			"5: spins on its condition (spins)",
			"6: spins on its condition (idles)",
			"7: sleeps in Atomics.wait (stalls)",
			"8: waits for a sleep in execFileSync (naps)",
			"9: opens the FIFO hold-gate in writeFileSync and waits (gated)",
			"10: opens the FIFO fake-gate in writeFile and waits (released)",
			"11: calls setInterval (child)",
		],
	);
});

// T-31 (4): the author's suite stays, with a deterministic fake and no waiting (z. 41); only the helpers that wait on
// real processes by design wait in real time, and an exception that no longer waits leaves the list.
test("T-31: no file of test/ waits in real time but the kept helpers of test/test-project.ts, and each of them still does", async () => {
	const sources = (await knownSources(["test"])).filter(({ path }) => WAIT_SCANNED.test(path));
	const helpers = sources.filter(({ path }) => !path.endsWith(".test.ts"));
	const shared = new Set(helpers.flatMap(({ path, text }) => [...fifoNames(codeTree(path, text))]));
	const sites = sources.flatMap(({ path, text }) => realWaits(path, text, shared).map((site) => ({ path, ...site })));
	const kept = (path: string, holder: string) => KEPT_WAITS.some((one) => one.path === path && one.holder === holder);
	assert.deepEqual(
		{
			waits: sites
				.filter(({ path, holder }) => !kept(path, holder))
				.map(({ path, line, form, holder }) => `${path}:${line}: ${form} (${holder})`),
			unused: KEPT_WAITS.filter(
				({ path, holder }) => !sites.some((site) => site.path === path && site.holder === holder),
			).map(({ path, holder }) => `${path}: ${holder}`),
		},
		{ waits: [], unused: [] },
	);
});

// T-31 (4), R-266 Change 4: a test that waits out one of Limen's own time limits, cut short by a test knob or by a
// value below the limit's default, has no site in the scan of real waiting above, since the timer is Limen's (R-246
// Open point 1). This scan counts that class and holds it at zero but its final exceptions. The polls' knobs,
// LIMEN_STALL_TICK_MS and LIMEN_START_POLL_MS, and LIMEN_REAP_CONFIRM_MS cut no such limit, so it does not count them.

/**
 * The knobs that cut one of Limen's limits short until the tests' clock replaced them (R-264, R-265, R-266): the
 * registry's removed names whose replacement is the clock, which a test below holds. They are listed here, not read
 * from the registry, so the scan counts them in a tree whose registry has not removed them yet, as at R-266's start,
 * and each is joined from its parts, so no text of this file names one.
 */
const CLOCK_KNOBS: ReadonlySet<string> = new Set(
	[
		["STOP", "GRACE"],
		["CRITERIA", "MINUTE"],
		["LOCK", "WAIT"],
		["LEFTOVER", "TABS"],
	].map((parts) => ["LIMEN", ...parts, "MS"].join("_")),
);

// R-266 Change 4: the scan counts a knob whose removed entry names the clock; a knob the clock replaces later joins it.
test("the knobs the scan of shortened limits counts are the registry's removed names whose replacement is the tests' clock", () => {
	const replaced = Object.entries(ENVIRONMENT).flatMap(([name, entry]) =>
		entry.kind === "removed" && entry.replacement.includes("LIMEN_CLOCK") ? [name] : [],
	);
	assert.deepEqual([...CLOCK_KNOBS].sort(), replaced.sort());
});

/**
 * Limen's time limits that a test gives a value, by the field that a limits file, a routes file or the seat's gate file
 * gives it in, each with its default in the limit registry (src/limit-registry.ts): a worker's or route's `timeout`,
 * `toolStall`, `prepare`, and the gate's `diagnoseAfter`, `failAfter` and `settle`.
 */
const LIMIT_FIELDS: ReadonlyMap<string, number> = new Map([
	["timeout", limitMilliseconds("job-minutes")],
	["toolStall", limitMilliseconds("tool-stall-minutes")],
	["prepare", limitMilliseconds("prepare-minutes")],
	["diagnoseAfter", limitMilliseconds("queue-diagnosis-minutes")],
	["failAfter", limitMilliseconds("queue-fail-hours")],
	["settle", limitMilliseconds("queue-settle-seconds")],
]);
/** The default of a Check's own `[timeout: …]` in a ticket's `## Acceptance` (src/spec/acceptance.ts). */
const CHECK_DEFAULT_MS = limitMilliseconds("check-minutes");
/** The units of a duration as Limen's files give one (`parseDuration`, src/job/job.ts), in milliseconds. */
const DURATION_UNITS: Readonly<Record<string, number>> = { ms: 1, s: 1_000, m: 60_000, h: 3_600_000 };

/**
 * Whether `value`, given to a limit whose default is `defaultMs`, cuts it short: a duration above zero and below the
 * default. A zero turns the gate's settle off (R-266 Decision 1), and every other limit refuses it and keeps its
 * default, as it refuses a text that is no duration, so no test waits either out.
 */
function shortened(value: string, defaultMs: number): boolean {
	const match = /^(\d+)(ms|s|m|h)$/.exec(value.trim());
	const ms = match === null ? 0 : Number(match[1]) * (DURATION_UNITS[match[2] ?? ""] ?? 0);
	return ms > 0 && ms < defaultMs;
}

/**
 * What a text gives of the class: a limit's field below its default in a file's JSON, or a Check's limit below its
 * default in whole minutes, the one form a ticket's `## Acceptance` takes; any other form is refused (bad-timeout).
 */
function textLimits(text: string): string[] {
	const fields = [...text.matchAll(/"(\w+)"\s*:\s*"([^"]*)"/g)].flatMap(([, field = "", value = ""]) => {
		const defaultMs = LIMIT_FIELDS.get(field);
		return defaultMs !== undefined && shortened(value, defaultMs) ? [`gives ${field} ${value} in a file's text`] : [];
	});
	const checks = [...text.matchAll(/\[timeout:\s*([^\]]*)\]/g)].flatMap(([, value = ""]) =>
		/^[1-9]\d*m$/.test(value.trim()) && shortened(value, CHECK_DEFAULT_MS)
			? [`gives a Check's time limit ${value}`]
			: [],
	);
	return [...fields, ...checks];
}

/**
 * What `node` gives of the class: a knob of `knobs` that it names, a limit's field below its default that it sets as a
 * property in code, or what its text gives as a string or a template (`textLimits`), each substitution as `_`.
 */
function limitForms(node: ts.Node, knobs: ReadonlySet<string>): string[] {
	if ((ts.isIdentifier(node) || ts.isStringLiteralLike(node)) && knobs.has(node.text)) {
		return [`names ${node.text}, which the tests' clock replaced`];
	}
	if (ts.isPropertyAssignment(node)) {
		const field = ts.isIdentifier(node.name) || ts.isStringLiteralLike(node.name) ? node.name.text : "";
		const defaultMs = LIMIT_FIELDS.get(field);
		const value = ts.isStringLiteralLike(node.initializer) ? node.initializer.text : "";
		return defaultMs !== undefined && shortened(value, defaultMs) ? [`gives ${field} ${value}`] : [];
	}
	const text = childCode(node);
	return text === undefined ? [] : textLimits(text);
}

/** Each site of the class in the code `text` at `path`, with its line and the top-level statement it stands in. */
function shortenedLimits(path: string, text: string, knobs: ReadonlySet<string> = CLOCK_KNOBS): RealWait[] {
	const source = codeTree(path, text);
	const found: RealWait[] = [];
	for (const statement of source.statements) {
		const holder = holderOf(statement, source);
		const visit = (node: ts.Node): void => {
			const line = source.getLineAndCharacterOfPosition(node.getStart(source)).line + 1;
			found.push(...limitForms(node, knobs).map((form) => ({ line, form, holder })));
			ts.forEachChild(node, visit);
		};
		visit(statement);
	}
	return found;
}

/** The reason of a file's or a route's value that a test reads, records or shows, and no job runs up to. */
const READ_VALUE = "a value the test reads, records or shows, which no job or wait of the test runs up to";

/**
 * The places of test/ that give a limit a value below its default or name a knob the clock replaced and wait for no
 * limit, by their file and their top-level statements, each with its reason. The list is final, and a statement that
 * holds no such site fails the test below the scan.
 */
const SHORTENED_EXCEPTIONS: ReadonlyArray<{
	readonly path: string;
	readonly holders: readonly string[];
	readonly reason: string;
}> = [
	{
		path: "test/config.test.ts",
		holders: ["INVENTORY", 'test "each removed name names the place that replaces it"'],
		reason: "the registry's inventory and its replacements name every removed name (R-264 Decision 4); none is set",
	},
	{
		path: "test/job/criteria-runs.test.ts",
		holders: [
			'test "a Check that outlives its time limit is timed out with its whole scope, a child it detached with setsid included, and counts as failed"',
			`test "a Check past its time limit whose grace's clock fails is ended with its scope at once, counts as timed out, and the job's log names the clock's failure"`,
		],
		reason:
			"the Check's minute runs on the project's clock, which the test moves past it, and the test asserts that the Check ran less than that minute (R-266 Decision 2 (a))",
	},
	{
		path: "test/cli/continue.test.ts",
		holders: [
			`test "a continuation runs on its parent's recorded route and time limit, provider and reasoning level included, after the routes file changed"`,
			`test "a continuation of a parent whose record holds no model and no time limit runs on its role's route and time limit from the routes file"`,
		],
		reason: `the route's time limit a continuation records; ${READ_VALUE}`,
	},
	{
		path: "test/cli/init.test.ts",
		holders: ["PROPOSED_ROUTES"],
		reason: `the routes file init proposes; ${READ_VALUE}`,
	},
	{
		path: "test/cli/migrate.test.ts",
		holders: [
			`test "the report names each of the coordinator's, the worker's and the reviewer's entries the published routes file lacks"`,
			'test "the report of both runs names the route of the cut spec role the published routes file still holds, and writes no owner file"',
		],
		reason: `the routes a migration's report names; ${READ_VALUE}`,
	},
	{
		path: "test/cli/seat-sweep.test.ts",
		holders: [
			`test "limen seat sweep: resumes a due quota job whose record holds no model on its role's route and time limit from the routes file"`,
		],
		reason: `the route's time limit a resumed job records; ${READ_VALUE}`,
	},
	{
		path: "test/cli/show.test.ts",
		holders: [
			`test "the detail of a job whose record names a ticket shows each recorded criterion with its ID and kind, and the published copy's commit"`,
		],
		reason: `a Check's time limit the job's detail shows; ${READ_VALUE}`,
	},
	{
		path: "test/cli/spawn.test.ts",
		holders: [
			`test "a spawn takes the worker's provider, model, reasoning level and time limit from the published routes file and writes them into the record"`,
			`test "a worker spawned by its ticket's number records the ticket, its criteria and the commit of the published copy they come from"`,
		],
		reason: `the route's time limit and a Check's time limit a spawn records; ${READ_VALUE}`,
	},
	{
		path: "test/project/routes.test.ts",
		holders: [
			"FULL",
			"RESEARCHERS",
			`test "the cut spec role's route is ignored and named, and that role has no route of its own"`,
		],
		reason: `the routes file's time limits, which its reader gives; ${READ_VALUE}`,
	},
	{
		path: "test/runtime/queue-reading.test.ts",
		holders: [
			'test "T-03: LIMEN_START_GATE set in the environment does not override start-gate.json"',
			'test "a seat with no start-gate.json gets the default gate, and a gate file object reads as it did"',
			`test "start-gate.json sets when a wait gets its diagnosis and when it fails, as durations, beside the gate's values"`,
			`test "BAD_DATA: a failAfter not above diagnoseAfter leaves both at their defaults and names the field, as the gate's other bad values do"`,
		],
		reason: `the seat's gate file, which its reader gives or refuses; ${READ_VALUE}`,
	},
	{
		path: "test/seat/research-account.test.ts",
		holders: ["RESEARCH_ROUTES"],
		reason: `the research routes of the account's check; ${READ_VALUE}`,
	},
	{
		path: "test/spec/acceptance.test.ts",
		holders: [
			'test "a bracket of the other kind or of no kind, and a Judgment with no criterion, are refused as untyped"',
		],
		reason: `a Check's time limit in the acceptance a parser reads; ${READ_VALUE}`,
	},
];

test("the scan of shortened limits counts a knob the clock replaced, each limit's field below its default in code and in a file's text, and a Check's limit below its default, and skips the rest", () => {
	const [knob = ""] = CLOCK_KNOBS;
	const poll = ["LIMEN", "STALL", "TICK", "MS"].join("_");
	const json = (field: string, value: string) => JSON.stringify(JSON.stringify({ [field]: value }));
	const check = (value: string) => JSON.stringify(`- AC-1 Check [${"timeout"}: ${value}]: \`true\``);
	const code = [
		`export const knob = { ${knob}: "1" };`,
		...[...LIMIT_FIELDS.keys()].map((field) => `export const ${field}Short = { ${field}: "1s" };`),
		`export const gate = ${json("failAfter", "3m")};`,
		`export const short = ${check("1m")};`,
		`export const poll = { ${poll}: "50" };`,
		`export const off = ${json("settle", "0s")};`,
		`export const atDefault = { toolStall: "3m", failAfter: "3h" };`,
		`export const longCheck = ${check("30m")};`,
		`export const words = { prepare: "20 minutes" };`,
	].join("\n");
	assert.deepEqual(
		shortenedLimits("test/a.test.ts", code).map(({ line, form, holder }) => `${line}: ${form} (${holder})`),
		[
			`1: names ${knob}, which the tests' clock replaced (knob)`,
			...[...LIMIT_FIELDS.keys()].map((field, index) => `${index + 2}: gives ${field} 1s (${field}Short)`),
			`${LIMIT_FIELDS.size + 2}: gives failAfter 3m in a file's text (gate)`,
			`${LIMIT_FIELDS.size + 3}: gives a Check's time limit 1m (short)`,
		],
	);
});

// T-31 (4), R-266 Change 4: before R-266 about 18 tests waited out a lock's wait, the close of leftover tabs and its
// retry, a steer's wait, a group stop's wait and the hook's Herdr call, each cut short by a knob or a real wait.
test("T-31: no file of test/ gives one of Limen's time limits a value below its default or names a knob the tests' clock replaced, but the listed places", async () => {
	const sources = (await knownSources(["test"])).filter(({ path }) => WAIT_SCANNED.test(path));
	const sites = sources.flatMap(({ path, text }) => shortenedLimits(path, text).map((site) => ({ path, ...site })));
	const listed = SHORTENED_EXCEPTIONS.flatMap(({ path, holders }) => holders.map((holder) => ({ path, holder })));
	const isListed = (path: string, holder: string) => listed.some((one) => one.path === path && one.holder === holder);
	assert.deepEqual(
		{
			sites: sites
				.filter(({ path, holder }) => !isListed(path, holder))
				.map(({ path, line, form, holder }) => `${path}:${line}: ${form} (${holder})`),
			unused: listed
				.filter(({ path, holder }) => !sites.some((site) => site.path === path && site.holder === holder))
				.map(({ path, holder }) => `${path}: ${holder}`),
		},
		{ sites: [], unused: [] },
	);
});
