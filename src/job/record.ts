// The job record (S1+, A-019, D-057): the one module, with src/job/migration.ts for older records, that reads, writes
// and lists job records and the job archive, so that every read goes through one validator and every write through
// one lock (T-25 (1), T-27 (2)). A record changes through `transition` until its job finishes, and after that only
// through `writeMarker`, once per marker and once per step of a land, so that what a finished job left stays as it was
// (A-002; R-031, Decision 2; R-103), and through the writers of a field that comes after the job's end: the seat
// sweep's `stuck`, an owed wake, Limen's criteria runs and a review's filing (R-032, R-034, R-159, R-070). A record
// that does not read ends every reader in one BAD_DATA, whose one step names the job's worktree and branch from git's
// worktree list and the repair of the record from the job's log, never a move of the folder (D-269 (4) (b), R-237).
import {
	closeSync,
	constants,
	type Dirent,
	existsSync,
	fstatSync,
	lstatSync,
	openSync,
	readdirSync,
	readSync,
	type Stats,
} from "node:fs";
import { appendFile, type FileHandle, open, readdir, readFile, rm } from "node:fs/promises";
import { basename, dirname, join } from "node:path";
import { atomicWrite } from "../atomic-write.ts";
import {
	arrayOf,
	at,
	type BadData,
	boolean,
	checkValue,
	either,
	isoTime,
	matching,
	nullOr,
	numberIn,
	object,
	oneOf,
	parseJson,
	refusedValue,
	shownField,
	string,
	type Validator,
} from "../boundary.ts";
import { SHA1_ID, SHORT_ID } from "../git-names.ts";
import { limitValue } from "../limit-registry.ts";
import { withLock } from "../lock.ts";
import { LimenError } from "../outcome.ts";
import { BOOT_ID } from "../platform/platform.ts";
import {
	branchTip,
	type GitWorktree,
	listWorktrees,
	workspaceByEntries,
	workspaceRepositories,
} from "../project/git.ts";
import { bestEffortSync, listSink } from "../side.ts";
import { CRITERION_ID, type Criterion, FIXED_IDS, GATE_ID } from "../spec/acceptance.ts";
import { TICKET_NUMBER } from "../spec/ticket-number.ts";
import { hasCode, missingPath } from "../system-error.ts";
import { isTerminal, SESSION_ID } from "./job.ts";
import { QUOTA_RESUMES } from "./quota.ts";
import { ANSWERS, type Answer, CERTAINTIES, type Finding, type Review, WEIGHTS } from "./verdict.ts";

/** The record's schema version (D-057 (7.8)); a field added later is optional for a record of this version. */
export const RECORD_VERSION = 1;
const RECORD = "record.json";
const PROGRESS = "progress.json";
/** The exclusive claim of the terminal transition (S1+): it holds the terminal record its winner writes. */
const CLAIM = "terminal";
/** The file of the older record that marks a folder the migration has not moved yet (D-057 (6)). */
const OLD_STATE = "state";
/** The largest record and progress file a read takes; a larger one is damaged data. */
const RECORD_BYTES = limitValue("record-bytes");
const PROGRESS_BYTES = 64 * 1024;

export const JOB_STATES = ["starting", "running", "done", "failed", "stopped", "needs-decision"] as const;
/**
 * `starting`: created, its wrapper not yet running; `running`; and the terminal states, `needs-decision` the end of a
 * worker that asked the owner a question (T-05 (1), R-068).
 */
export type JobState = (typeof JOB_STATES)[number];
/**
 * Who declared a job done other than its engine: the coordinator, by `limen stop --done` (A-032, R-186). The one value
 * keeps the field data that a reader compares, never text it parses (D-243 (11)).
 */
export const DONE_BY = ["coordinator"] as const;
/**
 * The form of a group's id: a run's folder below `.limen/groups/` (src/job/group-registry.ts), and the value of a land
 * job's `landsGroup` (R-205).
 */
export const GROUP_ID = /^[a-zA-Z0-9-]+$/;
export type DoneBy = (typeof DONE_BY)[number];
/** The role of a group's team job (src/runtime/roles.ts), the word of its key in the routes file (D-254 (2)). */
export const TEAM_ROLE = "team";
/**
 * The role an older Limen gave a group's team job in its record and its run file, which R-208 renamed, since the word
 * names only the project's coordinator (T-18).
 */
const OLD_TEAM_ROLE = "coordinator";
/**
 * The role a record or a run file names, `role`, as Limen reads it: the old team role of a job of a group, `group` its
 * group's id, reads as `team`, and every other role as it is. The one mapping of R-208 Change 4, which the record's
 * reader and the run's readers take, so a record or run written before R-208 reads, shows and counts as a team's with
 * no version raise (D-079); a record with that role and no group is no team's job and keeps it.
 */
export function recordedRole<R extends string | null>(role: R, group: string | null): R | typeof TEAM_ROLE {
	return role === OLD_TEAM_ROLE && group !== null ? TEAM_ROLE : role;
}
/**
 * The kinds of a question to the owner (T-15): a decision with its options, a request with none, or the coordinator's
 * escalation of a ticket that used its review rounds, which only an action of the owner channel closes (T-05 3a,
 * R-178).
 */
export const QUESTION_KINDS = ["decision", "request", "escalation"] as const;
export type QuestionKind = (typeof QUESTION_KINDS)[number];
/** The owner channel's two resolutions of an escalation (A-015 L3, R-178 Decision (2)): one more round, or abandon. */
export const RESOLUTIONS = ["round", "abandon"] as const;
export type Resolution = (typeof RESOLUTIONS)[number];
/** How the owner resolved an escalation, which the seat sweep's escalation step writes, and when (R-178 Change 2). */
export type QuestionResolved = { readonly by: Resolution; readonly at: string };
/** A question's number in its project, from Q-001 (R-068 Change 3); the outcome's `ids.question` takes the same form. */
export const QUESTION_ID = /^Q-\d{3,}$/;
/**
 * An owner decision's entry id in its project, from D-001 (R-072), as the entries name each other and an owner's answer
 * names the entry that records it (R-180).
 */
export const DECISION_ID = /^D-\d{3,}$/;
/**
 * The answer of `limen answer` (T-05 (2)): the `path:line` of the published copy its quote stands at, the quote, the
 * commit of the copy it stood in, and when.
 */
export type QuotedAnswer = {
	readonly source: string;
	readonly quote: string;
	readonly commit: string;
	readonly at: string;
};
/**
 * The owner's answer of `limen decide --answers` (T-05 (3), R-180): the id of the decision entry that records it, the
 * owner's words that entry quotes, and when.
 */
export type OwnerAnswer = { readonly decision: string; readonly quote: string; readonly at: string };
/**
 * The answer that closes a question: a quote from main, or the owner's decision; its readers tell them apart by
 * `decision`, so the record says who answered. A file written before R-180 holds only the quoted one.
 */
export type QuestionAnswer = QuotedAnswer | OwnerAnswer;
/**
 * A question to the owner (T-05, T-15, R-068): its number, its kind, when it was asked, and each part its asker gave,
 * by the name of its flag of `limen ask`. A decision holds what is known, 2–3 options, a recommendation and its reason;
 * a job's also what it committed and what blocks it, a coordinator's the rule or the reason why the owner decides. A
 * request holds what is needed and what goes on without it. An escalation holds its ticket and its four parts: the
 * problem, what was tried, why it failed and the alternatives (A-015 L3, R-178). A coordinator's question may name the
 * open ticket it is about by its number, `ticket`, so its wait for the owner belongs to that ticket (D-204 (1), R-145
 * Decision (4)); a job's belongs to the job's ticket. `answer` closes a decision or a request, and `resolved` an
 * escalation. A question written before R-178 holds none of the escalation's fields (D-079).
 */
export type Question = {
	readonly id: string;
	readonly kind: QuestionKind;
	readonly asked: string;
	readonly question: string;
	readonly ticket?: string;
	readonly know?: string;
	readonly options?: readonly string[];
	readonly recommend?: string;
	readonly because?: string;
	readonly committed?: string;
	readonly blocked?: string;
	readonly rule?: string;
	readonly need?: string;
	readonly without?: string;
	readonly problem?: string;
	readonly tried?: string;
	readonly why?: string;
	readonly alternatives?: string;
	readonly answer?: QuestionAnswer;
	readonly resolved?: QuestionResolved;
};
/** The parts of `limen ask` that are text: which a question needs is its asker's (T-05 (1), T-15). */
export const ASK_TEXTS = ["know", "recommend", "because", "committed", "blocked", "rule", "need", "without"] as const;
/** The four parts of `limen escalate`, in A-015 L3's order (R-178 Decision (6)). */
export const ESCALATION_TEXTS = ["problem", "tried", "why", "alternatives"] as const;
/** The parts of a question that are text, each optional in the record and in a question file. */
export const QUESTION_TEXTS = [...ASK_TEXTS, ...ESCALATION_TEXTS] as const;
/**
 * The failure kinds of A-016 (1), then the two of D-095: `launch`, an end where the job's engine did not start, and
 * `internal`, an error the job's wrapper itself threw.
 */
export const FAILURE_KINDS = [
	"quota",
	"timeout",
	"tool-cap",
	"stall",
	"reaped",
	"engine-error",
	"exit",
	"signal",
	"oom",
	"queue",
	"read-only-violation",
	"quota-exhausted",
	"launch",
	"internal",
] as const;
export type FailureKind = (typeof FAILURE_KINDS)[number];
/**
 * What each failure kind means, one line each, which the docs' failure-kind section prints (src/doc-sections.ts,
 * A-084); the code that detects a failure sets its kind and its detail.
 */
export const FAILURE_KIND_MEANINGS: Readonly<Record<FailureKind, string>> = {
	quota: "the subscription limit or a rate limit stopped the engine; with a known reset, Limen resumes the job",
	timeout: "the job's time limit ran out, or its group's deadline came before its engine started",
	"tool-cap": "the job reached its cap of tool starts (`toolCalls`)",
	stall: "a tool ran while the job's scope used almost no CPU and no tool made progress (`toolStall`)",
	reaped: "Limen found the job's wrapper gone and ended the job",
	"engine-error": "the engine stopped on another error, or a Limen hook refused a Pi event of the wrong shape",
	exit: "the engine exited nonzero, and no other kind names the cause",
	signal: "a signal ended the engine with no stop request in the record",
	oom: "the job's scope counted an out-of-memory kill, and a signal or the reaper ended the job",
	queue: "the job waited in the start queue past its limit, and no engine started",
	"read-only-violation": "a job of a read-only role would end done with its worktree or branch changed",
	"quota-exhausted": "the subscription limit stopped the job again in the last resume Limen makes",
	launch: "the engine did not start, or the route's provider has no login for it",
	internal: "Limen's own code that runs the job threw an error",
};

/** The process that runs the job (A-056): written in the transition to `running`; each part null when unknown. */
export type Identity = { readonly pid: number | null; readonly born: string | null; readonly bootId: string | null };
/**
 * Why a failed job failed (A-016 (1)): the kind the code that detected the failure set, the detail, and for `quota` the
 * reset time, null when it was not read. The kind is null only in a record the migration wrote from a text no pattern
 * names (D-057 (4)).
 */
export type Failure = { readonly kind: FailureKind | null; readonly detail: string; readonly resetAt: string | null };
/** A failure as its detector passes it to the job's end: always with its kind; the reset time only for `quota`. */
export type DetectedFailure = {
	readonly kind: FailureKind;
	readonly detail: string;
	readonly resetAt?: string | null;
};
/**
 * A `kendex:rate-limit` event the job's engine received (E-9): the limit's type and its reset time, each null when the
 * event held none, and when it came.
 */
export type RateLimit = { readonly type: string | null; readonly resetAt: string | null; readonly at: string };
/**
 * A Limen hook's refusal of a Pi value of the wrong shape (T-32 (4)): the event, command or tool it came with, the field
 * and the whole message of the guard's BAD_DATA, and when.
 */
export type Refusal = { readonly event: string; readonly field: string; readonly message: string; readonly at: string };
/**
 * A side channel that failed (T-01): one of the terminal transition, written with the terminal state, or one of the
 * running job's hooks, such as the price capture at its session's start (R-129), written while it runs.
 */
export type SideFailure = { readonly channel: string; readonly message: string; readonly at: string };
export type Transition = { readonly from: JobState | null; readonly to: JobState; readonly at: string };
/** A job that waits in the seat's start queue: since when, and the wait's reason and place once decided. */
export type Queued = { readonly since: string; readonly detail: string | null; readonly ahead: number | null };
/**
 * A job's wait in the start queue, which stays once `queued` is cleared (A-036, D-072): since when it waited, when it
 * got its diagnosis and what that said, and when it left the queue, each null until then.
 */
export type QueueWait = {
	readonly since: string;
	readonly diagnosedAt: string | null;
	readonly diagnosis: string | null;
	readonly leftAt: string | null;
};
/** Who sets a running job's note: the start queue its diagnosis of a long wait, or the wrapper its stall note. */
export const ADVISORY_SOURCES = ["queue", "stall"] as const;
export type AdvisorySource = (typeof ADVISORY_SOURCES)[number];
/**
 * A note on a running job, when it was set, and its source, by which the wake hook and the seat sweep count who heard
 * it (the D-092 note); a record written before R-036 holds no source, only the wrapper's note (`advisorySource`).
 */
export type Advisory = { readonly text: string; readonly at: string; readonly source?: AdvisorySource };
/** The source of `advisory`: the one it names, else `stall`, the wrapper's note of a record written before R-036. */
export function advisorySource(advisory: Advisory): AdvisorySource {
	return advisory.source ?? "stall";
}
/**
 * A job whose processes the seat sweep could not end (R-032): since its first failed attempt in a row, how many
 * attempts in a row failed, and why the last one did. An attempt that ends them removes it.
 */
export type Stuck = { readonly since: string; readonly attempts: number; readonly detail: string };
/**
 * A wake of a job (its completion, an advisory, a start notice) that the subscription limit kept from a coordinator's
 * turn (A-016 (2), D-097 (5) (h)): since when it is owed, and the reset that the turn's error text named, null when it
 * named none. The job's wakes wait while it is set; the sweep releases it (src/job/quota.ts), and the coordinator's hook
 * delivers them then.
 */
export type OwedWake = { readonly since: string; readonly resetAt: string | null };
/**
 * The outcomes of a criteria run (R-159 Decision 8): `pending` until its runner ends it; `passed` when every ID exited
 * 0; `failed` when one did not, by its exit code, a signal or its time limit, a result that is final for its tip; `not
 * run` when an ID has no result and none failed, as when the gate command is missing or the runner was lost twice,
 * which a later run at the tip may replace and which counts as no round (A-015).
 */
export const RUN_OUTCOMES = ["pending", "passed", "failed", "not run"] as const;
export type RunOutcome = (typeof RUN_OUTCOMES)[number];
/** The lines and the bytes of an ID's output that its tail leaves out (T-10); both 0 for a whole output. */
export type OutputCut = { readonly lines: number; readonly bytes: number };
/**
 * The result of one ID of a criteria run: its command, its exit code or the signal that ended it, whether its time
 * limit ended it, how long it ran in milliseconds, and the last lines of its output with what they leave out; the
 * whole output is a file of the job folder (src/job/criteria-output.ts).
 */
export type CriterionResult = {
	readonly id: string;
	readonly command: string;
	readonly exit: number | null;
	readonly signal: string | null;
	readonly timedOut: boolean;
	readonly ms: number;
	readonly tail: string;
	readonly cut: OutputCut;
};
/**
 * The runner of a criteria run (R-159 Decisions 3 and 9): the user scope it runs in, chosen before its start, how many
 * times it was started, the seat sweep's one start again included, and when its last start was asked.
 */
export type Runner = { readonly unit: string; readonly starts: number; readonly at: string };
/**
 * Limen's run of a job's Check criteria and of the project's gate at one tip of its branch (A-031 (3), (7), R-159
 * Decision 8): when its runner began and ended it, its outcome with the reason of an ID that has no result, one result
 * per ID in the order they ran, and its runner. `copiedFrom` names the parent whose run at the same tip a continuation
 * took, since a run with results is final for its tip (Decision 2).
 */
export type CriteriaRun = {
	readonly tip: string;
	readonly startedAt: string | null;
	readonly endedAt: string | null;
	readonly outcome: RunOutcome;
	readonly reason: string | null;
	readonly results: readonly CriterionResult[];
	readonly runner: Runner;
	readonly copiedFrom?: string;
};
/**
 * The outcomes of a review's filing (A-035, R-070): `pending` until a try of its runner commits the review file on
 * `main`; `filed` once one did; `not filed` once the seat sweep found its runner lost after its second start.
 */
export const FILING_OUTCOMES = ["pending", "filed", "not filed"] as const;
/**
 * Limen's filing of a reviewer's verdict as a file of its ticket's folder on `main` (A-035's `filed`, src/job/filing.ts),
 * with the values each outcome needs: its runner, the user scope it runs in, as a criteria run's (R-159 Decision 9),
 * always; while `pending`, the reason of its last try that failed, null before one did; once `filed`, the file's path
 * from the root of its checkout and the commit that added it, and when; once `not filed`, the reason, and when.
 */
export type Filing =
	| { readonly outcome: "pending"; readonly reason: string | null; readonly runner: Runner }
	| {
			readonly outcome: "filed";
			readonly path: string;
			readonly commit: string;
			readonly runner: Runner;
			readonly endedAt: string;
	  }
	| { readonly outcome: "not filed"; readonly reason: string; readonly runner: Runner; readonly endedAt: string };
/**
 * A `met` that a review carries over from its ticket's previous review (T-06, R-177 Change 4): the ID of the scoped
 * Judgment, the reviewer job whose review answered it met, and that review's candidate, from which the delta to this
 * review's candidate touched no path of the scope (src/job/carry-over.ts).
 */
export type Carried = { readonly id: string; readonly job: string; readonly sha: string };
/** Where the job's wake goes: the Herdr tab and pane of its coordinator, and its Pi session. */
export type Origin = { readonly tab: string | null; readonly pane: string | null; readonly session: string | null };
/**
 * The systemd user scope the job runs in (A-029): its unit and its cgroup, which the wrapper writes in the transition
 * to running, and the readings its finisher takes from that cgroup just before the terminal transition (M-09, A-052),
 * each null until then and when it could not be read, as from a scope already gone.
 */
export type Scope = {
	readonly unit: string;
	readonly cgroup: string;
	readonly memoryPeakBytes: number | null;
	readonly cpuMicroseconds: number | null;
	readonly oomKills: number | null;
	/**
	 * The largest CPU rate between two of the wrapper's samples, as an integer percentage of the whole machine (M-09):
	 * null from the transition to running until the wrapper ends the job, so a job another process ends keeps null;
	 * absent in a record written before R-036 (D-079).
	 */
	readonly cpuPeakPercent?: number | null;
};
/**
 * The route a job runs on (D-043), as its start found it (A-030); an older record's engine stays as it was written
 * (D-057 (2)). `timeout` is the job's time limit in milliseconds, null where none was known; a record written before
 * R-152 has none, which reads as null, so `RECORD_VERSION` stays and no record is migrated.
 */
export type Route = {
	readonly engine: string | null;
	readonly model: string | null;
	readonly provider: string | null;
	readonly thinking: string | null;
	readonly timeout?: number | null;
};

/** The facts a job's creation writes once (D-057 (7.4)); each one null when the job has none. */
export type Facts = {
	readonly label: string | null;
	readonly branch: string | null;
	readonly worktree: string | null;
	readonly base: string | null;
	readonly role: string | null;
	readonly repo: string | null;
	readonly origin: Origin;
	readonly group: string | null;
	readonly team: string | null;
	readonly parent: string | null;
	/** Who ran the spawn, as `spawnerLine` (src/job/creation.ts) says it. */
	readonly spawner: string | null;
	/** The job whose agent ran the spawn. */
	readonly spawnedBy: string | null;
	readonly candidate: string | null;
	/** The start-queue order: 1 is the most urgent. */
	readonly priority: number | null;
	readonly route: Route;
	readonly extensions: readonly string[] | null;
	/** The process that created the job: until the wrapper runs it, a live one means the job is starting. */
	readonly spawnerPid: number | null;
	readonly startedAt: string | null;
};

export type JobRecord = Facts & {
	readonly version: typeof RECORD_VERSION;
	readonly id: string;
	readonly state: JobState;
	readonly transitions: readonly Transition[];
	readonly identity: Identity | null;
	readonly finishedAt: string | null;
	readonly failure: Failure | null;
	readonly sideFailures: readonly SideFailure[];
	readonly queued: Queued | null;
	/**
	 * The job's wait in the start queue, written at its diagnosis or when it leaves the queue; a job that never queued,
	 * or a record from before R-035, has none.
	 */
	readonly queueWait?: QueueWait;
	/**
	 * The reason of a stop request: `limen stop` writes it before its TERM, so whichever finisher ends the job ends it as
	 * the stop asked; a signal without it is a failure (A-052). Its text never decides the end (D-243 (11)).
	 */
	readonly stopRequested: string | null;
	/**
	 * Who declared the job done, when its engine did not: `limen stop --done` writes it with `stopRequested` in one
	 * transition, so the end of the stop request reads it, and a declared done of a job that never ran is written with
	 * its terminal state (R-186). A stop that declares no done, an engine's end and a record from before R-186 have
	 * none (D-079), and a stop that declares no done removes the one of an earlier request in the transition that writes
	 * its own, so the record holds the newest request whole (R-186 Decision (5)); it stays when the job's read-only
	 * check ends it `failed` (A-081), so the record keeps what was asked.
	 */
	readonly doneBy?: DoneBy;
	readonly advisory: Advisory | null;
	/** The engine's stop reason for its last message. */
	readonly stopReason: string | null;
	/**
	 * History only: the items an older done job's final "Note check" left open. The task note is cut (A-044), so a new
	 * record holds `null`, and the field stays in version 1 so that every older record still reads (R-042 Decision 1).
	 */
	readonly openChecks: readonly string[] | null;
	/** The job's commits on its branch, one `git log --oneline` line each; null when they were not counted. */
	readonly commits: readonly string[] | null;
	/** The versions of the engine and the tools the job started with. */
	readonly versions: string | null;
	/** Set once the wrapper ran in the job's scope; a record from before R-026, or of a job that never ran, has none. */
	readonly scope?: Scope;
	/** Set on a record the migration wrote (D-057 (4)): history only. */
	readonly migrated?: { readonly at: string };
	/** Set once the job's work is on its target (A-002); only `writeMarker` writes it. */
	readonly landed?: Landed;
	/**
	 * The steps of `limen land` after its merge (A-021, R-103): set empty with `landed` in one write by the land's
	 * `merged` step, then `closed` and `cleaned`, each once; only `writeMarker` writes it. A record that `limen ticket
	 * done` or the migration marked, or that a land before R-103 wrote, has `landed` and no `land`.
	 */
	readonly land?: Land;
	/** Set once `limen abandon` saved the job's whole worktree on a branch (A-002); only `writeMarker` writes it. */
	readonly abandoned?: Abandoned;
	/** The last `kendex:rate-limit` event the job's engine received (E-9); a job that met none has none. */
	readonly rateLimit?: RateLimit;
	/** The first refusal of a Limen hook in the job (T-32 (4)), which its end reads; a job with none has none. */
	readonly refusal?: Refusal;
	/** Set while the seat sweep cannot end the job's processes (R-032); only `writeStuck` writes it, in any state. */
	readonly stuck?: Stuck;
	/**
	 * The number of this job's resume after the subscription limit, 1 to 3 (A-016 (5)), set when the sweep resumes its
	 * parent; a job no such resume started has none.
	 */
	readonly quotaAttempt?: number;
	/** Set while a wake of the job is owed (A-016 (2)); only `writeOwedWake` writes it, in any state. */
	readonly owedWake?: OwedWake;
	/**
	 * The ticket the job's task names, its one `Ticket:` path under `spec/` (R-063 Decision 4), which its creation
	 * writes with `criteria` and `criteriaCommit`; a job whose task names none has none of the three (Decision 5). A
	 * review's creation copies the three from the job it reviews (R-064 Decision 1).
	 */
	readonly ticket?: string;
	/**
	 * The criteria of the ticket's `## Acceptance` as the published copy held them at the job's creation (A-031 (2)); a
	 * review's are the reviewed job's, then Limen's fixed judgments (R-064 Decision 3).
	 */
	readonly criteria?: readonly Criterion[];
	/** The commit of the published copy the criteria were read from (R-063 Decision 6). */
	readonly criteriaCommit?: string;
	/**
	 * The `met` answers a review carries over from its ticket's previous review (T-06, R-177), which its spawn decides
	 * and its creation writes once, and a reviewer's continuation copies from its parent's; its `done` end puts each into
	 * `review.answers` as met. A review that carries none, any other job, and a record from before R-177 have none
	 * (D-079).
	 */
	readonly carried?: readonly Carried[];
	/**
	 * The review round of the ticket the job is of (A-015, R-069 Decision (2)): the ticket's count of rounds when its
	 * spawn or continue started it, plus one (src/job/rounds.ts), which its creation writes once, so its wake and its
	 * label read data (T-24). A job of no ticket, a spawn of a role other than worker and reviewer, and a record from
	 * before R-069 have none (D-079).
	 */
	readonly round?: number;
	/**
	 * A reviewer's reply as Limen parsed it (src/job/verdict.ts, A-013 V1), written in the transition of its `done`
	 * end, so a reader that sees the state sees it (R-064 Decision 6); a reviewer that ends otherwise, any other role,
	 * and a reviewer's record from before R-064 have none, which reads as no verdict.
	 */
	readonly review?: Review;
	/**
	 * The question a worker put to the owner with `limen ask` (T-05 (1), R-068), written while it runs; its job then ends
	 * `needs-decision`, and `limen answer` writes its answer once the job has ended, through `writeMarker`. A job that
	 * asked none, and a record from before R-068, has none (D-079).
	 */
	readonly question?: Question;
	/**
	 * Limen's runs of the job's Checks and of the project's gate, one per tip (R-159 Decision 8): the terminal transition
	 * of a writing role's `done` end on a ticket writes its tip's run `pending`, and after that only `writeCriteriaRun`
	 * writes it. A job with no such end, and a record from before R-159, has none (D-079).
	 */
	readonly criteriaRuns?: readonly CriteriaRun[];
	/**
	 * The filing of a reviewer's verdict in its ticket's folder on `main` (A-035, R-070): the terminal transition of a
	 * reviewer's `done` end with a verdict on a ticket's round writes it `pending`, and after that only `writeFiling`
	 * writes it; no other change takes it (`changed`). Any other job, and a record from before R-070, has none (D-079).
	 */
	readonly filing?: Filing;
	/**
	 * The group whose final result the job lands (A-045, R-205): `limen group land` makes the job with it, once, and its
	 * `group` stays null, since land refuses a job of a group (R-203). Any other job, and a record from before R-205, has
	 * none (D-079).
	 */
	readonly landsGroup?: string;
};

/**
 * The marker of a landed job: the commit that holds its work on the target (the merge of `limen land`, the closing
 * commit of `limen ticket done`), and when it landed. `from` is where the target was when `limen land` merged, read
 * from the merge's result, so the owner channel's coverage rule covers the commits the merge brought and no commit the
 * target held before it (R-055, Decisions 1 and 14); a marker of `limen ticket done`, of the migration or of a land
 * before R-055 has none.
 */
export type Landed = { readonly sha: string; readonly from?: string; readonly at: string };
/** The end of the time of a `limen ticket done` marker, which knows only the ticket's day: midnight UTC. */
const DAY_ONLY = "T00:00:00.000Z";
/**
 * The time `limen ticket done` writes into its `landed` marker for the day `day` (YYYY-MM-DD), the one definition that
 * `isDayOnly` and the readers of the marker share (T-25 (2); R-098, review round 3, note 2).
 */
export function dayOnlyTime(day: string): string {
	return `${day}${DAY_ONLY}`;
}
/** Whether the time `at` of a `landed` marker holds a day only, as `dayOnlyTime` writes it. */
export function isDayOnly(at: string): boolean {
	return at.endsWith(DAY_ONLY);
}
/** The marker of an abandoned job: the branch that holds its whole worktree, the branch's commit, and when. */
export type Abandoned = { readonly branch: string; readonly commit: string; readonly at: string };
/**
 * A land's `closed` step: the closing commit of the job's tickets, or null when the land made none (no active ticket,
 * `--keep-open`, or a project root that is no Git repository), and when it was recorded.
 */
export type LandClosed = { readonly sha: string | null; readonly at: string };
/** A land's `cleaned` step: when it was done with the job's branch, its worktree and its Herdr tabs. */
export type LandCleaned = { readonly at: string };
/**
 * The steps of a land after its merge, which `landed` records (R-103): what a land run again needs to go on from the
 * first step not recorded, and nothing more; what each step did goes to the land's output and the job's log.
 */
export type Land = { readonly closed?: LandClosed; readonly cleaned?: LandCleaned };
/**
 * One marker for `writeMarker` to write. `merged`, `closed` and `cleaned` are the steps of a land, in that order:
 * `merged` writes `landed` with an empty `land` in one write, the other two a field of `land` each.
 */
export type Marker =
	| { readonly landed: Landed }
	| { readonly abandoned: Abandoned }
	| { readonly merged: Landed }
	| { readonly closed: LandClosed }
	| { readonly cleaned: LandCleaned }
	| { readonly answered: QuestionAnswer };

/**
 * The fields a change may set; the state, the transitions and the markers are the record module's own, and the ticket
 * with its criteria, the carried judgments, its round and the group it lands is written once, by the job's creation
 * (R-063 Decision 13, R-069, R-177, R-205). `question` is set while the job runs (`limen ask`), and its answer only by
 * the marker `answered`.
 */
export type Fields = Partial<
	Omit<
		JobRecord,
		| "version"
		| "id"
		| "state"
		| "transitions"
		| "landed"
		| "land"
		| "abandoned"
		| "stuck"
		| "owedWake"
		| "ticket"
		| "criteria"
		| "criteriaCommit"
		| "carried"
		| "round"
		| "landsGroup"
	>
>;

/**
 * What the wrapper reports per stream event (D-057 (7.1)), which writes every part. A part is null only in a migrated
 * folder whose older record had no file for it, such as `tool-calls` before the first tool call.
 */
export type Progress = {
	readonly activity: string | null;
	readonly lastTool: string | null;
	readonly toolCalls: number | null;
};

const RECORD_FIELDS = [
	"version",
	"id",
	"state",
	"transitions",
	"identity",
	"label",
	"branch",
	"worktree",
	"base",
	"role",
	"repo",
	"origin",
	"group",
	"team",
	"parent",
	"spawner",
	"spawnedBy",
	"candidate",
	"priority",
	"route",
	"extensions",
	"spawnerPid",
	"startedAt",
	"finishedAt",
	"failure",
	"sideFailures",
	"queued",
	"queueWait",
	"stopRequested",
	"doneBy",
	"advisory",
	"stopReason",
	"openChecks",
	"commits",
	"versions",
	"scope",
	"migrated",
	"landed",
	"land",
	"abandoned",
	"rateLimit",
	"refusal",
	"stuck",
	"quotaAttempt",
	"owedWake",
	"ticket",
	"criteria",
	"criteriaCommit",
	"carried",
	"round",
	"review",
	"question",
	"criteriaRuns",
	"filing",
	"landsGroup",
] as const;

/** A branch name as one word of one line; Git checks the rest of its form when the branch is made. */
const BRANCH = /^\S+$/;
/** The folder of the job archive below `.limen/` (A-002), and the form of the name of each of its month folders. */
const ARCHIVE = "archive";
const MONTH = /^\d{4}-\d{2}$/;
/** A unit name of systemd for a scope. */
const SCOPE_UNIT = /^[\w:.@-]+\.scope$/;
/** A path of the cgroup v2 hierarchy: absolute, one line, with no `..` part. */
const CGROUP = /^(?:\/(?!\.\.?(?:\/|$))[^/\n]+)+$/;
const BORN = /^\d{1,20}$/;
const MAX_PID = 2_147_483_647;

/** The path of a job's record; for a reader that only asks when it changed (the picture's event time). */
export function recordPath(jobDir: string): string {
	return join(jobDir, RECORD);
}
/** The path of a job's progress file. */
export function progressPath(jobDir: string): string {
	return join(jobDir, PROGRESS);
}
/** Whether `name`, a file name inside a job folder, is the progress file, which the coordinator's watcher ignores. */
export function isProgressName(name: string): boolean {
	return name === PROGRESS;
}

/** The refusal of a project whose job folders an older Limen wrote (D-057 (6)): exit 4, and the migration next. */
export function notMigrated(jobsRoot: string, id: string): LimenError {
	return new LimenError({
		class: "environment",
		code: "NOT_MIGRATED",
		message: `${jobsRoot} holds job records of an older Limen (${id} has a ${OLD_STATE} file and no ${RECORD}); see what limen migrate would do, then run it`,
		next: "limen migrate --dry-run",
	});
}

/** Whether the folder `jobDir` holds an older record: its state file and no record (D-057 (6)). */
export function unmigratedFolder(jobDir: string): boolean {
	return !existsSync(join(jobDir, RECORD)) && existsSync(join(jobDir, OLD_STATE));
}

/**
 * The names of the job folders below `folder`, such as `.limen/jobs/` or `.limen/unmigrated/`: sorted, without hidden
 * names, none when `folder` does not exist. It reads no record; `jobFolders` also refuses an older one.
 */
export async function jobFolderNames(folder: string): Promise<string[]> {
	const entries = await readdir(folder, { withFileTypes: true }).catch((error: unknown) => {
		if (hasCode(error, "ENOENT")) {
			return [];
		}
		throw error;
	});
	return visibleFolders(entries);
}
/** The job folders below `jobsRoot`, sorted, none when it does not exist; NOT_MIGRATED when one holds an older record. */
export async function jobFolders(jobsRoot: string): Promise<string[]> {
	return checkedFolders(jobsRoot, await jobFolderNames(jobsRoot));
}
/** `jobFolders` for a caller that cannot wait, such as a hook. */
export function jobFoldersSync(jobsRoot: string): string[] {
	return checkedFolders(jobsRoot, jobFolderNamesSync(jobsRoot));
}
/** `jobFolderNames` for a caller that cannot wait. */
function jobFolderNamesSync(folder: string): string[] {
	let entries: Dirent[];
	try {
		entries = readdirSync(folder, { withFileTypes: true });
	} catch (error) {
		if (hasCode(error, "ENOENT")) {
			return [];
		}
		throw error;
	}
	return visibleFolders(entries);
}
/** The folders among `entries` whose names are not hidden, sorted by name. */
function visibleFolders(entries: readonly Dirent[]): string[] {
	return entries
		.filter((entry) => entry.isDirectory() && !entry.name.startsWith("."))
		.map((entry) => entry.name)
		.sort();
}
/**
 * The refusal NOT_MIGRATED of the jobs folder `jobsRoot` when a folder below it holds an older record, undefined when none
 * does, as a value for a caller that reports it in its own way, such as the wake hook's notice; `jobFoldersSync` throws
 * it (R-234 Decision 5). A listing that fails, other than a missing jobs folder, throws.
 */
export function migrationRefusalSync(jobsRoot: string): LimenError | undefined {
	return migrationRefusal(jobsRoot, jobFolderNamesSync(jobsRoot));
}
/** NOT_MIGRATED when one of `folders` below `jobsRoot` holds an older record (D-057 (6)); undefined when none does. */
function migrationRefusal(jobsRoot: string, folders: readonly string[]): LimenError | undefined {
	const old = folders.find((name) => unmigratedFolder(join(jobsRoot, name)));
	return old === undefined ? undefined : notMigrated(jobsRoot, old);
}
function checkedFolders(jobsRoot: string, folders: string[]): string[] {
	const refusal = migrationRefusal(jobsRoot, folders);
	if (refusal !== undefined) {
		throw refusal;
	}
	return folders;
}

/** A job folder of the job archive: the job's id and its folder. */
export type ArchivedJob = { readonly id: string; readonly jobDir: string };

/**
 * The folder of the job archive of the project at `root` that a job marked at the ISO time `at` moves to (A-002):
 * `.limen/archive/<YYYY-MM>/`, the UTC month of `at`, so a retire run again after a crash puts the job in the same place.
 */
export function archiveMonth(root: string, at: string): string {
	return join(root, ".limen", ARCHIVE, at.slice(0, 7));
}

/**
 * The folder of the archive of the project at `root` that prune moves a folder of the worktree root to when Git does
 * not register it, with its `.git` or not, and a folder of `.limen/jobs/` with no record whose place in its month
 * another folder holds (D-097 (4) (d), D-107 (4), R-104): `.limen/archive/unregistered/`, whose name is no month, so no
 * reader of the job archive takes what it holds for a job.
 */
export function unregisteredArchive(root: string): string {
	return join(root, ".limen", ARCHIVE, "unregistered");
}

/**
 * Every job folder of the job archive of the project at `root`, by month and then by id; none when the project has no
 * archive. A folder of the archive whose name is no month holds no job. Only a person deletes a month's folder.
 */
export async function archivedJobs(root: string): Promise<ArchivedJob[]> {
	const archive = join(root, ".limen", ARCHIVE);
	const jobs: ArchivedJob[] = [];
	for (const month of (await jobFolderNames(archive)).filter((name) => MONTH.test(name))) {
		for (const id of await jobFolderNames(join(archive, month))) {
			jobs.push({ id, jobDir: join(archive, month, id) });
		}
	}
	return jobs;
}
/** `archivedJobs` for a caller that cannot wait, such as the wake's header (src/job/wake-text.ts). */
export function archivedJobsSync(root: string): ArchivedJob[] {
	const archive = join(root, ".limen", ARCHIVE);
	return jobFolderNamesSync(archive)
		.filter((name) => MONTH.test(name))
		.flatMap((month) =>
			jobFolderNamesSync(join(archive, month)).map((id) => ({ id, jobDir: join(archive, month, id) })),
		);
}

/** The `landed` markers of a project's records, and the job folders whose record could not be read, each with why. */
export type LandedMarkers = { readonly markers: readonly Landed[]; readonly unreadable: readonly string[] };

/**
 * The `landed` markers of the job records of the project at `root`, in `.limen/jobs/` and in the job archive, read
 * through the record's validator and writing nothing (T-04, T-37 (1)): what the owner channel's coverage rule takes
 * (R-055). A folder an older Limen wrote holds no marker; a record that cannot be read gives none and is named in
 * `unreadable`, so it covers nothing (`recordOrDamage` gives its error as a value); a folder that cannot be listed, and
 * any other failure of a read, throws.
 */
export async function landedMarkers(root: string): Promise<LandedMarkers> {
	const jobsRoot = join(root, ".limen", "jobs");
	const folders = [
		...(await jobFolderNames(jobsRoot)).map((id) => join(jobsRoot, id)),
		...(await archivedJobs(root)).map(({ jobDir }) => jobDir),
	];
	const markers: Landed[] = [];
	const unreadable: string[] = [];
	for (const jobDir of folders.filter((folder) => !unmigratedFolder(folder))) {
		const read = await recordOrDamage(jobDir);
		if (read instanceof LimenError) {
			unreadable.push(`${jobDir}: ${read.message}`);
		} else if (read?.landed !== undefined) {
			markers.push(read.landed);
		}
	}
	return { markers, unreadable };
}

/**
 * The record of the job folder `jobDir`: undefined when the folder holds none, NOT_MIGRATED when it holds an older one,
 * and BAD_DATA for a file that is no regular file with at most one name, too large, or damaged, with the one step of a
 * damaged record (`damageStep`).
 */
export async function readRecord(jobDir: string): Promise<JobRecord | undefined> {
	return thrown(await recordOrDamage(jobDir));
}
/**
 * The record of the job folder `jobDir` as `readRecord` reads it, with the NOT_MIGRATED or BAD_DATA that `readRecord`
 * throws given as a value, for a caller that judges a record it cannot read itself, as the seat's start queue judges
 * the job an entry names (R-236, as R-234 Decision 5). Any other failure of the read throws.
 */
export async function recordOrDamage(jobDir: string): Promise<JobRecord | undefined | LimenError> {
	return recordOrStep(jobDir, await guardedRead(join(jobDir, RECORD), RECORD_BYTES));
}
/** `readRecord` for a caller that cannot wait, such as a hook or the numbering of `limen ticket new`. */
export function readRecordSync(jobDir: string): JobRecord | undefined {
	return thrown(recordOrDamageSync(jobDir));
}
/**
 * `recordOrDamage` for a caller that cannot wait, as the group wake's header reads the record of its final job, which a
 * record that does not read leaves with no state to name (src/project/project-wake.ts). Any other failure of the read
 * throws.
 */
export function recordOrDamageSync(jobDir: string): JobRecord | undefined | LimenError {
	return recordOrStep(jobDir, guardedReadSync(join(jobDir, RECORD), RECORD_BYTES));
}
/**
 * The record in `folder`, whose name is not the job's id, as `readRecord` reads one, with its id checked against `id`:
 * the creation folder a job's record is written in before one rename makes it the job's (src/job/creation.ts).
 */
export async function readRecordOf(folder: string, id: string): Promise<JobRecord | undefined> {
	return thrown(recordOrStep(folder, await guardedRead(join(folder, RECORD), RECORD_BYTES), id));
}
/**
 * The record that `read`, the read of the record file of the folder `jobDir` of the job `id`, gives, or its typed
 * error: NOT_MIGRATED for a folder an older Limen wrote, and BAD_DATA for a file the read rule refuses or a record its
 * validator does not take, which carries the one step of a damaged record after its message (`withDamageStep`).
 */
function recordOrStep(
	jobDir: string,
	read: string | undefined | BadData,
	id = basename(jobDir),
): JobRecord | undefined | LimenError {
	if (read === undefined) {
		return existsSync(join(jobDir, OLD_STATE)) ? notMigrated(dirname(jobDir), basename(jobDir)) : undefined;
	}
	const record = read instanceof LimenError ? read : parsedRecord(jobDir, read, id);
	return record instanceof LimenError ? withDamageStep(record, jobDir, id) : record;
}
/** The record that `text` holds for the folder `jobDir` of the job `id`, or the BAD_DATA of its validator or its id. */
function parsedRecord(jobDir: string, text: string, id: string): JobRecord | BadData {
	const file = join(jobDir, RECORD);
	const record = parseJson(file, text, recordOf);
	if (record instanceof LimenError || record.id === id) {
		return record;
	}
	const expected = id === basename(jobDir) ? `the folder's name ${id}` : `the id ${id} of the folder's job`;
	return refusedValue(file, { field: "id", expected, got: record.id });
}

/** The file of a job's log, which Limen's lines and the job's engine append to (`appendLimenLog`). */
const LOG = "log";

/**
 * The BAD_DATA `error` of the record of the folder `jobDir` of the job `id`, the same file, field and expectation, with
 * the one step of a damaged record after its message (`damageStep`); `next` stays null, as no Limen command repairs a
 * record (T-37).
 */
function withDamageStep(error: BadData, jobDir: string, id: string): BadData {
	const { file, field, expected } = error;
	const message = `${error.message}; ${damageStep(jobDir, id)}`;
	const stepped = new LimenError({ class: error.class, code: error.code, message, next: null, cause: error });
	return Object.assign(stepped, { file, field, expected });
}

/**
 * The one step of a damaged record of the job `id` in the folder `jobDir`, the same for every reader, so no caller adds
 * one of its own (D-269 (4) (b)): where the job's work is, as git's worktree list names it without the record
 * (`recordlessWork`), then the repair of the record by hand from the job's log. It never asks to move or remove the
 * folder: a live job's process still writes there, and the daily prune would take a worktree that no record names for
 * no job's (V-3).
 */
function damageStep(jobDir: string, id: string): string {
	const repair = `repair ${join(jobDir, RECORD)} by hand from the job's log ${join(jobDir, LOG)}`;
	return `${recordlessWork(jobDir, id)}; ${repair}, and leave the job folder ${jobDir} where it is`;
}

/**
 * Where the work of the job `id`, whose folder is `jobDir`, is, as git names it without the record: each worktree of
 * the project's repositories whose folder has the job's id as its name, as its spawn names it, or that holds the job's
 * own branch `limen/<id>`, and each repository whose branch `limen/<id>` no such worktree holds, as when the worktree
 * is gone and the branch still holds the work (`jobWork`, D-269 (4) (b), R-237 Open point 4). The reads are a side
 * channel of the read's BAD_DATA (T-01): a list git cannot give names git's words, and the BAD_DATA stays whole (R-237
 * Risk).
 */
function recordlessWork(jobDir: string, id: string): string {
	const root = projectOfFolder(jobDir);
	if (root === undefined) {
		return `no project's .limen/ holds ${jobDir}, so git's worktree list is not read`;
	}
	const failures: SideFailure[] = [];
	const found = bestEffortSync(listSink(failures), "git's worktree list", () => jobWork(root, id));
	if (found === undefined) {
		const words = shownField(failures[0]?.message ?? "");
		return `git's worktree list could not be read, so no worktree of job ${id} is named: ${words}`;
	}
	if (typeof found === "string") {
		return found;
	}
	const branches = found.branches.map((repository) => branchWords(`limen/${id}`, repository));
	if (found.worktrees.length === 0) {
		return [`git's worktree list names no worktree of job ${id}`, ...branches].join("; ");
	}
	return [...found.worktrees.map(workWords), ...branches].join("; ");
}

/**
 * What git names of a job's work without its record: the worktrees of its list that hold it, and each repository whose
 * branch of the job holds it while none of those worktrees does.
 */
type JobWork = { readonly worktrees: readonly GitWorktree[]; readonly branches: readonly string[] };

/**
 * The project whose `.limen/` holds the folder `folder`: the folder above the nearest `.limen` of its path, as a job
 * folder of `.limen/jobs/`, of the job archive and a creation folder lie there; undefined for none.
 */
function projectOfFolder(folder: string): string | undefined {
	for (let parent = dirname(folder); parent !== dirname(parent); parent = dirname(parent)) {
		if (basename(parent) === ".limen") {
			return dirname(parent);
		}
	}
	return undefined;
}

/**
 * The worktrees that git's list of each repository of the project at `root` names for the job `id`: its folder has the
 * job's id as its name, or it holds the branch `limen/<id>`; and each repository whose branch `limen/<id>` exists while
 * none of its listed worktrees holds it, read only then. Or why git does not read them: another account owns the
 * project, where git's ownership check would refuse it, and where Limen starts no git as another account, as the GitHub
 * poller never does (A-063). The repositories are the project's own, or a workspace's (`workspaceRepositories`).
 */
function jobWork(root: string, id: string): JobWork | string {
	if (lstatSync(root).uid !== process.getuid?.()) {
		return `another account owns ${root}, so git's worktree list is not read`;
	}
	const own = lstatSync(join(root, ".git"), { throwIfNoEntry: false }) !== undefined;
	const workspace = !own && workspaceByEntries(root);
	const repositories = own ? [root] : workspace ? workspaceRepositories(root).map((name) => join(root, name)) : [];
	const branch = `limen/${id}`;
	const worktrees: GitWorktree[] = [];
	const branches: string[] = [];
	for (const repository of repositories) {
		const listed = listWorktrees(repository).filter(
			(worktree) => basename(worktree.path) === id || worktree.branch === branch,
		);
		worktrees.push(...listed);
		if (!listed.some((worktree) => worktree.branch === branch) && branchTip(repository, branch) !== undefined) {
			branches.push(repository);
		}
	}
	return { worktrees, branches };
}

/** The words of the step that name the job's branch `branch` of `repository`, which no listed worktree holds. */
function branchWords(branch: string, repository: string): string {
	return `the branch ${shownField(branch)} of ${shownField(repository)} holds the job's work, and no worktree holds it`;
}

/** The words of the step that name a worktree of git's list and its branch, each escaped, so the line stays one. */
function workWords(worktree: GitWorktree): string {
	const on = worktree.branch === undefined ? "with a detached HEAD" : `on the branch ${shownField(worktree.branch)}`;
	return `the worktree ${shownField(worktree.path)} ${on} holds the job's work`;
}
/** `value`, thrown when it is the typed error of a read whose caller takes that error as a throw. */
function thrown<T>(value: T | LimenError | BadData): T {
	if (value instanceof LimenError) {
		throw value;
	}
	return value;
}

/** The job's progress, or undefined when it has none; BAD_DATA as `readRecord` gives it, with no step of its own. */
export async function readProgress(jobDir: string): Promise<Progress | undefined> {
	return thrown(await progressOrDamage(jobDir));
}
/**
 * The job's progress as `readProgress` reads it, with its BAD_DATA given as a value, for a view that shows a job whose
 * files do not read as invalid (src/job/listing.ts). Any other failure of the read throws.
 */
export async function progressOrDamage(jobDir: string): Promise<Progress | undefined | BadData> {
	const text = await guardedRead(join(jobDir, PROGRESS), PROGRESS_BYTES);
	return text === undefined || text instanceof LimenError ? text : parseJson(join(jobDir, PROGRESS), text, progressOf);
}
/** `readProgress` for a caller that cannot wait. */
export function readProgressSync(jobDir: string): Progress | undefined {
	const text = guardedTextSync(join(jobDir, PROGRESS), PROGRESS_BYTES);
	return text === undefined ? undefined : thrown(parseJson(join(jobDir, PROGRESS), text, progressOf));
}
/** The largest refusal file of a coordinator's process a read takes; a larger one is damaged data. */
const REFUSAL_BYTES = 64 * 1024;
/**
 * A hook's refusal in the file `path` of a coordinator's process (T-32 (4), R-102), under the record's read rule:
 * undefined when the file is absent; BAD_DATA for a symlink, a file of another kind or size, or a damaged one.
 */
export async function readRefusalFile(path: string): Promise<Refusal | undefined> {
	const text = await guardedText(path, REFUSAL_BYTES);
	if (text === undefined) {
		return undefined;
	}
	const refusal = parseJson(path, text, refusalOf);
	if (refusal instanceof LimenError) {
		throw refusal;
	}
	return refusal;
}
/** Rewrites the job's progress; the wrapper calls it per stream event, outside the transition function. */
export async function writeProgress(jobDir: string, progress: Progress): Promise<void> {
	await atomicWrite(join(jobDir, PROGRESS), `${JSON.stringify(progress)}\n`);
}

/** A read that follows no symlink and does not wait on a pipe. */
const GUARDED_FLAGS = constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK;

/**
 * A file the poller reads from a worker-owned checkout (A-028): only a regular file with exactly one name counts, so a
 * symlink, a second name of another file or a pipe reads as empty, as a missing file does. At most `limit` bytes are
 * read, from the end when `tail` is set. Any other failure to open goes on (T-01), as the record's does. The record's
 * read differs: it takes a file with at most one name (none when it was renamed over after it was opened), reads a
 * missing file as none, and refuses a symlink and any other file it does not take as BAD_DATA.
 */
export async function readJobFile(path: string, limit = 65_536, tail = false): Promise<string> {
	const handle = await guardedOpen(path);
	if (handle === undefined || handle instanceof LimenError) {
		return "";
	}
	try {
		const info = await handle.stat();
		if (!info.isFile() || info.nlink !== 1) {
			return "";
		}
		const length = Math.min(info.size, limit);
		const buffer = Buffer.alloc(length);
		const { bytesRead } = await handle.read(buffer, 0, length, tail ? info.size - length : 0);
		return buffer.subarray(0, bytesRead).toString("utf8");
	} finally {
		await handle.close();
	}
}

/** The size of a file in a job's folder, from the open file, and its first bytes as `jobFolderFileStart` read them. */
export type FileStart = { readonly size: number; readonly start: Buffer };
/**
 * The size and at most the first `bytes` bytes of a file in a job's folder that the job can write, such as its
 * `result`, under the record's read rule, the one rule of whether such a file reads (R-051 Decision 8, F8): undefined
 * when it is absent; BAD_DATA for a symlink, which it never follows, a file of another kind or a file with a second
 * name. The size comes from the open file (`fstat`), so the read costs at most `bytes` whatever size the job gave the
 * file (F7, T-10); `bytes` 0 reads only whether it reads and its size.
 */
export function jobFolderFileStart(path: string, bytes: number): FileStart | undefined {
	const descriptor = thrown(guardedOpenSync(path));
	if (descriptor === undefined) {
		return undefined;
	}
	try {
		const info = fstatSync(descriptor);
		refuseFile(path, info, Number.POSITIVE_INFINITY);
		const start = Buffer.alloc(Math.min(info.size, bytes));
		const read = start.length === 0 ? 0 : readSync(descriptor, start, 0, start.length, 0);
		return { size: info.size, start: start.subarray(0, read) };
	} finally {
		closeSync(descriptor);
	}
}
/**
 * Whether `folder`, a folder of `.limen/` that a job can write, is there under the folder's read rule, the one rule of
 * whether such a folder is taken (R-052 Decision 8, T-25 (1)): true for a folder, false for nothing; BAD_DATA naming it
 * for a link or any other kind of file, which no reader or writer follows. Any other failure to look goes on.
 */
export function folderThere(folder: string): boolean {
	const info = lstatSync(folder, { throwIfNoEntry: false });
	if (info === undefined) {
		return false;
	}
	if (!info.isDirectory()) {
		const got = info.isSymbolicLink() ? "a symbolic link" : "another kind of file";
		throw refusedValue(folder, { field: "", expected: "a folder", got });
	}
	return true;
}
/** The text of `path` under the read rule: undefined when absent, BAD_DATA for a file of another kind or size. */
async function guardedText(path: string, limit: number): Promise<string | undefined> {
	return thrown(await guardedRead(path, limit));
}
/** `guardedText` with its BAD_DATA given as a value; any other failure of the read throws. */
async function guardedRead(path: string, limit: number): Promise<string | undefined | BadData> {
	const handle = await guardedOpen(path);
	if (handle === undefined || handle instanceof LimenError) {
		return handle;
	}
	try {
		const info = await handle.stat();
		return fileRefusal(path, info, limit) ?? (await handle.readFile("utf8"));
	} finally {
		await handle.close();
	}
}
function guardedTextSync(path: string, limit: number): string | undefined {
	return thrown(guardedReadSync(path, limit));
}
/** `guardedRead` for a caller that cannot wait. */
function guardedReadSync(path: string, limit: number): string | undefined | BadData {
	const descriptor = guardedOpenSync(path);
	if (descriptor === undefined || descriptor instanceof LimenError) {
		return descriptor;
	}
	try {
		const info = fstatSync(descriptor);
		const refusal = fileRefusal(path, info, limit);
		if (refusal !== undefined) {
			return refusal;
		}
		const buffer = Buffer.alloc(info.size);
		const read = readSync(descriptor, buffer, 0, info.size, 0);
		return buffer.subarray(0, read).toString("utf8");
	} finally {
		closeSync(descriptor);
	}
}
/**
 * The look of the read rule at `path` before it opens it, which takes what it expects with no error (`lstat`): "absent"
 * for nothing there, the BAD_DATA of a symbolic link, which no read follows, as a value, and "open" for anything else.
 * O_NOFOLLOW still refuses a link put there after the look, as a failure of the open that goes on.
 */
function guardedLook(path: string): "absent" | "open" | BadData {
	const info = lstatSync(path, { throwIfNoEntry: false });
	if (info === undefined) {
		return "absent";
	}
	if (info.isSymbolicLink()) {
		return refusedValue(path, { field: "", expected: "a regular file with one name", got: "a symbolic link" });
	}
	return "open";
}
/**
 * `path` opened by the read rule (`GUARDED_FLAGS`) after its look (`guardedLook`): undefined when nothing is there, as
 * when it went between the look and the open, and the BAD_DATA of a link as a value; any other failure throws.
 */
async function guardedOpen(path: string): Promise<FileHandle | undefined | BadData> {
	const look = guardedLook(path);
	if (look !== "open") {
		return look === "absent" ? undefined : look;
	}
	try {
		return await open(path, GUARDED_FLAGS);
	} catch (error) {
		if (hasCode(error, "ENOENT")) {
			return undefined;
		}
		throw error;
	}
}
/** `guardedOpen` for a caller that cannot wait: the file descriptor. */
function guardedOpenSync(path: string): number | undefined | BadData {
	const look = guardedLook(path);
	if (look !== "open") {
		return look === "absent" ? undefined : look;
	}
	try {
		return openSync(path, GUARDED_FLAGS);
	} catch (error) {
		if (hasCode(error, "ENOENT")) {
			return undefined;
		}
		throw error;
	}
}
function refuseFile(path: string, info: Stats, limit: number): void {
	thrown(fileRefusal(path, info, limit));
}
/** The BAD_DATA of a file `path`, of status `info`, that the read rule refuses; undefined when it takes it. */
function fileRefusal(path: string, info: Stats, limit: number): BadData | undefined {
	if (!info.isFile()) {
		return refusedValue(path, { field: "", expected: "a regular file with one name", got: "another kind of file" });
	}
	// No name left is a record a rewrite renamed over after this read opened it: its text is still a whole record.
	if (info.nlink > 1) {
		return refusedValue(path, { field: "", expected: "a regular file with one name", got: `${info.nlink} names` });
	}
	if (info.size > limit) {
		return refusedValue(path, { field: "", expected: `at most ${limit} bytes`, got: `${info.size} bytes` });
	}
	return undefined;
}

/** A change of a record (A-019): the states it may start from, the state it moves to, and the fields it sets. */
export type Change = {
	/** The states the record must be in; `absent` when the folder may hold no record yet. */
	readonly from: readonly (JobState | "absent")[];
	/**
	 * The state the record moves to, or a function that chooses it from the record as the lock finds it, called before
	 * `prepare`; without it the change sets fields and leaves the state alone.
	 */
	readonly to?: JobState | ((record: JobRecord) => JobState);
	/** The fields to set, or a function of the record as the lock finds it, called after `prepare`. */
	readonly set?: Fields | ((record: JobRecord) => Fields);
	/**
	 * The optional fields to remove, which `set` cannot, since a spread keeps every key the record holds: a stop request
	 * that declares no done removes the `doneBy` of an earlier one, so the record holds the newest request whole (R-186
	 * Decision (5)). `doneBy` is the one such field.
	 */
	readonly unset?: readonly "doneBy"[];
	/**
	 * Work that must be durable before the record changes, run under the lock once the change applies: the terminal
	 * log line, which a loser never writes.
	 */
	readonly prepare?: (record: JobRecord) => Promise<void>;
};

/**
 * The one writer of `record.json` (A-019, S1+). Under the job's lock it reads the record and applies `change` only
 * when the record is in one of the states `from` names and not terminal: the first finisher wins, and a loser, or any
 * change after a terminal state, returns undefined without writing. A `to` that is a function chooses the state from
 * that record, so a write between the caller's own read and the lock cannot make the choice stale (R-068). A terminal
 * transition takes the claim `terminal` exclusively, holding the record it then writes. A claim whose record is not
 * yet written, because its writer died in between, still wins: the next terminal transition writes that record instead
 * of its own and returns undefined before its `prepare` runs. Every claim is taken under the lock, so none can appear
 * between that check and the exclusive write. A change that leaves the state alone never reads the claim. Returns the
 * record written.
 */
export async function transition(jobDir: string, change: Change): Promise<JobRecord | undefined> {
	if (!(change.from.includes("absent") || existsSync(jobDir))) {
		return undefined;
	}
	return withLock({ folder: jobDir }, async () => {
		const current = await readRecord(jobDir);
		if (!(change.from.includes(current?.state ?? "absent") && !(current && isTerminal(current.state)))) {
			return undefined;
		}
		const base = current ?? emptyRecord(basename(jobDir));
		const to = typeof change.to === "function" ? change.to(base) : change.to;
		const terminal = to !== undefined && isTerminal(to);
		if (terminal && (await writeDeadClaim(jobDir))) {
			return undefined;
		}
		await change.prepare?.(base);
		const next = changed(jobDir, current, change, to);
		if (terminal) {
			await atomicWrite(join(jobDir, CLAIM), serialized(next), { exclusive: true });
		}
		try {
			await atomicWrite(join(jobDir, RECORD), serialized(next));
		} catch (error) {
			if (terminal) {
				await rm(join(jobDir, CLAIM), { force: true });
			}
			throw error;
		}
		return next;
	});
}

/**
 * The one write after a terminal state (A-002, T-38 (2)): under the job's lock it sets `marker` on the finished record
 * of `jobDir` and returns the record. A marker is written once: when the record holds the same one, with the same commit
 * (and branch), it writes nothing and returns the record as it is, so a caller run again changes nothing; it keeps the
 * first time. A land's steps are written so too, each once and in their order (R-103): `merged` writes `landed` and an
 * empty `land` in one write, then `closed` and `cleaned` each fill their field of `land`; a record with `landed` and no
 * `land`, which an older land, `limen ticket done` or the migration wrote, takes `land` with its first step. A record
 * that is not finished, or a folder without one, refuses with MARKER_NOT_FINISHED, a marker or step of the same kind
 * with another commit with MARKER_DIFFERS, and a step before the one it follows with MARKER_OUT_OF_ORDER: Limen's
 * callers check all three first, so each is a fault. The marker `answered` writes the answer of the record's question
 * (R-068), once, by the same rule; a record with no question takes none (MARKER_OUT_OF_ORDER).
 */
export async function writeMarker(jobDir: string, marker: Marker): Promise<JobRecord> {
	if (!existsSync(join(jobDir, RECORD))) {
		throw markerRefusal("MARKER_NOT_FINISHED", `job ${basename(jobDir)} has no record in ${jobDir}`);
	}
	return withLock({ folder: jobDir }, async () => {
		const current = await readRecord(jobDir);
		if (!(current && isTerminal(current.state))) {
			const state = current?.state ?? "without a record";
			throw markerRefusal(
				"MARKER_NOT_FINISHED",
				`job ${basename(jobDir)} is ${state}; only a finished job takes a marker`,
			);
		}
		const changed =
			"answered" in marker
				? answeredRecord(current, marker.answered)
				: "closed" in marker || "cleaned" in marker
					? landStep(current, marker)
					: marked(current, marker);
		if (changed === undefined) {
			return current;
		}
		const next = checkedRecord(join(jobDir, RECORD), changed);
		await atomicWrite(join(jobDir, RECORD), serialized(next));
		return next;
	});
}
/**
 * The record a marker, or a land's `merged` step, makes of `current`, or undefined when `current` holds the same one
 * already; MARKER_DIFFERS when it holds one of that kind with another commit (and branch).
 */
function marked(
	current: JobRecord,
	marker: Exclude<
		Marker,
		{ readonly closed: LandClosed } | { readonly cleaned: LandCleaned } | { readonly answered: QuestionAnswer }
	>,
): JobRecord | undefined {
	if ("abandoned" in marker) {
		return current.abandoned === undefined
			? { ...current, abandoned: marker.abandoned }
			: same(current, "abandoned marker", markerKey(current.abandoned), markerKey(marker.abandoned));
	}
	const given = "landed" in marker ? marker.landed : marker.merged;
	if (current.landed !== undefined) {
		return same(current, "landed marker", markerKey(current.landed), markerKey(given));
	}
	return "merged" in marker ? { ...current, landed: given, land: {} } : { ...current, landed: given };
}
/**
 * The record the land step `marker` makes of `current`, or undefined when `current` holds it already: `closed` follows
 * `landed`, and `cleaned` follows `closed` (R-103); a `closed` with another commit is MARKER_DIFFERS.
 */
function landStep(
	current: JobRecord,
	marker: { readonly closed: LandClosed } | { readonly cleaned: LandCleaned },
): JobRecord | undefined {
	const land = current.land ?? {};
	if ("closed" in marker) {
		if (current.landed === undefined) {
			throw outOfOrder(current, "closed", "the landed marker");
		}
		if (land.closed !== undefined) {
			return same(current, "closed step", closedKey(land.closed), closedKey(marker.closed));
		}
		return { ...current, land: { ...land, closed: marker.closed } };
	}
	if (land.closed === undefined) {
		throw outOfOrder(current, "cleaned", "the closed step");
	}
	return land.cleaned === undefined ? { ...current, land: { ...land, cleaned: marker.cleaned } } : undefined;
}
/**
 * The record the answer `answer` of its question makes of `current`, or undefined when its question holds that answer
 * already (`answerKey`); MARKER_DIFFERS for another answer, MARKER_OUT_OF_ORDER for no question.
 */
function answeredRecord(current: JobRecord, answer: QuestionAnswer): JobRecord | undefined {
	const { question } = current;
	if (question === undefined) {
		throw markerRefusal("MARKER_OUT_OF_ORDER", `job ${current.id} asked no question, so it takes no answer`);
	}
	if (question.answer !== undefined) {
		return same(current, "answer", answerKey(question.answer), answerKey(answer));
	}
	return { ...current, question: { ...question, answer } };
}
/**
 * What tells two answers apart, each by its own fields and never by the time: a quoted answer's source, quote and copy's
 * commit; an owner's answer's decision entry and quote (R-180).
 */
function answerKey(answer: QuestionAnswer): string {
	return JSON.stringify(
		"decision" in answer ? [answer.decision, answer.quote] : [answer.source, answer.quote, answer.commit],
	);
}
/** Nothing to write when a record holds the marker `kind` with the key it is given; MARKER_DIFFERS when another. */
function same(current: JobRecord, kind: string, held: string, given: string): undefined {
	if (held !== given) {
		throw markerRefusal("MARKER_DIFFERS", `job ${current.id} holds the ${kind} ${held}, not ${given}`);
	}
	return undefined;
}
/** What tells two `closed` steps apart: the closing commit, or that the land made none; never the time. */
function closedKey(closed: LandClosed): string {
	return closed.sha ?? "with no closing commit";
}
/** The fault of a land step written before the step it follows. */
function outOfOrder(current: JobRecord, step: string, before: string): LimenError {
	return markerRefusal(
		"MARKER_OUT_OF_ORDER",
		`job ${current.id} has no ${before}, which comes before the land's ${step} step`,
	);
}
/**
 * The one write of `stuck` (R-032): under the job's lock it sets the field of the record of `jobDir` to what `update`
 * makes of the field as the lock finds it, or removes it when `update` gives undefined, and never changes the state or
 * any other field. A finished record takes it too, since a finished job's scope can outlive its end, so this is no
 * transition (A-019). It writes nothing when the field stays as it was, or when the folder holds no record; it returns
 * the record as it is after the call.
 */
export async function writeStuck(
	jobDir: string,
	update: (stuck: Stuck | undefined) => Stuck | undefined,
): Promise<JobRecord | undefined> {
	return writeAnyState(jobDir, (current) => {
		const stuck = update(current.stuck);
		if (JSON.stringify(stuck) === JSON.stringify(current.stuck)) {
			return undefined;
		}
		const { stuck: _earlier, ...rest } = current;
		return stuck === undefined ? rest : { ...rest, stuck };
	});
}
/**
 * The one write of `owedWake` (R-034, D-097 (5) (h)), as `writeStuck` writes `stuck`: the coordinator's hook sets it
 * on the record of a job whose wake the subscription limit kept from a turn, and the seat sweep removes it once it is
 * due; neither changes the state or any other field.
 */
export async function writeOwedWake(
	jobDir: string,
	update: (owed: OwedWake | undefined) => OwedWake | undefined,
): Promise<JobRecord | undefined> {
	return writeAnyState(jobDir, (current) => {
		const owedWake = update(current.owedWake);
		if (JSON.stringify(owedWake) === JSON.stringify(current.owedWake)) {
			return undefined;
		}
		const { owedWake: _earlier, ...rest } = current;
		return owedWake === undefined ? rest : { ...rest, owedWake };
	});
}
/**
 * The newest criteria run of `record`, undefined for none: the last, as the terminal transition of its `done` end writes
 * the run at its tip (R-159 Decision 2), which the wake waits for and names (R-162 Decisions 4 and 5).
 */
export function newestRun(record: Pick<JobRecord, "criteriaRuns">): CriteriaRun | undefined {
	return record.criteriaRuns?.at(-1);
}
/**
 * The key that orders job records from the oldest to the newest: the later start, then the later id. The work on a
 * worktree or a branch belongs to the newest record that names it (src/job/unlanded.ts), and a ticket's previous review
 * is its newest with a verdict (src/job/carry-over.ts).
 */
export function startOrder(record: Pick<JobRecord, "id" | "startedAt" | "transitions">): string {
	return `${record.startedAt ?? record.transitions[0]?.at ?? ""}\0${record.id}`;
}
/**
 * The one write of a criteria run after the job's end (R-159 Decision 3), as `writeStuck` writes `stuck`: under the
 * job's lock it sets the run of the tip `tip` of a finished record of `jobDir` to what `update` makes of it as the lock
 * finds it, and changes no other run and no other field. Its runner and the seat sweep call it; the terminal transition
 * wrote the run `pending`, so a record that is not finished, or holds no run of that tip, is left as it is, and so is
 * one `update` leaves as it is (undefined). Returns the record as it is after the call, undefined for no record.
 */
export async function writeCriteriaRun(
	jobDir: string,
	tip: string,
	update: (run: CriteriaRun) => CriteriaRun | undefined,
): Promise<JobRecord | undefined> {
	return writeAnyState(jobDir, (current) => {
		const runs = current.criteriaRuns ?? [];
		const index = runs.findIndex((run) => run.tip === tip);
		const run = runs[index];
		if (!isTerminal(current.state) || run === undefined) {
			return undefined;
		}
		const next = update(run);
		if (next === undefined || JSON.stringify(next) === JSON.stringify(run)) {
			return undefined;
		}
		return { ...current, criteriaRuns: runs.map((one, at) => (at === index ? next : one)) };
	});
}
/**
 * The one write of a review's filing after the job's end (R-070), as `writeCriteriaRun` writes a run: under the job's
 * lock it sets the `filing` of a finished record of `jobDir` to what `update` makes of it as the lock finds it, and
 * changes no other field. Its runner and the seat sweep call it; the terminal transition wrote the filing `pending`, so
 * a record that is not finished, or holds none, is left as it is, and so is one `update` leaves as it is (undefined).
 * Returns the record as it is after the call, undefined for no record.
 */
export async function writeFiling(
	jobDir: string,
	update: (filing: Filing) => Filing | undefined,
): Promise<JobRecord | undefined> {
	return writeAnyState(jobDir, (current) => {
		const { filing } = current;
		if (!isTerminal(current.state) || filing === undefined) {
			return undefined;
		}
		const next = update(filing);
		if (next === undefined || JSON.stringify(next) === JSON.stringify(filing)) {
			return undefined;
		}
		return { ...current, filing: next };
	});
}
/**
 * A write of a field that every state takes, with no transition (A-019): under the job's lock, `change` gives the
 * record that the record as the lock finds it becomes, or undefined when it stays as it is; nothing is written for a
 * folder without a record. Returns the record as it is after the call.
 */
async function writeAnyState(
	jobDir: string,
	change: (current: JobRecord) => JobRecord | undefined,
): Promise<JobRecord | undefined> {
	if (!existsSync(join(jobDir, RECORD))) {
		return undefined;
	}
	return withLock({ folder: jobDir }, async () => {
		const current = await readRecord(jobDir);
		if (current === undefined) {
			return undefined;
		}
		const changed = change(current);
		if (changed === undefined) {
			return current;
		}
		const next = checkedRecord(join(jobDir, RECORD), changed);
		await atomicWrite(join(jobDir, RECORD), serialized(next));
		return next;
	});
}

/**
 * The `stuck` of `record` once it is escalated, from the registry's `stuck-attempts` failed attempts in a row (R-032),
 * as T-02 has a timer ring after several: the alerts send it and `limen status` names it; undefined before then, and
 * for a record the sweep has not failed on.
 */
export function escalatedStuck(record: JobRecord): Stuck | undefined {
	const stuck = record.stuck;
	return stuck !== undefined && stuck.attempts >= limitValue("stuck-attempts") ? stuck : undefined;
}

/** What tells two markers of one kind apart: the commit, and the branch of an abandoned job; never the time. */
function markerKey(marker: Landed | Abandoned): string {
	return "sha" in marker ? marker.sha : `${marker.branch} at ${marker.commit}`;
}
function markerRefusal(
	code: "MARKER_NOT_FINISHED" | "MARKER_DIFFERS" | "MARKER_OUT_OF_ORDER",
	message: string,
): LimenError {
	return new LimenError({ class: "internal", code, message, next: null });
}

/**
 * The record that the change's `set` and `unset` and the state `state` make of `current` (a new one in an empty
 * folder), checked by the record's validator; without `state` the record keeps its own.
 */
function changed(
	jobDir: string,
	current: JobRecord | undefined,
	{ set, unset = [] }: Pick<Change, "set" | "unset">,
	state: JobState | undefined,
): JobRecord {
	const base = current ?? emptyRecord(basename(jobDir));
	const fields = typeof set === "function" ? set(base) : (set ?? {});
	const to = state ?? base.state;
	const moved = current === undefined || to !== current.state;
	// A filing is the terminal transition's, then `writeFiling`'s alone (R-070 Change 3).
	if (fields.filing !== undefined && !(moved && isTerminal(to))) {
		throw new LimenError({
			class: "internal",
			code: "FILING_OUTSIDE_END",
			message: `a change of job ${base.id} to ${to} sets its filing, which only its terminal transition writes`,
			next: null,
		});
	}
	const at = new Date().toISOString();
	const next: JobRecord = {
		...stripped(base, unset),
		...fields,
		state: to,
		transitions: moved ? [...base.transitions, { from: current?.state ?? null, to, at }] : base.transitions,
		...(moved && isTerminal(to) && fields.finishedAt === undefined ? { finishedAt: at } : {}),
	};
	const checked = checkValue(join(jobDir, RECORD), next, recordOf);
	if (checked instanceof LimenError) {
		throw checked;
	}
	return checked;
}
/** `record` without the optional fields `unset` names (R-186 Decision (5)), as `writeStuck` removes `stuck`. */
function stripped(record: JobRecord, unset: readonly "doneBy"[]): JobRecord {
	const { doneBy: _earlier, ...rest } = record;
	return unset.includes("doneBy") ? rest : record;
}

/**
 * Writes the record of a terminal claim that never reached `record.json` (its writer died between the two writes),
 * since that claim won; true when there was one, false when the folder holds no claim.
 */
async function writeDeadClaim(jobDir: string): Promise<boolean> {
	const claim = join(jobDir, CLAIM);
	let text: string;
	try {
		text = await readFile(claim, "utf8");
	} catch (error) {
		if (hasCode(error, "ENOENT")) {
			return false;
		}
		throw error;
	}
	const won = parseJson(claim, text, recordOf);
	if (won instanceof LimenError) {
		throw won;
	}
	await atomicWrite(join(jobDir, RECORD), serialized(won));
	return true;
}

/**
 * The first record of a job (state `starting`), which its creation writes once into its creation folder `folder`, with
 * `quotaAttempt` when the job is a resume after the subscription limit, its ticket's criteria when its task names a
 * ticket (R-063), the judgments a review carries over (R-177), its review round when it is a job of a ticket's rounds
 * (R-069), and the group it lands when it is a group's land job (R-205).
 */
export async function createRecord(
	folder: string,
	id: string,
	facts: Facts &
		Pick<JobRecord, "quotaAttempt" | "ticket" | "criteria" | "criteriaCommit" | "carried" | "round" | "landsGroup">,
): Promise<void> {
	const at = new Date().toISOString();
	const record: JobRecord = {
		...emptyRecord(id),
		...facts,
		state: "starting",
		transitions: [{ from: null, to: "starting", at }],
	};
	const checked = checkValue(join(folder, RECORD), record, recordOf);
	if (checked instanceof LimenError) {
		throw checked;
	}
	await atomicWrite(join(folder, RECORD), serialized(checked), { exclusive: true });
}

/** A record with nothing known (z. 10): every fact null, no transition yet. */
export function emptyRecord(id: string): JobRecord {
	return {
		version: RECORD_VERSION,
		id,
		state: "starting",
		transitions: [],
		identity: null,
		label: null,
		branch: null,
		worktree: null,
		base: null,
		role: null,
		repo: null,
		origin: { tab: null, pane: null, session: null },
		group: null,
		team: null,
		parent: null,
		spawner: null,
		spawnedBy: null,
		candidate: null,
		priority: null,
		route: { engine: null, model: null, provider: null, thinking: null },
		extensions: null,
		spawnerPid: null,
		startedAt: null,
		finishedAt: null,
		failure: null,
		sideFailures: [],
		queued: null,
		stopRequested: null,
		advisory: null,
		stopReason: null,
		openChecks: null,
		commits: null,
		versions: null,
	};
}

/** The text of a record as the file holds it; the migration writes its records through this too. */
export function serialized(record: JobRecord): string {
	return `${JSON.stringify(record, null, 2)}\n`;
}

/** `record` checked by the record's validator, as a write to `file` would need it; BAD_DATA when it does not hold. */
export function checkedRecord(file: string, record: JobRecord): JobRecord {
	const checked = checkValue(file, record, recordOf);
	if (checked instanceof LimenError) {
		throw checked;
	}
	return checked;
}

/**
 * The wait of `record` in the start queue: its `queueWait`, or the one its `queued` began when no reader has written
 * it yet; undefined for a job that did not queue.
 */
export function waitOf(record: JobRecord): QueueWait | undefined {
	return (
		record.queueWait ??
		(record.queued ? { since: record.queued.since, diagnosedAt: null, diagnosis: null, leftAt: null } : undefined)
	);
}
/**
 * The milliseconds `wait` took, from its `since` to its `leftAt`; undefined for a wait that has not ended or a time that
 * does not parse. It is here, beside `waitOf`, since `limen show` and the wake both print it (T-25 (2)).
 */
export function timeWaited(wait: QueueWait): number | undefined {
	const waited = wait.leftAt === null ? Number.NaN : Date.parse(wait.leftAt) - Date.parse(wait.since);
	return Number.isFinite(waited) ? waited : undefined;
}
/**
 * The fields that take a job out of the start queue at the ISO time `at`: no `queued`, and its wait kept with the time
 * it left, so that it outlives `queued` (A-036, D-072). Every writer that clears `queued` sets them: the queue when the
 * job starts, is stopped or fails there, and any finisher.
 */
export function queueLeft(record: JobRecord, at: string): { readonly queued: null; readonly queueWait?: QueueWait } {
	const wait = waitOf(record);
	if (wait === undefined) {
		return { queued: null };
	}
	return { queued: null, queueWait: wait.leftAt === null ? { ...wait, leftAt: at } : wait };
}

/**
 * The failure the detail of an older record names, for the migration alone (D-057 (4)): each end that Limen writes now
 * gets its kind from its detector (A-016 (1)). A detail no pattern knows keeps a null kind (z. 10).
 */
export function failureFrom(detail: string): Failure {
	return { kind: failureKind(detail), detail, resetAt: null };
}
const FAILURE_PATTERNS: ReadonlyArray<readonly [RegExp, FailureKind]> = [
	[/^timeout after \d+ms\b/, "timeout"],
	[/^tool-call cap reached after \d+ calls\b/, "tool-cap"],
	[/^stalled tool /, "stall"],
	[/^process group gone\b/, "reaped"],
	[/^worker exited with code /, "exit"],
	// The wrapper's end of a job its engine or its wrapper got a signal for, with no stop request (A-052).
	[/^killed by SIG[A-Z0-9]+\b/, "signal"],
	// The detail an older wrapper wrote with `stopped` for an end by a signal, kept for records that hold it (R-028).
	[/^process group interrupted\b/, "signal"],
	// The wrapper's end of a wait in the start queue past the gate file's failAfter (A-036).
	[/^queued for \S+ without a start\b/, "queue"],
];
/**
 * The provider's text when a subscription limit is hit (D-071): "You've hit your session limit · resets <hour> (UTC)"
 * for the 5-hour limit (audit.md, gate 2 §1, Q1), "You've hit your weekly limit · …" for the weekly one; with the 429
 * rule, the one definition of a limit end (`isLimitEnd`).
 */
const SUBSCRIPTION_LIMIT = /hit your (?:[\w-]+ )?limit/i;
function failureKind(detail: string): FailureKind | null {
	const text = detail.trim();
	const known = FAILURE_PATTERNS.find(([pattern]) => pattern.test(text))?.[1];
	if (known) {
		return known;
	}
	// The engine's own stop reasons (`isFailedStopReason`, src/job/finalize.ts), by the rule of their one detector.
	return /^(?:error|aborted)(?::|$)/.test(text) ? engineStopKind(text) : null;
}
/**
 * The kind of a job whose engine stopped on `stopReason`, `error` or `aborted` with the provider's text after it: a
 * subscription limit or a 429 with a rate limit is `quota`, anything else `engine-error`. The wrapper, which detects
 * that end, and the migration's patterns share this one rule (T-25 (1)); a stalled stream of the bridge, which it frames
 * as a retryable overload, stays `engine-error` (R-029, Decision 6).
 */
export function engineStopKind(stopReason: string): "quota" | "engine-error" {
	return isLimitEnd(stopReason) ? "quota" : "engine-error";
}
/**
 * Whether the provider's text `text` says that a limit ended the turn: a subscription limit, or a 429 with a rate
 * limit. The one definition (T-25 (1)) that a job's failure kind and the wake hook's reading of a coordinator's turn
 * that ended on `error` share (D-097 (5) (h)).
 */
export function isLimitEnd(text: string): boolean {
	return SUBSCRIPTION_LIMIT.test(text) || isRateLimit(text);
}
/**
 * A 429 of the provider's API with its rate-limit error: the one rule, which the failure kind and the stop summary of a
 * job's view (src/job/listing.ts) share (T-25 (1)).
 */
export function isRateLimit(text: string): boolean {
	return /\b429\b/.test(text) && /rate_limit_error|rate limit/i.test(text);
}

/**
 * The reset that a limit's text names, as the provider writes it (Q1): `resets 3pm (UTC)`, `resets 3:30pm (UTC)` or
 * `resets Nov 26, 5pm (Europe/Warsaw)`, the zone in brackets.
 */
const RESET = /\bresets\s+(?:([A-Z][a-z]{2})\s+(\d{1,2}),\s+)?(\d{1,2})(?::(\d{2}))?\s*(am|pm)\s*\(([^)]+)\)/i;
const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
const DAY_MS = 24 * 60 * 60 * 1000;
/** How far before the error a reset with a date may lie before it means that date of the next year. */
const HALF_YEAR_MS = 183 * DAY_MS;

/**
 * The reset time, as an ISO time, that the provider's limit text `text` names (A-016 (1), E-9), read at the epoch time
 * `said` the error came: a reset hour with no date is the first such hour after `said`, the 5-hour window's one
 * reading; a reset with a month and a day is that time, in the year that puts it nearest to `said`. A text with no
 * reset, or whose reset names no zone or a zone the clock does not know, gives null, so no zone is guessed (z. 10) and
 * the usage reading of src/project/provider-usage.ts takes over (A-016 (4)).
 */
export function limitReset(text: string, said: number): string | null {
	const found = RESET.exec(text);
	const zone = found?.[6]?.trim();
	if (!(found && zone && knownZone(zone))) {
		return null;
	}
	const [, month, day, hourText, minuteText, half] = found;
	const hour = (Number(hourText) % 12) + (half?.toLowerCase() === "pm" ? 12 : 0);
	const minute = Number(minuteText ?? 0);
	const local = new Date(said + zoneOffset(said, zone));
	const [year, today] = [local.getUTCFullYear(), local.getUTCDate()];
	if (month === undefined) {
		const moment = instant({ year, month: local.getUTCMonth(), day: today, hour, minute }, zone);
		const next =
			moment > said ? moment : instant({ year, month: local.getUTCMonth(), day: today + 1, hour, minute }, zone);
		return new Date(next).toISOString();
	}
	const index = MONTHS.indexOf(month.toLowerCase());
	if (index < 0) {
		return null;
	}
	const moment = instant({ year, month: index, day: Number(day), hour, minute }, zone);
	const nearest =
		moment < said - HALF_YEAR_MS
			? instant({ year: year + 1, month: index, day: Number(day), hour, minute }, zone)
			: moment;
	return new Date(nearest).toISOString();
}
/**
 * Whether the clock knows the time zone `zone`: one of the zones Intl lists (`Intl.supportedValuesOf`), or UTC, which
 * the provider names and which the list may leave out. The list is the explicit condition that a RangeError of Intl
 * gave before (T-01); a name the list lacks gives no reset, and the usage reading takes over (A-016 (4)).
 */
function knownZone(zone: string): boolean {
	return zone === "UTC" || Intl.supportedValuesOf("timeZone").includes(zone);
}
/** The offset of the time zone `zone` from UTC at the epoch time `at`, in milliseconds. */
function zoneOffset(at: number, zone: string): number {
	const format = new Intl.DateTimeFormat("en-US", {
		timeZone: zone,
		hourCycle: "h23",
		year: "numeric",
		month: "numeric",
		day: "numeric",
		hour: "numeric",
		minute: "numeric",
		second: "numeric",
	});
	const parts = new Map(format.formatToParts(at).map((part) => [part.type, Number(part.value)]));
	const part = (name: Intl.DateTimeFormatPartTypes) => parts.get(name) ?? 0;
	const wall = Date.UTC(part("year"), part("month") - 1, part("day"), part("hour"), part("minute"), part("second"));
	return wall - Math.floor(at / 1000) * 1000;
}
/** A wall-clock time in a zone; the month counts from 0, and a day past the month's end runs on into the next month. */
type WallClock = {
	readonly year: number;
	readonly month: number;
	readonly day: number;
	readonly hour: number;
	readonly minute: number;
};
/** The epoch time of the wall-clock time `wall` in the time zone `zone`. */
function instant(wall: WallClock, zone: string): number {
	const guess = Date.UTC(wall.year, wall.month, wall.day, wall.hour, wall.minute);
	return guess - zoneOffset(guess - zoneOffset(guess, zone), zone);
}

/** The detail of a job's end that a hook's refusal decides (T-32 (4)): what the guard refused, whole. */
export function refusalDetail(refusal: Refusal): string {
	return `a Limen hook refused ${refusal.message}`;
}

/**
 * Writes a Limen hook's refusal of a Pi value into the record of the running job `jobDir` and the job's log (T-32
 * (4)); the first refusal stays, since the job's end reads the first cause (A-019).
 */
export async function recordRefusal(jobDir: string, refusal: Refusal): Promise<void> {
	await transition(jobDir, { from: ["running"], set: (record) => (record.refusal ? {} : { refusal }) });
	await appendLimenLog(jobDir, refusalDetail(refusal));
}

/**
 * Writes the failure of a side channel of the running job `jobDir`: the line `<channel>: <message>` into its log, then
 * the failure into its record's side failures, which `limen show` and `limen status --all` name (T-01). The log goes
 * first, so a log that cannot be appended throws before the record changes, and a caller that writes the failure again
 * after either write failed records it once (R-234 Open point 3). A job that no longer runs keeps the log line alone,
 * since its end wrote its record's last side failures.
 */
export async function recordSideFailure(jobDir: string, failure: SideFailure): Promise<void> {
	await appendLimenLog(jobDir, `${failure.channel}: ${failure.message}`);
	await transition(jobDir, {
		from: ["running"],
		set: (record) => ({ sideFailures: [...record.sideFailures, failure] }),
	});
}

/**
 * Writes a `kendex:rate-limit` event the engine of the running job `jobDir` received into its record and the line
 * `rate-limit event: <type>, resets <ISO time>` into its log, which seat step 3.4 reads (E-9); a later event replaces an
 * earlier one, so the record holds the one nearest the limit's end.
 */
export async function recordRateLimit(jobDir: string, rateLimit: RateLimit): Promise<void> {
	await transition(jobDir, { from: ["running"], set: { rateLimit } });
	await appendLimenLog(
		jobDir,
		`rate-limit event: ${rateLimit.type ?? "unknown"}, resets ${rateLimit.resetAt ?? "unknown"}`,
	);
}

/** Appends one Limen line to the job's log, which is appended to and never rewritten. */
export async function appendLimenLog(jobDir: string, message: string): Promise<void> {
	await appendFile(`${jobDir}/log`, `[limen ${new Date().toISOString()}] ${message}\n`);
}
/**
 * The trimmed text of a file of Limen's own folders outside the job record, such as a receipt or a claim entry; ""
 * for a file that is not there; any other failure of the read throws (T-01).
 */
export async function textFile(path: string): Promise<string> {
	try {
		return (await readFile(path, "utf8")).trim();
	} catch (error) {
		if (missingPath(error)) {
			return "";
		}
		throw error;
	}
}

// The validators of the record (src/boundary.ts). They are functions, not values built when the module loads, so that
// the order in which src/boundary.ts and this module load does not matter.

function pidOf(value: unknown, field: string): number {
	return numberIn({ integer: true, min: 1, max: MAX_PID })(value, field);
}
function stateOf(value: unknown, field: string): JobState {
	return oneOf(JOB_STATES)(value, field);
}
function transitionOf(value: unknown, field: string): Transition {
	const fields = object(["from", "to", "at"])(value, field);
	return {
		from: nullOr(stateOf)(fields.get("from"), at(field, "from")),
		to: stateOf(fields.get("to"), at(field, "to")),
		at: isoTime(fields.get("at"), at(field, "at")),
	};
}
function identityOf(value: unknown, field: string): Identity {
	const fields = object(["pid", "born", "bootId"])(value, field);
	return {
		pid: nullOr(pidOf)(fields.get("pid"), at(field, "pid")),
		born: nullOr(matching(BORN, "a start time in clock ticks"))(fields.get("born"), at(field, "born")),
		bootId: nullOr(matching(BOOT_ID, "a lower-case UUID"))(fields.get("bootId"), at(field, "bootId")),
	};
}
function originOf(value: unknown, field: string): Origin {
	const fields = object(["tab", "pane", "session"])(value, field);
	return {
		tab: nullOr(string)(fields.get("tab"), at(field, "tab")),
		pane: nullOr(string)(fields.get("pane"), at(field, "pane")),
		session: nullOr(matching(SESSION_ID, "a session ID"))(fields.get("session"), at(field, "session")),
	};
}
function routeOf(value: unknown, field: string): Route {
	const fields = object(["engine", "model", "provider", "thinking", "timeout"])(value, field);
	// A record written before R-152 has no time limit; it stays absent, as `cpuPeakPercent` of an older scope does.
	const timeout = fields.has("timeout")
		? { timeout: nullOr(numberIn({ integer: true, min: 1 }))(fields.get("timeout"), at(field, "timeout")) }
		: {};
	return {
		engine: nullOr(string)(fields.get("engine"), at(field, "engine")),
		model: nullOr(string)(fields.get("model"), at(field, "model")),
		provider: nullOr(string)(fields.get("provider"), at(field, "provider")),
		thinking: nullOr(string)(fields.get("thinking"), at(field, "thinking")),
		...timeout,
	};
}
function jobFailureOf(value: unknown, field: string): Failure {
	const fields = object(["kind", "detail", "resetAt"])(value, field);
	return {
		kind: nullOr(oneOf(FAILURE_KINDS))(fields.get("kind"), at(field, "kind")),
		detail: string(fields.get("detail"), at(field, "detail")),
		resetAt: nullOr(isoTime)(fields.get("resetAt"), at(field, "resetAt")),
	};
}
function sideFailureOf(value: unknown, field: string): SideFailure {
	const fields = object(["channel", "message", "at"])(value, field);
	return {
		channel: string(fields.get("channel"), at(field, "channel")),
		message: string(fields.get("message"), at(field, "message")),
		at: isoTime(fields.get("at"), at(field, "at")),
	};
}
function queuedOf(value: unknown, field: string): Queued {
	const fields = object(["since", "detail", "ahead"])(value, field);
	return {
		since: isoTime(fields.get("since"), at(field, "since")),
		detail: nullOr(string)(fields.get("detail"), at(field, "detail")),
		ahead: nullOr(numberIn({ integer: true, min: 0 }))(fields.get("ahead"), at(field, "ahead")),
	};
}
function queueWaitOf(value: unknown, field: string): QueueWait {
	const fields = object(["since", "diagnosedAt", "diagnosis", "leftAt"])(value, field);
	return {
		since: isoTime(fields.get("since"), at(field, "since")),
		diagnosedAt: nullOr(isoTime)(fields.get("diagnosedAt"), at(field, "diagnosedAt")),
		diagnosis: nullOr(string)(fields.get("diagnosis"), at(field, "diagnosis")),
		leftAt: nullOr(isoTime)(fields.get("leftAt"), at(field, "leftAt")),
	};
}
function advisoryOf(value: unknown, field: string): Advisory {
	const fields = object(["text", "at", "source"])(value, field);
	// The source came with R-036, so an advisory written before it reads without one (D-079).
	const source = fields.has("source")
		? { source: oneOf(ADVISORY_SOURCES)(fields.get("source"), at(field, "source")) }
		: {};
	return {
		text: string(fields.get("text"), at(field, "text")),
		at: isoTime(fields.get("at"), at(field, "at")),
		...source,
	};
}
function migratedOf(value: unknown, field: string): { readonly at: string } {
	const fields = object(["at"])(value, field);
	return { at: isoTime(fields.get("at"), at(field, "at")) };
}
/**
 * A full commit SHA, as `git rev-parse` gives it (src/git-names.ts); the owner channel's tips and its state's commits
 * take it too, since they meet the `landed` markers it validates (R-055, Decision 14, F6).
 */
function commitOf(value: unknown, field: string): string {
	return matching(SHA1_ID, "a full commit SHA")(value, field);
}
/** The validator of the `landed` marker: `from` came with R-055, so a marker written before it reads without one. */
function landedOf(value: unknown, field: string): Landed {
	const fields = object(["sha", "from", "at"])(value, field);
	const from = fields.has("from") ? { from: commitOf(fields.get("from"), at(field, "from")) } : {};
	return {
		sha: commitOf(fields.get("sha"), at(field, "sha")),
		...from,
		at: isoTime(fields.get("at"), at(field, "at")),
	};
}
/** The validator of a land's steps after its merge (R-103): each step optional, a key of no step refused. */
function landOf(value: unknown, field: string): Land {
	const fields = object(["closed", "cleaned"])(value, field);
	const closed = (step: unknown, name: string): LandClosed => {
		const parts = object(["sha", "at"])(step, name);
		return { sha: nullOr(commitOf)(parts.get("sha"), at(name, "sha")), at: isoTime(parts.get("at"), at(name, "at")) };
	};
	const cleaned = (step: unknown, name: string): LandCleaned => {
		const parts = object(["at"])(step, name);
		return { at: isoTime(parts.get("at"), at(name, "at")) };
	};
	return {
		...(fields.has("closed") ? { closed: closed(fields.get("closed"), at(field, "closed")) } : {}),
		...(fields.has("cleaned") ? { cleaned: cleaned(fields.get("cleaned"), at(field, "cleaned")) } : {}),
	};
}
/** The validator of the record's `abandoned` marker (`abandonEvidence` of src/job/migration.ts reads Git's, T-18). */
function abandonedMarker(value: unknown, field: string): Abandoned {
	const fields = object(["branch", "commit", "at"])(value, field);
	return {
		branch: matching(BRANCH, "a branch name")(fields.get("branch"), at(field, "branch")),
		commit: commitOf(fields.get("commit"), at(field, "commit")),
		at: isoTime(fields.get("at"), at(field, "at")),
	};
}
function rateLimitOf(value: unknown, field: string): RateLimit {
	const fields = object(["type", "resetAt", "at"])(value, field);
	return {
		type: nullOr(string)(fields.get("type"), at(field, "type")),
		resetAt: nullOr(isoTime)(fields.get("resetAt"), at(field, "resetAt")),
		at: isoTime(fields.get("at"), at(field, "at")),
	};
}
/** The validator of a hook's refusal, which the record and a coordinator process's refusal file hold (T-32 (4)). */
export function refusalOf(value: unknown, field: string): Refusal {
	const fields = object(["event", "field", "message", "at"])(value, field);
	return {
		event: string(fields.get("event"), at(field, "event")),
		field: string(fields.get("field"), at(field, "field")),
		message: string(fields.get("message"), at(field, "message")),
		at: isoTime(fields.get("at"), at(field, "at")),
	};
}
function owedWakeOf(value: unknown, field: string): OwedWake {
	const fields = object(["since", "resetAt"])(value, field);
	return {
		since: isoTime(fields.get("since"), at(field, "since")),
		resetAt: nullOr(isoTime)(fields.get("resetAt"), at(field, "resetAt")),
	};
}
function stuckOf(value: unknown, field: string): Stuck {
	const fields = object(["since", "attempts", "detail"])(value, field);
	return {
		since: isoTime(fields.get("since"), at(field, "since")),
		attempts: numberIn({ integer: true, min: 1 })(fields.get("attempts"), at(field, "attempts")),
		detail: string(fields.get("detail"), at(field, "detail")),
	};
}
function scopeOf(value: unknown, field: string): Scope {
	const keys = ["unit", "cgroup", "memoryPeakBytes", "cpuMicroseconds", "oomKills", "cpuPeakPercent"];
	const fields = object(keys)(value, field);
	const reading = nullOr(numberIn({ integer: true, min: 0 }));
	// The peak came with R-036, so a scope written before it reads without one (D-079).
	const share = nullOr(numberIn({ integer: true, min: 0, max: 100 }));
	const peak = fields.has("cpuPeakPercent")
		? { cpuPeakPercent: share(fields.get("cpuPeakPercent"), at(field, "cpuPeakPercent")) }
		: {};
	return {
		unit: matching(SCOPE_UNIT, "the unit of a systemd user scope")(fields.get("unit"), at(field, "unit")),
		cgroup: matching(CGROUP, "a path of the cgroup v2 hierarchy")(fields.get("cgroup"), at(field, "cgroup")),
		memoryPeakBytes: reading(fields.get("memoryPeakBytes"), at(field, "memoryPeakBytes")),
		cpuMicroseconds: reading(fields.get("cpuMicroseconds"), at(field, "cpuMicroseconds")),
		oomKills: reading(fields.get("oomKills"), at(field, "oomKills")),
		...peak,
	};
}

/** The fields of a recorded criterion of each kind (R-063 Decision 13): a Check's time limit, a Judgment's paths. */
const CRITERION_FIELDS = {
	check: ["id", "kind", "text", "timeoutMinutes"],
	judgment: ["id", "kind", "text", "paths"],
} as const;
/** A ticket's path as a job's record names it: a path under `spec/` on one line. */
const TICKET_FILE = /^spec\/[^\n]+$/;

/** A ticket's criterion ID; a reviewer's record also takes the IDs of Limen's fixed judgments (R-064 Decision 12 (8)). */
const TICKET_ID = matching(CRITERION_ID, "a criterion ID, AC- and a positive integer");
const REVIEW_ID = either(TICKET_ID, oneOf(FIXED_IDS));

/**
 * The validator of one recorded criterion, whose ID `criterionId` checks: its ID, its kind, its text, and only the
 * field its kind may have.
 */
function criterionOf(criterionId: Validator<string>): Validator<Criterion> {
	return (value, field) => {
		const kind = oneOf(["check", "judgment"])(object()(value, field).get("kind"), at(field, "kind"));
		const fields = object(CRITERION_FIELDS[kind])(value, field);
		const id = criterionId(fields.get("id"), at(field, "id"));
		const text = string(fields.get("text"), at(field, "text"));
		if (kind === "judgment") {
			const paths = fields.has("paths") ? { paths: arrayOf(string)(fields.get("paths"), at(field, "paths")) } : {};
			return { id, kind, text, ...paths };
		}
		const minutes = numberIn({ integer: true, min: 1 });
		const timeout = fields.has("timeoutMinutes")
			? { timeoutMinutes: minutes(fields.get("timeoutMinutes"), at(field, "timeoutMinutes")) }
			: {};
		return { id, kind, text, ...timeout };
	};
}

/**
 * The ticket, criteria, commit and carried judgments a job's creation wrote (R-063 Decision 13, R-177), each optional,
 * since a field added after the record's version is (D-079); a reviewer's criteria, and the IDs it carries, may be
 * those of the fixed judgments (R-064 Decision 3).
 */
function criteriaFields(
	fields: ReadonlyMap<string, unknown>,
	field: string,
): Pick<JobRecord, "ticket" | "criteria" | "criteriaCommit" | "carried"> {
	const ticket = matching(TICKET_FILE, "a ticket's path under spec/");
	const id = fields.get("role") === "reviewer" ? REVIEW_ID : TICKET_ID;
	return {
		...(fields.has("ticket") ? { ticket: ticket(fields.get("ticket"), at(field, "ticket")) } : {}),
		...(fields.has("criteria")
			? { criteria: arrayOf(criterionOf(id))(fields.get("criteria"), at(field, "criteria")) }
			: {}),
		...(fields.has("criteriaCommit")
			? { criteriaCommit: commitOf(fields.get("criteriaCommit"), at(field, "criteriaCommit")) }
			: {}),
		...(fields.has("carried") ? { carried: arrayOf(carriedOf(id))(fields.get("carried"), at(field, "carried")) } : {}),
	};
}

/** The validator of one carried judgment (R-177), whose ID `criterionId` checks: its ID, its job and a whole commit. */
function carriedOf(criterionId: Validator<string>): Validator<Carried> {
	return (value, field) => {
		const fields = object(["id", "job", "sha"])(value, field);
		return {
			id: criterionId(fields.get("id"), at(field, "id")),
			job: matching(SESSION_ID, "a job ID")(fields.get("job"), at(field, "job")),
			sha: commitOf(fields.get("sha"), at(field, "sha")),
		};
	};
}

function recordedAnswer(value: unknown, field: string): Answer {
	const fields = object(["id", "answer", "evidence"])(value, field);
	return {
		id: string(fields.get("id"), at(field, "id")),
		answer: oneOf(ANSWERS)(fields.get("answer"), at(field, "answer")),
		evidence: string(fields.get("evidence"), at(field, "evidence")),
	};
}
function recordedFinding(value: unknown, field: string): Finding {
	const fields = object(["weight", "certainty", "text", "evidence"])(value, field);
	return {
		weight: oneOf(WEIGHTS)(fields.get("weight"), at(field, "weight")),
		certainty: oneOf(CERTAINTIES)(fields.get("certainty"), at(field, "certainty")),
		text: string(fields.get("text"), at(field, "text")),
		evidence: string(fields.get("evidence"), at(field, "evidence")),
	};
}
/**
 * The validator of a reviewer's `review` (R-064 Decision 7): a verdict with its sha and a null reason, or a null
 * verdict and sha with the reason, so a review that holds both, or neither, is damaged data.
 */
function recordedReview(value: unknown, field: string): Review {
	const fields = object(["verdict", "sha", "reason", "answers", "findings"])(value, field);
	const read = <T>(key: string, validator: Validator<T>): T => validator(fields.get(key), at(field, key));
	const parts = {
		answers: read("answers", arrayOf(recordedAnswer)),
		findings: read("findings", arrayOf(recordedFinding)),
	};
	const verdict = read("verdict", nullOr(oneOf(["PASS", "FAIL"])));
	if (verdict === null) {
		return { verdict, sha: read("sha", oneOf([null])), reason: read("reason", string), ...parts };
	}
	// The sha that line 1 of the reviewer's reply names (src/job/verdict.ts), a short id or a whole SHA-1 id.
	const sha = read("sha", matching(SHORT_ID, "7 to 40 lower-case hex digits"));
	return { verdict, sha, reason: read("reason", oneOf([null])), ...parts };
}

/** The ID of a result of a run: a ticket's criterion, or the project's gate (R-159 Decision 8). */
const RESULT_ID = either(TICKET_ID, oneOf([GATE_ID]));
/** A count of a run: a whole number of at least 0. */
const COUNT = numberIn({ integer: true, min: 0 });
function outputCutOf(value: unknown, field: string): OutputCut {
	const fields = object(["lines", "bytes"])(value, field);
	return {
		lines: COUNT(fields.get("lines"), at(field, "lines")),
		bytes: COUNT(fields.get("bytes"), at(field, "bytes")),
	};
}
function criterionResultOf(value: unknown, field: string): CriterionResult {
	const fields = object(["id", "command", "exit", "signal", "timedOut", "ms", "tail", "cut"])(value, field);
	const read = <T>(key: string, validator: Validator<T>): T => validator(fields.get(key), at(field, key));
	return {
		id: read("id", RESULT_ID),
		command: read("command", string),
		exit: read("exit", nullOr(numberIn({ integer: true, min: 0, max: 255 }))),
		signal: read("signal", nullOr(string)),
		timedOut: read("timedOut", boolean),
		ms: read("ms", COUNT),
		tail: read("tail", string),
		cut: read("cut", outputCutOf),
	};
}
function runnerOf(value: unknown, field: string): Runner {
	const fields = object(["unit", "starts", "at"])(value, field);
	return {
		unit: matching(SCOPE_UNIT, "the unit of a systemd user scope")(fields.get("unit"), at(field, "unit")),
		starts: numberIn({ integer: true, min: 1 })(fields.get("starts"), at(field, "starts")),
		at: isoTime(fields.get("at"), at(field, "at")),
	};
}
/** The validator of one criteria run (R-159 Decision 8); a run another job's record holds names that job. */
function criteriaRunOf(value: unknown, field: string): CriteriaRun {
	const keys = ["tip", "startedAt", "endedAt", "outcome", "reason", "results", "runner", "copiedFrom"];
	const fields = object(keys)(value, field);
	const read = <T>(key: string, validator: Validator<T>): T => validator(fields.get(key), at(field, key));
	const copied = fields.has("copiedFrom") ? { copiedFrom: read("copiedFrom", matching(SESSION_ID, "a job ID")) } : {};
	return {
		tip: read("tip", commitOf),
		startedAt: read("startedAt", nullOr(isoTime)),
		endedAt: read("endedAt", nullOr(isoTime)),
		outcome: read("outcome", oneOf(RUN_OUTCOMES)),
		reason: read("reason", nullOr(string)),
		results: read("results", arrayOf(criterionResultOf)),
		runner: read("runner", runnerOf),
		...copied,
	};
}

/** The path of a filed review: a file `review-…md` of a folder below `spec/features/`, with no `.` or `..` part. */
const FILED_PATH = /^spec\/features\/(?:(?!\.\.?\/)[^/\n]+\/)+review-[^/\n]*\.md$/;
/** The fields of a filing of each outcome (R-070 Change 3): no field of another outcome, and none missing. */
const FILING_FIELDS = {
	pending: ["outcome", "reason", "runner"],
	filed: ["outcome", "path", "commit", "runner", "endedAt"],
	"not filed": ["outcome", "reason", "runner", "endedAt"],
} as const;
/** The validator of a review's filing (R-070): its outcome first, then exactly the fields of that outcome. */
function filingOf(value: unknown, field: string): Filing {
	const outcome = oneOf(FILING_OUTCOMES)(object()(value, field).get("outcome"), at(field, "outcome"));
	const fields = object(FILING_FIELDS[outcome])(value, field);
	const read = <T>(key: string, validator: Validator<T>): T => validator(fields.get(key), at(field, key));
	const runner = read("runner", runnerOf);
	if (outcome === "pending") {
		return { outcome, reason: read("reason", nullOr(string)), runner };
	}
	const endedAt = read("endedAt", isoTime);
	if (outcome === "not filed") {
		return { outcome, reason: read("reason", string), runner, endedAt };
	}
	const path = read("path", matching(FILED_PATH, "a review file of a ticket folder below spec/features/"));
	return { outcome, path, commit: read("commit", commitOf), runner, endedAt };
}

/** The fields of a question as the record holds it, its answer's and its resolution's. */
const QUESTION_FIELDS = [
	"id",
	"kind",
	"asked",
	"question",
	"ticket",
	"options",
	...QUESTION_TEXTS,
	"answer",
	"resolved",
] as const;
/** The fields of a quoted answer and of an owner's answer (R-180 Change 2). */
const QUOTED_FIELDS = ["source", "quote", "commit", "at"] as const;
const OWNER_FIELDS = ["decision", "quote", "at"] as const;
/** The validator of an escalation's resolution (R-178 Change 2): the owner's action and when the sweep applied it. */
function questionResolvedOf(value: unknown, field: string): QuestionResolved {
	const fields = object(["by", "at"])(value, field);
	return {
		by: oneOf(RESOLUTIONS)(fields.get("by"), at(field, "by")),
		at: isoTime(fields.get("at"), at(field, "at")),
	};
}
/**
 * The validator of a question's answer: the owner's when it holds `decision`, else the quoted one (R-180 Change 2), so a
 * field of the other shape, or a missing one, is BAD_DATA.
 */
function questionAnswerOf(value: unknown, field: string): QuestionAnswer {
	if (object()(value, field).has("decision")) {
		const owner = object(OWNER_FIELDS)(value, field);
		const entry = matching(DECISION_ID, "a decision entry id, D- and three or more digits");
		return {
			decision: entry(owner.get("decision"), at(field, "decision")),
			quote: string(owner.get("quote"), at(field, "quote")),
			at: isoTime(owner.get("at"), at(field, "at")),
		};
	}
	const fields = object(QUOTED_FIELDS)(value, field);
	return {
		source: string(fields.get("source"), at(field, "source")),
		quote: string(fields.get("quote"), at(field, "quote")),
		commit: commitOf(fields.get("commit"), at(field, "commit")),
		at: isoTime(fields.get("at"), at(field, "at")),
	};
}
/**
 * The validator of a question to the owner (R-068), which a worker's record and a coordinator's question file hold
 * (src/owner/questions.ts): its number, kind, time and question, the number of the ticket it is about, which a question
 * written before R-145 lacks (D-079), and each other part, an escalation's resolution included (R-178), only when it is
 * there. Which parts a question needs is checked where it is made, by `limen ask` and `limen escalate` (T-10).
 */
export function questionOf(value: unknown, field: string): Question {
	const fields = object(QUESTION_FIELDS)(value, field);
	const texts: Partial<Record<(typeof QUESTION_TEXTS)[number], string>> = {};
	for (const key of QUESTION_TEXTS) {
		if (fields.has(key)) {
			texts[key] = string(fields.get(key), at(field, key));
		}
	}
	const ticket = matching(TICKET_NUMBER, "a ticket number, F and three or more digits");
	return {
		id: matching(QUESTION_ID, "a question number, Q- and three or more digits")(fields.get("id"), at(field, "id")),
		kind: oneOf(QUESTION_KINDS)(fields.get("kind"), at(field, "kind")),
		asked: isoTime(fields.get("asked"), at(field, "asked")),
		question: string(fields.get("question"), at(field, "question")),
		...(fields.has("ticket") ? { ticket: ticket(fields.get("ticket"), at(field, "ticket")) } : {}),
		...(fields.has("options") ? { options: arrayOf(string)(fields.get("options"), at(field, "options")) } : {}),
		...texts,
		...(fields.has("answer") ? { answer: questionAnswerOf(fields.get("answer"), at(field, "answer")) } : {}),
		...(fields.has("resolved") ? { resolved: questionResolvedOf(fields.get("resolved"), at(field, "resolved")) } : {}),
	};
}

/** Each field of the record with its validator, in the order the file holds them. */
function recordOf(value: unknown, field: string): JobRecord {
	const fields = object(RECORD_FIELDS)(value, field);
	const read = <T>(key: (typeof RECORD_FIELDS)[number], validator: Validator<T>): T =>
		validator(fields.get(key), at(field, key));
	const text = nullOr(string);
	// Fields added after the record's version are optional (`## Stages` → conventions, D-079).
	const scope = fields.has("scope") ? { scope: read("scope", scopeOf) } : {};
	const queueWait = fields.has("queueWait") ? { queueWait: read("queueWait", queueWaitOf) } : {};
	const migrated = fields.has("migrated") ? { migrated: read("migrated", migratedOf) } : {};
	const landed = fields.has("landed") ? { landed: read("landed", landedOf) } : {};
	const land = fields.has("land") ? { land: read("land", landOf) } : {};
	const abandoned = fields.has("abandoned") ? { abandoned: read("abandoned", abandonedMarker) } : {};
	const rateLimit = fields.has("rateLimit") ? { rateLimit: read("rateLimit", rateLimitOf) } : {};
	const refusal = fields.has("refusal") ? { refusal: read("refusal", refusalOf) } : {};
	const stuck = fields.has("stuck") ? { stuck: read("stuck", stuckOf) } : {};
	const attempt = numberIn({ integer: true, min: 1, max: QUOTA_RESUMES });
	const quotaAttempt = fields.has("quotaAttempt") ? { quotaAttempt: read("quotaAttempt", attempt) } : {};
	const owedWake = fields.has("owedWake") ? { owedWake: read("owedWake", owedWakeOf) } : {};
	const round = fields.has("round") ? { round: read("round", numberIn({ integer: true, min: 1 })) } : {};
	const review = fields.has("review") ? { review: read("review", recordedReview) } : {};
	const question = fields.has("question") ? { question: read("question", questionOf) } : {};
	return {
		version: read("version", oneOf([RECORD_VERSION])),
		id: read("id", matching(SESSION_ID, "a job ID")),
		state: read("state", stateOf),
		transitions: read("transitions", arrayOf(transitionOf)),
		identity: read("identity", nullOr(identityOf)),
		label: read("label", text),
		branch: read("branch", text),
		worktree: read("worktree", text),
		base: read("base", text),
		role: recordedRole(read("role", text), read("group", text)),
		repo: read("repo", text),
		origin: read("origin", originOf),
		group: read("group", text),
		team: read("team", text),
		parent: read("parent", text),
		spawner: read("spawner", text),
		spawnedBy: read("spawnedBy", text),
		candidate: read("candidate", text),
		priority: read("priority", nullOr(numberIn({ integer: true, min: 1, max: 3 }))),
		route: read("route", routeOf),
		extensions: read("extensions", nullOr(arrayOf(string))),
		spawnerPid: read("spawnerPid", nullOr(pidOf)),
		startedAt: read("startedAt", nullOr(isoTime)),
		finishedAt: read("finishedAt", nullOr(isoTime)),
		failure: read("failure", nullOr(jobFailureOf)),
		sideFailures: read("sideFailures", arrayOf(sideFailureOf)),
		queued: read("queued", nullOr(queuedOf)),
		...stopFields(fields, field),
		advisory: read("advisory", nullOr(advisoryOf)),
		stopReason: read("stopReason", text),
		openChecks: read("openChecks", nullOr(arrayOf(string))),
		commits: read("commits", nullOr(arrayOf(string))),
		versions: read("versions", text),
		...scope,
		...queueWait,
		...migrated,
		...landed,
		...land,
		...abandoned,
		...rateLimit,
		...refusal,
		...stuck,
		...quotaAttempt,
		...owedWake,
		...criteriaFields(fields, field),
		...round,
		...review,
		...question,
		...afterEndFields(fields, field),
		...landsGroupField(fields, field),
	};
}
/** The group a land job lands, which is optional (D-079): only a group's land job holds it (R-205). */
function landsGroupField(fields: ReadonlyMap<string, unknown>, field: string): Pick<JobRecord, "landsGroup"> {
	const group = matching(GROUP_ID, "a group's id");
	return fields.has("landsGroup") ? { landsGroup: group(fields.get("landsGroup"), at(field, "landsGroup")) } : {};
}
/**
 * The stop request of a record: its reason, and who declared the job done when the stop did (R-186), which is optional
 * (D-079).
 */
function stopFields(fields: ReadonlyMap<string, unknown>, field: string): Pick<JobRecord, "stopRequested" | "doneBy"> {
	const read = <T>(key: string, validator: Validator<T>): T => validator(fields.get(key), at(field, key));
	return {
		stopRequested: read("stopRequested", nullOr(string)),
		...(fields.has("doneBy") ? { doneBy: read("doneBy", oneOf(DONE_BY)) } : {}),
	};
}
/**
 * The fields of Limen's work after a job's end, each optional (D-079): its criteria runs (R-159) and a review's filing
 * (R-070).
 */
function afterEndFields(
	fields: ReadonlyMap<string, unknown>,
	field: string,
): Pick<JobRecord, "criteriaRuns" | "filing"> {
	const read = <T>(key: string, validator: Validator<T>): T => validator(fields.get(key), at(field, key));
	return {
		...(fields.has("criteriaRuns") ? { criteriaRuns: read("criteriaRuns", arrayOf(criteriaRunOf)) } : {}),
		...(fields.has("filing") ? { filing: read("filing", filingOf) } : {}),
	};
}
function progressOf(value: unknown, field: string): Progress {
	const fields = object(["activity", "lastTool", "toolCalls"])(value, field);
	return {
		activity: nullOr(string)(fields.get("activity"), at(field, "activity")),
		lastTool: nullOr(string)(fields.get("lastTool"), at(field, "lastTool")),
		toolCalls: nullOr(numberIn({ integer: true, min: 0 }))(fields.get("toolCalls"), at(field, "toolCalls")),
	};
}
