import { randomBytes } from "node:crypto";
import { resolve } from "node:path";
import { limitValue } from "../limit-registry.ts";
import { LimenError, refused, usageError } from "../outcome.ts";
import { TICKET_FORM, ticketNumbersIn } from "../spec/ticket-number.ts";
import { hexEndOf } from "./id.ts";

type JobIdentity = { readonly id: string; readonly label: string; readonly branch: string };
export type Job = JobIdentity &
	(
		| { readonly phase: "running"; readonly pid?: number; readonly startedAt: Date; readonly lastOutputAt: Date }
		| { readonly phase: "done" }
		| { readonly phase: "failed"; readonly error: string }
		| { readonly phase: "stopped"; readonly reason: string }
		| { readonly phase: "needs-decision" }
	);
export type JobInput = {
	readonly id: string;
	readonly state: string;
	readonly label: string;
	readonly branch: string;
	readonly pid?: string;
	readonly startedAt: Date;
	readonly lastOutputAt: Date;
	readonly detail: string;
};
/** The states a job ends in; `needs-decision` that of a worker that asked the owner (T-05 (1), R-068). */
export type TerminalState = "done" | "failed" | "stopped" | "needs-decision";
export const TERMINAL_STATES: readonly TerminalState[] = ["done", "failed", "stopped", "needs-decision"];
export const isTerminal = (state: string): state is TerminalState => TERMINAL_STATES.some((each) => each === state);
/**
 * Whether a job whose record holds `state` ever ran: a record past `starting`; a folder with no record never did. The
 * daily prune moves only folders that never ran into the job archive, so a claim's lookup and `limen stats` skip them
 * there (R-101).
 */
export const everRan = (state: string | undefined): boolean => state !== undefined && state !== "starting";
/** A session ID that is safe as one path segment, for example under `notify/delivered/`. */
export const SESSION_ID = /^[A-Za-z0-9][A-Za-z0-9._-]{0,127}$/;
/**
 * How a running job whose wrapper is dead shows in `limen status` and `limen show` (T-04): a read leaves it running,
 * and the seat sweep finalizes it. It names no time of death, which no record holds (z. 2).
 */
export const DEAD_WRAPPER = "wrapper dead; limen-sweep will finalize";
/** A running job's activity; `unknown` when its record does not say which process runs it (A-056). */
export type JobActivity = "starting" | "queued" | "think" | "tool" | "wait" | "dead" | "unknown";
export type JobView = {
	readonly elapsedMs: number;
	readonly silentMs: number;
	readonly toolCalls?: number;
	readonly producedNothing?: boolean;
	readonly lastTool?: string;
	readonly activity?: JobActivity;
	/** For a job in the start queue: its wait and the reason. */
	readonly queue?: string;
	readonly processAlive?: boolean;
	readonly diffstat: string;
	readonly logTail: string;
};
const PHASE_LABELS = {
	running: "RUNNING",
	done: "DONE",
	failed: "FAILED",
	stopped: "STOPPED",
	"needs-decision": "NEEDS-DECISION",
} as const satisfies Record<Job["phase"], string>;
/**
 * The job a view shows of `input` (src/job/listing.ts), which a record that its validator took gives: an empty id,
 * label or branch (JOB_FIELD_EMPTY) and a state no job has (JOB_STATE_UNKNOWN) are Limen's own faults (T-02, exit 5),
 * since the view shows a record with no branch as invalid before it parses one.
 */
export function parseJob(input: JobInput): Job {
	if (!input.id || !input.label || !input.branch) {
		throw new LimenError({
			class: "internal",
			code: "JOB_FIELD_EMPTY",
			message: "job id, label, and branch must not be empty",
			next: null,
		});
	}
	const identity = { id: input.id, label: input.label, branch: input.branch };
	switch (input.state) {
		case "running": {
			const pid = Number(input.pid);
			const recorded = Number.isSafeInteger(pid) && pid > 0 ? { pid } : {};
			return {
				...identity,
				phase: "running",
				...recorded,
				startedAt: input.startedAt,
				lastOutputAt: input.lastOutputAt,
			};
		}
		case "done":
			return { ...identity, phase: "done" };
		case "failed":
			return { ...identity, phase: "failed", error: input.detail || "see log" };
		case "stopped":
			return { ...identity, phase: "stopped", reason: input.detail || "see log" };
		case "needs-decision":
			return { ...identity, phase: "needs-decision" };
		default:
			throw new LimenError({
				class: "internal",
				code: "JOB_STATE_UNKNOWN",
				message: `job ${input.id} has unknown state ${JSON.stringify(input.state)}`,
				next: null,
			});
	}
}
export function deriveActivity(input: {
	/** The job is created and its wrapper has not run it yet. */
	readonly starting: boolean;
	readonly owner: "alive" | "dead" | "unknown";
	readonly queued?: boolean;
	readonly activity?: string;
}): JobActivity {
	if (input.starting) {
		return "starting";
	}
	if (input.owner !== "alive") {
		return input.owner;
	}
	if (input.queued) {
		return "queued";
	}
	if (input.activity === "tool" || input.activity === "wait") {
		return input.activity;
	}
	return "think";
}
/**
 * A random job token: the hex characters, as many as the registry's job-token-characters, that end a job id (T-20 (1),
 * T-10); test/job/id.test.ts checks it for `TOKEN`.
 */
export function jobToken(): string {
	const characters = limitValue("job-token-characters");
	return randomBytes(Math.ceil(characters / 2))
		.toString("hex")
		.slice(0, characters);
}
/**
 * A job id: the date, a slug of the label with its feature number first, read by the one ticket number of
 * src/spec/ticket-number.ts, and `token`; test/job/id.test.ts checks it against `JOB_ID` (src/job/id.ts). Only
 * `withNewJobId` (src/job/reference.ts) names a new job, since it draws a token no other job holds.
 */
export function makeJobId(label: string, token = jobToken()): string {
	const [feature = ""] = ticketNumbersIn(label);
	const words = `${feature} ${label.replace(new RegExp(`\\b${TICKET_FORM}\\b`, "gi"), " ")}`.toLowerCase();
	const slug =
		words
			.replace(/[^a-z0-9]+/g, "-")
			.replace(/^-|-$/g, "")
			.slice(0, 32)
			.replace(/-$/, "") || "job";
	return `${new Date().toISOString().slice(0, 10)}-${slug}-${token}`;
}
/** The milliseconds of each unit of a duration `parseDuration` reads. */
const DURATION_UNITS: ReadonlyMap<string, number> = new Map([
	["ms", 1],
	["s", 1_000],
	["m", 60_000],
	["h", 3_600_000],
]);
export function parseDuration(value: string): number {
	const match = /^(\d+)(ms|s|m|h)$/.exec(value);
	if (!match) {
		throw usageError("BAD_DURATION", `invalid timeout ${JSON.stringify(value)}; use 500ms, 90s, 20m, or 2h`);
	}
	const amount = Number(match[1]);
	// The pattern takes only these units, so every match names one of them.
	const multiplier = DURATION_UNITS.get(match[2] ?? "") ?? Number.NaN;
	const milliseconds = amount * multiplier;
	if (!Number.isSafeInteger(amount) || amount <= 0 || !Number.isSafeInteger(milliseconds)) {
		throw usageError("BAD_DURATION", "timeout must be a positive safe integer");
	}
	if (milliseconds > 2_147_483_647) {
		throw usageError("BAD_DURATION", "timeout exceeds Node's maximum timer duration");
	}
	return milliseconds;
}
export function producedNothing(toolCalls: number | undefined, commits: string | undefined): boolean {
	return toolCalls === 0 && commits === "";
}
/**
 * The ticket numbers a job names in its label and in its id, in order. The hex characters that end the id (`hexEndOf`,
 * src/job/id.ts) are drawn at random and name no ticket, yet a token of F and seven digits reads as one, so they are
 * left out (A-097, R-154).
 */
function namedFeatures(label: string, id: string): string[] {
	const end = hexEndOf(id);
	const named = end === undefined ? id : id.slice(0, -(end.length + 1));
	return ticketNumbersIn(`${label}\n${named}`);
}
/**
 * The features a job names in its label or ID when every one is closed (`closedFeatures`, src/spec/lanes.ts); none
 * while any is open. A label can name two features (`F100 follow-up for F099`); the job belongs to both, so closing one
 * leaves it in place.
 */
export function closedJobFeatures(label: string, id: string, closed: ReadonlySet<string>): readonly string[] {
	const named = [...new Set(namedFeatures(label, id))];
	return named.every((feature) => closed.has(feature)) ? named : [];
}
/**
 * The repository the job of `record` works in, in the project at `root`: its workspace repository, else the root. A
 * pure reading of the record, here and not in src/job/criteria-runs.ts, so a read command that states a land's
 * condition (src/job/land-conditions.ts) imports no runner (T-04).
 */
export function repositoryOf(root: string, record: { readonly repo: string | null }): string {
	return record.repo ? resolve(root, record.repo) : root;
}
/**
 * The branch and the base the record of the job `id` names, which `limen land` and `limen diff` both need; a refusal
 * when it names no branch (JOB_NO_BRANCH) or no base (JOB_NO_BASE), as a record of a job that made none holds.
 */
export function recordedBranch(
	id: string,
	record: { readonly branch: string | null; readonly base: string | null } | undefined,
): { readonly branch: string; readonly base: string } {
	const branch = record?.branch ?? "";
	const base = record?.base ?? "";
	if (!branch) {
		throw refused("JOB_NO_BRANCH", `job ${id} has no recorded branch`);
	}
	if (!base) {
		throw refused("JOB_NO_BASE", `job ${id} has no recorded base`);
	}
	return { branch, base };
}
/**
 * The features a job works on: those its label, ID or `Ticket:` pointers name. A job that names none works on the
 * `FNNN` that starts its commit subjects; a branch that merged main also carries other features' commits, so a named
 * feature wins. `limen ticket done` marks the job landed for these tickets, and a quota resume's task names them;
 * `limen land` closes only the ticket the job's record names (src/job/landing.ts, R-071), and `limen board` lists the
 * job under that ticket alone (src/spec/board-jobs.ts, R-189).
 */
export function jobFeatures(label: string, id: string, task: string, subjects: readonly string[]): ReadonlySet<string> {
	const pointer = new RegExp(`\\bTicket:\\s+\\S*?\\b(${TICKET_FORM})-`, "g");
	const pointers = [...task.matchAll(pointer)].map((match) => match[1] ?? "");
	const named = [...namedFeatures(label, id), ...pointers];
	const subject = new RegExp(`^(${TICKET_FORM})\\b`, "i");
	const features = named.length ? named : subjects.map((line) => subject.exec(line)?.[1] ?? "");
	return new Set(features.filter(Boolean).map((feature) => feature.toUpperCase()));
}
export function renderJob(job: Job, view: JobView): string {
	const facts = [
		`${PHASE_LABELS[job.phase]} ${job.label}`,
		`id ${job.id}`,
		`branch ${job.branch}`,
		`elapsed ${formatDuration(view.elapsedMs)}`,
		`silent ${formatDuration(view.silentMs)}`,
	];
	if (view.activity) {
		facts.push(view.activity === "dead" ? DEAD_WRAPPER : view.activity);
	}
	if (view.queue) {
		facts.push(view.queue);
	}
	if (view.toolCalls !== undefined) {
		facts.push(`tools ${view.toolCalls}`);
	}
	if (view.producedNothing) {
		facts.push("produced nothing (0 tool calls, no commits)");
	}
	if (view.lastTool) {
		facts.push(view.lastTool);
	}
	if (job.phase === "running" && job.pid !== undefined) {
		facts.push(`pid ${job.pid}${view.processAlive === false ? " (not alive)" : ""}`);
	}
	const blocks = [facts.join(" · ")];
	const detail = terminalDetail(job);
	if (detail) {
		blocks.push(`  ${detail}`);
	}
	if (view.diffstat) {
		blocks.push(indent(`diff:\n${view.diffstat}`));
	}
	if (view.logTail) {
		blocks.push(indent(`log:\n${view.logTail}`));
	}
	return blocks.join("\n");
}
function terminalDetail(job: Job): string {
	if (job.phase === "failed") {
		return job.error;
	}
	if (job.phase === "stopped") {
		return job.reason;
	}
	return "";
}
/**
 * A duration as every view writes it: seconds below a minute, minutes below an hour, else hours and minutes, the hours
 * alone when the minutes are 0, so a time limit of 3 hours reads `3h` (R-190 Decision (1)).
 */
export function formatDuration(milliseconds: number): string {
	const seconds = Math.max(0, Math.floor(milliseconds / 1_000));
	if (seconds < 60) {
		return `${seconds}s`;
	}
	const minutes = Math.floor(seconds / 60);
	if (minutes < 60) {
		return `${minutes}m`;
	}
	const hours = `${Math.floor(minutes / 60)}h`;
	return minutes % 60 === 0 ? hours : `${hours}${minutes % 60}m`;
}
function indent(value: string): string {
	return value
		.split("\n")
		.map((line) => `  ${line}`)
		.join("\n");
}
