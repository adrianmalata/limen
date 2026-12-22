// `limen start`: the coordinator's start tool that it runs with root's Node, for which a stand-in answers here: the
// tool's words and end, the process it runs in, and the refusal without root's Node.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { once } from "node:events";
import { readFile, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { after, before, test } from "node:test";
import { readOutcome } from "../final-line.ts";
import { snapshot } from "../snapshot.ts";
import { LIMEN, limen, start, type TestProject, testProject } from "../test-project.ts";

/** The start tool of the package whose `bin/limen` the tests run. */
const TOOL = join(dirname(dirname(LIMEN)), "seat", "coordinator.ts");

let p: TestProject;
before(async () => {
	p = await testProject();
});
after(() => p.cleanup());

/** The environment of a run in which the file `file` stands for root's Node, as the test knob LIMEN_ROOT_NODE names it. */
const rootNode = (file: string) => ({ LIMEN_ROOT_NODE: file });

/** Writes the program `lines`, run by `interpreter`, as the stand-in `name` for root's Node; returns its path. */
async function standIn(name: string, interpreter: string, lines: readonly string[]): Promise<string> {
	const file = join(p.parent, name);
	await writeFile(file, [`#!${interpreter}`, ...lines, ""].join("\n"), { mode: 0o755 });
	return file;
}

/** What the stand-in tool prints on stdout and on stderr, and the code it exits with. */
type Ending = { readonly stdout: string; readonly stderr: string; readonly status: number };

/** A stand-in for root's Node that writes its working folder and its words to `<name>.words` and ends with `ending`. */
function recorder(name: string, { stdout, stderr, status }: Ending): Promise<string> {
	return standIn(name, "/bin/sh", [
		`printf '%s\\n' "$PWD" "$@" > '${join(p.parent, `${name}.words`)}'`,
		`printf '%s' '${stdout}'`,
		`printf '%s' '${stderr}' >&2`,
		`exit ${status}`,
	]);
}

test("limen start: runs this package's start tool with root's Node on the folder as given, and ends with the tool's exit code and what the tool printed, once", async () => {
	const endings: readonly Ending[] = [
		{ stdout: '{"class":"ok","code":null,"next":null}\n', stderr: "the tab keeps its name\n", status: 0 },
		{
			stdout: "",
			stderr: 'the coordinator runs\n{"class":"refused","code":"COORDINATOR_LIVE","next":null}\n',
			status: 1,
		},
		{ stdout: "", stderr: 'a signal ended Pi\n{"class":"environment","code":"PI_SIGNALLED","next":null}\n', status: 4 },
	];
	for (const ending of endings) {
		const name = `ends-${ending.status}`;
		const node = await recorder(name, ending);
		const run = limen(p, ["start", "../repo"], { env: rootNode(node) });
		assert.deepEqual(run, ending);
		const words = await readFile(join(p.parent, `${name}.words`), "utf8");
		assert.deepEqual(words.split("\n"), [p.root, TOOL, "start", "../repo", ""]);
	}
});

// D-300 (2): both forms run the one tool, so a refusal of its own checks reads the same whichever form the owner types.
test("limen start of a folder that does not exist ends as the start tool run by its path does, with the one final line of BAD_PROJECT_ROOT", async () => {
	const words = ["start", join(p.parent, "gone")];
	const env = { ...p.env, ...rootNode(process.execPath) };
	const short = limen(p, words, { env });
	const { status, stdout, stderr } = spawnSync(process.execPath, [TOOL, ...words], {
		cwd: p.root,
		env,
		encoding: "utf8",
	});
	assert.deepEqual(short, { status, stdout, stderr });
	assert.deepEqual([short.status, readOutcome(short).code], [2, "BAD_PROJECT_ROOT"], short.stderr);
	assert.equal(short.stderr.split("\n").filter((line) => line.startsWith("{")).length, 1, short.stderr);
});

// A process of `limen start` above the tool's would take a signal in its place and could leave the registered
// coordinator running without it (Change 3), so the tool runs in the very process the owner's shell started.
test("limen start becomes the start tool's process, so a signal to it reaches the tool and no process of its own stays above", async () => {
	const node = await standIn("waits", process.execPath, [
		'process.on("SIGHUP", () => process.stdout.write("SIGHUP\\n", () => process.exit(3)));',
		"setInterval(() => {}, 1_000_000);",
		'process.stdout.write(process.pid + "\\n");',
	]);
	const { child, done } = start(p, ["start", p.root], { env: rootNode(node) });
	assert.ok(child.stdout, "limen start has a stdout");
	await Promise.race([once(child.stdout, "data"), done]);
	child.kill("SIGHUP");
	const run = await done;
	assert.deepEqual([run.stdout, run.status], [`${child.pid}\nSIGHUP\n`, 3], run.stderr);
});

test("ENGINE_MISSING: limen start without root's Node exits 4 naming it, and changes nothing", () => {
	const gone = join(p.parent, "no-node");
	const earlier = snapshot(p.root);
	const run = limen(p, ["start", p.root], { env: rootNode(gone) });
	assert.deepEqual(
		[run.status, readOutcome(run), run.stdout, snapshot(p.root)],
		[4, { class: "environment", code: "ENGINE_MISSING", next: null }, "", earlier],
		run.stderr,
	);
	assert.ok(run.stderr.startsWith(`root's Node ${gone} `), run.stderr);
});

// T-02: Node warns that process.execve is experimental once a call that failed returns, after the final line was printed.
test("STEP_FAILED: a limen start whose root's Node cannot run as a program exits 4 with the final line last, and changes nothing", async () => {
	const failing = join(p.parent, "failing-exec.mjs");
	await writeFile(
		failing,
		[
			"process.execve = (file) => {",
			'\tprocess.emitWarning("process.execve is an experimental feature", "ExperimentalWarning");',
			'\tthrow new Error("ENOEXEC, Exec format error \'" + file + "\'");',
			"};",
			"",
		].join("\n"),
	);
	const earlier = snapshot(p.root);
	const run = limen(p, ["start", p.root], {
		env: { ...rootNode("/bin/sh"), NODE_NO_WARNINGS: "", NODE_OPTIONS: `--import=${failing}` },
	});
	assert.deepEqual(
		[run.status, readOutcome(run), run.stderr.split("\n")[0], snapshot(p.root)],
		[4, { class: "environment", code: "STEP_FAILED", next: null }, "ENOEXEC, Exec format error '/bin/sh'", earlier],
		run.stderr,
	);
});
