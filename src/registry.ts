// The one registry of Limen's commands (T-19): each entry's name, what it acts on (T-18), its kind (T-04), its
// visibility, its summary, its schema of positionals and flags, the `ids` keys it may return (D-022), one example and
// its handler, a thin adapter over one domain operation (T-26). `src/main.ts` dispatches through it, `src/parser.ts`
// reads its words by it, and `src/help.ts` generates the help and the command sections of docs/commands.md from it.
import { abandonCommand } from "./commands/abandon.ts";
import { answerCommand } from "./commands/answer.ts";
import { askCommand } from "./commands/ask.ts";
import { boardCommand } from "./commands/board-view.ts";
import { continueCommand } from "./commands/continue.ts";
import { criteriaCommand } from "./commands/criteria-run.ts";
import { decideCommand } from "./commands/decide.ts";
import { diffCommand } from "./commands/diff.ts";
import { escalateCommand } from "./commands/escalate.ts";
import { fileReviewCommand } from "./commands/file-review.ts";
import { forecastCommand } from "./commands/forecast.ts";
import {
	githubConnectCommand,
	githubDeliverCommand,
	githubDisconnectCommand,
	githubPollCommand,
	githubResolveCommand,
	githubReviewCommand,
	githubWorkCommand,
} from "./commands/github.ts";
import {
	githubDoctorCommand,
	githubEnsureCommand,
	githubShowCommand,
	githubStatusCommand,
} from "./commands/github-read.ts";
import {
	groupAdvanceCommand,
	groupCloseCommand,
	groupLandCommand,
	groupShareCommand,
	groupStartCommand,
	groupStatusCommand,
	groupStopCommand,
} from "./commands/group.ts";
import { handoffShowCommand } from "./commands/handoff-show.ts";
import { initCommand, workspaceInitCommand } from "./commands/init.ts";
import { landCommand } from "./commands/land.ts";
import { migrateCommand } from "./commands/migrate.ts";
import { openCommand } from "./commands/open.ts";
import { pictureBuildCommand, pictureServeCommand } from "./commands/picture.ts";
import { replayCommand } from "./commands/replay.ts";
import { researchSubmitCommand } from "./commands/research.ts";
import { seatQueueCommand } from "./commands/seat-queue.ts";
import { showCommand } from "./commands/show.ts";
import { spawnCommand } from "./commands/spawn.ts";
import { specFixCommand } from "./commands/spec.ts";
import { statsCommand } from "./commands/stats.ts";
import { statusCommand } from "./commands/status.ts";
import { steerCommand } from "./commands/steer.ts";
import { stopCommand } from "./commands/stop.ts";
import { seatSweepCommand } from "./commands/sweep.ts";
import {
	ticketCommitCommand,
	ticketDoneCommand,
	ticketDropCommand,
	ticketNewCommand,
	ticketRenumberCommand,
	ticketStartCommand,
} from "./commands/ticket.ts";
import { ticketCheckCommand } from "./commands/ticket-read.ts";
import { RESULT_SHOWN } from "./job/result.ts";
import { limitValue } from "./limit-registry.ts";
import type { CommandText, IdKey, Success } from "./outcome.ts";
import type { Command, Flag, Parsed, Positional, Removed } from "./parser.ts";

/** What a command acts on (T-18): one job, the owner's conversation, this project, or the group it belongs to. */
export type CommandObject =
	| "job"
	| "owner"
	| "project"
	| "ticket"
	| "spec"
	| "handoff"
	| "seat"
	| "github"
	| "group"
	| "picture"
	| "workspace"
	| "research";
/**
 * A command reads its values, calls one domain operation and returns its result or throws (D-028, T-26 (1));
 * `undefined` is a success with `next` null. `out` takes the text the operation reports as it goes, which the shared
 * wrapper prints when the command ends (D-061 (3)).
 */
export type Handler = (values: Parsed, cwd: string, out: CommandText) => Promise<Success | undefined>;
/**
 * One command. An internal one names its `caller` and stays out of `limen --help`. `irreversible` marks a command
 * whose change cannot be undone or that moves data, which has tests of running it again and of losing nothing (T-28
 * (3)). `refuses` names the codes of class refused and usage that the command's own path throws (T-28 (1), D-075): the
 * codes every command can end with are `SHARED_CODES` of src/operation.ts, and a command that runs another command's
 * operation, as `github work` runs spawn's, names only its own. test/registry.test.ts reads them against the code and
 * the tests. A module's command refuses MODULE_OFF in the shared step of src/main.ts while its module is off in the
 * project it acts on; `eachProject` marks one that acts on every registered project and checks each project's switch
 * itself (R-044).
 */
export type Entry = Command & {
	readonly object: CommandObject;
	readonly kind: "read" | "change";
	readonly visibility: "public" | "internal";
	readonly caller?: string;
	readonly summary: string;
	readonly ids: readonly IdKey[];
	readonly refuses: readonly string[];
	readonly example: string;
	readonly irreversible?: true;
	readonly eachProject?: true;
	readonly handler: Handler;
};
/** A group of the general help: a header over its lines, or a module, one line with its summary under "Modules". */
export type Group =
	| { readonly object: CommandObject; readonly header: string }
	| { readonly object: CommandObject; readonly module: true; readonly summary: string };

export const GROUPS: readonly Group[] = [
	{
		object: "job",
		header: "Jobs: spawn starts a job; the others act on one job",
	},
	{ object: "owner", header: "Owner conversation: questions, answers and decisions that involve the owner" },
	{ object: "project", header: "This project" },
	{ object: "ticket", header: "Tickets: files under spec/features/" },
	{ object: "spec", header: "Spec: the board, spec/build.md, generated from spec/features/" },
	{ object: "handoff", header: "Handoff: the notes a coordinator session leaves for the next one" },
	{ object: "seat", header: "Seat: all projects on this machine" },
	{ object: "github", module: true, summary: "answer @limen mentions on GitHub pull requests" },
	{ object: "group", module: true, summary: "several agents on one ticket" },
	{ object: "picture", module: true, summary: "the architecture map check and the job activity feed" },
	{
		object: "workspace",
		module: true,
		summary: "a folder outside Git with several Git repositories; each job works in one (--repo)",
	},
	// R-200 Decision 11, R-202 (4(a) 1): what a question gives once Limen files its reports and judgment.
	{ object: "research", module: true, summary: "questions answered from the sources they name" },
];
/**
 * D-122 (1), T-19 (5): `limen init` writes every module off, and no `limen` command switches one on; the owner switches
 * a module on in limits.json through the owner channel's `land-owner` (R-135, R-153).
 */
export const MODULES_HEADER =
	"Modules: off by default; the owner switches them on in limits.json through the owner channel";

/** The codes of `groups`, each once, in order: an entry's `refuses` from the refusals of the functions its path calls. */
function refusals(...groups: ReadonlyArray<readonly string[]>): readonly string[] {
	return [...new Set(groups.flat())].sort();
}
/**
 * `limenRoot` (src/project/git.ts): a folder outside every project, or a group member's incomplete context, or its
 * group's run that is not there or does not read (`readRunSync`, R-208 Change 6).
 */
const IN_PROJECT = ["GROUP_CONTEXT", "GROUP_NOT_FOUND", "GROUP_RECORD", "NOT_A_PROJECT"];
/** `resolveJob` for a read (src/job/reference.ts, T-20): a word that names no job exactly. */
const JOB_WORD = ["JOB_NOT_EXACT", "JOB_NOT_FOUND", "JOB_TOKEN_SHARED"];
/** `resolveJob` for control: a job word, and a group member that names another team's job. */
const OWN_JOB = [...JOB_WORD, "JOB_OTHER_TEAM"];
/** `readRun` of a group id a command line or a member's environment gives (src/job/group-cabinet.ts). */
const GROUP_RUN = ["BAD_GROUP_ID", "GROUP_NOT_FOUND", "GROUP_RECORD"];
/** `jobMembership`: the group a job's record names is gone, malformed, or no longer lists the job. */
const RECORDED_GROUP = ["GROUP_GONE", "GROUP_RECORD", "GROUP_ROSTER", "RECORD_GROUP_ID"];
/**
 * `selectedGroup` (src/job/group-control.ts): the group a member belongs to, or the one its coordinator names, which
 * only the project's registered coordinator is (`groupIdentity`, R-206 Change 3).
 */
const SELECTED_GROUP = [...GROUP_RUN, ...IN_PROJECT, "GROUP_ROSTER", "NO_GROUP", "NOT_COORDINATOR"];
/** `memberSlotProblem`: a group launch with no free slot of its team. */
const MEMBER_SLOT = ["GROUP_ALLOWANCE", "GROUP_CLOSED", "GROUP_NO_TIME", "GROUP_TEAM_UNKNOWN"];
/** `normalizeWorkerExtensions` and `readWorkerExtensions` (src/runtime/worker-extensions.ts). */
const EXTENSIONS = ["BAD_EXTENSION", "EXTENSION_GONE", "RECORD_EXTENSIONS"];
/**
 * `assertUnprivileged` and `originRepository` of the GitHub module (src/integrations/); a binding that does not read
 * is BAD_DATA, an environment failure (R-229).
 */
const GITHUB_SEAT = ["GITHUB_ORIGIN", "GITHUB_PRIVILEGED"];
/**
 * `registeredCoordinator` (src/runtime/coordinator-registration.ts): the caller is no registered coordinator of the
 * project, which every coordinator-only command refuses (gate 2 §2, R-131).
 */
const COORDINATOR_ONLY = ["NOT_COORDINATOR"];
/**
 * `doorbellCoordinator` (src/integrations/github-coordinator.ts): no binding of origin (`currentBinding`), or no live
 * registered coordinator in a Herdr pane.
 */
const DOORBELL = ["GITHUB_DISCONNECTED", "GITHUB_NO_COORDINATOR"];
/** The checks of a claim's job before its handoff (`validateClaimJob`, src/integrations/github-claims.ts). */
const GITHUB_CLAIM = [
	...GITHUB_SEAT,
	...COORDINATOR_ONLY,
	"BAD_CLAIM",
	"BAD_ROOT",
	"GITHUB_CLAIM_MISMATCH",
	"GITHUB_CLAIM_REFUSED",
	"GITHUB_CONFLICT",
	"GITHUB_DISCONNECTED",
	"GITHUB_HANDOFF_GATE",
	"GITHUB_NO_CLAIM",
	"NOT_A_PROJECT",
];
/** `readDataset` and `mapFolder` of the map (src/picture/): a map path that is missing or no folder. */
const MAP_FOLDER = ["PICTURE_NO_MAP", "PICTURE_NOT_A_FOLDER"];
/**
 * The shared step of a module's command (src/main.ts), and a job start of a module's role (src/runtime/roles.ts): its
 * module is off in the project (src/project/modules.ts).
 */
const MODULE_SWITCH = ["MODULE_OFF"];
/** `holdJobSlots` (src/job/job-slots.ts): a start past the project's job limit, `maxJobs` (A-014). */
const JOB_LIMIT = ["MAX_JOBS"];
/**
 * `copiedCriteria` (src/job/criteria.ts): the job's ticket, or its last commit on main, is missing from the
 * published copy, or its `## Acceptance` is missing or untyped there (A-031 (1), (2), R-063, R-065).
 */
const TICKET_CRITERIA = ["ACCEPTANCE_INVALID", "TICKET_NOT_PUBLISHED"];
/**
 * `ticketFolders` and `openTicket` of src/spec/ticket-moves.ts: a number with no ticket folder, or with one in done/ or
 * dropped/, which changes only by Limen's own commits.
 */
const TICKET_FOUND = ["NO_TICKET", "TICKET_CLOSED"];
/**
 * `boardRefusal` of src/spec/lanes.ts: a command that writes the board refuses an uncommitted edit of it and an older
 * board written by hand (R-066 Change 2).
 */
const BOARD_WRITE = ["BOARD_NOT_GENERATED", "TICKETS_UNCOMMITTED"];
/**
 * `boardCommand` of src/spec/lanes.ts: a ticket command or `limen spec fix` run inside a job's scope, since only Limen's
 * commands on the project's main write the board (BOARD_IN_JOB, T-23, R-187), and the refusals of `BOARD_WRITE`; a
 * worker's spawn, which starts its ticket, takes `BOARD_WRITE` alone.
 */
const BOARD_COMMAND = [...BOARD_WRITE, "BOARD_IN_JOB"];

const JOB: Positional = {
	positional: "job",
	type: "job",
	about: `the job's full id or its ${limitValue("job-token-characters")}-character token`,
};
/**
 * The route flags a cut removed (R-152, A-030): a job takes its route from its role's entry of the published routes
 * file, a continuation from its parent's record, so each refuses with its line (src/old-names.ts).
 */
const ROUTE_REMOVED: readonly Removed[] = [
	{ removed: "engine" },
	{ removed: "provider" },
	{ removed: "model" },
	{ removed: "thinking" },
];
/** The time limit flag a cut removed with the route flags: the routes file gives each role's time limit (A-059). */
const TIMEOUT_REMOVED: Removed = { removed: "timeout" };
/** The label flag a cut removed: Limen builds a job's label from its record (T-24, R-067). */
const LABEL_REMOVED: Removed = { removed: "label" };
/** The role flags a cut removed: the role is spawn's first word, and a worker's or reviewer's ticket its number (R-181). */
const ROLE_REMOVED: readonly Removed[] = [{ removed: "role" }, { removed: "review" }];
const DETACHED: Flag = { flag: "detached", about: "accepted, and changes nothing: every job runs detached" };
const EXTENSION: Flag = {
	flag: "extension",
	value: "path",
	repeatable: true,
	about: "a Pi extension file or package folder the job loads; repeat it for more",
};
const ROOT: Positional = { positional: "root", type: "path", about: "the registered project's repository root" };
const CLAIM: Positional = {
	positional: "claim",
	type: "word",
	shown: "claim-id",
	about: "the claim: the comment's id, or issue-<number> for an issue body",
};
const NONCE: Positional = {
	positional: "nonce",
	type: "word",
	shown: "handoff-nonce",
	about: "the nonce of the claim's prompt",
};
const GROUP_ID: Positional = {
	positional: "group",
	type: "word",
	optional: true,
	about: "the group's id; the coordinator gives it, a member leaves it out",
};
const GITHUB_PROMPT = "the coordinator, as the prompt of a GitHub claim says";

const SPAWN: Entry = {
	name: "spawn",
	object: "job",
	kind: "change",
	visibility: "public",
	// R-079 Change 5: the quality pass takes no task, since Limen writes it from main's landings.
	summary: "start a worker or reviewer by FNNN, quality with Limen's task, a module role with its task",
	abbreviated: true,
	schema: [
		{
			positional: "role",
			type: "word",
			about: "the job's role: worker or reviewer, or a module's role; templates/<role>.md of the package",
		},
		{
			positional: "subject",
			type: "text",
			shown: "FNNN|task",
			optional: true,
			replacedBy: "task-file",
			dropsDashes: true,
			about: "a worker's or reviewer's ticket number, none for quality, else the task",
		},
		{
			flag: "seam",
			value: "path",
			about: "the file or folder the job starts at, which its base commit must hold",
		},
		{
			flag: "note",
			value: "text",
			about: `the coordinator's lead in the job's task, at most ${limitValue("note-words")} words`,
		},
		{
			flag: "branch",
			value: "branch",
			dashValue: true,
			about: "a worker works on this branch, not its ticket's unlanded one or a new limen/<id>",
		},
		{ flag: "repo", value: "repo", dashValue: true, about: "the child repository a workspace job works in" },
		{ flag: "base", value: "commit", dashValue: true, about: "a reviewer: the commit the reviewed range starts at" },
		{
			flag: "head",
			value: "commit",
			dashValue: true,
			about: "a reviewer: where the range ends; refuses if the branch moved",
		},
		{
			flag: "task-file",
			value: "file",
			dashValue: true,
			about: "a module role's task from this file, or stdin with -, in place of the task words",
		},
		{
			flag: "prepare",
			value: "command",
			dashValue: true,
			about: "a shell command the job runs before its engine starts",
		},
		{
			flag: "priority",
			choices: ["1", "2", "3"],
			dashValue: true,
			about: "the job's place in the seat's start queue; 1 is first, 2 the default",
		},
		EXTENSION,
		DETACHED,
		{ removed: "tab" },
		LABEL_REMOVED,
		...ROLE_REMOVED,
		...ROUTE_REMOVED,
		TIMEOUT_REMOVED,
	],
	ids: ["job"],
	// A spawn from a group member's environment launches into its group (`spawnGroup`), so the group's codes are its own.
	// A worker's spawn by its ticket's number validates the ticket's start with its own (R-181), so the start's codes are
	// its own too.
	refuses: refusals(
		GROUP_RUN,
		MEMBER_SLOT,
		EXTENSIONS,
		MODULE_SWITCH,
		JOB_LIMIT,
		TICKET_CRITERIA,
		TICKET_FOUND,
		BOARD_WRITE,
		[
			"BAD_BRANCH",
			"BAD_COMMIT",
			// A --note of no word or of more than note-words words (T-07, R-181).
			"BAD_NOTE",
			"BAD_PRIORITY",
			"BAD_REPO",
			"BAD_TASK_FILE",
			"BRANCH_IN_PRIMARY",
			"BRANCH_LIVE_JOB",
			"BRANCH_MISSING",
			// A review of a ticket's job whose criteria run at the candidate did not pass (A-031 (7), R-162).
			"CRITERIA_FAILED",
			"CRITERIA_NOT_RUN",
			"CRITERIA_PENDING",
			// A repair or a re-review whose branch's newest review Limen has not filed on main (A-035, R-183).
			"FINDINGS_NOT_FILED",
			// A repair or a re-review whose branch's filed review main's HEAD does not hold (A-073, R-183).
			"FINDINGS_NOT_ON_MAIN",
			"GROUP_CONTEXT",
			"GROUP_EXTENSIONS",
			"GROUP_LAUNCH_FLAGS",
			"GROUP_NO_ROUTE",
			"GROUP_REVIEW_BRANCH",
			"GROUP_ROSTER",
			"GROUP_WORKER_SPAWN",
			// A worker spawn while maxOpenDecisions questions of kind decision are open (T-05 (5), R-068).
			"MAX_OPEN_DECISIONS",
			// A reviewer of a ticket with no finished worker whose unlanded work it could read (R-181 Decision (2)).
			"NO_CANDIDATE",
			"NO_COMMIT",
			// A --seam of a path the job's base commit does not hold (T-07, R-182).
			"NO_SEAM",
			"NO_TASK",
			"NOT_A_PROJECT",
			// A quality pass while main holds no landing since its newest findings file (R-079 Decision 6).
			"NOTHING_LANDED",
			"PIN_WITHOUT_REVIEW",
			// A quality pass's task words or task file, since Limen writes its task (T-07, R-079 Decision 8).
			"QUALITY_ROLE_TASK",
			"REPO_OUTSIDE_WORKSPACE",
			"REPO_REQUIRED",
			"REVIEW_HEAD_MOVED",
			"REVIEW_NEEDS_BRANCH",
			// A researcher or a judge, which the research runner alone starts (D-251 (13), R-215).
			"ROLE_BY_RUNNER",
			// A role no engine runs, a group's land job's, which only limen group land makes (R-205).
			"ROLE_NO_ENGINE",
			"ROLE_UNKNOWN",
			// A review or a worker of a ticket that used its review rounds (A-015 L3, R-069).
			"ROUNDS_SPENT",
			// A task of a role that takes one, or of a group's member, that names two tickets (R-063).
			"SEVERAL_TICKETS",
			"SPAWN_LEAD_ROLE",
			// Task words beside --task-file, which named only the label that Limen builds now (T-24, R-067).
			"TASK_TWICE",
			// A reviewer of a ticket with --branch: Limen finds the branch it reviews (R-181).
			"TICKET_BRANCH",
			// The one check of a ticket, on the published text its criteria come from (R-065 Decision 7 (b)).
			"TICKET_CHECK_FAILED",
			"TICKET_NOT_AT_BASE",
			// A worker's or a reviewer's task words or task file in place of its ticket's number (T-07, R-181).
			"TICKET_ROLE_TASK",
			"UNLANDED_WORK",
		],
	),
	example: "limen spawn worker F012",
	handler: spawnCommand,
};

const CONTINUE: Entry = {
	name: "continue",
	object: "job",
	kind: "change",
	visibility: "public",
	summary: "resume a finished job in its worktree",
	abbreviated: true,
	schema: [
		JOB,
		{ positional: "instruction", type: "text", about: "what the job does next, in the same session and worktree" },
		{
			flag: "priority",
			choices: ["1", "2", "3"],
			dashValue: true,
			about: "the job's place in the start queue; default the parent's",
		},
		{ ...EXTENSION, about: "replaces the parent's list of Pi extensions; repeat it for more" },
		DETACHED,
		{ removed: "tab" },
		{ removed: "review" },
		LABEL_REMOVED,
		...ROUTE_REMOVED,
		TIMEOUT_REMOVED,
	],
	ids: ["job"],
	refuses: refusals(
		IN_PROJECT,
		OWN_JOB,
		GROUP_RUN,
		RECORDED_GROUP,
		MEMBER_SLOT,
		EXTENSIONS,
		MODULE_SWITCH,
		JOB_LIMIT,
		TICKET_CRITERIA,
		// A group worker's continue by its group's coordinator, which only the registered one is (R-206 Change 3).
		COORDINATOR_ONLY,
		[
			"BAD_PRIORITY",
			"BAD_REPO",
			"ENGINE_UNKNOWN",
			"GROUP_EXTENSIONS",
			"GROUP_EXTENSIONS_PARENT",
			"GROUP_NO_ROUTE",
			"GROUP_NOT_ALLOWED",
			"GROUP_TEAM_JOB",
			"JOB_NO_BRANCH",
			"JOB_NO_SESSION",
			"JOB_NO_WORKTREE",
			"JOB_NOT_FINISHED",
			"JOB_TREE_GONE",
			"LIVE_CONTINUATION",
			"NO_INSTRUCTION",
			// An older record of a researcher or a judge, which the research runner alone starts (D-251 (13), R-215).
			"ROLE_BY_RUNNER",
			// A record of a role no engine runs, a group's land job, as a parent (R-205).
			"ROLE_NO_ENGINE",
			"ROLE_UNKNOWN",
			// A continue of a reviewer that gave its verdict (R-178 Decision (5)).
			"REVIEW_GIVEN",
			// A continue of a job of a ticket that used its review rounds (A-015 L3, R-069).
			"ROUNDS_SPENT",
		],
	),
	example: 'limen continue a1b2c3d4 "Fix the test the review names, then commit"',
	handler: continueCommand,
};

const JOBS: readonly Entry[] = [
	SPAWN,
	CONTINUE,
	{
		name: "steer",
		object: "job",
		kind: "change",
		visibility: "public",
		summary: "send a correction to a running job",
		schema: [
			JOB,
			{ positional: "text", type: "text", about: "the correction; the job reads it at its next turn" },
			{ removed: "running" },
		],
		ids: [],
		// Only the registered coordinator steers, asked before the job is resolved: a group member runs in a job's scope, so
		// it gets NOT_COORDINATOR, or GROUP_CONTEXT from its project's root when its context is incomplete, and no team
		// context reaches the resolution. A review job takes no steer (A-028); a blank message, a job that does not run, a
		// job whose steering hook never marked its inbox ready and one with no entry number left are refused before the
		// envelope is written (R-231).
		refuses: refusals(IN_PROJECT, COORDINATOR_ONLY, JOB_WORD, [
			"JOB_NOT_RUNNING",
			"STEER_EMPTY",
			"STEER_INBOX_FULL",
			"STEER_NOT_READY",
			"STEER_REVIEWER",
		]),
		example: 'limen steer a1b2c3d4 "Leave docs/ alone; fix src/main.ts first"',
		handler: steerCommand,
	},
	{
		name: "stop",
		object: "job",
		kind: "change",
		visibility: "public",
		// T-19 (2): the summary the taste gives it, true once --done declares a job done (R-186).
		summary: 'stop a running job; --done "reason" to declare it done',
		schema: [
			JOB,
			{ flag: "done", about: "declare the job done; the reason is required" },
			{ positional: "reason", type: "text", optional: true, about: "why, kept in the record" },
		],
		ids: [],
		// A declared done needs its reason, and the done: prefix of a reason declares nothing (A-032, D-243 (10)); only the
		// registered coordinator declares one, asked before the job is resolved (R-186 Decision (4)).
		refuses: refusals(IN_PROJECT, OWN_JOB, COORDINATOR_ONLY, ["DONE_NO_REASON", "DONE_PREFIX", "JOB_NO_PID"]),
		example: 'limen stop a1b2c3d4 "the ticket changed"',
		handler: stopCommand,
	},
	{
		name: "abandon",
		object: "job",
		kind: "change",
		visibility: "public",
		summary: "give up on a job and keep its work on a branch",
		schema: [JOB],
		ids: [],
		refuses: refusals(IN_PROJECT, OWN_JOB, [
			"ABANDON_BRANCH_LACKS_WORK",
			"JOB_CONTINUED",
			"JOB_IN_GROUP",
			"JOB_NOT_FINISHED",
			"NO_UNLANDED_WORK",
		]),
		example: "limen abandon a1b2c3d4",
		// It removes the job's worktree, and the ignored files there go with it.
		irreversible: true,
		handler: abandonCommand,
	},
	{
		name: "land",
		object: "job",
		kind: "change",
		visibility: "public",
		summary: "merge a finished job; refuses until its conditions hold",
		schema: [
			JOB,
			{ flag: "onto", value: "branch", about: "refuse unless <branch> is the checked-out branch" },
			{ flag: "keep-open", about: "keep the ticket active, because more slices remain" },
			{
				flag: "note",
				value: "text",
				about: `at most ${limitValue("note-words")} words the closed ticket's outcome.md ends with`,
			},
			// Land asks nothing, so the flag that skipped its question in a terminal goes (A-012, R-185).
			{ removed: "yes" },
		],
		ids: [],
		// A group member is refused before its job is resolved; the merge's checks, the close's refusals, a branch that
		// changes an owner file (R-054) and one that reaches a commit a hold moved off the target (R-134 Decision 14)
		// among them, refuse before the merge while the record holds no `merged` step. A step that fails after the merge
		// keeps its class and names the land itself, which goes on from the first step not recorded (R-103); a refusal of
		// the close there is STATE_CHANGED.
		// A job whose record names a group refuses with the command of the group's state in `next`, which reads its run,
		// so a run file that does not read refuses as its read does (GROUP_RECORD, Q-173 settlement 8).
		// A job that names a ticket outside active/ (A-070), a hand-written outcome.md in its folder and a note that the
		// outcome cannot hold refuse before the merge too (R-065 Changes 6 and 7). So do a board on the target that
		// differs from the generated one, an older board written by hand among them, which the closing commit's board
		// would write over, and a branch that changes the board, which only Limen's commands write (R-165); and, with the
		// picture module on, a map source at a ticket folder that HEAD holds elsewhere or nowhere (R-167).
		// The conditions the records hold of the commit it merges refuse before the merge too (src/job/land-conditions.ts,
		// R-071): a run at it that did not pass; a newest review that failed or holds no verdict, whatever the change; and,
		// for a change outside spec/, no review, a PASS at another commit, and a PASS that leaves a Judgment of the job's
		// criteria unmet.
		refuses: refusals(JOB_WORD, [
			"BAD_NOTE",
			"BAD_REPO",
			"BOARD_DIFFERS",
			"BRANCH_CHANGES_BOARD",
			"GROUP_RECORD",
			"HELD_COMMIT",
			"JOB_NOT_DONE",
			"JOB_NO_BASE",
			"JOB_NO_BRANCH",
			"JUDGMENT_NOT_MET",
			"LAND_IN_GROUP",
			"MAP_SOURCE_GONE",
			"MAP_SOURCE_MOVED",
			"NOTE_WITHOUT_CLOSE",
			"NOTHING_TO_LAND",
			"NOT_A_PROJECT",
			"NO_REVIEW",
			"NO_VERDICT",
			"ON_JOB_BRANCH",
			"OUTCOME_EXISTS",
			"OWNER_FILES",
			"PICTURE_NOT_A_FOLDER",
			"REVIEW_FAILED",
			"REVIEW_NOT_AT_TIP",
			"RUN_NOT_PASSED",
			"TARGET_NOT_CHECKED_OUT",
			"TARGET_STAGED",
			"TEST_LINE_CAP",
			"TICKETS_UNCOMMITTED",
			"TICKET_CHECK_FAILED",
			"TICKET_NOT_ACTIVE",
			"UNCOMMITTED_OVERLAP",
		]),
		example: "limen land a1b2c3d4",
		// The merge and the closing commit stay on the target, and the branch it deletes is in the target's history; a
		// run again goes on from the first step not recorded (T-28 (3), D-075).
		irreversible: true,
		handler: landCommand,
	},
	{
		name: "diff",
		object: "job",
		// A change since in Herdr it opens a tab and records its place, so that a close finds it (D-096 (2)).
		kind: "change",
		visibility: "public",
		summary: "the change a job made against its base",
		schema: [JOB],
		ids: [],
		refuses: refusals(IN_PROJECT, JOB_WORD, ["BAD_REPO", "JOB_NO_BASE", "JOB_NO_BRANCH"]),
		example: "limen diff a1b2c3d4",
		handler: diffCommand,
	},
	{
		name: "show",
		object: "job",
		// A read since the seat sweep reaps dead jobs, and no read command does (T-04, R-032).
		kind: "read",
		visibility: "public",
		summary: "one job's record; --result prints its result",
		schema: [
			JOB,
			{
				flag: "result",
				about: `print the result the job wrote instead: its file's path, then at most ${RESULT_SHOWN.toLocaleString("en-US")} characters`,
			},
		],
		ids: [],
		refuses: refusals(IN_PROJECT, JOB_WORD),
		example: "limen show a1b2c3d4",
		handler: showCommand,
	},
	{
		name: "open",
		object: "job",
		// A change since it records the place of the tab it opens, so that a close finds it (D-096 (2)).
		kind: "change",
		visibility: "public",
		summary: "open the job's log tab in Herdr",
		schema: [JOB],
		ids: [],
		refuses: refusals(IN_PROJECT, JOB_WORD, ["HERDR_UNAVAILABLE"]),
		example: "limen open a1b2c3d4",
		handler: openCommand,
	},
	{
		name: "criteria",
		object: "job",
		kind: "change",
		visibility: "internal",
		caller: "the done end of a job on a ticket, and limen seat sweep for a lost runner",
		summary: "run a done job's Check criteria and the project's gate at its tip, outside its scope",
		schema: [JOB],
		ids: [],
		// A run with nothing to do, as one whose runner the sweep replaced, says so and exits 0 (T-02).
		refuses: refusals(IN_PROJECT, JOB_WORD),
		example: "limen criteria a1b2c3d4",
		handler: criteriaCommand,
	},
	{
		name: "file-review",
		object: "job",
		kind: "change",
		visibility: "internal",
		// T-10: the help's line `internal: run by …` is at most 100 characters, so the caller is said that short; the
		// coordinator runs it from the `next` of a spawn's refusal of a review not filed (R-198 Change 3, Decision 3).
		caller: "a reviewer's end, limen seat sweep for a lost runner, the coordinator if not filed",
		summary: "file a done review's verdict and reply as review-<round>.md in its ticket's folder on main",
		schema: [JOB],
		ids: [],
		// A run with nothing to file, as one after its runner filed the review, says so and exits 0 (T-02).
		refuses: refusals(IN_PROJECT, JOB_WORD),
		example: "limen file-review a1b2c3d4",
		handler: fileReviewCommand,
	},
];

/** A text part of `limen ask` or `limen escalate`, a flag of plain words (T-18, R-068 Change 2, R-178). */
function askPart(flag: string, about: string): Flag {
	return { flag, value: "text", about };
}

const OWNER: readonly Entry[] = [
	{
		name: "ask",
		object: "owner",
		kind: "change",
		visibility: "public",
		summary: "put a decision or a request to the owner",
		abbreviated: true,
		schema: [
			{
				flag: "kind",
				choices: ["decision", "request"],
				required: true,
				about: "decision: a choice with its options; request: a thing only the owner gives",
			},
			askPart("question", "the question; a request's concrete question"),
			askPart("know", "a decision's facts with their sources"),
			{
				...askPart(
					"option",
					`a decision's option with its effect; give ${limitValue("ask-fewest-options")} or ${limitValue("ask-most-options")}`,
				),
				repeatable: true,
			},
			askPart("recommend", "the option you recommend"),
			askPart("because", "why, in one sentence"),
			askPart("committed", "a job's decision: what it committed"),
			askPart("blocked", "a job's decision: what waits for the answer"),
			askPart("rule", "the coordinator's decision: path#anchor of the rule that makes it the owner's, or why"),
			askPart("need", "a request: what is needed"),
			askPart("without", "a request: what the coordinator does without it"),
			// D-204 (1), R-145 Decision (4): a coordinator's question names its ticket; a job's belongs to its job's.
			{
				flag: "ticket",
				value: "FNNN",
				type: "ticket",
				about: "the coordinator's question: the open ticket it is about",
			},
		],
		ids: ["question"],
		// Who asks is decided first: the worker of the process's job scope (a hint of its record in the environment, which
		// the scope checks), or else the registered coordinator; then every part of the question's kind, a worker's
		// --ticket, the coordinator's ticket in planned/ or active/ (`openTicketRefusal`), and the rule.
		refuses: refusals(IN_PROJECT, COORDINATOR_ONLY, [
			"ASK_KIND",
			"ASK_NOT_WORKER",
			"ASK_TICKET",
			"NO_TICKET",
			"QUESTION_ASKED",
			"QUESTION_PARTS",
			"RULE_NOT_FOUND",
			"TICKET_CLOSED",
		]),
		example:
			'limen ask --kind request --need "a GitHub token" --without "the poller stays off" --question "Do you give one?"',
		handler: askCommand,
	},
	{
		name: "answer",
		object: "owner",
		kind: "change",
		visibility: "public",
		summary: "close a question with a quote from a file on main",
		schema: [
			{
				positional: "question",
				type: "word",
				shown: "Q-NNN",
				about: "the question's number, as limen status lists it",
			},
			{
				flag: "source",
				value: "path:line",
				required: true,
				about: "the file of main and the line the quote stands in, as the published copy holds it",
			},
			{ flag: "quote", value: "text", required: true, about: "the exact words of that line" },
		],
		ids: ["question"],
		// Only the registered coordinator answers, asked first, as for steer (gate 2 §2); a refused answer writes nothing.
		refuses: refusals(IN_PROJECT, COORDINATOR_ONLY, [
			"BAD_QUESTION_ID",
			"BAD_SOURCE",
			"JOB_NOT_FINISHED",
			"QUESTION_CLOSED",
			// T-05 3a, R-178: an escalation no quote closes, only the owner channel's action.
			"QUESTION_ESCALATION",
			"QUESTION_NOT_FOUND",
			"QUOTE_NOT_FOUND",
			"SOURCE_NOT_FOUND",
		]),
		example: 'limen answer Q-007 --source docs/decisions.md:12 --quote "Dates are exported in UTC."',
		handler: answerCommand,
	},
	{
		name: "decide",
		object: "owner",
		kind: "change",
		visibility: "public",
		summary: "record the owner's decision, quoted from this session",
		abbreviated: true,
		schema: [
			{
				flag: "quote",
				value: "text",
				required: true,
				about: "the owner's exact words from a message of this session",
			},
			{
				positional: "decision",
				type: "text",
				optional: true,
				about: "the decision in plain technical English; none with --revokes",
			},
			{ flag: "scope", value: "project|ticket:FNNN", about: "the whole project, or one open ticket" },
			{
				flag: "until",
				value: "YYYY-MM-DD|ticket-done|revoked",
				about: "the last day it holds, its ticket's close, or a later revoke",
			},
			{ flag: "supersedes", value: "D-NNN", about: "an active entry this decision replaces" },
			{ flag: "revokes", value: "D-NNN", about: "an active entry to end; it takes no decision, --scope or --until" },
			// T-05 (3), R-180: the owner's answer to a question is a decision that closes it.
			{
				flag: "answers",
				value: "Q-NNN",
				about: "the open question this decision answers; its scope and end default to its ticket",
			},
		],
		// R-180: the question `--answers` closes; R-074: the ticket it opens to record the answer in docs/.
		ids: ["question", "ticket"],
		// Only the registered coordinator decides, asked first (gate 2 §2); then the form and the values, which are usage
		// errors, the question it answers, the current session, the quote, the ticket a scope names and the entry it ends
		// (src/owner/decision-changes.ts); a refused decision writes nothing. The ticket `--answers` opens afterwards fails
		// with the failures of `ticket new` and `ticket commit`, declared there, once the decision is recorded (R-074).
		refuses: refusals(IN_PROJECT, COORDINATOR_ONLY, [
			"BAD_DECISION_ID",
			"BAD_QUESTION_ID",
			"BAD_SCOPE",
			"BAD_UNTIL",
			"DECISION_FORM",
			"DECISION_NOT_ACTIVE",
			"DECISION_NOT_FOUND",
			"JOB_NOT_FINISHED",
			"NO_SESSION_FILE",
			"NO_TICKET",
			"QUESTION_CLOSED",
			// T-05 3a, R-178 Decision (9): the owner's answer closes no escalation; only the owner channel's action does.
			"QUESTION_ESCALATION",
			"QUESTION_NOT_FOUND",
			"QUOTE_NOT_FOUND",
			"SESSION_NOT_REGISTERED",
			"TICKET_CLOSED",
		]),
		example: 'limen decide --quote "zawsze w UTC" "Export dates in UTC." --scope project --until 2026-12-31',
		handler: decideCommand,
	},
	{
		name: "escalate",
		object: "owner",
		kind: "change",
		visibility: "public",
		summary: "report a ticket that used all its review rounds, in four checked parts",
		abbreviated: true,
		schema: [
			{ positional: "ticket", type: "ticket", about: "the open ticket that used its review rounds" },
			// A-015 L3, R-178 Decision (6): the four parts, in A-015's order; code refuses one missing or blank.
			askPart("problem", "what the problem is"),
			askPart("tried", "what was tried"),
			askPart("why", "why it failed"),
			askPart("alternatives", "the alternatives you propose to the owner"),
		],
		ids: ["question"],
		// Only the registered coordinator escalates, asked first (gate 2 §2); then the ticket in planned/ or active/
		// (`openTicketRefusal`), its rounds at its limit, no open escalation of it, and the four parts; a refusal writes
		// nothing (src/owner/escalation.ts).
		refuses: refusals(IN_PROJECT, COORDINATOR_ONLY, [
			"ESCALATED",
			"ESCALATION_PARTS",
			"NO_TICKET",
			"ROUNDS_LEFT",
			"TICKET_CLOSED",
		]),
		example:
			'limen escalate F012 --problem "DST dates fail" --tried "two repairs" --why "no DST fixture" --alternatives "split it"',
		handler: escalateCommand,
	},
];

const PROJECT: readonly Entry[] = [
	{
		name: "init",
		object: "project",
		kind: "change",
		visibility: "public",
		summary: "set up Limen here; --drop-leftovers deletes files Limen no longer reads",
		schema: [
			{
				flag: "drop-leftovers",
				about: "delete the files limen status lists under Leftover files, and old hook copies",
			},
		],
		ids: [],
		// Before it writes (T-38, R-232): a folder git knows not, a path an older Control left, and a place of the hook on
		// main that holds another hook or lies in the tree (R-156); with --drop-leftovers, a folder in no project.
		refuses: ["LEGACY_CONTROL_PATH", "MAIN_HOOK_FOREIGN", "MAIN_HOOK_IN_TREE", "NOT_A_PROJECT", "NOT_A_REPOSITORY"],
		example: "limen init",
		handler: initCommand,
	},
	{
		name: "status",
		object: "project",
		// A read since the seat sweep reaps dead jobs, and no read command does (T-04, R-032).
		kind: "read",
		visibility: "public",
		summary: "what runs, what landed, what waits for the owner; --all lists every job",
		schema: [
			{
				flag: "all",
				about: `also the records older than ${limitValue("status-days")} days, then one row for every job`,
			},
			// T-20 (2), T-24: the list filter reads the record's ticket, never a label's text (R-067).
			{
				flag: "ticket",
				value: "FNNN",
				type: "ticket",
				about: "only the jobs whose record names this ticket, in every part that lists jobs",
			},
		],
		ids: [],
		refuses: refusals(IN_PROJECT),
		example: "limen status --all",
		handler: statusCommand,
	},
	{
		name: "stats",
		object: "project",
		kind: "read",
		visibility: "public",
		summary: "jobs, tokens, lead time per land; --signals recurring patterns; --sessions coordinator turns",
		schema: [
			{ flag: "sessions", value: "dir", about: "the folder of the coordinator's Pi sessions, or a copy of it" },
			// R-138: the signals view, beside which --sessions keeps its meaning (Decision (8)).
			{
				flag: "signals",
				about: `print only the recurring patterns, each from ${limitValue("signal-events")} events`,
			},
		],
		ids: [],
		refuses: refusals(IN_PROJECT, ["SESSIONS_NOT_FOUND"]),
		example: "limen stats --sessions ../coordinator-sessions",
		handler: statsCommand,
	},
	{
		name: "forecast",
		object: "project",
		// D-204 (2), R-146: computed by code from the records and the ticket folders, which it only reads (T-04).
		kind: "read",
		visibility: "public",
		summary: "how long a ticket, a series, a milestone or the project takes, from this project's lands",
		schema: [
			{
				positional: "tickets",
				type: "ticket",
				optional: true,
				repeated: true,
				about: "a planned or active ticket's number; several for a series; none for the project",
			},
			{
				flag: "milestone",
				value: "path#anchor",
				about: "the planned and active tickets whose milestone: is this value, as docs/<file>.md#<anchor>",
			},
		],
		ids: [],
		// A number of no planned or active ticket refuses as a ticket start does (`openTicketFolder`, R-146 Decision 3).
		refuses: refusals(IN_PROJECT, TICKET_FOUND, [
			"FORECAST_NO_HISTORY",
			"FORECAST_NO_MILESTONE",
			"FORECAST_TICKETS_AND_MILESTONE",
		]),
		example: "limen forecast F012 F013",
		handler: forecastCommand,
	},
	{
		name: "board",
		object: "project",
		// A read since `limen spec fix` writes the board (R-066 Change 6, T-04).
		kind: "read",
		visibility: "public",
		summary: "the board generated from the ticket folders, with each active ticket's jobs",
		// R-066 Change 6: `--write` goes, and its line names `limen spec fix`.
		schema: [{ removed: "write" }],
		ids: [],
		refuses: refusals(IN_PROJECT, ["BAD_REPO"]),
		example: "limen board",
		handler: boardCommand,
	},
	{
		name: "migrate",
		object: "project",
		kind: "change",
		visibility: "public",
		summary: "move older job records and tickets to the current formats; --dry-run writes nothing",
		schema: [{ flag: "dry-run", about: "print the report of what the migration would do, and write nothing" }],
		ids: [],
		// R-164 Decision (5): its tickets step and its board step write the board, so an uncommitted board refuses before
		// either writes (`boardEditRefusal` of src/spec/lanes.ts); an older board is its board step's input, no refusal.
		refuses: refusals(IN_PROJECT, [
			"MAIN_HOOK_FOREIGN",
			"MAIN_HOOK_IN_TREE",
			"MIGRATE_TICKETS_BLOCKED",
			"TICKETS_UNCOMMITTED",
		]),
		example: "limen migrate --dry-run",
		irreversible: true,
		handler: migrateCommand,
	},
	{
		name: "replay",
		object: "project",
		kind: "change",
		visibility: "public",
		summary: "put the covered commits of a held branch back on main as new commits",
		schema: [
			{
				positional: "branch",
				type: "branch",
				about: "the held branch, limen/held/<12 hex digits>, as limen status lists it",
			},
		],
		ids: [],
		// It moves main, so only the registered coordinator runs it, asked first (D-184 (4)); a diff that does not apply,
		// another patch-id and an uncommitted file on a path it changes refuse before main moves (T-22 (2), T-38).
		refuses: refusals(IN_PROJECT, COORDINATOR_ONLY, [
			"BAD_HELD_BRANCH",
			"HELD_BRANCH_MISSING",
			"MAIN_NOT_CHECKED_OUT",
			"REPLAY_CONFLICT",
			"REPLAY_PATCH_ID",
			"UNCOMMITTED_OVERLAP",
		]),
		example: "limen replay limen/held/0123456789ab",
		// It writes new commits onto main; the held branch keeps every original, and a run again recreates nothing.
		irreversible: true,
		handler: replayCommand,
	},
];

/** A ticket command's one ticket, by its number. */
const ONE_TICKET: Positional = { positional: "ticket", type: "ticket", about: "the ticket's number" };

const TICKETS: readonly Entry[] = [
	{
		name: "ticket new",
		object: "ticket",
		kind: "change",
		visibility: "public",
		summary: "write a ticket in planned/ with the next free number",
		// T-10: with --estimate its full usage is wider than a help line, so the general help shows the title alone.
		abbreviated: true,
		schema: [
			{
				positional: "title",
				type: "text",
				shown: "what becomes true",
				about: "the title: what is true once it is done",
			},
			// R-065 Change 9: a ticket starts in planned/, and `ticket start` moves it to active/.
			{ removed: "lane" },
			{ flag: "touches", value: "ids", about: "the map places it changes, as module ids joined by commas" },
			// T-34 (2), R-157: a switch that combines with --touches and writes the survey's two criteria.
			{
				flag: "survey",
				about: "a survey ticket: its criteria ask for notes.md answering the questions in its Outcome",
			},
			// T-23, R-066 Change 4: the board's Milestone section names it.
			{
				flag: "milestone",
				value: "path#anchor",
				about: "the heading of the plan it belongs to, as docs/<file>.md#<anchor>",
			},
			// D-204 (1), R-145 Change 3: set when the ticket is made, and fixed once a commit holds it; D-263 (3), R-219
			// Change 7: work time, and with it the closed tickets' work times are listed for its basis. T-10: the examples
			// would pass the help's width, so BAD_ESTIMATE names them.
			{
				flag: "estimate",
				value: "Nm|Nh|Nd",
				about: "the expected work time of its job runs, reviews and checks, in whole minutes, hours or days",
			},
		],
		ids: ["ticket"],
		// --touches reads the map its places come from, only while the picture module is on (A-048), and refuses a map
		// with an error and a place it lacks (R-232); a title too long and a milestone that is no heading of docs/
		// refuse before it writes (D-224 (4), R-066 Change 4), and so does an estimate of another form, a title or
		// --touches it cannot take, as usage errors (R-145 Change 3, R-219 Change 7, R-232), and a template with no
		// ## Outcome (R-232).
		refuses: refusals(MAP_FOLDER, [
			"BAD_ESTIMATE",
			"BAD_TITLE",
			"BAD_TOUCHES",
			"NOT_A_PROJECT",
			"PICTURE_INVALID",
			"TEMPLATE_NO_OUTCOME",
			"TICKET_CHECK_FAILED",
		]),
		example: 'limen ticket new "Spawn names every missing route flag"',
		handler: ticketNewCommand,
	},
	{
		name: "ticket start",
		object: "ticket",
		kind: "change",
		visibility: "public",
		summary: "move a planned ticket to active/ in one commit, when its work begins",
		schema: [ONE_TICKET],
		ids: ["ticket"],
		// Its folder or the board with uncommitted changes, and a front matter that does not parse, refuse before it
		// moves (R-065 Change 2); a folder moved to active/ by hand is checked as a ticket commit checks it (Decisions
		// (10) 1); an older board written by hand refuses (R-066 Change 2).
		refuses: refusals(IN_PROJECT, TICKET_FOUND, BOARD_COMMAND, ["TICKET_CHECK_FAILED"]),
		example: "limen ticket start F012",
		// The folder moves in a commit whose files are those it held; a run again on a started ticket changes nothing.
		irreversible: true,
		handler: ticketStartCommand,
	},
	{
		name: "ticket drop",
		object: "ticket",
		kind: "change",
		visibility: "public",
		summary: "give up on a planned or active ticket: it moves to dropped/ with why, in one commit",
		schema: [
			ONE_TICKET,
			{ positional: "why", type: "text", about: "why the work stops; its outcome.md and its commit keep it" },
		],
		ids: ["ticket"],
		// An outcome.md its folder holds already refuses, since the drop writes its own (R-065 Change 6).
		refuses: refusals(IN_PROJECT, TICKET_FOUND, BOARD_COMMAND, ["OUTCOME_EXISTS", "TICKET_CHECK_FAILED"]),
		example: 'limen ticket drop F012 "the owner chose another way"',
		// The folder moves in a commit whose files are those it held; a run again on a dropped ticket changes nothing.
		irreversible: true,
		handler: ticketDropCommand,
	},
	{
		name: "ticket renumber",
		object: "ticket",
		kind: "change",
		visibility: "public",
		summary: "give a planned ticket a free number, in one commit",
		schema: [ONE_TICKET, { positional: "to", type: "ticket", shown: "FMMM", about: "the free number it takes" }],
		ids: ["ticket"],
		// A-045, R-166: only a planned ticket moves, since a job finds an active one by its folder's name; a number a
		// folder, an archive row, a branch or a job names refuses with the next free one (Decision (5)).
		refuses: refusals(IN_PROJECT, TICKET_FOUND, BOARD_COMMAND, [
			"NUMBER_TAKEN",
			"TICKET_CHECK_FAILED",
			"TICKET_STARTED",
		]),
		example: "limen ticket renumber F012 F031",
		// The folder moves in a commit whose files are those it held; a run again on a renumbered ticket changes nothing.
		irreversible: true,
		handler: ticketRenumberCommand,
	},
	{
		name: "ticket commit",
		object: "ticket",
		kind: "change",
		visibility: "public",
		summary: "commit a planned or active ticket's folder after an edit, once its ticket check passes",
		schema: [ONE_TICKET],
		ids: ["ticket"],
		// A workspace with no Git has no commit to make (R-065 Change 4), and a folder moved to another lane by hand, or
		// made by hand in active/, is no ticket commit, since `ticket start` is the one move to active/ (R-065 Decisions
		// (9) 4, R-145 Change 5); an estimate other than HEAD's fails its check (R-145 Change 4); its commit carries the
		// board, so the board's refusals are its own too (R-066 Change 2).
		refuses: refusals(IN_PROJECT, TICKET_FOUND, BOARD_COMMAND, [
			"NOT_A_REPOSITORY",
			"TICKET_CHECK_FAILED",
			"TICKET_MOVED",
		]),
		example: "limen ticket commit F012",
		// It commits the folder's files as the checkout holds them; a run again with nothing changed commits nothing.
		irreversible: true,
		handler: ticketCommitCommand,
	},
	{
		name: "ticket check",
		object: "ticket",
		kind: "read",
		visibility: "public",
		summary: "the check land runs: main's board, and the tickets a branch changes",
		schema: [
			{
				positional: "branch",
				type: "branch",
				optional: true,
				about: "the branch to check; default the checked-out one",
			},
		],
		ids: [],
		// The map is read only while the picture module is on and where it exists, so a missing one gives no refusal; a
		// board on main that differs from the generated one refuses first, as in land (R-165 Change 1), then a map source
		// at a ticket folder that HEAD holds elsewhere or nowhere, as in land too (R-167 Change 3). Before them, a branch
		// name that starts with - and a branch that is main itself are usage errors (R-232).
		refuses: refusals(IN_PROJECT, [
			"BAD_BRANCH",
			"BOARD_DIFFERS",
			"BRANCH_IS_TARGET",
			"MAP_SOURCE_GONE",
			"MAP_SOURCE_MOVED",
			"PICTURE_NOT_A_FOLDER",
			"TICKET_CHECK_FAILED",
		]),
		example: "limen ticket check limen/2026-11-19-f012-a1b2c3d4",
		handler: ticketCheckCommand,
	},
	{
		name: "ticket done",
		object: "ticket",
		kind: "change",
		visibility: "public",
		summary: "close a ticket that landed without limen land",
		schema: [
			{ positional: "tickets", type: "ticket", repeated: true, about: "an active ticket's number; repeat for more" },
			{ flag: "on", value: "date", about: "the landed date, YYYY-MM-DD; default today" },
		],
		ids: [],
		// A ticket whose front matter does not parse is no ticket it rewrites (R-061 Decision 14), and an outcome.md its
		// folder holds already refuses, since the close writes its own (R-065 Change 6).
		refuses: refusals(IN_PROJECT, BOARD_COMMAND, [
			"BAD_DATE",
			"NO_ACTIVE_TICKET",
			"OUTCOME_EXISTS",
			"TICKET_CHECK_FAILED",
		]),
		example: "limen ticket done F012",
		// The close's commit moves the folder with the files it held; a run again goes on with the markers (D-075).
		irreversible: true,
		handler: ticketDoneCommand,
	},
];

const SPEC: readonly Entry[] = [
	{
		name: "spec fix",
		object: "spec",
		kind: "change",
		visibility: "public",
		summary: "commit spec/build.md from the ticket folders and rewrite the map's moved sources",
		schema: [],
		ids: [],
		// It writes the board, so it refuses an uncommitted edit of it and an older board written by hand (R-066 Change 3).
		refuses: refusals(IN_PROJECT, BOARD_COMMAND),
		example: "limen spec fix",
		// Its commit changes the board alone, whose earlier text the commit's parent keeps; a run again on a matching
		// board commits nothing (A-045), and with the picture module on finds no map source left to rewrite (R-167).
		irreversible: true,
		handler: specFixCommand,
	},
];

const HANDOFF: readonly Entry[] = [
	{
		name: "handoff show",
		object: "handoff",
		// A read: it hashes and prints an archive the coordinator's handoff tool wrote, and writes nothing (T-04).
		kind: "read",
		visibility: "public",
		summary: "a previous coordinator session's handoff note; the newest without a name",
		schema: [
			{
				positional: "name",
				type: "word",
				optional: true,
				about: "the archive's file name in .limen/handoffs/, its UTC time; default the newest",
			},
			{ flag: "sha256", value: "hex", about: "refuse an archive whose SHA-256 is another, as the pointer gives it" },
		],
		ids: [],
		refuses: refusals(IN_PROJECT, ["BAD_HANDOFF_NAME", "HANDOFF_CHANGED", "NO_HANDOFF"]),
		example:
			"limen handoff show 2026-12-02T09-30-00-000Z.md --sha256 9f86d081884c7d659a2feaa0c55ad015a3bf4f1b2b0b822cd15d6c15b0f00a08",
		handler: handoffShowCommand,
	},
];

const SEAT: readonly Entry[] = [
	{
		name: "seat queue",
		object: "seat",
		kind: "read",
		visibility: "public",
		summary: "the start queue and its CPU and memory reading",
		schema: [],
		ids: [],
		refuses: [],
		example: "limen seat queue",
		handler: seatQueueCommand,
	},
	{
		name: "seat sweep",
		object: "seat",
		kind: "change",
		visibility: "public",
		summary: "end dead jobs, resume quota jobs, prune and retire daily; --install runs it every minute",
		schema: [
			{ flag: "install", about: "install the user timer that runs the sweep every minute; needs lingering" },
			{ flag: "uninstall", about: "stop that timer and remove its units" },
			{ flag: "status", about: "say whether that timer runs, and what foreign work its last run found" },
		],
		ids: [],
		// A refusal of a step after its first write is an internal error (src/operation.ts), so only the run's own.
		refuses: refusals(["SWEEP_FLAGS", "SWEEP_IN_JOB"]),
		example: "limen seat sweep --status",
		handler: seatSweepCommand,
	},
];

const GITHUB: readonly Entry[] = [
	{
		name: "github connect",
		object: "github",
		kind: "change",
		visibility: "public",
		summary: "bind this project's GitHub origin to its registered coordinator",
		schema: [],
		ids: [],
		// Root's pin of the project's repository in the poller's state decides what the poller polls (D-170); a project
		// bound to another repository refuses until it disconnects, and an account outside the limen-github group is the
		// seat's failure, GITHUB_GROUP, exit 4.
		refuses: refusals(GITHUB_SEAT, COORDINATOR_ONLY, MODULE_SWITCH, [
			"GITHUB_BOUND",
			"GITHUB_PIN_MISMATCH",
			"NOT_A_PROJECT",
		]),
		example: "limen github connect",
		handler: githubConnectCommand,
	},
	{
		name: "github disconnect",
		object: "github",
		kind: "change",
		visibility: "public",
		summary: "remove this project's GitHub binding; past claims stay",
		schema: [],
		ids: [],
		refuses: refusals(MODULE_SWITCH, ["NOT_A_PROJECT"]),
		example: "limen github disconnect",
		handler: githubDisconnectCommand,
	},
	{
		name: "github status",
		object: "github",
		kind: "read",
		visibility: "public",
		summary: "the binding and the newest local copy of a handoff",
		schema: [],
		ids: [],
		refuses: refusals(MODULE_SWITCH, ["NOT_A_PROJECT"]),
		example: "limen github status",
		handler: githubStatusCommand,
	},
	{
		name: "github show",
		object: "github",
		// A read of the poller's readable copy only, with no lock and no write (T-04); not coordinator-only, since a job of
		// the same account gets the same text in its task (R-058 Decision 9).
		kind: "read",
		visibility: "public",
		summary: "a claim's request, its text marked as untrusted GitHub data",
		// The root first, as review, work and resolve take it: a claim is read from the project it names, never the
		// working directory's (R-058 Decision 10 (b)).
		schema: [ROOT, CLAIM],
		ids: [],
		refuses: refusals(MODULE_SWITCH, ["BAD_CLAIM", "BAD_ROOT", "GITHUB_NO_CLAIM", "NOT_A_PROJECT"]),
		example: "limen github show /srv/project 2468",
		handler: githubShowCommand,
	},
	{
		name: "github doctor",
		object: "github",
		kind: "read",
		visibility: "public",
		summary: "check that this seat runs the GitHub module safely",
		schema: [],
		ids: [],
		// It reports a missing or wrong origin as a failed check, and a binding that does not read is BAD_DATA, exit 4;
		// its failed checks end it in GITHUB_DOCTOR_FAILED, exit 4, which is the seat's, so it declares none of them.
		refuses: refusals(MODULE_SWITCH, ["NOT_A_PROJECT"]),
		example: "limen github doctor",
		handler: githubDoctorCommand,
	},
	{
		name: "github ensure",
		object: "github",
		kind: "read",
		visibility: "internal",
		caller: "the GitHub poller",
		summary: "check that the project's registered coordinator is live in a Herdr pane",
		schema: [{ ...ROOT, optional: true, about: "the registered repository root; default this repository" }],
		ids: [],
		refuses: refusals(GITHUB_SEAT, DOORBELL, MODULE_SWITCH, ["BAD_ROOT", "NOT_A_PROJECT"]),
		example: "limen github ensure",
		handler: githubEnsureCommand,
	},
	{
		name: "github poll",
		object: "github",
		kind: "change",
		visibility: "internal",
		caller: "the GitHub poller's timer, as the isolated App user",
		summary: "run one polling pass over the registered projects",
		schema: [],
		ids: [],
		// A project's failure ends the pass with its class and code, as the worst of them (src/integrations/github-poller.ts).
		// The pass skips a project whose github switch is off and names it, so it never throws MODULE_OFF (R-044 Decision 5);
		// it reads root's pin, never the project's origin, so it never throws GITHUB_ORIGIN (A-063). It refuses a bound
		// coordinator's account in a sudo group, as `github connect` does (GITHUB_PRIVILEGED, R-229).
		refuses: ["GITHUB_CONFLICT", "GITHUB_PRIVILEGED"],
		eachProject: true,
		example: "limen github poll",
		handler: githubPollCommand,
	},
	{
		name: "github deliver",
		object: "github",
		kind: "change",
		visibility: "internal",
		caller: "the GitHub poller",
		summary: "hand one claim to the live coordinator of its project",
		schema: [ROOT, CLAIM, NONCE],
		ids: [],
		// Herdr's absence refuses in its validate; a prompt Herdr refuses is the environment's, HERDR_FAILED, exit 4.
		refuses: refusals(GITHUB_SEAT, DOORBELL, MODULE_SWITCH, [
			"BAD_CLAIM",
			"BAD_NONCE",
			"BAD_ROOT",
			"GITHUB_CLAIM_MISMATCH",
			"GITHUB_CONFLICT",
			"GITHUB_NO_CLAIM",
			"HERDR_UNAVAILABLE",
			"NOT_A_PROJECT",
		]),
		example: "limen github deliver /srv/project 2468 0123456789abcdef0123456789abcdef",
		handler: githubDeliverCommand,
	},
	{
		name: "github review",
		object: "github",
		kind: "change",
		visibility: "internal",
		caller: GITHUB_PROMPT,
		summary: "start a review job for one pull request claim",
		abbreviated: true,
		schema: [ROOT, CLAIM, ...ROUTE_REMOVED],
		ids: ["job"],
		// It runs spawn's operation, whose codes spawn declares; the review's pinned branch, which the spawn makes only for
		// it once the job's record names it, must not exist yet (BRANCH_EXISTS).
		refuses: refusals(GITHUB_CLAIM, MODULE_SWITCH, [
			"BRANCH_EXISTS",
			"GITHUB_BASE_MOVED",
			"GITHUB_HEAD_MOVED",
			"GITHUB_ISSUE_REVIEW",
		]),
		example: "limen github review /srv/project 2468",
		handler: githubReviewCommand,
	},
	{
		name: "github work",
		object: "github",
		kind: "change",
		visibility: "internal",
		caller: GITHUB_PROMPT,
		summary: "start a task job for one claim",
		abbreviated: true,
		schema: [
			ROOT,
			CLAIM,
			{ flag: "task", value: "instruction", required: true, dashValue: true, about: "what the job does" },
			...ROUTE_REMOVED,
		],
		ids: ["job"],
		// It runs spawn's operation, whose codes spawn declares (D-075).
		refuses: refusals(GITHUB_CLAIM, MODULE_SWITCH, ["NO_TASK"]),
		example: 'limen github work /srv/project 2468 --task "Fix the typo"',
		handler: githubWorkCommand,
	},
	{
		name: "github resolve",
		object: "github",
		kind: "change",
		visibility: "internal",
		caller: GITHUB_PROMPT,
		summary: "answer one claim without a job; the poller posts the answer",
		schema: [ROOT, CLAIM, NONCE, { positional: "answer", type: "text", about: "the answer to post" }],
		ids: [],
		refuses: refusals(GITHUB_SEAT, COORDINATOR_ONLY, MODULE_SWITCH, [
			"BAD_ANSWER",
			"BAD_CLAIM",
			"BAD_NONCE",
			"BAD_ROOT",
			"GITHUB_CLAIM_MISMATCH",
			"GITHUB_CONFLICT",
			"GITHUB_DISCONNECTED",
			"GITHUB_HANDOFF_GATE",
			"GITHUB_NO_CLAIM",
			"NOT_A_PROJECT",
		]),
		example: 'limen github resolve /srv/project 2468 0123456789abcdef0123456789abcdef "Already fixed on main"',
		handler: githubResolveCommand,
	},
];

const GROUP: readonly Entry[] = [
	{
		name: "group start",
		object: "group",
		kind: "change",
		visibility: "public",
		summary: "start one agent per team of routes.json on one ticket; the coordinator gets the result once",
		abbreviated: true,
		schema: [
			{ positional: "folder", type: "path", about: "the ticket's folder, spec/features/active/FNNN-slug" },
			{ flag: "rounds", value: "rounds", about: "the rounds in order, by commas; default draft; Limen adds final" },
			{ flag: "workers", value: "n", about: "the workers each team may start; default 0" },
			{ flag: "timeout", value: "duration", about: `the group's time limit; default ${limitValue("group-minutes")}m` },
			{ ...EXTENSION, about: "a Pi extension every team loads; repeat it for more" },
			{
				flag: "team-extension",
				value: "team-N=path",
				repeatable: true,
				about: "a Pi extension one team loads; repeat it for more",
			},
			DETACHED,
			{ removed: "tab" },
			// R-208: a group's teams are the team list of the published routes file, so no flag gives a team's route.
			{ removed: "team" },
		],
		ids: [],
		// It runs spawn's operation for each team's first job, whose codes spawn declares (D-075); its own check of the
		// job limit for all its teams at once refuses MAX_JOBS too, and only the registered coordinator starts one (R-206
		// Change 3). A routes file with no team list ends it with ROUTE_MISSING, of class environment (R-208).
		refuses: refusals(GROUP_RUN, MODULE_SWITCH, JOB_LIMIT, COORDINATOR_ONLY, [
			"BAD_DURATION",
			"BAD_EXTENSION",
			"BAD_FEATURE",
			"BAD_ROUND",
			"BAD_TEAM_EXTENSION",
			"BAD_WORKERS",
			"FINAL_NOT_LAST",
			"GROUP_COORDINATOR_ONLY",
			"GROUP_NO_ROUTE",
			"GROUP_PACKET_MISSING",
			"GROUP_PACKET_UNCOMMITTED",
			"GROUP_RUN_LIVE",
			"GROUP_TIMEOUT_SHORT",
			"NOT_A_PROJECT",
		]),
		example: "limen group start spec/features/active/F012-demo --rounds draft,critique,final",
		handler: groupStartCommand,
	},
	{
		name: "group status",
		object: "group",
		kind: "change",
		visibility: "public",
		summary: "the group's round, deadline and each member's state; moves on a stuck round",
		schema: [GROUP_ID, { removed: "json" }],
		ids: [],
		// A member's group comes from its environment, so a group id it gives is a usage error (R-206 Change 7).
		refuses: refusals(SELECTED_GROUP, MODULE_SWITCH, ["MEMBER_GROUP_ID"]),
		example: "limen group status 3f2a9c1e-7b4d-4e8a-9c0f-1a2b3c4d5e6f",
		handler: groupStatusCommand,
	},
	{
		name: "group share",
		object: "group",
		kind: "change",
		visibility: "public",
		summary: "tell the other teams a finding, or one team with --team",
		schema: [
			GROUP_ID,
			{ flag: "team", value: "team", about: "the one team that gets it, such as team-2" },
			{ positional: "finding", type: "text", about: "the finding, its check and its evidence" },
		],
		ids: [],
		// A finding of no text or over the registry's bound is a usage error; a closed group and a team out of its roster
		// are refused before the event is written (R-231).
		refuses: refusals(SELECTED_GROUP, MODULE_SWITCH, ["GROUP_CLOSED", "GROUP_TEAM_UNKNOWN", "SHARE_LENGTH"]),
		example: 'limen group share "Finding: stale revisions conflict. Check: npm test"',
		handler: groupShareCommand,
	},
	{
		name: "group stop",
		object: "group",
		kind: "change",
		visibility: "public",
		summary: "stop every member job and start no more; the coordinator only",
		schema: [GROUP_ID],
		ids: [],
		refuses: refusals(SELECTED_GROUP, MODULE_SWITCH, ["GROUP_COORDINATOR_ONLY"]),
		example: "limen group stop 3f2a9c1e-7b4d-4e8a-9c0f-1a2b3c4d5e6f",
		handler: groupStopCommand,
	},
	{
		name: "group land",
		object: "group",
		kind: "change",
		visibility: "public",
		summary: "make a job at the final result's tip, which review and limen land take as any job",
		schema: [GROUP_ID],
		ids: ["job"],
		// A member is refused, and so is a run that has not finished, a closed one, and one with no done final job; its
		// ticket's criteria come from the published copy as a spawn's do (A-031 (2), R-205). A run that records its land
		// job prints it again and writes nothing.
		refuses: refusals(SELECTED_GROUP, MODULE_SWITCH, TICKET_CRITERIA, [
			"GROUP_CLOSED",
			"GROUP_COORDINATOR_ONLY",
			"GROUP_NO_FINAL",
			"GROUP_NOT_FINISHED",
			"TICKET_CHECK_FAILED",
		]),
		example: "limen group land 3f2a9c1e-7b4d-4e8a-9c0f-1a2b3c4d5e6f",
		handler: groupLandCommand,
	},
	{
		name: "group close",
		object: "group",
		kind: "change",
		visibility: "public",
		summary: "close a group whose members are over, so prune can remove their worktrees",
		schema: [GROUP_ID],
		ids: [],
		// A member not over and a member worktree with uncommitted work hold a close back (R-231).
		refuses: refusals(SELECTED_GROUP, MODULE_SWITCH, [
			"GROUP_COORDINATOR_ONLY",
			"GROUP_MEMBER_UNCOMMITTED",
			"GROUP_RUN_LIVE",
		]),
		example: "limen group close 3f2a9c1e-7b4d-4e8a-9c0f-1a2b3c4d5e6f",
		handler: groupCloseCommand,
	},
	{
		name: "group advance",
		object: "group",
		kind: "change",
		visibility: "internal",
		caller: "each team job that ends, and limen group status",
		summary: "start the group's next round once every team of this one has ended",
		schema: [{ positional: "group", type: "word", about: "the group's id" }],
		ids: [],
		// It runs continue's operation for each team's next job, whose codes continue declares (D-075).
		refuses: refusals(IN_PROJECT, GROUP_RUN, MODULE_SWITCH, ["GROUP_NO_ROUTE"]),
		example: "limen group advance 3f2a9c1e-7b4d-4e8a-9c0f-1a2b3c4d5e6f",
		handler: groupAdvanceCommand,
	},
];

const PICTURE: readonly Entry[] = [
	{
		name: "picture build",
		object: "picture",
		// A change, by the rule of `board`: `--json <file>` writes a file.
		kind: "change",
		visibility: "public",
		summary: "check the map with its tickets and board offline; writes no page",
		schema: [
			{ flag: "dir", value: "dir", about: "the map's folder, or one with .limen/picture; default this repository" },
			{ flag: "json", value: "file", about: "write the map's model to this file" },
			{ flag: "strict", about: "refuse when the check finds an error" },
			{ removed: "out" },
		],
		ids: [],
		refuses: refusals(MAP_FOLDER, MODULE_SWITCH, ["NOT_A_PROJECT", "PICTURE_INVALID"]),
		example: "limen picture build --strict",
		handler: pictureBuildCommand,
	},
	{
		name: "picture serve",
		object: "picture",
		kind: "read",
		visibility: "public",
		summary: "serve this project's job activity on 127.0.0.1 at /activity.json and /events",
		schema: [{ flag: "port", value: "port", about: "the port; default 4747" }, { removed: "dir" }],
		ids: [],
		refuses: refusals(MODULE_SWITCH, ["NOT_A_PROJECT", "BAD_PORT"]),
		example: "limen picture serve --port 4747",
		handler: pictureServeCommand,
	},
];

const WORKSPACE: readonly Entry[] = [
	{
		name: "workspace init",
		object: "workspace",
		kind: "change",
		visibility: "public",
		summary: "set up this folder outside Git as a workspace of the Git repositories in it",
		schema: [],
		ids: [],
		// Its own refusal is a folder git knows (R-232). The shared step reads the switch from the folder's published
		// copy, which a folder outside Git never has, so it ends with NO_PUBLISHED_COPY before the handler (R-044 Decision
		// 18 (1), D-181 (3), R-137); MODULE_OFF stays its declared refusal for a folder with a copy.
		refuses: refusals(MODULE_SWITCH, ["WORKSPACE_IN_GIT"]),
		example: "limen workspace init",
		handler: workspaceInitCommand,
	},
];

const RESEARCH: readonly Entry[] = [
	{
		name: "research submit",
		object: "research",
		kind: "change",
		visibility: "public",
		// D-251 (6): the help line, verbatim, once Limen files a question's results (R-202).
		summary: "queue a question whose sources it names; Limen files two reports and a judgment in spec/research/",
		schema: [
			{
				positional: "question",
				type: "text",
				about: "the question; it names each source as a URL or as a repository's URL at a revision",
			},
		],
		ids: [],
		// The registered coordinator alone submits (gate 2 §2); the scanner's three rules (src/research/scanner.ts); and the
		// slot the question holds, as a job does (D-251 (10)). A missing spool is the file system's, exit 4.
		refuses: refusals(IN_PROJECT, COORDINATOR_ONLY, MODULE_SWITCH, JOB_LIMIT, [
			"RESEARCH_NO_SOURCE",
			"RESEARCH_SECRET",
			"RESEARCH_TOO_LONG",
		]),
		example: 'limen research submit "Does URL.parse throw? Read https://nodejs.org/api/url.html"',
		handler: researchSubmitCommand,
	},
];

/** Every command, in the order of the help. */
export const REGISTRY: readonly Entry[] = [
	...JOBS,
	...OWNER,
	...PROJECT,
	...TICKETS,
	...SPEC,
	...HANDOFF,
	...SEAT,
	...GITHUB,
	...GROUP,
	...PICTURE,
	...WORKSPACE,
	...RESEARCH,
];
/** The registered command names; the table of old names (`src/old-names.ts`) holds none of them. */
export const COMMAND_NAMES: readonly string[] = REGISTRY.map((entry) => entry.name);
