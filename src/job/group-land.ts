// The land of a group's one final result (A-045, T-35 (2), R-205): `limen group land` makes a job no engine runs at the
// tip of the final round's job, on a branch of its own, `limen/<id>`, with no worktree, and ends it done at once through
// the record's one terminal transition (src/job/finalize.ts), so Limen runs its ticket's criteria at that tip as at any
// done job's end (A-031 (7), R-159), a reviewer of its ticket reviews it (R-181), and `limen land` merges it as any job
// (A-012, A-013, T-26 (2)). Its record names the run in `landsGroup`, never in `group`, which land refuses (R-203), and
// the run records the job in `landJob`, the last step: the same land run again prints that job and writes nothing
// (R-205 Decision 2), and one whose last step failed records the job it made then (T-38 (3)). It is an operation of the
// runner (T-38): its validate refuses before anything is written, and its apply runs under the group's launch lock, as
// a group's spawn does, so a close, which writes the run under that lock, cannot write over the run's land job.
import { join } from "node:path";
import { cleanedUp, type StateView, stateChanged, stepFailure, validated } from "../operation.ts";
import { refused } from "../outcome.ts";
import { limenCommand } from "../parser.ts";
import { branchTip, createBranchOnce } from "../project/git.ts";
import { createJob, spawnerLine } from "./creation.ts";
import { copiedCriteria, type TicketCriteria } from "./criteria.ts";
import { finalizeJob } from "./finalize.ts";
import { coordinatorGroup } from "./group-control.ts";
import {
	finalJob,
	type GroupMember,
	type GroupRun,
	groupLock,
	groupPath,
	readRun,
	saveJson,
} from "./group-registry.ts";
import { repositoryOf } from "./job.ts";
import { jobLabel } from "./label.ts";
import { tipReview } from "./land-conditions.ts";
import { type JobRecord, readRecord, startOrder } from "./record.ts";
import { jobsLock, newJobId } from "./reference.ts";
import { ticketNumberOf } from "./rounds.ts";

/** The role of a group's land job, which no engine runs (src/runtime/roles.ts). */
const LAND_ROLE = "group-land";
/** The detail of the land job's done end, which its log's terminal line holds. */
const DONE_DETAIL = "no engine runs a group's land job, so it is done at its creation, at the final result's tip";
/** The digits of a commit that the land's line shows. */
const SHOWN_DIGITS = 12;

/** What `limen group land` was asked: the group its coordinator names, and the call's own command line. */
export type GroupLandRequest = { readonly group: string | undefined; readonly again: string | null };

/** What `limen group land` prints: the land job's id, its line, and the review of its tip, none once nothing follows. */
export type GroupLanded = { readonly id: string; readonly text: string; readonly next: string | null };

/** A land job as its line shows it: its id, its record, and the tip of its branch, none once the branch is gone. */
type LandJob = { readonly id: string; readonly record: JobRecord | undefined; readonly tip: string | undefined };

/** The done final job of a run: its member, its record with a branch and a base, and the tip of that branch. */
type Final = {
	readonly member: GroupMember;
	readonly record: JobRecord & { readonly branch: string; readonly base: string };
	readonly tip: string;
};

/** What a new land job is made of, each part read in validate. */
type NewLand = {
	readonly final: Final;
	readonly criteria: TicketCriteria;
	readonly label: string;
	readonly spawner: string;
};

/**
 * What group land's validate decided: the run records its land job, which the land prints with no write; the land job
 * is made and done but the run lacks it, the last step its apply writes; or a new land job.
 */
type GroupLandPlan =
	| { readonly kind: "recorded"; readonly run: GroupRun; readonly job: LandJob }
	| { readonly kind: "record"; readonly run: GroupRun; readonly job: LandJob }
	| { readonly kind: "create"; readonly run: GroupRun; readonly land: NewLand };

/**
 * `limen group land`: the land job of the final result of the group the coordinator names in the project at `cwd`,
 * made, or the one its run records; returns what the command prints.
 */
export async function landGroup(request: GroupLandRequest, cwd: string): Promise<GroupLanded> {
	const checked = await validated({
		validate: (view: StateView) => validateGroupLand(view, request, cwd),
		lock: (plan: GroupLandPlan) => jobsLock(plan.run.root),
		apply: (plan: GroupLandPlan) => applyGroupLand(plan),
		again: request.again,
	});
	const { plan } = checked;
	if (plan.kind === "recorded") {
		return landedLine(plan.run, plan.job);
	}
	const launch = `${groupPath(plan.run)}/launch`;
	const job = await groupLock(launch, () => checked.apply(), "wait").catch((error: unknown) => {
		// The launch lock's file is the first write, so its failure is a step's, as a group's spawn takes it (T-38 (3)).
		throw stepFailure(error);
	});
	return landedLine(plan.run, job);
}

/**
 * Every check of a group land, before its first write (T-38 (1)): the coordinator names the group
 * (GROUP_COORDINATOR_ONLY for a member, A-029); a run that records its land job is printed again; a land job its run
 * lacks is recorded; else the run has finished (GROUP_NOT_FINISHED) and is not closed (GROUP_CLOSED), its final job is
 * done with a branch and a base (GROUP_NO_FINAL), and its ticket's criteria come from the published copy as a spawn's
 * do (A-031 (2)). The run, the land job a record names and the final job's tip are held, so a change of one before
 * apply ends it in STATE_CHANGED.
 */
async function validateGroupLand(view: StateView, request: GroupLandRequest, cwd: string): Promise<GroupLandPlan> {
	const named = (await coordinatorGroup(request.group, cwd, "land the group's final result")).run;
	const { root } = named;
	const run = await view.hold(`group ${named.feature} (${named.id})`, () => readRun(root, named.id));
	// A project an older Limen recorded refuses here, before any write, as a spawn does.
	await view.jobs(join(root, ".limen", "jobs"));
	if (run.landJob !== undefined) {
		return { kind: "recorded", run, job: await shownLandJob(view, root, run.landJob) };
	}
	const made = await view.hold(`the land job of group ${run.feature} (${run.id})`, () => madeLandJob(view, run));
	if (made !== undefined) {
		return { kind: "record", run, job: await shownLandJob(view, root, made) };
	}
	refuseUnlandable(run);
	const final = await finalOf(view, run);
	const ticket = `${run.feature}/ticket.md`;
	const copied = copiedCriteria({ root, repository: root, workspace: undefined }, ticket, request.again);
	const code = ticketNumberOf(ticket);
	const label =
		code === undefined
			? jobLabel({ role: LAND_ROLE, subject: `group ${run.feature}` })
			: jobLabel({ role: LAND_ROLE, ticket: code, title: copied.title, round: undefined });
	const land = { final, criteria: copied.criteria, label, spawner: await spawnerLine(root) };
	return { kind: "create", run, land };
}

/**
 * The refusal of a land of `run` before its final result exists or after its close: GROUP_NOT_FINISHED while its last
 * round runs, with group status, which moves a stuck round on, and for a run stopped before it finished, which never
 * finishes; GROUP_CLOSED for a closed run, which lands nothing more.
 */
function refuseUnlandable(run: GroupRun): void {
	const of = `group ${run.feature} (${run.id})`;
	const round = `round ${run.round + 1} of ${run.rounds.length} (${run.rounds.join(" → ")})`;
	if (run.finishedAt === undefined && run.stopped) {
		throw refused(
			"GROUP_NOT_FINISHED",
			`${of} was stopped in ${round} before it finished, so it has no result to land`,
		);
	}
	if (run.finishedAt === undefined) {
		throw refused(
			"GROUP_NOT_FINISHED",
			`${of} is in ${round} and has not finished, so it has no final result yet; Limen tells the coordinator the result once its last round ends, then run this land again`,
			limenCommand("group status", { positionals: [run.id] }),
		);
	}
	if (run.closed) {
		throw refused(
			"GROUP_CLOSED",
			`${of} is closed, and a closed group lands nothing: its land job comes before its close`,
		);
	}
}

/**
 * The final job of `run` with the tip of its branch, held (`finalJob`): GROUP_NO_FINAL, which names the run's rounds,
 * for a run that ended in no final round, and for a final job that is not done with a branch and a base, or whose
 * branch is gone, since only such a job holds the group's one result (T-35 (2)).
 */
async function finalOf(view: StateView, run: GroupRun): Promise<Final> {
	const of = `group ${run.feature} (${run.id})`;
	const status = limenCommand("group status", { positionals: [run.id] });
	const member = finalJob(run);
	if (member === undefined) {
		const ended = `${of} ended in round ${run.round + 1} of ${run.rounds.join(" → ")}, which is no final round`;
		throw refused("GROUP_NO_FINAL", `${ended}, so it has no one final result to land`, status);
	}
	const final = `its final job ${member.id} (${member.team})`;
	const record = await view.record(join(run.root, ".limen", "jobs", member.id));
	const branch = record?.branch;
	const base = record?.base;
	if (record === undefined || record.state !== "done" || !branch || !base) {
		const why = record?.state === "done" ? "records no branch or no base" : `is ${record?.state ?? "without a record"}`;
		const only = "and only a done final job with a branch and a base holds the group's result";
		throw refused("GROUP_NO_FINAL", `${of} has no final result to land: ${final} ${why}, ${only}`, status);
	}
	const tip = await view.hold(`the tip of ${branch}`, () => branchTip(repositoryOf(run.root, record), branch));
	if (tip === undefined) {
		throw refused(
			"GROUP_NO_FINAL",
			`${of} has no final result to land: the branch ${branch} of ${final} is gone`,
			status,
		);
	}
	return { member, record: { ...record, branch, base }, tip };
}

/**
 * The id of the newest done job of the project of `run` whose record names `run` in `landsGroup`, which a land that
 * stopped before its last step made; undefined for none. It reads every record, so one that does not read ends it in
 * BAD_DATA with the one step of a damaged record (src/job/record.ts).
 */
async function madeLandJob(view: StateView, run: GroupRun): Promise<string | undefined> {
	const jobsRoot = join(run.root, ".limen", "jobs");
	let newest: JobRecord | undefined;
	for (const id of await view.jobs(jobsRoot)) {
		const record = await view.record(join(jobsRoot, id));
		const lands = record?.landsGroup === run.id && record.state === "done";
		if (lands && (newest === undefined || startOrder(record) > startOrder(newest))) {
			newest = record;
		}
	}
	return newest?.id;
}

/** The land job `id` of the project at `root` as its line shows it, read through `view`. */
async function shownLandJob(view: StateView, root: string, id: string): Promise<LandJob> {
	const record = await view.record(join(root, ".limen", "jobs", id));
	const tip = record?.branch ? branchTip(repositoryOf(root, record), record.branch) : undefined;
	return { id, record, tip };
}

/**
 * The writes of a group land, under the jobs lock after the re-check (T-38 (2)): none for a run that records its land
 * job, which `landGroup` prints with no apply; for a new land job its creation, its branch at the final job's tip and
 * its done end; then the run's `landJob`, the last step.
 */
async function applyGroupLand(plan: GroupLandPlan): Promise<LandJob> {
	if (plan.kind === "recorded") {
		return plan.job;
	}
	const job = plan.kind === "create" ? await makeLandJob(plan.run, plan.land) : plan.job;
	await recordLandJob(plan.run, job.id);
	return job;
}

/**
 * The land job of `run` made of `land` (T-38 (3)): its record, `starting`, with no worktree, no route and no context
 * message; then its branch at the final job's tip, made once, and its done end, which writes its criteria run `pending`
 * and starts its runner (src/job/criteria-runs.ts). A step that fails ends the job `failed`, kind `launch`, so the land
 * run again makes a new one; a done end whose last steps failed stays, and the land run again records it.
 */
async function makeLandJob(run: GroupRun, land: NewLand): Promise<LandJob> {
	const { final, criteria, label, spawner } = land;
	// The new token stays unique while the jobs lock is held, until the job's creation has made its folder (T-20 (1)).
	const id = await newJobId(run.root, label);
	const jobDir = join(run.root, ".limen", "jobs", id);
	const branch = `limen/${id}`;
	await createJob(jobDir, {
		task: landTask(run, final, criteria.ticket),
		spawner,
		label,
		branch,
		base: final.record.base,
		role: LAND_ROLE,
		criteria,
		landsGroup: run.id,
	});
	try {
		createBranchOnce(repositoryOf(run.root, final.record), branch, final.tip);
		if (!(await finalizeJob(jobDir, { state: "done", detail: DONE_DETAIL }))) {
			throw stateChanged(`the land job ${id} of group ${run.feature} (${run.id})`);
		}
	} catch (error) {
		throw await cleanedUp(error, async () => {
			const detail = `group land failed: ${error instanceof Error ? error.message : String(error)}`;
			await finalizeJob(jobDir, { state: "failed", failure: { kind: "launch", detail } });
		});
	}
	return { id, record: await readRecord(jobDir), tip: final.tip };
}

/** The task a land job's folder holds: what it lands and how, and its ticket, as no engine reads it. */
function landTask(run: GroupRun, final: Final, ticket: string): string {
	return [
		`Land the final result of group ${run.feature} (${run.id}): the tip ${final.tip} of its final job ${final.member.id} (${final.member.team}).`,
		"No engine runs this job: Limen runs its ticket's criteria at that tip, a reviewer of its ticket reviews the tip, and limen land merges it.",
		`Ticket: ${ticket}`,
		"",
	].join("\n");
}

/** Writes `id` as the `landJob` of `run` under the run's group lock, keeping every other field as the lock finds it. */
async function recordLandJob(run: GroupRun, id: string): Promise<void> {
	await groupLock(groupPath(run), async () => {
		const current = await readRun(run.root, run.id);
		await saveJson(`${groupPath(run)}/run.json`, { ...current, landJob: id });
	});
}

/**
 * The line of the land job `job` of `run` and its `next`: the review of its tip while it waits for one, nothing once it
 * landed, and `limen show` once its branch is gone otherwise.
 */
function landedLine(run: GroupRun, job: LandJob): GroupLanded {
	const { id, record, tip } = job;
	const of = `land job ${id} of group ${run.feature} (${run.id})`;
	if (record?.landed !== undefined) {
		return { id, text: `${of} landed in ${record.landed.sha.slice(0, SHOWN_DIGITS)}`, next: null };
	}
	if (record === undefined || tip === undefined) {
		const show = limenCommand("show", { positionals: [id] });
		return { id, text: `${of} holds no branch to review now; limen show ${id} prints its record`, next: show };
	}
	const at = `${record.state} on ${record.branch} at ${tip.slice(0, SHOWN_DIGITS)}`;
	return { id, text: `${of} is ${at}; review that tip, then limen land ${id} merges it`, next: tipReview(record, tip) };
}
