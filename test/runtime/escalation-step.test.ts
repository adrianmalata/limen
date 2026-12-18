// src/runtime/escalation-step.ts on fixture projects: the seat sweep's application of the owner channel's escalation
// records, `round` and `abandon`, when no job of the project runs, the records that change nothing and why, its wait
// while a job runs, and its run again, after a cut abandon too (A-015 L3, T-05 3a, R-178 Change 7).
import assert from "node:assert/strict";
import { existsSync, readdirSync } from "node:fs";
import { mkdir, mkdtemp, readFile, realpath, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test, { type TestContext } from "node:test";
import { type Question, questionOf, readRecordSync } from "../../src/job/record.ts";
import { roundLimit } from "../../src/job/rounds.ts";
import { runOperation } from "../../src/operation.ts";
import { projectWakes, projectWakesFolder } from "../../src/project/project-wake.ts";
import { copyLayout } from "../../src/project/published-copy.ts";
import { escalationStep } from "../../src/runtime/escalation-step.ts";
import { dropOperation } from "../../src/spec/ticket-moves.ts";
import { checkedJson } from "../checked-json.ts";
import { withEnvironment } from "../environment.ts";
import { snapshot } from "../snapshot.ts";
import { commitWithBoard, git, own, repository, republish, writeRecord } from "../test-project.ts";

/** The ticket F012 of the fixture, active, and its folder. */
const TICKET = "spec/features/active/F012-login/ticket.md";
const TICKET_TEXT = [
	"---",
	"opened: 2026-12-01",
	"---",
	"",
	"# F012 · Login works",
	"",
	"## Outcome",
	"",
	"A user logs in.",
	"",
	"## Acceptance",
	"",
	"- AC-1 Judgment: A user logs in.",
	"",
].join("\n");
const AT = "2026-12-07T10:00:00.000Z";

/** A project with the active ticket F012 committed with its board, its published copy and its `.limen/jobs`. */
type Project = { readonly root: string; readonly copies: string };

async function project(t: TestContext): Promise<Project> {
	const parent = await realpath(await mkdtemp(join(tmpdir(), "limen-escalation-step-")));
	t.after(() => rm(parent, { recursive: true, force: true }));
	const root = join(parent, "repo");
	const copies = join(parent, "copies");
	withEnvironment(t, { LIMEN_COPY_ROOT: copies, LIMEN_HOME: join(parent, "home"), LIMEN_HERDR: "0" });
	await repository(root);
	await writeFile(join(root, ".gitignore"), ".limen/\n");
	await mkdir(join(root, "spec/features/active/F012-login"), { recursive: true });
	await writeFile(join(root, TICKET), TICKET_TEXT);
	await commitWithBoard(root, "the ticket F012");
	await mkdir(join(root, ".limen", "jobs"), { recursive: true });
	await mkdir(copies);
	await republish(root, copies);
	return { root, copies };
}

/** The coordinator's question `id` of `kind` about F012 in the project, as `limen escalate` writes one, with `fields`. */
async function question(p: Project, id: string, fields: Record<string, unknown> = {}): Promise<void> {
	await mkdir(join(p.root, ".limen", "questions"), { recursive: true });
	const asked = {
		id,
		kind: "escalation",
		asked: AT,
		question: "F012 used its 3 review rounds: one more round, or abandon?",
		ticket: "F012",
		problem: "the export fails on DST days",
		tried: "two repairs of the date code",
		why: "the fixture holds no DST day",
		alternatives: "split the ticket",
		...fields,
	};
	await writeFile(join(p.root, ".limen", "questions", `${id}.json`), `${JSON.stringify(asked, null, 2)}\n`);
}

/** The question file `id` of the project, read by the question's validator (T-27 (2)). */
async function questionFile(p: Project, id: string): Promise<Question> {
	const file = join(p.root, ".limen", "questions", `${id}.json`);
	return checkedJson(file, await readFile(file, "utf8"), questionOf);
}

/** The owner channel's escalation record of `id` with `action`, beside the project's copy, as its action writes it. */
async function record(p: Project, id: string, action: "round" | "abandon"): Promise<void> {
	const folder = copyLayout(p.root, p.copies).state.replace(/\.state$/, ".escalation");
	await mkdir(folder, { recursive: true });
	const written = { version: 1, project: "repo", question: id, action, at: AT };
	await writeFile(join(folder, id), `${JSON.stringify(written)}\n`);
}

/** The sweep's output that the step writes into, as lines. */
function output(): {
	readonly lines: string[];
	readonly out: { line: (text: string) => void; diagnostic: () => void };
} {
	const lines: string[] = [];
	return { lines, out: { line: (text) => lines.push(text), diagnostic: () => {} } };
}

/** The project's wakes, each as `<kind> <key>`. */
const wakes = (p: Project) => projectWakes(p.root).wakes.map(({ kind, key }) => `${kind} ${key}`);

// T-05's Check: one more round from the owner channel raises the ticket's round limit by 1, closes the Q-NNN and wakes
// the coordinator.
test("the escalation step applies a round record: the question resolved round, the ticket's limit one more, and one wake escalation", async (t) => {
	const p = await project(t);
	await question(p, "Q-003");
	await record(p, "Q-003", "round");
	const limit = roundLimit(p.root, "F012");
	const { lines, out } = output();
	await escalationStep(p.root, out);
	const resolved = (await questionFile(p, "Q-003")).resolved;
	assert.deepEqual(
		[resolved !== undefined && { ...resolved, at: "" }, [limit, roundLimit(p.root, "F012")], wakes(p), lines],
		[
			{ by: "round", at: "" },
			[3, 4],
			["escalation Q-003"],
			[`the owner gave F012 one more round by Q-003 in ${p.root}: 0 of its 4 review rounds used`],
		],
	);
});

/**
 * A finished worker of F012 whose worktree, in the folder beside the repository where Limen makes worktrees, holds a
 * commit that main does not: its id and that commit.
 */
async function unlandedWorker(p: Project): Promise<{ readonly id: string; readonly commit: string }> {
	const id = "2026-12-06-f012-login-1a2b3c4d";
	const worktree = join(p.root, "..", ".repo-limen-worktrees", id);
	git(p.root, "worktree", "add", "-q", "-b", `limen/${id}`, worktree);
	await writeFile(join(worktree, "login.ts"), "export const login = true;\n");
	git(worktree, "add", "login.ts");
	git(worktree, "commit", "-q", "-m", "login");
	await writeRecord(join(p.root, ".limen", "jobs", id), {
		state: "done",
		role: "worker",
		ticket: TICKET,
		branch: `limen/${id}`,
		worktree,
		startedAt: AT,
	});
	return { id, commit: git(worktree, "rev-parse", "HEAD") };
}

// A-015, T-05 3a: "Splitting the ticket is abandon through the owner channel, then new tickets in the normal way";
// R-178 Decision (2): the owner's abandon abandons the ticket's finished jobs as limen abandon does and drops it.
test("the escalation step applies an abandon record: the ticket's unlanded job abandoned onto limen/abandon/<id>, the ticket dropped naming the question, the question resolved abandon, and one wake", async (t) => {
	const p = await project(t);
	const { id, commit } = await unlandedWorker(p);
	await question(p, "Q-003");
	await record(p, "Q-003", "abandon");
	const { lines, out } = output();
	await escalationStep(p.root, out);
	const month = readdirSync(join(p.root, "spec/features/dropped"));
	const resolved = (await questionFile(p, "Q-003")).resolved;
	assert.deepEqual(
		[
			[
				git(p.root, "merge-base", "--is-ancestor", commit, `limen/abandon/${id}`),
				git(p.root, "show", `limen/abandon/${id}:login.ts`),
			],
			readRecordSync(join(p.root, ".limen", "jobs", id))?.abandoned?.branch,
			existsSync(join(p.root, TICKET)),
			month.map((each) => existsSync(join(p.root, "spec/features/dropped", each, "F012-login", "ticket.md"))),
			git(p.root, "log", "-1", "--format=%s"),
			resolved !== undefined && { ...resolved, at: "" },
			wakes(p),
			lines.at(-1),
		],
		[
			["", "export const login = true;"],
			`limen/abandon/${id}`,
			false,
			[true],
			"Drop F012: the owner abandoned it through the owner channel, escalation Q-003",
			{ by: "abandon", at: "" },
			["escalation Q-003"],
			`the owner abandoned F012 by Q-003 in ${p.root}: 1 job abandoned, the ticket in spec/features/dropped/${month[0]}/F012-login`,
		],
		lines.join("\n"),
	);
});

// R-178 Decisions (4), (8), (11): the owner channel checks only the form of the number, so the step checks the question.
test("the escalation step changes nothing and says why for a record whose question the other action resolved, is no escalation, is missing, or whose ticket left the open lanes", async (t) => {
	const p = await project(t);
	await question(p, "Q-004", { resolved: { by: "abandon", at: AT } });
	await question(p, "Q-005", { kind: "decision" });
	await question(p, "Q-007", { ticket: "F013" });
	for (const id of ["Q-004", "Q-005", "Q-006", "Q-007"]) {
		await record(p, id, "round");
	}
	const before = snapshot(p.root);
	const { lines, out } = output();
	await escalationStep(p.root, out);
	const why = (id: string, what: string) => `the owner's round of ${id} in ${p.root} changes nothing: ${what}`;
	assert.deepEqual(
		[lines, snapshot(p.root)],
		[
			[
				why("Q-004", `the owner's abandon resolved Q-004 at ${AT}`),
				why("Q-005", "Q-005 is a decision, not an escalation"),
				why("Q-006", "no question Q-006 is there"),
				why("Q-007", "its ticket F013 is no longer in planned/ or active/"),
			],
			before,
		],
	);
});

// §7 D3: the owner's decision is applied only when no job of the project runs.
test("the escalation step waits while a job of the project runs, with a line in the sweep's output, and changes nothing", async (t) => {
	const p = await project(t);
	await question(p, "Q-003");
	await record(p, "Q-003", "abandon");
	const id = "2026-12-07-running-0001";
	await writeRecord(join(p.root, ".limen", "jobs", id), { state: "running", identity: await own(), startedAt: AT });
	const before = snapshot(p.root);
	const { lines, out } = output();
	await escalationStep(p.root, out);
	assert.deepEqual(
		[lines, snapshot(p.root)],
		[[`kept the owner's abandon of Q-003 in ${p.root} for the next sweep: job ${id} runs`], before],
	);
});

// T-28 (3): run again, the step changes nothing and says nothing for a record its own action resolved.
test("the escalation step run again after a round changes nothing and prints nothing", async (t) => {
	const p = await project(t);
	await question(p, "Q-003");
	await record(p, "Q-003", "round");
	await escalationStep(p.root, output().out);
	const before = snapshot(p.root);
	const { lines, out } = output();
	await escalationStep(p.root, out);
	assert.deepEqual([lines, snapshot(p.root)], [[], before]);
});

// T-28 (3): an abandon moves data, so run again it abandons, drops and resolves nothing more, and says nothing.
test("the escalation step run again after an abandon changes nothing and prints nothing", async (t) => {
	const p = await project(t);
	await unlandedWorker(p);
	await question(p, "Q-003");
	await record(p, "Q-003", "abandon");
	await escalationStep(p.root, output().out);
	const before = snapshot(p.root);
	const { lines, out } = output();
	await escalationStep(p.root, out);
	assert.deepEqual([lines, snapshot(p.root)], [[], before]);
});

/** F012 dropped as the escalation step's abandon drops it, with the reason that names the question `id`. */
async function dropped(p: Project, id: string): Promise<void> {
	const why = `the owner abandoned it through the owner channel, escalation ${id}`;
	await runOperation(dropOperation({ root: () => p.root, code: "F012", again: "limen seat sweep" }, why));
}

// T-38 (3), R-178 review round 1 (1): a run cut after the abandon's drop and before the question's resolution finishes
// when it runs again, without a second drop, since the ticket already has the end the owner asked for.
test("the escalation step finishes an abandon record whose ticket is already in dropped/: the question resolved abandon, one wake, no second drop commit, and run again changes nothing", async (t) => {
	const p = await project(t);
	await question(p, "Q-003");
	await dropped(p, "Q-003");
	await record(p, "Q-003", "abandon");
	const head = git(p.root, "rev-parse", "HEAD");
	const [month] = readdirSync(join(p.root, "spec/features/dropped"));
	const { lines, out } = output();
	await escalationStep(p.root, out);
	const resolved = (await questionFile(p, "Q-003")).resolved;
	const before = snapshot(p.root);
	const again = output();
	await escalationStep(p.root, again.out);
	assert.deepEqual(
		[resolved !== undefined && { ...resolved, at: "" }, wakes(p), git(p.root, "rev-parse", "HEAD"), lines],
		[
			{ by: "abandon", at: "" },
			["escalation Q-003"],
			head,
			[
				`the owner abandoned F012 by Q-003 in ${p.root}: 0 jobs abandoned, the ticket already in spec/features/dropped/${month}/F012-login`,
			],
		],
	);
	assert.deepEqual([again.lines, snapshot(p.root)], [[], before]);
});

// R-178 review round 1 (1), Decision (4): only an abandon finishes on a dropped ticket, and a done ticket has no end
// the owner could ask for, so both records change nothing and the step says why.
test("the escalation step changes nothing and says why for a round record whose ticket is in dropped/ and an abandon record whose ticket is in done/", async (t) => {
	const p = await project(t);
	await question(p, "Q-003");
	await dropped(p, "Q-003");
	await mkdir(join(p.root, "spec/features/done/2026-12/F014-export"), { recursive: true });
	await writeFile(join(p.root, "spec/features/done/2026-12/F014-export/ticket.md"), "# F014 · Export works\n");
	await commitWithBoard(p.root, "the ticket F014, done");
	await question(p, "Q-004", { ticket: "F014" });
	await record(p, "Q-003", "round");
	await record(p, "Q-004", "abandon");
	const before = snapshot(p.root);
	const { lines, out } = output();
	await escalationStep(p.root, out);
	const why = (id: string, action: string, what: string) =>
		`the owner's ${action} of ${id} in ${p.root} changes nothing: ${what}`;
	assert.deepEqual(
		[lines, snapshot(p.root)],
		[
			[
				why("Q-003", "round", "its ticket F012 is no longer in planned/ or active/"),
				why("Q-004", "abandon", "its ticket F014 is no longer in planned/, active/ or dropped/"),
			],
			before,
		],
	);
});

// T-38 (3): a run cut after the question's resolution and before its wake leaves the wake when it runs again.
test("the escalation step leaves the wake of a record its own action resolved when no wake is there", async (t) => {
	const p = await project(t);
	await question(p, "Q-003", { resolved: { by: "round", at: AT } });
	await record(p, "Q-003", "round");
	const { lines, out } = output();
	await escalationStep(p.root, out);
	assert.deepEqual(
		[lines, wakes(p), existsSync(join(projectWakesFolder(p.root), "escalation-Q-003", "wake"))],
		[[], ["escalation Q-003"], true],
	);
});
