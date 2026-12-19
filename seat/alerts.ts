/**
 * The seat's alerts (A-066, A-054, D-084, D-085): one ntfy line for each failed job (one the subscription limit stopped
 * with a known reset only once its resume is overdue or Limen's resumes are used up), each long wait in the start queue
 * (A-036) and each job the seat sweep cannot end (R-032) of every registered project, and one for a project whose
 * finished jobs' wakes wait past its grace with no live coordinator, until a coordinator starts (A-033), one for each
 * question to the owner still open past that grace, `escalation` with the job id or the question's number (R-068), and
 * one for each research question that ended `failed`, `failed:<kind>` with its folder, and for each of its waits after
 * the 5-hour limit whose run's end holds no reset, `failed:quota` with its folder (R-216), sent from their own
 * account, which reads the job records and the registrations read-only and keeps the events it reported and the
 * projects it has read in its own state folder (D-090). With each project's records it reads the
 * project's `.limen/checks/`, which the seat sweep's checks step writes, and sends each published commit whose check
 * runs failed once and each run of `UNWATCHED_AFTER` failed reads of them (R-122). After the job records, each run
 * watches `main` of each repository root's entries name, and sends its forced update, its deletion, or a run of
 * `UNWATCHED_AFTER` runs that could not reach it (seat/main-watch.ts, D-117); then it reads the owner channel's state
 * files beside the copies, which need no grant, and sends each commit that `BLOCKED_AFTER` runs found holding
 * publication, each divergence of the agents' `main` from the published one that as many runs found, once, with the
 * published commit (R-156), and each run of `UNWATCHED_AFTER` failed runs (R-055); then it reads the seat sweep's
 * report of foreign work in the agents' Limen home and sends each engine it names once, as `seat unattributed-engine
 * <pid>` (R-060); then the usage poll's reading beside it, and sends each lost login of the agents' Claude Code once,
 * as `seat login <code>`, an expired token only once engine work that started after its expiry has not renewed it in
 * `RENEWAL_GRACE` (R-192). An alert holds only the project folder's base name, or `seat`, the event and the job id,
 * the research question's folder, the tip, the held, published or checked commit, the pid or the login's code: it
 * leaves the seat through a public relay, so it carries no path, job text or command, and of a job's label or a
 * question only the slug of its first words that the job's id or the question's folder holds, and the topic comes
 * only from the systemd credential.
 *
 *   node /opt/limen/seat/alerts.ts run                       the service, every minute, on the alerts account
 *   node /opt/limen/seat/alerts.ts install --account <name>  root, once: the read rights, the units, the timer
 *   node /opt/limen/seat/alerts.ts units --account <name>    root, from seat/deploy.ts: this version's units
 */
import { existsSync, realpathSync, type Stats } from "node:fs";
import { lstat, readFile, realpath, stat } from "node:fs/promises";
import { basename, dirname, isAbsolute, join } from "node:path";
import { fileURLToPath } from "node:url";
import { atomicWrite } from "../src/atomic-write.ts";
import { testKnob } from "../src/config.ts";
import { quotaRings } from "../src/job/quota.ts";
import { escalatedStuck, type JobRecord, jobFolderNames, readRecord, unmigratedFolder } from "../src/job/record.ts";
import { type JobReader, newestOnWorktree } from "../src/job/unlanded.ts";
import { completionOwed, wakeGraceMs } from "../src/job/wake-delivery.ts";
import { limitValue } from "../src/limit-registry.ts";
import { environmentError, LimenError, type Refusal, refused, usageError } from "../src/outcome.ts";
import { openQuestions } from "../src/owner/questions.ts";
import {
	type CheckRecord,
	type ChecksState,
	checkRecordShas,
	readCheckRecord,
	readChecksState,
} from "../src/project/check-records.ts";
import { readUsage, type UsageReading, usageFile } from "../src/project/provider-usage.ts";
import { type CopyState, copyFolder, copyStateFiles, readCopyState } from "../src/project/published-copy.ts";
import { type QuestionRecord, questionRecords } from "../src/research/requests.ts";
import { lastRegistration } from "../src/runtime/coordinator-registration.ts";
import { foreignWorkFile, readForeignWork } from "../src/runtime/foreign-work.ts";
import { bestEffort, bestEffortSync, type SideFailureSink } from "../src/side.ts";
import { missingPath } from "../src/system-error.ts";
import { type AccountEntry, accountEntry } from "./accounts.ts";
import {
	checkWatchFolder,
	type MainEvent,
	type MainKind,
	makeWatchFolder,
	TIP_CHARACTERS,
	UNWATCHED_AFTER,
	watchMain,
} from "./main-watch.ts";
import { failed, type Runner, runProgram, why } from "./program.ts";
import { readRegistry, registryOf, registryPaths } from "./registries.ts";
import {
	counted,
	internalFailure,
	modeOf,
	printable,
	problemSink,
	reason,
	requiredText,
	type SeatOutcome,
	shapeOf,
	toolOutcome,
	unreadablePath,
} from "./tool-outcome.ts";
import {
	ALERTS_SERVICE,
	ALERTS_TIMER,
	accountName,
	alertsUnitFiles,
	placeSystemUnits,
	TOPIC_FILE,
	WATCH_FOLDER,
} from "./units.ts";
import { LOGIN_CODES, type LoginCode } from "./usage-poll.ts";

const SCRIPT = "/opt/limen/seat/alerts.ts";
const INSTALL = `node ${SCRIPT} install --account <account>`;
const USAGE = [
	`usage: node ${SCRIPT} run`,
	`       node ${SCRIPT} install --account <account>`,
	`       node ${SCRIPT} units --account <account>`,
].join("\n");
/** The public relay the alerts post to (A-066); the test knob LIMEN_ALERTS_URL names a local server instead. */
const NTFY = "https://ntfy.sh";
/** An ntfy topic name; the topic is the relay's only access control, so no output ever names it. */
const TOPIC = /^[A-Za-z0-9_-]{1,64}$/;
/** The width of every generated view (T-10), an alert line included (D-084). */
const LINE_LIMIT = limitValue("line-width");
const SEND_TIMEOUT_MS = 10_000;
/** The file of the service's state folder that holds the reported events, one key per line. */
const REPORTED = "reported";
/** The file of the service's state folder that holds the roots of the projects the alerts have read, one per line. */
const PROJECTS = "projects";
/** The runs of the owner channel that must find the same commit held before it rings (R-055, Decision 14, F3). */
const BLOCKED_AFTER = limitValue("held-commit-runs");
/**
 * How long after Limen started engine work the usage reading may still hold the expired token before it rings `login`
 * (R-192): Claude Code renews an expired token before its first request, and the poll reads the login every 2
 * minutes, so a token still the same 5 minutes after a job or a coordinator started is one Claude Code could not renew.
 */
const RENEWAL_GRACE = 5 * 60_000;
/**
 * The system tools the install and the alerts' runs need, declared here and checked by the install before it changes
 * anything (T-12), each by a call that only prints its version.
 */
const SEAT_TOOLS: ReadonlyArray<{ readonly probe: readonly [string, ...string[]]; readonly need: string }> = [
	{ probe: ["setfacl", "--version"], need: "the install grants the alerts account its read rights (the package acl)" },
	{ probe: ["systemd-analyze", "--version"], need: "the install verifies the units before they are loaded (D-010)" },
	{ probe: ["systemctl", "--version"], need: "the install reloads the units and enables the timer" },
	{ probe: ["git", "--version"], need: "the main watcher keeps its copy of each watched main (D-117)" },
	{ probe: ["ssh", "-V"], need: "the main watcher reaches each watched repository with its key (the OpenSSH client)" },
];

export type AlertsInput = {
	/** The command-line arguments: the subcommand and its flags. */
	readonly args: readonly string[];
	/** The password file whose home directories hold the project registries, and whose lines name the accounts. */
	readonly passwd: string;
	/** The environment, where systemd names the service's credentials and state folders. */
	readonly env: NodeJS.ProcessEnv;
	/** The user id this runs as, and the one that counts as root's: 0 on the seat; a test gives its own. */
	readonly uid: number;
	readonly rootUid: number;
	readonly run: Runner;
	/** The folder of the system manager's units. */
	readonly unitFolder: string;
	/** The root-owned file, mode 0600, that holds the ntfy topic. */
	readonly topicFile: string;
	/** The root-owned folder, mode 0700, of the `main` watcher's entries, which the install checks and makes. */
	readonly watchFolder: string;
	/** The folder of the owner channel's copies, whose state files the run reads (src/project/published-copy.ts). */
	readonly copyFolder: string;
	/** The time of a run, which the `main` watcher writes into a kept ref's name and the start of its failed runs. */
	readonly now: () => Date;
};

/**
 * What the docs' alert section shows of an event beside its word (src/doc-sections.ts, A-084): what its alert names
 * after the word, when it names something, and what the event is, in one line. An event whose word the code computes,
 * a job's or a research question's, also gives its word as the section shows it.
 */
type Described = { readonly subject?: string; readonly about: string };
/**
 * An event of the job records (A-066): what a run's summary counts, and the words it sends, read from the job record
 * with the id of the newest record on that job's worktree.
 */
type RecordEvent = Described & {
	readonly from: "record";
	readonly kind: string;
	readonly word: string;
	readonly counted: string;
	readonly of: (record: JobRecord, newest: string | undefined) => string | undefined;
};
/** An event of the `main` watcher (seat/main-watch.ts): its kind, its word in the alert, and whether a tip follows. */
type WatchEvent = Described & {
	readonly from: "main";
	readonly kind: MainKind;
	readonly event: string;
	readonly namesTip: boolean;
};
/**
 * An event of the owner channel's state file of a project (seat/owner-channel.ts): its kind, its word in the alert, and
 * the subject and the key of its occurrence, when the state holds one.
 */
type CopyEvent = Described & {
	readonly from: "copy";
	readonly kind: "blocked" | "diverged" | "failed";
	readonly event: string;
	readonly of: (state: CopyState) => { readonly subject: string | undefined; readonly at: string } | undefined;
};
/** An event of the seat sweep's report of foreign work (src/runtime/foreign-work.ts): its kind and its word. */
type ReportEvent = Described & { readonly from: "report"; readonly kind: "engine"; readonly event: string };
/** An event of the usage poll's reading (src/project/provider-usage.ts, R-192): its kind and its word. */
type UsageEvent = Described & { readonly from: "usage"; readonly kind: "login"; readonly event: string };
/** An event of a project as a whole, read from its job records and its coordinator's registration: its kind and word. */
type ProjectEvent = Described & { readonly from: "project"; readonly kind: "no-coordinator"; readonly event: string };
/** An event of a project's questions to the owner (src/owner/questions.ts, R-068): its kind and its word. */
type QuestionEvent = Described & { readonly from: "question"; readonly kind: "escalation"; readonly event: string };
/**
 * An event of a project's research questions (src/research/requests.ts, R-216): its kind, and the words it sends for
 * a question's record with the occurrence its key names: the question's folder, and for a wait the end it waits after.
 */
type ResearchEvent = Described & {
	readonly from: "research";
	readonly kind: "research-failed" | "research-no-reset";
	readonly word: string;
	readonly of: (record: QuestionRecord) => { readonly event: string; readonly at: string } | undefined;
};
/** What a project's `.limen/checks/` holds (src/project/check-records.ts): its records and the checks step's state. */
type Checks = { readonly records: readonly CheckRecord[]; readonly state: ChecksState | undefined };
/**
 * An event of a project's `.limen/checks/` (src/runtime/checks-step.ts): its kind, its word in the alert, and the
 * subject and the key of each of its occurrences there.
 */
type CheckEvent = Described & {
	readonly from: "checks";
	readonly kind: "check-failed" | "check-unread";
	readonly event: string;
	readonly of: (checks: Checks) => ReadonlyArray<{ readonly subject: string | undefined; readonly at: string }>;
};

/**
 * The events an alert reports, in one list (T-25). A plain `done` is no event. The escalation of a ticket's review
 * rounds (R-178) is a question of its own kind, which rings as `escalation` too.
 */
const EVENTS: ReadonlyArray<
	| RecordEvent
	| WatchEvent
	| CopyEvent
	| ReportEvent
	| UsageEvent
	| ProjectEvent
	| CheckEvent
	| QuestionEvent
	| ResearchEvent
> = [
	// A `quota` failure rings at once with no reset time, A-016 (4)'s "notify me once"; with a known one Limen resumes the
	// job itself, so it rings only once that resume is overdue (src/job/quota.ts, D-100), or as `quota-exhausted`.
	{
		from: "record",
		kind: "failed",
		word: "failed:<kind>",
		subject: "<job id>",
		about: "a failed job; a quota failure with a known reset only once its resume is overdue",
		counted: "failed job",
		of: (record, newest) =>
			record.state === "failed" && (record.failure?.kind !== "quota" || quotaRings(record, newest))
				? `failed:${record.failure?.kind ?? "unknown"}`
				: undefined,
	},
	// A wait past the gate file's diagnoseAfter (A-036), read from the wait the record keeps after the job left the queue.
	{
		from: "record",
		kind: "queue",
		word: "queue",
		subject: "<job id>",
		about: "a job whose wait in the start queue got its diagnosis",
		counted: "long start-queue wait",
		of: (record) => ((record.queueWait?.diagnosedAt ?? null) === null ? undefined : "queue"),
	},
	// A job whose processes the seat sweep failed to end `stuck-attempts` times in a row (R-032), its record's `stuck`.
	{
		from: "record",
		kind: "stuck",
		word: "stuck",
		subject: "<job id>",
		about: `a job whose processes the seat sweep failed to end ${limitValue("stuck-attempts")} runs in a row`,
		counted: "stuck job",
		of: (record) => (escalatedStuck(record) === undefined ? undefined : "stuck"),
	},
	// Each forced update or deletion of a watched `main` rings at once, with the tip the watcher's copy held; a remote no
	// run could reach in UNWATCHED_AFTER runs in a row rings once per such run of failures (D-117 (2), (4), (5)).
	{
		from: "main",
		kind: "forced",
		event: "main:forced",
		namesTip: true,
		subject: "<tip>",
		about: "a forced update of a watched main, with the tip the watcher's copy held",
	},
	{
		from: "main",
		kind: "deleted",
		event: "main:deleted",
		namesTip: true,
		subject: "<tip>",
		about: "a deletion of a watched main, with the tip the watcher's copy held",
	},
	{
		from: "main",
		kind: "unwatched",
		event: "main:unwatched",
		namesTip: false,
		about: `a watched main that no run reached ${UNWATCHED_AFTER} runs in a row, once per such run of failures`,
	},
	// A commit the owner channel's coverage rule holds rings once per block, with its first 12 characters and its reason
	// (T-22 (3), R-055); a block is keyed by its commit and its first time, so the same commit held again later rings.
	// It rings once BLOCKED_AFTER runs held it: a land the first run met between its merge and its marker write is
	// published by the next one and raises no alarm (Decision 14, F3). A diverged block is no held commit: it rings as
	// publish:diverged, with the published commit the agents' main left, keyed alike, so once per divergence (R-156).
	{
		from: "copy",
		kind: "blocked",
		event: "uncovered-commit",
		subject: "<commit> <reason>",
		about: `a commit the owner channel holds from publication, once ${BLOCKED_AFTER} runs held it`,
		of: ({ blocked }) =>
			blocked === null || blocked.reason === "diverged" || blocked.runs < BLOCKED_AFTER
				? undefined
				: {
						subject: `${blocked.sha.slice(0, TIP_CHARACTERS)} ${blocked.reason}`,
						at: `${blocked.sha}/${blocked.since}`,
					},
	},
	{
		from: "copy",
		kind: "diverged",
		event: "publish:diverged",
		subject: "<commit>",
		about: `the agents' main left the published commit it names, once ${BLOCKED_AFTER} runs found it`,
		of: ({ blocked }) =>
			blocked === null || blocked.reason !== "diverged" || blocked.runs < BLOCKED_AFTER
				? undefined
				: { subject: blocked.sha.slice(0, TIP_CHARACTERS), at: `${blocked.sha}/${blocked.since}` },
	},
	// The owner channel's failed runs of a project ring once per run of UNWATCHED_AFTER in a row, the main watcher's
	// count, keyed by the first of them (Decision 12 (7)).
	{
		from: "copy",
		kind: "failed",
		event: "publish:failed",
		about: `${UNWATCHED_AFTER} failed runs of the owner channel in a row, once per such run`,
		of: ({ failures }) =>
			failures === null || failures.runs < UNWATCHED_AFTER ? undefined : { subject: undefined, at: failures.since },
	},
	// Each engine the seat sweep found outside every job's scope and every live coordinator's scope rings once per pid
	// and start time (A-029), with the fixed fields alone: the project `seat`, the event and the pid, never its command
	// (A-066); `limen seat sweep --status` over SSH gives the rest.
	{
		from: "report",
		kind: "engine",
		event: "unattributed-engine",
		subject: "<pid>",
		about: "an engine outside every job's and every live coordinator's scope, once per pid and start time",
	},
	// A lost login of the agents' Claude Code, which every job and coordinator turn fails on, rings once per run of
	// failures, an expired token only once engine work could not renew it (A-108, R-192 Decisions 1 and 3). The line
	// holds the code alone; the poll's journal and the docs hold the command that renews the login (Decision 2).
	{
		from: "usage",
		kind: "login",
		event: "login",
		subject: "<code>",
		about: "a lost login of the agents' Claude Code, by the code of the failed request, once per run of failures",
	},
	// A project whose finished jobs' wakes wait with no live coordinator rings once its oldest waits past the grace,
	// naming that job, and once more only after a coordinator started (A-033, R-132 Decision 6).
	{
		from: "project",
		kind: "no-coordinator",
		event: "no-coordinator",
		subject: "<job id>",
		about: "the oldest finished job whose wake waits past the grace with no live coordinator; once until one starts",
	},
	// A question to the owner that is still open its project's grace after it was asked rings once, naming the job that
	// asked it, or the coordinator's question by its number: one the coordinator answers from the sources first rings
	// nothing (T-05 (2), (3); R-068 Decision 3).
	{
		from: "question",
		kind: "escalation",
		event: "escalation",
		subject: "<job id or Q-NNN>",
		about: "a question to the owner still open its project's grace after it was asked, once",
	},
	// A research question that ends `failed` rings once, as a failed job does, `failed:<kind>` with its folder: one the
	// 5-hour limit stopped again after Limen's 3 resumes rings `failed:quota-exhausted` (A-016 (5), R-216).
	{
		from: "research",
		kind: "research-failed",
		word: "failed:<kind>",
		subject: "<folder>",
		about: "a research question that ended failed, once",
		of: ({ state, failure, folder }) =>
			state === "failed" ? { event: `failed:${failure?.kind ?? "unknown"}`, at: folder } : undefined,
	},
	// A wait after the 5-hour limit whose run's end holds no reset rings `failed:quota` with the folder at once, once for
	// that end, as a job's `quota` failure with no reset does (`quotaRings`), A-016 (4)'s "notify me once"; the question
	// still waits for a usage reading to name the reset. A wait with a known reset rings nothing: the research step
	// queues the question again itself (R-216).
	{
		from: "research",
		kind: "research-no-reset",
		word: "failed:quota",
		subject: "<folder>",
		about: "a research question that waits after the subscription limit with no reset read, once per end",
		of: ({ quota, folder }) =>
			quota === undefined || quota.resetAt !== null
				? undefined
				: { event: "failed:quota", at: `${folder}/${quota.run}/${quota.endedAt}` },
	},
	// A published commit whose check runs failed rings once per record the seat sweep's checks step wrote, keyed by the
	// commit, with its first 12 characters (D-154, R-122); a commit that passed has no record.
	{
		from: "checks",
		kind: "check-failed",
		event: "check:failed",
		subject: "<commit>",
		about: "a published commit whose GitHub Actions check runs failed, once per commit",
		of: ({ records }) => records.map(({ sha }) => ({ subject: sha.slice(0, TIP_CHARACTERS), at: sha })),
	},
	// The checks step's failed GitHub reads ring once per run of UNWATCHED_AFTER in a row, keyed by the first, as the owner
	// channel's failed runs do, so a token that lost `Actions: read` does not stop the check silently (R-122 Decision 7).
	{
		from: "checks",
		kind: "check-unread",
		event: "check:unread",
		about: `${UNWATCHED_AFTER} failed reads of the check runs in a row, once per such run`,
		of: ({ state }) => {
			const failures = state?.failures ?? null;
			return failures === null || failures.reads < UNWATCHED_AFTER
				? []
				: [{ subject: undefined, at: `unread/${failures.since}` }];
		},
	},
];
const RECORD_EVENTS = EVENTS.filter((each): each is RecordEvent => each.from === "record");
const COPY_EVENTS = EVENTS.filter((each): each is CopyEvent => each.from === "copy");
const CHECK_EVENTS = EVENTS.filter((each): each is CheckEvent => each.from === "checks");
const RESEARCH_EVENTS = EVENTS.filter((each): each is ResearchEvent => each.from === "research");
/**
 * The project an alert of the seat sweep's report or of the usage reading names: the seat, as both are the account's,
 * not a project's.
 */
const SEAT_PROJECT = "seat";

/**
 * Each event as the docs' alert section shows it (src/doc-sections.ts, A-084): its alert's words, with `<project>` for
 * the project folder's base name and a placeholder for what follows the event's word, and what the event is.
 */
export function alertEvents(): ReadonlyArray<{ readonly line: string; readonly about: string }> {
	return EVENTS.map((each) => {
		const project = each.from === "report" || each.from === "usage" ? SEAT_PROJECT : "<project>";
		const word = "event" in each ? each.event : each.word;
		return {
			line: [project, word, ...(each.subject === undefined ? [] : [each.subject])].join(" "),
			about: each.about,
		};
	});
}

/**
 * One event to report: the root of its project, or the name of a watched one; its kind; its key, `<project
 * path>/<job id>/<kind>` or `<project>/main/<time of the occurrence>/<kind>`; and its line.
 */
type Alert = { readonly root: string; readonly kind: string; readonly key: string; readonly line: string };
/**
 * What a pass over the projects found: how many it read and their roots, the roots whose jobs it listed, their events,
 * what it could not read, and the registries it read and those in homes it cannot enter.
 */
type Scan = {
	projects: number;
	readonly roots: string[];
	readonly listed: string[];
	readonly alerts: Alert[];
	readonly problems: string[];
	readonly read: string[];
	readonly closed: string[];
	/** The ISO times at which the job records it read say a job started or ended: Limen's engine work (R-192). */
	readonly work: string[];
	/** The registries, and the registered roots, the account can see but cannot read. */
	unreadableRegistries: number;
	unreadableRoots: number;
};
/** The topic once a run has read it, so that no text of the run can name it. */
type Secret = { topic?: string };

/** The tool's exit code and its text; only the entry point sets the code. */
export async function runAlerts(input: AlertsInput): Promise<SeatOutcome> {
	const said: string[] = [];
	const secret: Secret = {};
	const hidden = (text: string) => (secret.topic === undefined ? text : text.split(secret.topic).join("<topic>"));
	const stdout = () => hidden(said.map((line) => `${printable(line, "escape")}\n`).join(""));
	return toolOutcome(
		async () => {
			await perform(input, said, secret);
			return { code: 0, stdout: stdout(), stderr: "" };
		},
		(failure) => ({ code: failure.code, stdout: stdout(), stderr: hidden(failure.stderr) }),
	);
}

async function perform(input: AlertsInput, said: string[], secret: Secret): Promise<void> {
	const [command, ...rest] = input.args;
	switch (command) {
		case "run":
			if (rest.length > 0) {
				throw usage("BAD_ARGUMENT", `run takes no arguments (given: ${rest.join(" ")})`);
			}
			return alertRun(input, said, secret);
		case "install":
			return install(input, accountArgument(rest), said);
		case "units":
			return refreshUnits(input, accountArgument(rest), said);
		default:
			throw command === undefined
				? usage("BAD_ARGUMENT", "no subcommand")
				: usage("UNKNOWN_COMMAND", `unknown subcommand ${JSON.stringify(command)}`);
	}
}

/**
 * A usage error (exit 2) with the code `code`: what is wrong, `why`, then the usage lines, which are its step, so no
 * other step follows them (R-225 `outcome.md`, Deviation 2).
 */
function usage(code: string, why: string): Refusal {
	return usageError(code, `${why}\n${USAGE}`);
}

/** The account of `--account <name>`, the only flag of `install` and `units`. */
function accountArgument(rest: readonly string[]): string {
	const [flag, name] = rest;
	if (rest.length !== 2 || flag !== "--account" || name === undefined) {
		throw usage(
			"BAD_ARGUMENT",
			`expected --account <account> (given: ${rest.length === 0 ? "nothing" : rest.join(" ")})`,
		);
	}
	if (!accountName(name)) {
		throw usage(
			"BAD_ACCOUNT_NAME",
			`${JSON.stringify(name)} is not a system account name (lower-case letters, digits, - and _)`,
		);
	}
	return name;
}

/** What the state folder held when a run began: the reported events and the read projects, each undefined if none. */
type State = { readonly reported: readonly string[] | undefined; readonly listed: readonly string[] | undefined };
/** The sends of one run: the topic, the state folder, the record of what was sent, and the lines of the run. */
type Sender = {
	readonly topic: string;
	readonly folder: string;
	known: Set<string>;
	readonly said: string[];
	readonly unsent: string[];
};

/**
 * One run of the service: every event of every project it can read, then the `main` watcher's (D-117). A project it
 * reads for the first time, every project on its first run included, has its present events recorded as reported and
 * none sent (A-054, D-090); the other projects send each new event, recorded only after ntfy took it. The watcher runs
 * whatever the registries gave, since no file the agents' account writes may stop it (D-117 (3)). What it cannot read
 * or send is named once every other project is done, so one damaged record never stops the rest (z. 10).
 */
async function alertRun(input: AlertsInput, said: string[], secret: Secret): Promise<void> {
	const credentials = credentialsFolder(input.env);
	secret.topic = await credentialTopic(credentials);
	const folder = stateFolder(input.env);
	const state: State = { reported: await stateLines(folder, REPORTED), listed: await stateLines(folder, PROJECTS) };
	const scan = await scanProjects(input.passwd, input.now());
	const events = RECORD_EVENTS.map((event) =>
		counted(scan.alerts.filter(({ kind }) => kind === event.kind).length, event.counted),
	);
	said.push(`read ${counted(scan.projects, "project")}: ${events.join(", ")}`);
	const sender: Sender = { topic: secret.topic, folder, known: new Set(state.reported ?? []), said, unsent: [] };
	const problems = [...scan.problems];
	// A run that reads nothing would exit 0 every minute while no failure reaches the phone (T-01), and a first run
	// would record nothing, so the failures already there would ring once the projects are readable.
	if (scan.projects === 0) {
		problems.push(noProjectRead(scan, input.passwd));
	} else {
		const { read, known } = await recordFirstReads(folder, state, scan, said);
		sender.known = known;
		await sendNew(
			sender,
			scan.alerts.filter(({ root }) => read.has(root)),
		);
	}
	const registered = scan.roots.map((root) => basename(root));
	const now = input.now();
	// The watch keeps a deletion's or a run of failures' state until this record holds its line (D-146 (4)), and asks
	// it by `mainAlert`'s key, the one rule for the key of a `main` event (T-25 (1)).
	const sent = (event: MainEvent) => sender.known.has(mainAlert(event).key);
	const path = input.env.PATH;
	const watch = await watchMain({ credentials, state: folder, path, run: input.run, now, registered, sent });
	said.push(...watch.said);
	problems.push(...watch.problems);
	const copies = await copyAlerts(input.copyFolder);
	problems.push(...copies.problems);
	const reports = await reportAlerts(scan.read);
	problems.push(...reports.problems);
	const logins = await loginAlerts(scan, now);
	problems.push(...logins.problems);
	const alerts = [...watch.events.map(mainAlert), ...copies.alerts, ...reports.alerts, ...logins.alerts];
	await sendUnreadAlerts(sender, scan.projects === 0 ? state : undefined, alerts);
	endRun(problems, sender.unsent);
}

/**
 * The alerts of the seat sweep's report of foreign work beside each registry of `registries`, the registries the run
 * read, so in the agents' Limen home (R-060): one for each engine it names, keyed by the report, the pid and the start
 * time, so an engine rings once. The alerts' account reads the report by its mode through the passage the install
 * grants (`grantsOf`). A home with no report, as before the sweep's first run, holds none; a report that does not read
 * is named and fails the run, and the other alerts still go.
 */
async function reportAlerts(
	registries: readonly string[],
): Promise<{ readonly alerts: Alert[]; readonly problems: string[] }> {
	const alerts: Alert[] = [];
	const problems: string[] = [];
	const report = EVENTS.find((each): each is ReportEvent => each.from === "report");
	if (report === undefined) {
		throw internalFailure("the list of events holds no event of the report of foreign work");
	}
	for (const path of registries.map((registry) => foreignWorkFile(dirname(registry)))) {
		const read = await readForeignWork(path);
		if (read instanceof LimenError) {
			problems.push(`cannot read the report of foreign work ${path}: ${reason(read)}`);
			continue;
		}
		for (const { pid, born } of read?.engines ?? []) {
			const key = `${path}/${pid}/${born}/${report.event}`;
			const line = alertLine(SEAT_PROJECT, report.event, String(pid));
			alerts.push({ root: SEAT_PROJECT, kind: report.kind, key, line });
		}
	}
	return { alerts, problems };
}

/**
 * The alerts of the usage poll's reading beside each registry the scan read, so in the agents' Limen home (A-108,
 * R-192): one `seat login <code>` for each failure of the account's login (`LOGIN_CODES`), with the code alone, keyed
 * by the reading, the code and its occurrence (`loginOccurrence`). The alerts' account reads the file as it reads the
 * report of foreign work beside it, by its mode through the passage the install grants (`grantsOf`). A home with no
 * reading holds none; a reading that does not read is named and fails the run, and the other alerts still go.
 */
async function loginAlerts(scan: Scan, now: Date): Promise<{ readonly alerts: Alert[]; readonly problems: string[] }> {
	const alerts: Alert[] = [];
	const problems: string[] = [];
	const login = EVENTS.find((each): each is UsageEvent => each.from === "usage");
	if (login === undefined) {
		throw internalFailure("the list of events holds no event of the usage reading");
	}
	for (const path of scan.read.map((registry) => usageFile(dirname(registry)))) {
		const read = await readUsage(path);
		if (read instanceof LimenError) {
			problems.push(`cannot read the usage reading ${path}: ${reason(read)}`);
			continue;
		}
		const code = LOGIN_CODES.find((each) => each === read?.failure?.code);
		if (read === undefined || code === undefined) {
			continue;
		}
		const occurrence = await loginOccurrence(read, code, { scan, now, problems });
		if (occurrence !== undefined) {
			const key = `${path}/${code}/${occurrence}/${login.event}`;
			alerts.push({ root: SEAT_PROJECT, kind: login.kind, key, line: alertLine(SEAT_PROJECT, login.event, code) });
		}
	}
	return { alerts, problems };
}

/** What the run knows when it weighs a login failure: its scan, its time, and the list of what it could not read. */
type LoginRun = { readonly scan: Scan; readonly now: Date; readonly problems: string[] };

/**
 * The occurrence of the login failure `code` of `reading` that its alert is keyed by; undefined when it rings nothing.
 * A login that is missing, does not read or is refused fails whatever runs, so it rings at once, by the last reading
 * that succeeded, or `none`, so once per run of failures (R-192 Decision 3). An expired token is also the reading of an
 * idle seat, which Claude Code renews before its next request, so it rings only once Limen started engine work after
 * its expiry (`workAfter`), by that expiry, so once per token (Decision 1); a reading the poll wrote before R-192
 * holds no expiry and rings nothing.
 */
async function loginOccurrence(reading: UsageReading, code: LoginCode, run: LoginRun): Promise<string | undefined> {
	if (code !== "TOKEN_EXPIRED") {
		return reading.readAt ?? "none";
	}
	const expiredAt = reading.failure?.expiredAt;
	return expiredAt !== undefined && (await workAfter(expiredAt, run)) ? expiredAt : undefined;
}

/**
 * Whether Limen started engine work after the ISO time `expiredAt` and at least `RENEWAL_GRACE` before the run's
 * time: a job record the scan read whose start or end, or the last coordinator registration of a registered project
 * whose start, lies between the two. The registrations are read only when no record settles it, and one that does not
 * read is named in the run's problems, as the alert of a project with no coordinator names it.
 */
async function workAfter(expiredAt: string, { scan, now, problems }: LoginRun): Promise<boolean> {
	const [after, until] = [Date.parse(expiredAt), now.getTime() - RENEWAL_GRACE];
	const between = (at: string) => Date.parse(at) > after && Date.parse(at) <= until;
	if (scan.work.some(between)) {
		return true;
	}
	for (const root of scan.roots) {
		const channel = `cannot read the coordinator registration of ${root}`;
		const last = await bestEffort(problemSink(problems), channel, () => lastRegistration(root));
		if (last !== undefined && between(last.registration.startedAt)) {
			return true;
		}
	}
	return false;
}

/**
 * The alerts of the owner channel's state files in `folder` (R-055): each event of `COPY_EVENTS` a state holds, keyed
 * by the state file and the time of its occurrence. The folder is the owner channel's, readable by every account, so
 * it needs no grant; one that does not exist holds none. A state file that cannot be read is named and fails the run,
 * and the others still alert.
 */
async function copyAlerts(folder: string): Promise<{ readonly alerts: Alert[]; readonly problems: string[] }> {
	const alerts: Alert[] = [];
	const problems: string[] = [];
	const sink = problemSink(problems);
	const files = await bestEffort(sink, `cannot read the folder of the copies ${folder}`, () => copyStateFiles(folder));
	for (const file of files ?? []) {
		const copy = await bestEffort(sink, `cannot read the owner channel's state ${file}`, () => readCopyState(file));
		for (const { kind, event, of } of COPY_EVENTS) {
			const found = copy === undefined ? undefined : of(copy);
			if (copy !== undefined && found !== undefined) {
				const key = `${basename(file)}/${found.at}/${event}`;
				alerts.push({ root: copy.project, kind, key, line: alertLine(copy.project, event, found.subject) });
			}
		}
	}
	return { alerts, problems };
}

/**
 * Sends each of `alerts` the record of what was sent lacks, and records each once ntfy took it. A send is the alert's
 * delivery, a side channel of the run (T-01): one ntfy did not take, by its answer or by a post that failed, is a line
 * of `unsent`, which ends the run as ALERT_UNSENT (`endRun`), and the next run sends it again.
 */
async function sendNew(sender: Sender, alerts: readonly Alert[]): Promise<void> {
	const unsent: SideFailureSink = {
		add: ({ channel, error }) => {
			sender.unsent.push(`not sent: ${channel} (${reason(error)})`);
		},
	};
	for (const alert of alerts) {
		if (sender.known.has(alert.key)) {
			continue;
		}
		const answer = await bestEffort(unsent, alert.line, () => post(sender.topic, alert.line));
		if (answer?.ok) {
			sender.known.add(alert.key);
			await saveLines(sender.folder, REPORTED, sender.known);
			sender.said.push(`sent: ${alert.line}`);
		} else if (answer !== undefined) {
			sender.unsent.push(`not sent: ${alert.line} (ntfy answered ${answer.status})`);
		}
	}
}

/**
 * Sends the alerts of the `main` events and of the owner channel's states that no run has sent. They pass no first
 * read (A-054): a watcher's first run holds each tip and raises nothing, and a block or a run of failures is the owner
 * channel's news, so an event is always news. `unread`, the state of a run that read no project, is checked first: when
 * no run ever read one, the empty list of read projects is written before any send writes `reported`, so a later run
 * still takes every project it reads as a first read, not as one of R-033's state that `recordFirstReads` sends from.
 */
async function sendUnreadAlerts(sender: Sender, unread: State | undefined, all: readonly Alert[]): Promise<void> {
	const alerts = all.filter(({ key }) => !sender.known.has(key));
	if (alerts.length > 0 && unread !== undefined && unread.reported === undefined) {
		await saveLines(sender.folder, PROJECTS, new Set());
	}
	await sendNew(sender, alerts);
}

/**
 * The alert of a `main` event (D-117 (5)): `<project> main:<kind>` and, for a forced update or a deletion, the tip as
 * its first 12 characters, keyed by the time of its occurrence (R-106 Decision 9), so each forced update, deletion or
 * run of failures rings once, a tip rung before included (D-117 (4)).
 */
function mainAlert(event: MainEvent): Alert {
	const kind = EVENTS.find((each): each is WatchEvent => each.from === "main" && each.kind === event.kind);
	if (kind === undefined) {
		throw internalFailure(`the list of events holds no main:${event.kind}`);
	}
	return {
		root: event.project,
		kind: event.kind,
		key: `${event.project}/main/${event.at}/${event.kind}`,
		line: alertLine(event.project, kind.event, kind.namesTip ? event.tip?.slice(0, TIP_CHARACTERS) : undefined),
	};
}

/**
 * D-090 (1), A-054: a project the alerts read for the first time, one whose jobs this run listed and that is not in
 * the list of read projects, has its present events recorded as reported, none sent, and then joins the list. A first
 * run, with no reported events, has read no project yet; R-033's state, reported events and no list, has read every
 * project of this run. The events are written before the list, so a run that stops between the two reads the project
 * as new again and sends nothing old. Returns the projects read before this run, whose new events it sends, and the
 * reported events.
 */
async function recordFirstReads(
	folder: string,
	state: State,
	scan: Scan,
	said: string[],
): Promise<{ readonly read: ReadonlySet<string>; readonly known: Set<string> }> {
	const read = new Set(state.reported === undefined ? [] : (state.listed ?? scan.listed));
	const first = [...new Set(scan.listed.filter((root) => !read.has(root)))];
	const present = scan.alerts.filter(({ root }) => !read.has(root));
	const known = new Set([...(state.reported ?? []), ...present.map(({ key }) => key)]);
	if (state.reported === undefined || present.length > 0) {
		await saveLines(folder, REPORTED, known);
	}
	if (state.listed === undefined || first.length > 0) {
		await saveLines(folder, PROJECTS, new Set([...read, ...first]));
	}
	if (first.length > 0) {
		said.push(
			`first read of ${counted(first.length, "project")}: ${counted(present.length, "event")} recorded as reported, none sent (A-054)`,
		);
	}
	return { read, known };
}

/** The one line that says why a run read no project: what the registries of the password file gave it. */
function noProjectRead(scan: Scan, passwd: string): string {
	// What could not be read comes first: on the seat `/root/.limen/projects` is always closed, so a closed home or an
	// empty registry beside an unreadable one is not the cause (review round 2, G1).
	const unreadable = [
		...(scan.unreadableRegistries > 0 ? [counted(scan.unreadableRegistries, "registry", "registries")] : []),
		...(scan.unreadableRoots > 0 ? [counted(scan.unreadableRoots, "registered project")] : []),
	];
	if (unreadable.length > 0) {
		return `read no project: could not read ${unreadable.join(" and ")} (named above)`;
	}
	if (scan.read.length > 0) {
		return `read no project: no line of the registries ${scan.read.join(", ")} names a folder with .limen/`;
	}
	if (scan.closed.length > 0) {
		return `read no project: every registry is in a home this account cannot enter (${scan.closed.join(", ")})`;
	}
	return `read no project: no home directory of ${passwd} holds a project registry (~/.limen/projects)`;
}

/**
 * Ends a run with RUN_INCOMPLETE (exit 4) when something could not be read, else with ALERT_UNSENT (exit 3) when an
 * alert could not be sent; the next run tries again.
 */
function endRun(problems: readonly string[], unsent: readonly string[]): void {
	if (problems.length > 0) {
		throw environmentError(
			"RUN_INCOMPLETE",
			`${[...problems, ...unsent].join("\n")}; check each path above; when the alerts account lacks a read right, as root: ${INSTALL}`,
		);
	}
	if (unsent.length > 0) {
		throw new LimenError({
			class: "transient",
			code: "ALERT_UNSENT",
			message: `${unsent.join("\n")}; the next run of ${ALERTS_SERVICE} sends them again`,
			next: null,
		});
	}
}

/** Root's start of the service, which hands it its credentials and its state folder. */
const START = `as root: systemctl start ${ALERTS_SERVICE}`;

/**
 * The folder where systemd gives the service its credentials, the topic (A-066) and the `main` watcher's entries
 * (D-117 (3)); no variable can name another source, so a run outside the service ends with NOT_IN_SERVICE (exit 4).
 */
function credentialsFolder(env: NodeJS.ProcessEnv): string {
	const folder = env.CREDENTIALS_DIRECTORY;
	if (!folder) {
		throw environmentError(
			"NOT_IN_SERVICE",
			`CREDENTIALS_DIRECTORY is not set: the alerts read their ntfy topic only from the credential topic that ${ALERTS_SERVICE} loads from ${TOPIC_FILE}; run them as their service, ${START}`,
		);
	}
	return folder;
}

/**
 * The topic of the credential `topic` in the credentials folder `folder` (A-066); a credential it cannot read ends with
 * PATH_UNREADABLE, and one that holds no topic with CREDENTIAL_INVALID (exit 4 each).
 */
async function credentialTopic(folder: string): Promise<string> {
	const path = join(folder, "topic");
	let text: string;
	try {
		text = await readFile(path, "utf8");
	} catch (error) {
		throw environmentError(
			"PATH_UNREADABLE",
			`cannot read the credential ${path}: ${reason(error)}; check ${TOPIC_FILE}, then ${START}`,
		);
	}
	const topic = text.trim();
	if (!TOPIC.test(topic)) {
		throw environmentError(
			"CREDENTIAL_INVALID",
			`the credential ${path} holds no ntfy topic name (1 to 64 letters, digits, - or _); as root, write the topic into ${TOPIC_FILE}, then ${START}`,
		);
	}
	return topic;
}

/**
 * The service's own state folder, which systemd makes for `StateDirectory=` and names in `STATE_DIRECTORY`; a run
 * outside the service ends with NOT_IN_SERVICE (exit 4).
 */
function stateFolder(env: NodeJS.ProcessEnv): string {
	const folder = env.STATE_DIRECTORY;
	if (!folder) {
		throw environmentError(
			"NOT_IN_SERVICE",
			`STATE_DIRECTORY is not set: the alerts keep the events they reported in the state folder of ${ALERTS_SERVICE}; run them as their service, as root: systemctl start ${ALERTS_SERVICE}`,
		);
	}
	return folder;
}

/** The lines of the state file `name`, the reported events or the read projects; undefined before a run wrote it. */
async function stateLines(folder: string, name: string): Promise<readonly string[] | undefined> {
	const path = join(folder, name);
	try {
		return (await readFile(path, "utf8")).split("\n").filter(Boolean);
	} catch (error) {
		if (missingPath(error)) {
			return undefined;
		}
		throw unreadablePath(path, error, `check the state folder ${folder}`);
	}
}

/**
 * Writes `lines`, sorted, as the state file `name`, readable by the alerts' account alone; a write that fails ends the
 * run with STEP_FAILED (exit 4).
 */
async function saveLines(folder: string, name: string, lines: ReadonlySet<string>): Promise<void> {
	const path = join(folder, name);
	const sorted = [...lines].sort();
	try {
		await atomicWrite(path, sorted.length > 0 ? `${sorted.join("\n")}\n` : "", { mode: 0o600 });
	} catch (error) {
		throw environmentError("STEP_FAILED", `cannot write ${path}: ${reason(error)}; check the state folder ${folder}`);
	}
}

/** Every event of every project of the registries the account can read; what it cannot read goes to `problems`. */
async function scanProjects(passwd: string, now: Date): Promise<Scan> {
	const scan: Scan = {
		projects: 0,
		roots: [],
		listed: [],
		alerts: [],
		problems: [],
		read: [],
		closed: [],
		work: [],
		unreadableRegistries: 0,
		unreadableRoots: 0,
	};
	// Each root counts once, however many registries list it, whether it is read or cannot be (D-090 (2)).
	const seen = new Set<string>();
	for (const path of registryPaths(await requiredText(passwd, `systemctl start ${ALERTS_SERVICE}`))) {
		const read = await readRegistry(path);
		if (read.kind === "absent") {
			continue;
		}
		// A home the account cannot enter holds no registry of its own to read; the install opened the agents' one.
		if (read.kind === "closed") {
			scan.closed.push(path);
			continue;
		}
		if (read.kind === "unreadable") {
			scan.unreadableRegistries += 1;
			scan.problems.push(`cannot read the registry ${path}: ${reason(read.error)}`);
			continue;
		}
		scan.read.push(path);
		for (const line of read.lines) {
			if (seen.has(line.root) || !(line.kind === "unreadable" || line.kind === "project")) {
				continue;
			}
			seen.add(line.root);
			if (line.kind === "unreadable") {
				scan.unreadableRoots += 1;
				scan.problems.push(`cannot read the project ${line.root}: ${reason(line.error)}`);
			} else {
				scan.projects += 1;
				scan.roots.push(line.root);
				await projectAlerts(line.root, scan, now);
			}
		}
	}
	return scan;
}

/** The events of the project at `root`, from its records, read-only (T-04); a root whose jobs it lists is `listed`. */
async function projectAlerts(root: string, scan: Scan, now: Date): Promise<void> {
	const jobs = join(root, ".limen", "jobs");
	// What the run cannot read of a project is named once every other project is done (z. 10), so each read goes
	// through the run's list of problems, which it ends with (`endRun`, T-01).
	const sink = problemSink(scan.problems);
	const names = await bestEffort(sink, `cannot read the project ${root}`, () => jobFolderNames(jobs));
	if (names === undefined) {
		return;
	}
	scan.listed.push(root);
	const records = new Map<string, JobRecord>();
	for (const name of names) {
		const dir = join(jobs, name);
		// A folder an older Limen wrote holds no record yet, and the migration makes it history (D-057 (4)).
		if (unmigratedFolder(dir)) {
			continue;
		}
		const record = await bestEffort(sink, `cannot read the record of ${dir}`, () => readRecord(dir));
		if (record !== undefined) {
			records.set(name, record);
		}
	}
	// The newest record on each worktree, from the records that read, tells a job that a continuation took over (D-100).
	const reader: JobReader = {
		jobs: async () => [...records.keys()],
		record: async (dir) => records.get(basename(dir)),
	};
	const newest = await newestOnWorktree(root, reader);
	for (const record of records.values()) {
		scan.work.push(...[record.startedAt, record.finishedAt].filter((at): at is string => at !== null));
		// A record the migration wrote is history, which no alert answers (D-057 (4)).
		if (record.migrated !== undefined) {
			continue;
		}
		for (const { kind, of } of RECORD_EVENTS) {
			const event = of(record, record.worktree === null ? undefined : newest(record.worktree));
			if (event !== undefined) {
				const key = `${root}/${record.id}/${kind}`;
				scan.alerts.push({ root, kind, key, line: alertLine(root, event, record.id) });
			}
		}
	}
	const waiting = await bestEffort(sink, `cannot tell whether the wakes of ${root} wait for a coordinator`, () =>
		noCoordinatorAlert(root, records, now),
	);
	scan.alerts.push(...(waiting === undefined ? [] : [waiting]));
	const questions = `cannot read the questions to the owner of ${root}`;
	scan.alerts.push(...((await bestEffort(sink, questions, () => escalationAlerts(root, reader, now))) ?? []));
	const research = `cannot read the research questions of ${root}`;
	scan.alerts.push(...(bestEffortSync(sink, research, () => researchAlerts(root)) ?? []));
	checkAlerts(root, scan);
}

/**
 * The alerts of the project's research questions (A-016 (4), (5), R-216): each event of `RESEARCH_EVENTS` a question's
 * record holds, keyed by the project, the occurrence the event names, the question's folder and for a wait the run and
 * the end time of the end it waits after, and the event's kind, so each rings once, with the folder as its subject, as
 * a job's failure names the job's id. The account reads `.limen/research/` and its records by their own modes through
 * the passage the install grants to `.limen`, as it reads `.limen/questions/`; a project with no question holds none,
 * and a record that does not read throws.
 */
function researchAlerts(root: string): Alert[] {
	const alerts: Alert[] = [];
	for (const record of questionRecords(root)) {
		for (const { kind, of } of RESEARCH_EVENTS) {
			const found = of(record);
			if (found !== undefined) {
				const key = `${root}/research/${found.at}/${kind}`;
				alerts.push({ root, kind, key, line: alertLine(root, found.event, record.folder) });
			}
		}
	}
	return alerts;
}

/**
 * The alerts of the project's open questions to the owner (T-05 (3), A-066, R-068): each one still open the project's
 * grace (`wakeGraceMs`) after it was asked rings once, keyed by the job that asked it, or the coordinator's question
 * by its number, which is also the alert's subject. The job records come from `reader`, the records this run read, and
 * the coordinator's questions from `.limen/questions/`, by their own modes, as the jobs' records are read; the grace is
 * read only for a project with an open question. An escalation rings until the owner resolved it: the account lists no
 * lane of `spec/`, so one whose ticket left `planned/` and `active/` rings at most once, by its key (R-178 Decision
 * (10)). A question file or a limits file that does not read throws.
 */
async function escalationAlerts(root: string, reader: JobReader, now: Date): Promise<Alert[]> {
	const open = await openQuestions(root, reader, "skip");
	if (open.length === 0) {
		return [];
	}
	const grace = wakeGraceMs(root);
	const kind = EVENTS.find((each): each is QuestionEvent => each.from === "question");
	if (kind === undefined) {
		throw internalFailure("the list of events holds no event of a question");
	}
	return open
		.filter(({ question }) => now.getTime() - Date.parse(question.asked) >= grace)
		.map(({ question, job }) => {
			const subject = job?.id ?? question.id;
			return {
				root,
				kind: kind.kind,
				key: `${root}/${subject}/${kind.kind}`,
				line: alertLine(root, kind.event, subject),
			};
		});
}

/**
 * The alerts of the project's `.limen/checks/` (R-122): each event of `CHECK_EVENTS` it holds, keyed by the project and
 * the commit or the first failed read. The account reads the folder and its files by their own modes, 0755 and 0644,
 * through the passage the install grants to `.limen` (Decision 6). A project with no folder holds none; a record or a
 * state that does not read is named and fails the run, and the other alerts still go.
 */
function checkAlerts(root: string, scan: Scan): void {
	const records: CheckRecord[] = [];
	const sink = problemSink(scan.problems);
	const state = bestEffortSync(sink, `cannot read the checks of ${root}`, () => {
		for (const sha of checkRecordShas(root)) {
			const record = bestEffortSync(sink, `cannot read the check record ${sha} of ${root}`, () =>
				readCheckRecord(root, sha),
			);
			records.push(...(record === undefined ? [] : [record]));
		}
		return readChecksState(root);
	});
	for (const { kind, event, of } of CHECK_EVENTS) {
		for (const { subject, at } of of({ records, state })) {
			scan.alerts.push({ root, kind, key: `${root}/checks/${at}/${event}`, line: alertLine(root, event, subject) });
		}
	}
}

/**
 * The alert of a project whose finished jobs' wakes wait with no live coordinator (A-033, A-066; R-132 Decision 6):
 * the oldest finished job whose wake is owed (`completionOwed`), by its end, once that end is older than the project's
 * grace (`wakeGraceMs`) and while the project's registration is gone or absent. It is keyed by the start of the last
 * registration, so it rings once until a coordinator starts; the wakes themselves wait in their records for that
 * coordinator's start. The grace is read from the project's published copy (R-137), which every account reads; a
 * limits file or a registration that does not read, and a project with no copy, throw, which the run names.
 */
async function noCoordinatorAlert(
	root: string,
	records: ReadonlyMap<string, JobRecord>,
	now: Date,
): Promise<Alert | undefined> {
	let oldest: { readonly id: string; readonly at: number } | undefined;
	for (const [name, record] of records) {
		const at = Date.parse(record.finishedAt ?? "");
		const older = Number.isFinite(at) && (oldest === undefined || at < oldest.at);
		if (older && completionOwed(join(root, ".limen", "jobs", name), record)) {
			oldest = { id: record.id, at };
		}
	}
	// The limits file and the registration are read only for a project whose wakes wait at all.
	if (oldest === undefined || now.getTime() - oldest.at < wakeGraceMs(root)) {
		return undefined;
	}
	const last = await lastRegistration(root);
	if (last?.live) {
		return undefined;
	}
	const kind = EVENTS.find((each): each is ProjectEvent => each.from === "project");
	if (kind === undefined) {
		throw internalFailure("the list of events holds no event of a project");
	}
	const key = `${root}/${kind.kind}/${last?.registration.startedAt ?? "none"}`;
	return { root, kind: kind.kind, key, line: alertLine(root, kind.event, oldest.id) };
}

/**
 * The alert of D-084: `<project folder's base name> <event> <subject>`, the subject a job id or a tip, or no subject
 * (D-117 (5)), at most 100 characters (T-10). A longer line cuts the name with a visible ellipsis; a subject too long
 * for the line, which no Limen makes, keeps its end, a job id's token.
 */
export function alertLine(root: string, event: string, subject?: string): string {
	const name = [...printable(basename(root), "escape")];
	const shown = subject === undefined ? "" : printable(subject, "escape");
	const tail = [...` ${event}${subject === undefined ? "" : ` ${shown}`}`];
	if (name.length + tail.length <= LINE_LIMIT) {
		return [...name, ...tail].join("");
	}
	if (tail.length < LINE_LIMIT) {
		return [...name.slice(0, LINE_LIMIT - tail.length - 1), "…", ...tail].join("");
	}
	const head = `… ${event} …`;
	return `${head}${[...shown].slice(-(LINE_LIMIT - [...head].length)).join("")}`;
}

/** Posts `line` as the body of one ntfy message with no title; whether ntfy took it, and its status. */
async function post(topic: string, line: string): Promise<{ readonly ok: boolean; readonly status: number }> {
	const response = await fetch(`${testKnob("LIMEN_ALERTS_URL") ?? NTFY}/${topic}`, {
		method: "POST",
		body: line,
		signal: AbortSignal.timeout(SEND_TIMEOUT_MS),
	});
	await response.body?.cancel();
	return { ok: response.ok, status: response.status };
}

/**
 * Root's install (D-085): it refuses before any change unless it runs as root, the account exists and is one of the
 * alerts' own, the topic file is root's with mode 0600, the watch folder of the `main` watcher, when there is one, and
 * its entries are root's as the topic file is (seat/main-watch.ts), and every seat tool runs; then it grants the
 * account its read rights by ACL, once a registry names a project, makes the watch folder when it is absent, places and
 * verifies the units, and enables the timer. Run again, it changes nothing that is already in place.
 */
async function install(input: AlertsInput, account: string, said: string[]): Promise<void> {
	refuseUnlessRoot(input, "install");
	const passwd = await requiredText(input.passwd, `node ${SCRIPT} install --account ${account}`);
	await requireOwnAccount(alertsAccountEntry(passwd, account, input.passwd), account);
	await requireTopicFile(input);
	said.push(await checkWatchFolder(input.watchFolder, input.rootUid, INSTALL));
	for (const { probe, need } of SEAT_TOOLS) {
		const ran = input.run(probe);
		if (failed(ran)) {
			throw environmentError(
				"MISSING_TOOL",
				`${probe[0]} cannot run (${why(ran)}); ${need}; install ${probe[0]}, then ${INSTALL}`,
			);
		}
	}
	const grants = await grantsOf(passwd, input.passwd);
	for (const [rights, paths] of [
		["--x", grants.traverse],
		["r-x", grants.jobs],
		["r--", grants.registries],
	] as const) {
		if (paths.length > 0) {
			step(input.run, ["setfacl", "-m", `u:${account}:${rights}`, ...paths], `granting ${rights}`);
		}
	}
	said.push(
		`granted ${account} --x on ${counted(grants.traverse.length, "folder")}, r-x on ${counted(grants.jobs.length, "jobs folder")} and r-- on ${counted(grants.registries.length, "registry", "registries")}`,
	);
	await watchFolder(input, INSTALL, said);
	await placeUnits(input, account, said);
	step(input.run, ["systemctl", "enable", "--now", ALERTS_TIMER], "enabling the timer");
	said.push(`enabled ${ALERTS_TIMER}; its first run records the events already there and sends none (A-054)`);
}

/**
 * The units step of `seat/deploy.ts` (D-085): this version's units for the account the installed service holds, after
 * the watch folder they load, which it makes when it is absent, so a deployment never leaves the service without it.
 */
async function refreshUnits(input: AlertsInput, account: string, said: string[]): Promise<void> {
	refuseUnlessRoot(input, "units");
	const again = `node ${SCRIPT} units --account ${account}`;
	alertsAccountEntry(await requiredText(input.passwd, again), account, input.passwd);
	await watchFolder(input, again, said);
	await placeUnits(input, account, said);
}

/** Makes the watch folder of the `main` watcher, root's with mode 0700, when it is absent (seat/main-watch.ts). */
async function watchFolder(input: AlertsInput, again: string, said: string[]): Promise<void> {
	if (await makeWatchFolder(input.watchFolder, again)) {
		said.push(
			`made the watch folder ${input.watchFolder}, root's with mode 0700; no main is watched until root writes its entries`,
		);
	}
}

/** Refuses with NOT_ROOT (exit 1) unless the tool runs as root, since `command` writes root's units. */
function refuseUnlessRoot(input: AlertsInput, command: string): void {
	if (input.uid !== input.rootUid) {
		throw refused(
			"NOT_ROOT",
			`refused: ${command} writes units into ${input.unitFolder}, so it runs only as root; as root: node ${SCRIPT} ${command} --account <account>`,
		);
	}
}

/** The password file's line of the alerts' account, through the seat's one lookup (seat/accounts.ts). */
function alertsAccountEntry(passwd: string, account: string, path: string): AccountEntry {
	const create = `as root, create the alerts account, then: node ${SCRIPT} install --account ${account}`;
	return accountEntry(passwd, account, path, create);
}

/**
 * G2: the alerts run on an account of their own, which reads the records and writes none of them. Root's account
 * writes everything, and an agents' account, whose home holds a Limen registry, writes the records it would report;
 * either is refused with ACCOUNT_NOT_OWN (exit 1).
 */
async function requireOwnAccount(entry: AccountEntry, account: string): Promise<void> {
	const another = `as root, create an account for the alerts alone (useradd --system), then ${INSTALL}`;
	if (entry.uid === "0") {
		throw refused(
			"ACCOUNT_NOT_OWN",
			`refused: ${account} has uid 0, root's; the alerts run on an account of their own; ${another}`,
		);
	}
	const registry = isAbsolute(entry.home) ? registryOf(entry.home) : undefined;
	if (registry !== undefined && (await entryAt(registry)) !== undefined) {
		throw refused(
			"ACCOUNT_NOT_OWN",
			`refused: the home of ${account} holds the Limen registry ${registry}, so it is an agents' account; the alerts run on an account of their own; ${another}`,
		);
	}
}

/**
 * The topic file must be a regular file of root's with mode 0600, since systemd hands its text to the service, else
 * ROOT_FILE_UNSAFE (exit 1); one it cannot read ends with PATH_UNREADABLE (exit 4).
 */
async function requireTopicFile(input: AlertsInput): Promise<void> {
	const path = input.topicFile;
	const make = `as root, write the topic into ${path} (install -o root -g root -m 0600), then ${INSTALL}`;
	let info: Stats;
	try {
		info = await lstat(path);
	} catch (error) {
		if (missingPath(error)) {
			throw refused("ROOT_FILE_UNSAFE", `refused: the topic file ${path} is missing; ${make}`);
		}
		throw environmentError("PATH_UNREADABLE", `cannot read the topic file ${path}: ${reason(error)}; ${make}`);
	}
	if (!info.isFile() || info.uid !== input.rootUid || modeOf(info) !== "0600") {
		throw refused(
			"ROOT_FILE_UNSAFE",
			`refused: the topic file ${path} must be a regular file of root's with mode 0600; it is ${shapeOf(info, input.rootUid)}; ${make}`,
		);
	}
}

/** The paths that get each right: traverse, read and traverse (the jobs folders), read (the registries). */
type Grants = {
	readonly traverse: readonly string[];
	readonly jobs: readonly string[];
	readonly registries: readonly string[];
};

/**
 * The read rights the alerts need, by the narrowest access that reads the records: `--x` on every folder above a
 * registry, above the seat sweep's report of foreign work and the usage poll's reading beside it and above a project's
 * `.limen/jobs`, `r-x` on `.limen/jobs`, `r--` on each registry. The report and the reading are read as a record is, by
 * their own modes through that passage: the sweep and the poll write them anew at every run, so a right on the file
 * would go with the next run (R-060 Decision 6, R-192); a project's `.limen/questions/`, `.limen/checks/` and
 * `.limen/research/`, which a later command may make first, are read so too, through the passage to `.limen` (R-216).
 * Root grants them only along real paths, so that no link an agent placed moves a right onto another file. With no
 * registered project the alerts would read nothing and exit 0 every minute (T-01), so the install refuses with
 * NO_PROJECT_TO_READ (exit 1) before any grant.
 */
async function grantsOf(passwd: string, path: string): Promise<Grants> {
	const found = await grantsOfRegistries(passwd);
	if (found.projects === 0) {
		throw refused(
			"NO_PROJECT_TO_READ",
			`refused: no registry under the home directories of ${path} names a project, so the alerts would read nothing; run limen init in each project on the agents' account, then ${INSTALL}`,
		);
	}
	return found.grants;
}

/** The grants of every registry and of every registered project, and how many projects the registries name. */
async function grantsOfRegistries(passwd: string): Promise<{ readonly grants: Grants; readonly projects: number }> {
	const [traverse, jobs, registries] = [new Set<string>(), new Set<string>(), new Set<string>()];
	const again = `fix it, then ${INSTALL}`;
	let projects = 0;
	for (const path of registryPaths(passwd)) {
		const read = await readRegistry(path);
		if (read.kind === "absent") {
			continue;
		}
		if (read.kind !== "read") {
			throw environmentError("PATH_UNREADABLE", `cannot read the registry ${path}: ${reason(read.error)}; ${again}`);
		}
		await requireRealPath(path, `the registry ${path}`);
		registries.add(path);
		const beside = [foreignWorkFile(dirname(path)), usageFile(dirname(path))];
		for (const folder of [...parents(path), ...beside.flatMap(parents)]) {
			traverse.add(folder);
		}
		for (const line of read.lines) {
			if (line.kind === "unreadable") {
				throw unreadablePath(line.path, line.error, again);
			}
			if (line.kind !== "project") {
				continue;
			}
			projects += 1;
			const folder = join(line.root, ".limen", "jobs");
			// A project without `.limen/jobs/` holds no job yet, so it needs no right there.
			if ((await entryAt(folder))?.isDirectory()) {
				await requireRealPath(folder, `the jobs folder of the registered project ${line.root}`);
				jobs.add(folder);
				for (const parent of parents(folder)) {
					traverse.add(parent);
				}
			}
		}
	}
	const grants = { traverse: [...traverse].sort(), jobs: [...jobs].sort(), registries: [...registries].sort() };
	return { grants, projects };
}

/** Every folder above `path` but `/`, which every account can enter already. */
function parents(path: string): string[] {
	const found: string[] = [];
	for (let folder = dirname(path); folder !== dirname(folder); folder = dirname(folder)) {
		found.push(folder);
	}
	return found;
}

/** What is at `path`, as root sees it; undefined when nothing is; a failed read ends with PATH_UNREADABLE (exit 4). */
async function entryAt(path: string): Promise<Stats | undefined> {
	try {
		return await stat(path);
	} catch (error) {
		if (missingPath(error)) {
			return undefined;
		}
		throw unreadablePath(path, error, `fix it, then ${INSTALL}`);
	}
}

/**
 * Refuses with NOT_REAL_PATH (exit 1) a path that a symbolic link leads through: root would grant the right on what the
 * link names; a path whose real path cannot be read ends with PATH_UNREADABLE (exit 4).
 */
async function requireRealPath(path: string, what: string): Promise<void> {
	let real: string;
	try {
		real = await realpath(path);
	} catch (error) {
		throw unreadablePath(path, error, `fix it, then ${INSTALL}`);
	}
	if (real !== path) {
		throw refused(
			"NOT_REAL_PATH",
			`refused: ${what} is ${real} by its real path, and the install grants rights only along a real path; register the project by its real path (limen init in it) and remove the other line, then ${INSTALL}`,
		);
	}
}

/**
 * Places this version's units in the system manager's folder through the one placement of the seat's system units
 * (`placeSystemUnits`, seat/units.ts): only a unit whose text differs is written, both are verified with
 * `systemd-analyze verify` (D-010) when one was, and a failure puts every unit back as it was. Then it reloads the
 * manager, also when no unit changed: a reload that failed before left the written units unloaded, and the next run
 * finds them unchanged.
 */
async function placeUnits(input: AlertsInput, account: string, said: string[]): Promise<void> {
	const files = alertsUnitFiles(account);
	const written = await placeSystemUnits(input.run, input.unitFolder, files, "run the same command again");
	step(input.run, ["systemctl", "daemon-reload"], "reloading the units");
	const names = files.map((unit) => unit.file).join(" and ");
	said.push(
		written.length === 0
			? `${names} unchanged in ${input.unitFolder}; reloaded`
			: `wrote ${written.map((path) => basename(path)).join(" and ")} in ${input.unitFolder}; verified and reloaded`,
	);
}

/**
 * Runs one step of the install; a step that fails ends it with STEP_FAILED (exit 4), naming the step and what the
 * program said.
 */
function step(run: Runner, argv: readonly [string, ...string[]], doing: string): void {
	const result = run(argv);
	if (failed(result)) {
		throw environmentError(
			"STEP_FAILED",
			`${doing} failed: ${argv.join(" ")}: ${why(result)}; fix the cause, then run the same command again`,
		);
	}
}

// As in seat/deploy.ts: the entry point compares the real path of the script Node started, so a start through a
// symlinked path runs the tool too, and an import by a test runs nothing.
const started = process.argv[1];
if (started !== undefined && existsSync(started) && realpathSync(started) === fileURLToPath(import.meta.url)) {
	const outcome = await runAlerts({
		args: process.argv.slice(2),
		passwd: "/etc/passwd",
		env: process.env,
		uid: process.getuid?.() ?? -1,
		rootUid: 0,
		run: runProgram,
		unitFolder: "/etc/systemd/system",
		topicFile: TOPIC_FILE,
		watchFolder: WATCH_FOLDER,
		copyFolder: copyFolder(),
		now: () => new Date(),
	});
	process.stdout.write(outcome.stdout);
	process.stderr.write(outcome.stderr);
	process.exitCode = outcome.code;
}
