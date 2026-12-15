// S8 · Groups: one coordinator, one cabinet, fixed slots. One plant whose registered coordinator, this process, is
// its groups' coordinator, and a session of it that runs the real hook/wake.ts, which hears each group once, by its
// project wake (R-206); real bin/limen. A team's job with a worker allowance gets its workers' ends without a wait, its
// run held open at its end by the real hook/group-peer.ts on the fake engine (R-207), and a member's session that
// compacts gets its fixed text again from the real hook/fixed-text.ts (R-220).
import assert from "node:assert/strict";
import { type ChildProcess, execFileSync, spawn } from "node:child_process";
import { once } from "node:events";
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { mkdir, rm, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { after, before, test } from "node:test";
import { setTimeout as delay } from "node:timers/promises";
import { fileURLToPath } from "node:url";
import { readRun } from "../src/job/group-cabinet.ts";
import { acceptBatch, observeBatch } from "../src/job/group-events.ts";
import { synthesisRule } from "../src/runtime/context-message.ts";
import { outputText, readOutcome } from "./final-line.ts";
import {
	engineEvents,
	engineViews,
	FINAL,
	git,
	jobDir,
	jobFile,
	jobRecord,
	limen,
	type Plant,
	plant,
	publishTeams,
	registerThisProcess,
	release,
	scopeCalls,
	start,
	startedJob,
	TICKET,
	until,
	viewedAlone,
	waitJob,
} from "./plant.ts";
import { snapshot } from "./snapshot.ts";

const WAKE_HOOK = fileURLToPath(new URL("../hook/wake.ts", import.meta.url));
const FEATURE = dirname(TICKET);
/** The Pi session of the registered coordinator; no command of the coordinator needs it (R-206 Change 3). */
const SESSION = "s8-coordinator";
const COORDINATOR = {};
/** The flag of a team's launch; it runs on its team's route, which its run holds, never one a flag gives (R-152). */
const ROUTE = ["--detached"];
/** A team's route, which the team list of the published routes file gives each team of a group (R-208). */
const TEAM = { provider: "fake", model: "fake-1", thinking: "high" } as const;
const SETTINGS = ["--workers", "1", "--timeout", "30m", "--detached"];
const ROUNDS = join(dirname(FEATURE), "F002-rounds");
let p: Plant;
let coordinator: string;
let session: ChildProcess;
let group = "";
const roster = { team1: "", team2: "", worker1: "", worker2: "" };
/** Ends the setup's wait with the file's tests: a hook's context is its parent's, whose signal never aborts. */
const setup = new AbortController();

before(async () => {
	p = await plant({ modules: ["group"] });
	await registerThisProcess(p.root);
	for (const name of ["brief", "teams/team-1", "teams/team-2"]) {
		await mkdir(dirname(join(p.root, FEATURE, "group", `${name}.md`)), { recursive: true });
		await writeFile(join(p.root, FEATURE, "group", `${name}.md`), `# ${name}\n`);
	}
	await writeFile(join(p.root, FEATURE, "group/teams/team-1.md"), `say ${FINAL.line}\n`); // team 1's draft result
	await mkdir(join(p.root, ROUNDS));
	// A team's job records its ticket's criteria from the published copy, so the ticket is typed and published (R-063),
	// with the front matter `ticket new` writes, which the ticket check a spawn runs requires (R-065).
	await writeFile(
		join(p.root, ROUNDS, "ticket.md"),
		"---\nopened: 2026-12-04\n---\n\n# F002 · rounds\n\n## Acceptance\n\n- AC-1 Judgment: It holds.\n",
	);
	git(p.root, "add", "-A");
	git(p.root, "commit", "-q", "-m", "group packet");
	// The first group's two teams, both on `TEAM`, from the published routes file's team list (R-208).
	await publishTeams(p, [TEAM, TEAM]);
	// The coordinator: a session of the registered coordinator with the wake hook, held open on a FIFO until the story
	// ends.
	coordinator = join(p.parent, "coordinator");
	await mkdir(coordinator);
	await writeFile(join(coordinator, "task.md"), "block\n");
	const args = [
		"--extension",
		WAKE_HOOK,
		"--session-dir",
		join(coordinator, "session"),
		`@${join(coordinator, "task.md")}`,
	];
	session = spawn(p.pi, args, { cwd: p.root, env: { ...p.env, PI_SESSION_ID: SESSION }, stdio: "ignore" });
	await until(coordinator, () => existsSync(join(coordinator, "fake-blocked-1")), setup.signal);
});
after(() => {
	setup.abort();
	return p.cleanup();
});

const run = (args: readonly string[], env: Record<string, string> = {}) => start(p, args, { env }).done;
/** The ids of the groups recorded for `feature`: the final line carries no group id (D-022), the records do. */
const groupsOn = (feature: string) =>
	readdirSync(join(p.root, ".limen/groups")).filter(
		(id) => JSON.parse(readFileSync(join(p.root, ".limen/groups", id, "run.json"), "utf8")).feature === feature,
	);
const cabinet = () => join(p.root, ".limen/groups", group);
const members = (): Array<{ id: string; team: string; role: string }> =>
	JSON.parse(readFileSync(join(cabinet(), "run.json"), "utf8")).members;
const roles = () => members().map((member) => `${member.team} ${member.role}`);
const as = (id: string, team: string) => ({
	LIMEN_JOB: "1",
	LIMEN_JOB_ID: id,
	LIMEN_CONTEXT_ROOT: p.root,
	LIMEN_GROUP_ID: group,
	LIMEN_TEAM_ID: team,
});
/** Each message of the coordinator's session with a group's delivery, which a coordinator never gets (A-080, R-206). */
const delivered = () => engineEvents(coordinator).filter((entry) => entry.text?.startsWith("[limen-group-delivery:"));
/** Each message of the coordinator's session that names the group `id` first: its wake (R-206 Change 1). */
const groupWakes = (id: string) => engineEvents(coordinator).filter((entry) => entry.text?.startsWith(`Group ${id} `));
/**
 * Resolves once the coordinator's session confirmed the wake of the group `id`: no session injects a wake again after
 * it moved its claim to `notify/delivered/<session>`, so every wake the group causes is recorded then
 * (test/s3-finish-wake.test.ts).
 */
const groupWakeDelivered = (id: string, signal: AbortSignal) =>
	until(
		join(p.root, ".limen"),
		() => existsSync(join(p.root, ".limen", "project-wakes", `group-${id}`, "notify", "delivered", SESSION)),
		signal,
	);
/** The path of the final result of the group `id`, whose final round is its round `rounds`, written by team-1's job. */
const finalResult = (id: string, rounds: number) =>
	join(p.root, ".limen/groups", id, "rounds", `${rounds}-final`, "team-1.md");

// A-080, R-206: the coordinator hears a group once, by the project's wake, after the group's own final round, which a
// start whose --rounds lacks it gets last (Change 6).
test("two concurrent activations by the coordinator start one roster in one cabinet, with a final round, and the coordinator hears the group once, by its wake", async (t) => {
	const started = await Promise.all([
		run(["group", "start", FEATURE, ...SETTINGS], COORDINATOR),
		run(["group", "start", FEATURE, ...SETTINGS], COORDINATOR),
	]);
	// T-38 (2): a start that found no run, while the other wrote one first, writes nothing and exits 3; a start that
	// found the run goes on with it. Either way one start succeeded, and the groups folder holds one group.
	const outcomes = started.map((result) => (result.status === 0 ? "ok" : readOutcome(result).code));
	assert.ok(
		outcomes.includes("ok") && outcomes.every((code) => code === "ok" || code === "STATE_CHANGED"),
		outcomes.join(", "),
	);
	const groups = readdirSync(join(p.root, ".limen/groups"));
	assert.deepEqual(groupsOn(FEATURE), groups);
	assert.equal(groups.length, 1, groups.join(", "));
	group = groups[0] ?? "";
	[roster.team1 = "", roster.team2 = ""] = members().map((member) => member.id);
	for (const id of [roster.team1, roster.team2]) {
		assert.equal(waitJob(p, id), "done");
	}
	await groupWakeDelivered(group, t.signal);
	const final = members()[2]?.id ?? "";
	assert.equal(waitJob(p, final), "done");
	// The draft's team-1 result, which the final round's team-1 read, and the final result, the fake's reply to that
	// round, which holds no divergence line, so the wake names it no synthesis (A-113).
	assert.equal(readFileSync(join(cabinet(), "rounds/1-draft/team-1.md"), "utf8"), `${FINAL.text}\n`);
	assert.deepEqual(
		[
			JSON.parse(readFileSync(join(cabinet(), "run.json"), "utf8")).rounds,
			roles(),
			groupWakes(group).map((entry) => entry.text),
			delivered(),
		],
		[
			["draft", "final"],
			["team-1 team", "team-2 team", "team-1 team"],
			[
				[
					`Group ${group} finished: its final result ${finalResult(group, 2)} is no synthesis, since it holds no divergence line.`,
					`Run limen group land ${group} to make a job at its final result's tip, which review and limen land take as any job.`,
				].join("\n"),
			],
			[],
		],
	);
});

test("launches queued behind a slow sibling wait past the old 10-second lock deadline, and one slot makes one member", async (t) => {
	// A Git hook holds the first worker's checkout, and with it the group launch lock, until one FIFO write.
	const hooks = join(p.parent, "hooks"),
		gate = join(p.parent, "checkout-gate"),
		entered = join(p.parent, "checkout-entered");
	await mkdir(hooks);
	execFileSync("mkfifo", [gate]);
	// mkdir marks the first checkout atomically; dash exits on a failed `: >` under set -C instead of running `|| exit 0`.
	await writeFile(
		join(hooks, "post-checkout"),
		`#!/bin/sh\nmkdir '${entered}' 2>/dev/null || exit 0\ncat '${gate}' > /dev/null\n`,
		{ mode: 0o755 },
	);
	git(p.root, "config", "core.hooksPath", hooks);
	// A group's member gives its worker task words (R-181 Decision (4)).
	const slow = run(["spawn", "worker", ...ROUTE, "block"], as(roster.team1, "team-1"));
	await until(p.parent, () => existsSync(entered), t.signal);
	// Team 2 has one worker slot and asks for it twice at once.
	const racing = [0, 1].map(() => run(["spawn", "worker", ...ROUTE, "say team two"], as(roster.team2, "team-2")));
	// The one real hold: past the 10 seconds after which a queued launch used to fail.
	// regression: b62b837
	await delay(12_000);
	await writeFile(gate, "go\n");
	const first = await slow;
	const raced = await Promise.all(racing);
	assert.equal(first.status, 0, first.stderr);
	// Both found the slot free in their validate; the one that reached its apply second found it taken (T-38 (2)).
	const outcomes = raced.map((r) => (r.status === 0 ? "ok" : readOutcome(r).code)).sort();
	assert.deepEqual(outcomes, ["STATE_CHANGED", "ok"], raced.map((r) => r.stdout + r.stderr).join("\n"));
	const [winner] = raced.filter((result) => result.status === 0);
	assert.ok(winner);
	roster.worker1 = startedJob(first);
	roster.worker2 = startedJob(winner);
	// No half-claimed slot: the roster and the job records are the same five jobs, the final round's among them.
	assert.deepEqual(roles(), ["team-1 team", "team-2 team", "team-1 team", "team-1 worker", "team-2 worker"]);
	assert.deepEqual(new Set(readdirSync(join(p.root, ".limen/jobs"))), new Set(members().map((member) => member.id)));
	assert.equal(waitJob(p, roster.worker2), "done");
	// A worker's own launch refusal (GROUP_WORKER_SPAWN) is tested on a written run in test/cli/spawn.test.ts: here
	// worker1's wrapper still writes in .limen/, so a snapshot would race it.
});

test("a member's finish completes while another process holds the cabinet; its lifecycle event follows once the lock frees", async (t) => {
	// A live owner (this test process) holds the cabinet lock; a live owner is never evicted.
	const lock = join(cabinet(), ".lock");
	await until(
		cabinet(),
		() => {
			try {
				mkdirSync(lock);
			} catch {
				return false;
			}
			writeFileSync(join(lock, "owner"), `${process.pid}\n`);
			return true;
		},
		t.signal,
	);
	await release(jobDir(p, roster.worker1), t.signal);
	// `waitJob` returns once the wrapper the record names has exited, after its lifecycle step: the step skipped the held
	// cabinet.
	assert.equal(waitJob(p, roster.worker1), "done");
	await rm(lock, { recursive: true });
	// `group status` shares lifecycle events only when it gets the cabinet, and live member hooks take it for a moment,
	// so read until the event is there; one more read must still show exactly one. Each event is one JSON file in the
	// cabinet.
	const doneEvents = () => {
		const status = limen(p, ["group", "status", group], { env: COORDINATOR });
		assert.equal(status.status, 0, status.stderr);
		const dir = join(cabinet(), "events");
		const names = existsSync(dir) ? readdirSync(dir).filter((name) => name.endsWith(".json")) : [];
		const events: Array<{ author: string; text: string }> = names.map((name) =>
			JSON.parse(readFileSync(join(dir, name), "utf8")),
		);
		return events.filter((event) => event.author === roster.worker1 && event.text.endsWith(": state done")).length;
	};
	let seen = 0;
	while (seen === 0) {
		seen = doneEvents();
	}
	assert.deepEqual([seen, doneEvents()], [1, 1]);
});

/**
 * The texts of every batch of the group's events that the member `id` has now, each marked processed as its next
 * answer marks it (hook/group-peer.ts), in order: what its session reads, in its tool results or at the end of its run.
 */
async function batchesOf(id: string): Promise<string> {
	const run = await readRun(p.root, group);
	const member = run.members.find((entry) => entry.id === id);
	assert.ok(member, `${id} is a member of group ${group}`);
	const identity = { run, member, recipient: id };
	let read = "";
	for (let batch = await acceptBatch(identity); batch; batch = await acceptBatch(identity)) {
		await observeBatch(identity, batch.token, true);
		read += batch.text;
	}
	return read;
}

// A-080, R-206 Change 4: the coordinator gets no turn per finding: a share queues no receipt for the coordinator, whose
// session loads no group hook, and the group's result lists the findings instead (src/job/group-rounds.ts).
test("each recipient reads a finding once, and a share queues no receipt for the coordinator", async () => {
	const author = as(roster.team2, "team-2");
	assert.equal(limen(p, ["group", "share", "s8 first finding"], { env: author }).status, 0);
	assert.match(await batchesOf(roster.team1), /s8 first finding/);
	// A later finding orders the counts: a repeat of the first would have arrived before it.
	assert.equal(limen(p, ["group", "share", "s8 later finding"], { env: author }).status, 0);
	const later = await batchesOf(roster.team1);
	assert.match(later, /s8 later finding/);
	assert.doesNotMatch(later, /s8 first finding/);
	assert.deepEqual(
		readdirSync(join(cabinet(), "receipts")).filter((recipient) => recipient.startsWith("coordinator")),
		[],
	);
});

// T-10: the share's bound of the registry; a longer finding is linked as an artifact instead.
test("group share refuses a finding of more than 4000 characters, names the bound, and writes no event", () => {
	const events = () => readdirSync(join(cabinet(), "events")).length;
	const written = events();
	const run = limen(p, ["group", "share", "x".repeat(4001)], { env: as(roster.team2, "team-2") });
	assert.deepEqual(
		[run.status === 0, outputText(run).includes("group share requires 1–4000 characters"), events()],
		[false, true, written],
		run.stderr,
	);
});

// R-136 (T-18): "publish" names only the owner channel's publication of main, so a member whose prompt still says
// group publish gets the new form with its own words in next, which the reader of the final line parses as main would.
// A project of its own, where no job runs, so its snapshot holds still.
test("REMOVED: group publish exits 2, says it was renamed, writes nothing and names group share with the same words in next", async (t) => {
	const quiet = await plant({ modules: ["group"] });
	t.after(() => quiet.cleanup());
	const before = snapshot(quiet.root);
	const run = limen(quiet, ["group", "publish", "--team", "team-1", "s8 renamed finding"]);
	assert.deepEqual(
		[run.status, readOutcome(run), outputText(run).split("\n")[0], snapshot(quiet.root)],
		[
			2,
			{ class: "usage", code: "REMOVED", next: "limen group share 's8 renamed finding' --team team-1" },
			"limen group publish was renamed to limen group share (R-136)",
			before,
		],
	);
});

// A-080, T-35 (1), R-206: over a whole run of three rounds the coordinator gets no message but the group's one wake.
test("a second group runs two routes through draft, critique and final, and the coordinator hears it once, by its wake, and no other message of it", async (t) => {
	await publishTeams(p, [TEAM, { provider: "fake", model: "fake-2", thinking: "low" }]);
	const started = await run(["group", "start", ROUNDS, "--rounds", "draft,critique,final"], COORDINATOR);
	assert.equal(started.status, 0, started.stderr);
	const [second = ""] = groupsOn(ROUNDS);
	await groupWakeDelivered(second, t.signal);
	const result = readFileSync(join(p.root, ".limen/groups", second, "result.md"), "utf8");
	assert.deepEqual(
		[groupWakes(second).length, delivered(), result.includes(finalResult(second, 3))],
		[1, [], true],
		result,
	);
	const runFile = readFileSync(join(p.root, ".limen/groups", second, "run.json"), "utf8");
	const jobs: Array<{ id: string; team: string; round: number; parent?: string }> = JSON.parse(runFile).members;
	// Every team continues in its own session into the critique; the final round is the first team's alone.
	const chain = jobs.map((job) => `${job.team} ${job.round} ${jobs.findIndex((other) => other.id === job.parent)}`);
	assert.deepEqual(chain, ["team-1 0 -1", "team-2 0 -1", "team-1 1 0", "team-2 1 1", "team-1 2 2"]);
	const argv: string[] = JSON.parse(jobFile(p, jobs[3]?.id ?? "", "fake-argv.json"));
	assert.deepEqual([argv[argv.indexOf("--model") + 1], argv[argv.indexOf("--thinking") + 1]], ["fake-2", "low"]);
	const finalTask = readFileSync(join(jobDir(p, jobs[4]?.id ?? ""), "task.md"), "utf8");
	assert.match(finalTask, /rounds\/1-draft\/team-2\.md[\s\S]*rounds\/2-critique\/team-2\.md/);
	// A-029: a team's job's end starts the next round in a systemd user scope of its own, so the end of the
	// member's scope, which follows, does not end it, and the rounds above ran.
	const advances = scopeCalls(p, "systemd-run").filter((words) => words.endsWith(` group advance ${second}`));
	const ownScope = /^--user --scope --quiet --collect --unit=limen-run-[0-9a-f]{8}\.scope -- /;
	assert.ok(advances.length > 0 && advances.every((words) => ownScope.test(words)), advances.join("\n"));
});

/** The task of the team job of the second group's round `round`, counted from 0, which team-1 works in every round. */
function secondGroupTask(round: number): string {
	const [second = ""] = groupsOn(ROUNDS);
	const run: { members: Array<{ id: string; team: string; round?: number }> } = JSON.parse(
		readFileSync(join(p.root, ".limen/groups", second, "run.json"), "utf8"),
	);
	const job = run.members.find((member) => member.team === "team-1" && member.round === round);
	return readFileSync(join(jobDir(p, job?.id ?? ""), "task.md"), "utf8").trimEnd();
}

// D-262 (7), Q-173 settlement 6: a round that is not the final one ends with the line that says what Limen does with
// the team's final message.
test("a team's continuation into the critique round ends with the line of its round 2 result", () => {
	assert.equal(
		secondGroupTask(1).split("\n").at(-1),
		"Your final message is your round 2 result; Limen saves it for the next round.",
	);
});

// D-262 (3) and (7), T-35: the synthesis rule follows the final round's instruction in its continuation and only there,
// and says what the final message is, so the final round has no round line.
test("the final round's continuation holds its instruction, the synthesis rule, then the team results, and no round line", () => {
	const task = secondGroupTask(2);
	const [instruction = "", rule, results = ""] = task.split("\n\n");
	assert.deepEqual(
		[
			instruction.startsWith("Round 3 of 3: final. "),
			rule,
			results.split("\n")[0],
			task.includes("Your final message is your round"),
		],
		[true, synthesisRule(), "Team results (read them; check claims against the code):", false],
		task,
	);
});

test("close refuses a member with uncommitted work until it is clean", async (t) => {
	assert.equal(limen(p, ["group", "stop", group], { env: COORDINATOR }).status, 0);
	const dirty = join(jobRecord(p, roster.team2)?.worktree ?? "", "recovery.txt");
	await writeFile(dirty, "keep me\n");
	assert.equal(limen(p, ["group", "close", group], { env: COORDINATOR }).status, 1);
	assert.equal(JSON.parse(readFileSync(join(cabinet(), "run.json"), "utf8")).closed, false);
	await rm(dirty);
	await rm(join(jobRecord(p, roster.worker2)?.worktree ?? "", ".git")); // a folder a prune race left: no Git work in it
	limen(p, ["group", "close", group], { env: COORDINATOR });
	assert.equal(JSON.parse(readFileSync(join(cabinet(), "run.json"), "utf8")).closed, true);
	// The story ends here: the coordinator's last turn ends its session, which the gate held open since the start.
	await release(coordinator, t.signal);
	await once(session, "exit");
});

// T-35 (4), R-206 (4(b)12): open divergences reach the owner only through limen ask, so the start, rounds, shares, wakes,
// stop and close of two whole groups write no question of the owner's.
test("no step of the two groups wrote the owner's questions", () => {
	assert.equal(existsSync(join(p.root, ".limen", "questions")), false);
});

/** The feature of the third group, whose one team's job spawns two workers and runs no wait (R-207). */
const HOLD = join(dirname(FEATURE), "F003-hold");

// D-042, D-254 (1), R-207 Change 6: a team's job with a worker allowance, whose task names no wait, gets each worker's
// end, the second worker's after the job's run reached its end, where only the hold of hook/group-peer.ts keeps it open
// and gives it the batch as a message; every batch is answered once. The workers' tasks hold the team's approach note
// as well, so their spawns in it refuse (GROUP_WORKER_SPAWN) and the second worker blocks until the test releases it.
test("a team's job with a worker allowance gets each worker's end once, the last after its run would have ended, and runs no wait", async (t) => {
	await mkdir(join(p.root, HOLD, "group/teams"), { recursive: true });
	await writeFile(
		join(p.root, HOLD, "ticket.md"),
		"---\nopened: 2026-12-11\n---\n\n# F003 · hold\n\n## Acceptance\n\n- AC-1 Judgment: It holds.\n",
	);
	const spawnWorker = (task: string) => `limen ${JSON.stringify(["spawn", "worker", ...ROUTE, task])}`;
	const script = [spawnWorker("say first worker done"), spawnWorker("block"), "say team one holds", ""].join("\n");
	await writeFile(join(p.root, HOLD, "group/teams/team-1.md"), script);
	git(p.root, "add", "-A");
	git(p.root, "commit", "-q", "-m", "hold packet");
	await publishTeams(p, [TEAM]);
	const settings = ["--workers", "2", "--rounds", "draft,final", "--timeout", "30m", ...ROUTE];
	const started = await run(["group", "start", HOLD, ...settings], COORDINATOR);
	assert.equal(started.status, 0, started.stderr);
	const [held = ""] = groupsOn(HOLD);
	const rosterOf = (): Array<{ id: string }> =>
		JSON.parse(readFileSync(join(p.root, ".limen/groups", held, "run.json"), "utf8")).members;
	await until(join(p.root, ".limen/groups", held), () => rosterOf().length === 3, t.signal);
	const [team = "", first = "", second = ""] = rosterOf().map((member) => member.id);
	assert.doesNotMatch(readFileSync(join(jobDir(p, team), "task.md"), "utf8"), /group wait/);
	// The team job's run reached its end while the second worker blocks: from here on only the hold keeps it open.
	const settles = () => engineEvents(jobDir(p, team)).filter((entry) => entry.event === "agent_before_settle").length;
	await until(jobDir(p, team), () => settles() > 0, t.signal);
	await release(jobDir(p, second), t.signal);
	assert.deepEqual([waitJob(p, team), waitJob(p, first), waitJob(p, second)], ["done", "done", "done"]);
	// The draft's end starts team-1's final round (D-262 (7)), whose job's own lifecycle reaches the draft's job as
	// events it never reads, since it ended: the test waits for that job to end, and reads the draft job's receipts
	// without them.
	// Its member is claimed in the run before its job's folder is made, which the wait for its end watches.
	const finalJob = () => rosterOf()[3]?.id ?? "";
	await until(join(p.root, ".limen"), () => finalJob() !== "" && existsSync(jobDir(p, finalJob())), t.signal);
	const final = finalJob();
	assert.equal(waitJob(p, final), "done");
	// A call that rebuilds the bridge's session holds the earlier records again, so a delivery counts by its token.
	const records = engineViews(jobDir(p, team)).flatMap((view) => view.messages);
	/** The tokens of the deliveries of the end of the worker `id` that the model saw, and the roles of their records. */
	const ends = (id: string) => {
		const seen = records.flatMap((record) =>
			record.text.flatMap((text) => {
				const token = /^\[limen-group-delivery:([a-f0-9-]+)\]$/m.exec(text)?.[1];
				return token && text.includes(`worker ${id}: state done`) ? [{ role: record.role, token }] : [];
			}),
		);
		return { tokens: new Set(seen.map(({ token }) => token)).size, roles: new Set(seen.map(({ role }) => role)) };
	};
	const receipts = join(p.root, ".limen/groups", held, "receipts", team);
	const answered = readdirSync(receipts)
		.filter((name) => !name.startsWith(`lifecycle-${final}-`))
		.map((name) => {
			const receipt: { state: string; attempts: number } = JSON.parse(readFileSync(join(receipts, name), "utf8"));
			return `${receipt.state} ${receipt.attempts}`;
		});
	assert.deepEqual(
		[ends(first).tokens, ends(second), settles() > 1, new Set(answered)],
		[1, { tokens: 1, roles: new Set(["user"]) }, true, new Set(["processed 1"])],
	);
});

/** The feature of the fourth group, whose one team's job and its worker each compact their session (R-220). */
const COMPACT = join(dirname(FEATURE), "F004-compact");
/**
 * A script of the fake engine that compacts the session in its task's run, before its third call, so that call gets
 * the context message again and the next one the fixed text (test/fake-engine.mjs).
 */
const COMPACTING = ["tool ls", "compact threshold", "tool pwd", "say compacted"];
/** The ids of the fourth group's jobs, once they ended: team-1's draft, its worker and team-1's final round. */
const compacted = { team: "", worker: "", final: "" };
/** The text of the file `name` of the job `id`, as its creation wrote it. */
const jobText = (id: string, name: string) => readFileSync(join(jobDir(p, id), name), "utf8");

// R-220, D-267 (3), A-086: a compaction summarises the task away, and with it the packet, which only the task holds, so
// the job's session gets it again from the fixed.md its spawn wrote with the task. The team's approach note, which every
// member's packet holds, spawns the worker and then compacts, so the worker, whose spawn in it refuses, compacts too.
test("R-220: after a compaction a team's job gets its packet again, the group contract, its place and its round, as its fixed.md holds it", async (t) => {
	await mkdir(join(p.root, COMPACT, "group/teams"), { recursive: true });
	await writeFile(
		join(p.root, COMPACT, "ticket.md"),
		"---\nopened: 2026-12-15\n---\n\n# F004 · compact\n\n## Acceptance\n\n- AC-1 Judgment: It holds.\n",
	);
	const spawnWorker = `limen ${JSON.stringify(["spawn", "worker", ...ROUTE, "say worker done"])}`;
	await writeFile(join(p.root, COMPACT, "group/teams/team-1.md"), [spawnWorker, ...COMPACTING, ""].join("\n"));
	git(p.root, "add", "-A");
	git(p.root, "commit", "-q", "-m", "compact packet");
	await publishTeams(p, [TEAM]);
	const settings = ["--workers", "1", "--rounds", "draft,final", "--timeout", "30m", ...ROUTE];
	const started = await run(["group", "start", COMPACT, ...settings], COORDINATOR);
	assert.equal(started.status, 0, started.stderr);
	const [id = ""] = groupsOn(COMPACT);
	const rosterOf = (): Array<{ id: string }> =>
		JSON.parse(readFileSync(join(p.root, ".limen/groups", id, "run.json"), "utf8")).members;
	// Each member is claimed in the run before its job's folder is made, which the wait for its end watches.
	const third = () => rosterOf()[2]?.id ?? "";
	await until(join(p.root, ".limen"), () => third() !== "" && existsSync(jobDir(p, third())), t.signal);
	[compacted.team = "", compacted.worker = "", compacted.final = ""] = rosterOf().map((member) => member.id);
	assert.deepEqual(
		[waitJob(p, compacted.team), waitJob(p, compacted.worker), waitJob(p, compacted.final)],
		["done", "done", "done"],
	);
	const fixed = jobText(compacted.team, "fixed.md");
	assert.deepEqual(
		[
			jobText(compacted.team, "task.md").startsWith(`${fixed}\n\nWork the ticket as team-1 of the group. `),
			fixed.startsWith("# Group contract\n"),
			fixed.endsWith("\n\nYour final message is your round 1 result; Limen saves it for the next round."),
			viewedAlone(jobDir(p, compacted.team), fixed),
		],
		[true, true, true, true],
		fixed,
	);
});

// R-220 Change 2: a worker works in no round of its own, so its fixed text is its packet, the contract and its place.
test("R-220: after a compaction a group's worker gets its contract and place again, and no round", () => {
	const fixed = jobText(compacted.worker, "fixed.md");
	assert.deepEqual(
		[
			jobText(compacted.worker, "task.md"),
			fixed.split("\n").filter((line) => /^Round \d+ of \d+: /.test(line) || line.startsWith("Your final message")),
			viewedAlone(jobDir(p, compacted.worker), fixed),
		],
		[`${fixed}\n\nsay worker done\n`, [], true],
		fixed,
	);
});

// R-220 Change 2, Decision 1: a round's continuation is a job of its own, whose session holds its parent's packet in
// the transcript it copies and its round in its task, so its fixed text is its member's place and its whole task, the
// synthesis rule included in the final round (D-262 (3)).
test("R-220: the final round's continuation keeps its member's place and its whole task, the synthesis rule included, as its fixed text", () => {
	const draft = jobText(compacted.team, "fixed.md");
	const place = draft.slice(0, draft.indexOf("\n\nRound 1 of 2: draft. "));
	const fixed = jobText(compacted.final, "fixed.md");
	assert.deepEqual(
		[fixed, fixed.includes(`\n\n${synthesisRule()}\n\n`)],
		[`${place}\n\n${jobText(compacted.final, "task.md").trimEnd()}`, true],
		fixed,
	);
});
