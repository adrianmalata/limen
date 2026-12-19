// T-10's one registry of limits (A-084): every bound in code that refuses, cuts (with a notice or without), stops, holds
// back or warns on what a role, the owner or a person gives, reads or runs, an excerpt inside a message, a list cut at a
// count, a warning about a job or a run after a time or after a count of runs in a row, the start queue's gate
// and a time window of a view's list included, with its value, its unit, where it is enforced, why, its source and the
// test that shows it. Each place reads its value here, so a value exists once (T-25), and docs/setup.md's list between
// its limits markers is generated from it (`limitTable`). Not here, as no reader needs what they cut or no role or owner
// acts on them (R-160 Decisions 1, 8, 10 and 11): the shown length of a format (a hash, a date, a job id's slug);
// Limen's own timing: its polls, retries and waits, the bounds after which it treats its own claim, lock, cache or
// reading as stale, and the timeouts of its calls to the network or to a tool and of the connections it carries; the
// size of one request it makes; a value `limen init` writes into an owner file, which the owner's file then holds; a
// read guard of a file only Limen writes but `record-bytes`; and the help's layout but `line-width`. A limit with an
// owner key is the default that the project's limits file may set (src/project/limits.ts reads the file). This module
// imports nothing, so every module of src/, hook/ and seat/ can read it while it loads.

/** What a limit counts, in the words a template's sentence names it with. */
type Unit =
	| "lines"
	| "characters"
	| "words"
	| "bullets"
	| "bytes"
	| "tool calls"
	| "attempts"
	| "runs"
	| "questions"
	| "rounds"
	| "landings"
	| "options"
	| "tickets"
	| "jobs"
	| "wakes"
	| "events"
	| "comments"
	| "files"
	| "paths"
	| "sources"
	| "redirects"
	| "trials"
	| "units"
	| "percent"
	| "bits"
	| "seconds"
	| "minutes"
	| "hours"
	| "days"
	| "weeks";
/** The milliseconds of one unit of a duration. */
const DURATION_MS = { seconds: 1_000, minutes: 60_000, hours: 3_600_000, days: 86_400_000 } as const;
type DurationUnit = keyof typeof DURATION_MS;
/** Where a limit is enforced: a file of src/, hook/ or seat/, and the function or the constant there that applies it. */
type Place = { readonly path: string; readonly at: string };
/** The test that shows a limit's refusal, cut, stop or warning: its file and a fragment of its title. */
export type Proof = { readonly file: string; readonly title: string };
/**
 * A limit without its id, which is its key in `ENTRIES`. Its `test` is one, or one per place for a limit whose places
 * refuse in commands of their own, as `note-words` in spawn and land (R-181).
 */
type LimitFields = {
	readonly value: number;
	readonly unit: Unit;
	readonly enforcedAt: readonly [Place, ...Place[]];
	readonly reason: string;
	readonly source: string;
	readonly ownerKey?: string;
	readonly test: Proof | readonly [Proof, ...Proof[]];
};
/** One limit of the registry: its id, which a template's `<!-- limit: <id> -->` mark names, and its fields. */
export type Limit = LimitFields & { readonly id: string };

const ENTRIES = {
	"context-lines": {
		value: 1000,
		unit: "lines",
		enforcedAt: [
			{ path: "src/runtime/context-message.ts", at: "boundLines" },
			{ path: "seat/owner-channel.ts", at: "longFiles" },
		],
		reason:
			"a project file in a context message is cut there with a notice, and land-owner refuses a longer owner file",
		source: "T-10",
		test: { file: "test/hook/communication.test.ts", title: "T-10: a vision over 1000 lines comes cut to 1000 lines" },
	},
	"output-bytes": {
		value: 16 * 1024 * 1024,
		unit: "bytes",
		enforcedAt: [
			{ path: "seat/program.ts", at: "runProgram" },
			{ path: "seat/owner-channel.ts", at: "largeFiles" },
		],
		reason: "a seat tool's program that writes more is ended, so land-owner refuses a larger owner file",
		source: "T-10",
		test: {
			file: "test/seat/owner-channel.test.ts",
			title: "land-owner refuses with exit 1 and writes nothing for an owner file larger than its runner's output",
		},
	},
	"job-minutes": {
		value: 90,
		unit: "minutes",
		enforcedAt: [{ path: "src/runtime/wrapper.ts", at: "runInternalJob" }],
		reason: "a job whose start gives it no time limit of its route is ended after this, kind timeout",
		source: "A-059",
		test: {
			file: "test/runtime/wrapper.test.ts",
			title: "a hook's refusal recorded before the job's timeout leaves the job failed, kind timeout",
		},
	},
	"deadline-steer-percent": {
		value: 80,
		unit: "percent",
		enforcedAt: [
			{ path: "src/runtime/wrapper.ts", at: "deadlineSteer" },
			{ path: "src/research/engine-run.ts", at: "STEER_PERCENT" },
		],
		reason:
			"at this share of its time limit a job, and a research run of its route's, gets one Limen notice to commit, or give its verdict, report or judgment, now",
		source: "A-059",
		test: { file: "test/runtime/wrapper.test.ts", title: "the 80 % steer comes at 80 % of a job's time limit" },
	},
	"tool-calls": {
		value: 900,
		unit: "tool calls",
		enforcedAt: [
			{ path: "src/runtime/wrapper.ts", at: "toolCallCap" },
			{ path: "src/research/engine-run.ts", at: "TOOL_CALLS" },
		],
		reason:
			"a job is ended when it starts one more tool, kind tool-cap, so a loop of calls stops; a research run is ended at this count, since its unit hides the limits file",
		source: "A-059",
		ownerKey: "toolCalls",
		test: { file: "test/hook/wake.test.ts", title: "the tool cap of the project's limits file ends a job once" },
	},
	"tool-stall-minutes": {
		value: 3,
		unit: "minutes",
		enforcedAt: [{ path: "src/runtime/stalled-tool.ts", at: "toolStallMs" }],
		reason: "a job whose pending tool leaves its scope idle this long is ended, kind stall",
		source: "A-059",
		ownerKey: "toolStall",
		test: {
			file: "test/runtime/wrapper.test.ts",
			title: "a job whose tool waits while its scope's CPU time stands still ends failed, kind stall, after the window",
		},
	},
	"stall-idle-percent": {
		value: 2,
		unit: "percent",
		enforcedAt: [{ path: "src/runtime/stalled-tool.ts", at: "stallStep" }],
		reason: "a scope whose CPU time grows by less than this share of the wall time is idle for the stall rule",
		source: "A-059",
		test: {
			file: "test/runtime/stalled-tool.test.ts",
			title: "a scope whose CPU time grows by exactly 2 % of the wall time does not stall, and one just below it does",
		},
	},
	"prepare-minutes": {
		value: 5,
		unit: "minutes",
		enforcedAt: [{ path: "src/runtime/job-setup.ts", at: "setUpJob" }],
		reason: "a job's --prepare command is ended after this, and the job's log says it timed out",
		source: "T-10",
		ownerKey: "prepare",
		test: {
			file: "test/runtime/job-setup.test.ts",
			title: "a prepare command that outlives the prepare limit is ended",
		},
	},
	"wake-grace-minutes": {
		value: 15,
		unit: "minutes",
		enforcedAt: [{ path: "src/job/wake-delivery.ts", at: "wakeGraceMs" }],
		reason: "a finished job's wake that no coordinator takes for this long rings no-coordinator to the owner",
		source: "A-033",
		ownerKey: "wakeGrace",
		test: {
			file: "test/seat/alerts.test.ts",
			title:
				"no-coordinator: a project with no live coordinator whose oldest owed wake is past the grace sends one line",
		},
	},
	"stuck-attempts": {
		value: 3,
		unit: "attempts",
		enforcedAt: [{ path: "src/job/record.ts", at: "escalatedStuck" }],
		reason:
			"the alerts ring stuck, and limen status names the job, once the seat sweep failed to end it this many times in a row",
		source: "T-02",
		test: {
			file: "test/cli/status.test.ts",
			title: "R-032: limen status names each job the sweep failed to end three times in a row",
		},
	},
	"failed-runs": {
		value: 15,
		unit: "runs",
		enforcedAt: [{ path: "seat/main-watch.ts", at: "UNWATCHED_AFTER" }],
		reason:
			"the alerts ring once this many runs in a row failed to reach a watched main, to publish through the owner channel or to read check runs",
		source: "T-02",
		test: { file: "test/seat/main-watch.test.ts", title: "sends main:unwatched once, at the 15th run in a row" },
	},
	"held-commit-runs": {
		value: 2,
		unit: "runs",
		enforcedAt: [{ path: "seat/alerts.ts", at: "BLOCKED_AFTER" }],
		reason:
			"the alerts ring uncovered-commit, or publish:diverged, once this many runs of the owner channel found the same commit held",
		source: "T-22",
		test: {
			file: "test/seat/alerts.test.ts",
			title: "R-055: a commit one run of the owner channel held sends no uncovered-commit line, and one a second run",
		},
	},
	"handoff-percent": {
		value: 30,
		unit: "percent",
		enforcedAt: [{ path: "hook/handoff.ts", at: "registerReminder" }],
		reason: "from this share of its context window the coordinator gets a reminder to hand off",
		source: "A-034",
		ownerKey: "handoffPercent",
		test: { file: "test/hook/handoff.test.ts", title: "a run gets a limen-handoff-reminder at 30 % and at 40 %" },
	},
	"handoff-step-percent": {
		value: 10,
		unit: "percent",
		enforcedAt: [{ path: "hook/handoff.ts", at: "registerReminder" }],
		reason: "after a reminder the coordinator gets the next one once its context grows by this share",
		source: "A-034",
		test: { file: "test/hook/handoff.test.ts", title: "a run gets a limen-handoff-reminder at 30 % and at 40 %" },
	},
	"line-width": {
		value: 100,
		unit: "characters",
		enforcedAt: [
			{ path: "src/parser.ts", at: "WIDTH" },
			{ path: "src/spec/ticket-outcome.ts", at: "OUTCOME_WIDTH" },
			{ path: "src/runtime/foreign-work.ts", at: "foreignWorkLines" },
			{ path: "seat/alerts.ts", at: "alertLine" },
			{ path: "src/platform/systemd-units.ts", at: "renderUnit" },
			{ path: "src/spec/board.ts", at: "BOARD_WIDTH" },
			{ path: "src/project/owner-view.ts", at: "OWNER_WIDTH" },
			{ path: "src/word-cut.ts", at: "wrappedView" },
		],
		reason:
			"a line of a view Limen generates (the help, limen status, the footer, outcome.md, an alert, a unit, the board) is at most this wide",
		source: "T-10",
		test: {
			file: "test/help.test.ts",
			title: "T-10: no line of the general help or of any command's help is wider than 100 characters",
		},
	},
	"group-reserve-seconds": {
		value: 60,
		unit: "seconds",
		enforcedAt: [{ path: "src/job/group-control.ts", at: "groupSettings" }],
		reason: "group start refuses a --timeout this short or shorter, since the teams keep this long to wrap up",
		source: "T-10",
		test: { file: "test/cli/group.test.ts", title: "GROUP_TIMEOUT_SHORT: group start with a --timeout of 1m exits 2" },
	},
	"group-minutes": {
		value: 90,
		unit: "minutes",
		enforcedAt: [{ path: "src/job/group-control.ts", at: "groupStartOptions" }],
		reason: "a group started with no --timeout has this long, its one deadline for every round",
		source: "A-075",
		test: {
			file: "test/cli/group.test.ts",
			title: "a group start with no --timeout gives its group a deadline 90 minutes",
		},
	},
	"title-characters": {
		value: 78,
		unit: "characters",
		enforcedAt: [{ path: "src/spec/ticket-rules.ts", at: "TITLE_MOST" }],
		reason:
			"ticket new and the rules of a ticket a command commits refuse a longer title, the room a board's line of Proven leaves it",
		source: "T-10",
		test: {
			file: "test/cli/ticket.test.ts",
			title: "ticket new with a title over 78 characters exits 1",
		},
	},
	"title-quote-characters": {
		value: 40,
		unit: "characters",
		enforcedAt: [{ path: "src/spec/ticket-rules.ts", at: "TITLE_QUOTED" }],
		reason: "the refusal of a title too long quotes this much of it, then an ellipsis",
		source: "T-22",
		test: {
			file: "test/cli/ticket.test.ts",
			title: "quotes its first 40 characters",
		},
	},
	"label-characters": {
		value: 40,
		unit: "characters",
		enforcedAt: [{ path: "src/job/label.ts", at: "jobLabel" }],
		reason: "a job's whole label, its ticket's title or its task's first line cut at a word with … to fit",
		source: "T-24",
		test: {
			file: "test/job/label.test.ts",
			title: "a label built from a long title or task line is at most 40 characters",
		},
	},
	"github-answer-characters": {
		value: 1600,
		unit: "characters",
		enforcedAt: [
			{ path: "src/integrations/github-claims.ts", at: "recordNoJobAnswer" },
			{ path: "src/integrations/github-poller.ts", at: "takeAnswer" },
		],
		reason: "github resolve refuses a longer no-job answer, and the poller posts none",
		source: "T-10",
		test: {
			file: "test/integrations/github-claims.test.ts",
			title: "github resolve refuses a no-job answer of more than 1600 characters",
		},
	},
	"github-request-characters": {
		value: 24_000,
		unit: "characters",
		enforcedAt: [{ path: "src/integrations/github-copy.ts", at: "requestBlocks" }],
		reason: "github show cuts a request's text there, says how much it left out and names the thread",
		source: "T-10",
		test: { file: "test/cli/github.test.ts", title: "github show cuts the request's text at 24,000 characters" },
	},
	"github-title-characters": {
		value: 500,
		unit: "characters",
		enforcedAt: [{ path: "src/integrations/github-poller.ts", at: "newClaim" }],
		reason:
			"a GitHub claim keeps this much of its thread's title, which github show prints, and a line naming the thread",
		source: "T-10",
		test: {
			file: "test/integrations/github-poller.test.ts",
			title: "a new claim keeps 500 characters of a longer title",
		},
	},
	"github-body-characters": {
		value: 6000,
		unit: "characters",
		enforcedAt: [{ path: "src/integrations/github-poller.ts", at: "newClaim" }],
		reason:
			"a GitHub claim keeps this much of its thread's body, which github show prints, and a line naming the thread",
		source: "T-10",
		test: { file: "test/integrations/github-poller.test.ts", title: "6000 of a body" },
	},
	"github-discussion-characters": {
		value: 12_000,
		unit: "characters",
		enforcedAt: [{ path: "src/integrations/github-poller.ts", at: "newClaim" }],
		reason:
			"a GitHub claim keeps this much of its thread's discussion, which github show prints, and a line naming the thread",
		source: "T-10",
		test: {
			file: "test/integrations/github-poller.test.ts",
			title: "a claim's discussion over 12000 characters is cut there",
		},
	},
	"github-comment-characters": {
		value: 4000,
		unit: "characters",
		enforcedAt: [{ path: "src/integrations/github-poller.ts", at: "newClaim" }],
		reason: "a GitHub claim keeps this much of the comment that asked for Limen, and a line naming that comment",
		source: "T-10",
		test: { file: "test/integrations/github-poller.test.ts", title: "4000 of the triggering comment" },
	},
	"github-fragment-characters": {
		value: 1600,
		unit: "characters",
		enforcedAt: [{ path: "src/integrations/github-outbound.ts", at: "terminalComment" }],
		reason: "a terminal GitHub comment in a private repository carries at most this much of the job's result or log",
		source: "T-10",
		test: {
			file: "test/integrations/github-outbound.test.ts",
			title: "a terminal comment in a private repository carries the first 1600 characters of the job's result",
		},
	},
	"github-log-lines": {
		value: 10,
		unit: "lines",
		enforcedAt: [{ path: "src/integrations/github-outbound.ts", at: "evidenceOf" }],
		reason: "a terminal GitHub comment of a job that wrote no result takes this many last lines of its log",
		source: "T-10",
		test: {
			file: "test/integrations/github-outbound.test.ts",
			title: "a terminal comment of a job with no result carries the last 10 lines of its log",
		},
	},
	"job-token-characters": {
		value: 8,
		unit: "characters",
		enforcedAt: [
			{ path: "src/job/id.ts", at: "TOKEN_FORM" },
			{ path: "src/job/reference.ts", at: "problemOf" },
			{ path: "src/job/job.ts", at: "jobToken" },
		],
		reason: "a job command takes a job's full id or the token of this many hex characters that ends it",
		source: "T-20",
		test: { file: "test/job/reference.test.ts", title: "a job resolves by its full id and by its 8-character token" },
	},
	"note-words": {
		value: 120,
		unit: "words",
		enforcedAt: [
			{ path: "src/job/spawning.ts", at: "leadSection" },
			{ path: "src/job/landing.ts", at: "checkNote" },
		],
		reason:
			"spawn --note refuses a longer lead for the job's task, and land --note a longer note for the closed ticket's outcome.md",
		source: "T-07",
		test: [
			{ file: "test/cli/spawn.test.ts", title: "BAD_NOTE: spawn --note of no word or of 121 words exits 1" },
			{ file: "test/cli/land.test.ts", title: "BAD_NOTE: land --note of more than 120 words exits 1" },
		],
	},
	"open-decisions": {
		value: 2,
		unit: "questions",
		enforcedAt: [{ path: "src/owner/questions.ts", at: "holdOpenDecisions" }],
		reason: "a worker spawn refuses while this many questions of kind decision are open",
		source: "T-05",
		ownerKey: "maxOpenDecisions",
		test: {
			file: "test/cli/spawn.test.ts",
			title: "MAX_OPEN_DECISIONS: a worker spawn while maxOpenDecisions questions of kind decision are open exits 1",
		},
	},
	"review-rounds": {
		value: 3,
		unit: "rounds",
		enforcedAt: [{ path: "src/job/rounds.ts", at: "requireRoundLeft" }],
		reason:
			"a review, a repair or a continue of a ticket refuses once its reviews with a verdict and failed runs of its checks count this many, plus each one more round the owner gave",
		source: "A-015",
		ownerKey: "maxReviewRounds",
		test: {
			file: "test/cli/spawn.test.ts",
			title: "ROUNDS_SPENT: a review of a candidate whose ticket used maxReviewRounds rounds exits 1",
		},
	},
	"quality-landings": {
		value: 10,
		unit: "landings",
		enforcedAt: [{ path: "src/project/quality-window.ts", at: "dueWindow" }],
		reason:
			"the seat sweep leaves the coordinator a quality wake once this many landings follow the newest findings file",
		source: "A-071",
		ownerKey: "qualityLandings",
		test: {
			file: "test/runtime/quality-step.test.ts",
			title: "nine closing commits after a findings file leave no wake, and ten leave one, keyed by the first",
		},
	},
	"ticket-words": {
		value: 500,
		unit: "words",
		enforcedAt: [{ path: "src/spec/ticket-rules.ts", at: "lengthProblems" }],
		reason: "a ticket check refuses a longer body, without its front matter, fenced code and ## Acceptance",
		source: "T-22",
		test: { file: "test/spec/ticket-rules.test.ts", title: "ticket.too-long: a body over 500 words is refused" },
	},
	"scope-fewest-bullets": {
		value: 3,
		unit: "bullets",
		enforcedAt: [{ path: "src/spec/ticket-rules.ts", at: "countProblems" }],
		reason: "a ticket check refuses a ## Scope with fewer list items",
		source: "T-22",
		test: { file: "test/spec/ticket-rules.test.ts", title: "a ## Scope with fewer than 3 list items" },
	},
	"scope-most-bullets": {
		value: 6,
		unit: "bullets",
		enforcedAt: [{ path: "src/spec/ticket-rules.ts", at: "countProblems" }],
		reason: "a ticket check refuses a ## Scope with more list items",
		source: "T-22",
		test: { file: "test/spec/ticket-rules.test.ts", title: "a ## Scope with more than 6 list items" },
	},
	"out-of-scope-fewest-bullets": {
		value: 2,
		unit: "bullets",
		enforcedAt: [{ path: "src/spec/ticket-rules.ts", at: "countProblems" }],
		reason: "a ticket check refuses a ## Out of scope with fewer list items",
		source: "T-22",
		test: { file: "test/spec/ticket-rules.test.ts", title: "a ## Out of scope with fewer than 2" },
	},
	"out-of-scope-most-bullets": {
		value: 4,
		unit: "bullets",
		enforcedAt: [{ path: "src/spec/ticket-rules.ts", at: "countProblems" }],
		reason: "a ticket check refuses a ## Out of scope with more list items",
		source: "T-22",
		test: { file: "test/spec/ticket-rules.test.ts", title: "a ## Out of scope with more than 4" },
	},
	"check-minutes": {
		value: 30,
		unit: "minutes",
		enforcedAt: [{ path: "src/spec/acceptance.ts", at: "CHECK_TIMEOUT_MINUTES" }],
		reason: "a criteria run stops a Check with no [timeout] of its own, and the gate, after this, and it fails",
		source: "A-031",
		test: { file: "test/job/criteria-runs.test.ts", title: "a Check that outlives its time limit is timed out" },
	},
	"check-tail-lines": {
		value: 20,
		unit: "lines",
		enforcedAt: [{ path: "src/job/criteria-output.ts", at: "outputTail" }],
		reason: "a criterion's record keeps this many last lines of its output, and its output file the whole",
		source: "T-10",
		test: {
			file: "test/job/criteria-runs.test.ts",
			title: "the record holds the last 20 lines or 4 KiB of an ID's output",
		},
	},
	"check-tail-bytes": {
		value: 4096,
		unit: "bytes",
		enforcedAt: [{ path: "src/job/criteria-output.ts", at: "outputTail" }],
		reason: "a criterion's record keeps at most this many last bytes of its output, and its output file the whole",
		source: "T-10",
		test: {
			file: "test/job/criteria-runs.test.ts",
			title: "the record holds the last 20 lines or 4 KiB of an ID's output",
		},
	},
	"check-wake-runs": {
		value: 5,
		unit: "runs",
		enforcedAt: [{ path: "src/project/project-wake.ts", at: "checkHeader" }],
		reason:
			"the check wake's header names the jobs command of this many failed runs of a commit, then how many more failed, which its checks page lists",
		source: "T-10",
		test: {
			file: "test/project/project-wake.test.ts",
			title: "T-10: the check wake's header names the jobs commands of the first check-wake-runs failed runs",
		},
	},
	"proven-tickets": {
		value: 10,
		unit: "tickets",
		enforcedAt: [{ path: "src/spec/board.ts", at: "PROVEN_SHOWN" }],
		reason: "the board's Proven names this many newest landed tickets, then one line counts the earlier ones",
		source: "T-23",
		test: { file: "test/cli/spec-fix.test.ts", title: "Proven names the 10 newest landed tickets" },
	},
	"dropped-tickets": {
		value: 3,
		unit: "tickets",
		enforcedAt: [{ path: "src/spec/board.ts", at: "DROPPED_SHOWN" }],
		reason: "the board's Dropped names this many newest dropped tickets",
		source: "T-23",
		test: { file: "test/cli/spec-fix.test.ts", title: "Dropped names the 3 newest dropped tickets" },
	},
	// R-219 Decision 3: as many as the board's Proven names (T-23); the coordinator compares by topic with the latest.
	"estimate-tickets": {
		value: 10,
		unit: "tickets",
		enforcedAt: [{ path: "src/spec/ticket-folders.ts", at: "ESTIMATE_TICKETS" }],
		reason:
			"limen ticket new --estimate lists this many closed tickets with a work time, the last landed first, then one line counts the earlier ones",
		source: "T-10",
		test: { file: "test/cli/ticket.test.ts", title: "ticket new --estimate lists the 10 closed tickets last landed" },
	},
	"record-bytes": {
		value: 1024 * 1024,
		unit: "bytes",
		enforcedAt: [{ path: "src/job/record.ts", at: "readRecord" }],
		reason: "a job's record.json larger than this is refused as damaged, before it is read",
		source: "T-10",
		test: { file: "test/job/record.test.ts", title: "the read refuses a record larger than 1 MiB" },
	},
	"result-characters": {
		value: 8000,
		unit: "characters",
		enforcedAt: [
			{ path: "src/job/result.ts", at: "resultView" },
			{ path: "src/project/handoff-archive.ts", at: "noteLines" },
		],
		reason: "show --result and handoff show cut a longer text there, with what they left out and where the whole is",
		source: "A-008",
		test: { file: "test/cli/show.test.ts", title: "show --result cuts a result after 8,000 characters" },
	},
	"verdict-bytes": {
		value: 64 * 1024,
		unit: "bytes",
		enforcedAt: [{ path: "src/job/result.ts", at: "verdictSource" }],
		reason: "a reviewer's result larger than this gives no verdict, since a cut could hide it",
		source: "A-013",
		test: { file: "test/job/finalize.test.ts", title: "or one over 64 KiB ends done with no verdict" },
	},
	"share-characters": {
		value: 4000,
		unit: "characters",
		enforcedAt: [{ path: "src/job/group-events.ts", at: "shareOperation" }],
		reason: "group share refuses a longer finding, which a team links instead",
		source: "T-10",
		test: { file: "test/cli/group.test.ts", title: "group share refuses a finding of more than 4000 characters" },
	},
	"research-question-characters": {
		value: 2000,
		unit: "characters",
		enforcedAt: [{ path: "src/research/scanner.ts", at: "QUESTION_CHARACTERS" }],
		reason: "research submit refuses a longer question before it is queued for the research account",
		source: "T-10",
		test: { file: "test/cli/research.test.ts", title: "RESEARCH_TOO_LONG: a question of 2,001 characters exits 1" },
	},
	"research-random-characters": {
		value: 20,
		unit: "characters",
		enforcedAt: [{ path: "src/research/scanner.ts", at: "RANDOM_CHARACTERS" }],
		reason:
			"research submit refuses a question with a word of a random key's form: a digit and a letter, this many characters or more and research-random-bits a character or more; it reads no URL and no word of only hexadecimal digits",
		source: "T-10",
		test: {
			file: "test/research/scanner.test.ts",
			title: "refuses from 20 characters, and one of 19 characters passes",
		},
	},
	"research-random-bits": {
		value: 3.5,
		unit: "bits",
		enforcedAt: [{ path: "src/research/scanner.ts", at: "RANDOM_BITS" }],
		reason:
			"research submit refuses a question with a word of a random key's form: a digit and a letter, research-random-characters or more and this much Shannon entropy a character or more",
		source: "T-10",
		test: {
			file: "test/research/scanner.test.ts",
			title: "refuses from 3.5 bits a character, and one just under passes",
		},
	},
	"research-slug-characters": {
		value: 40,
		unit: "characters",
		enforcedAt: [{ path: "src/research/requests.ts", at: "SLUG_CHARACTERS" }],
		reason: "a research question's folder name takes the slug of its words cut at a word within this length",
		source: "T-10",
		test: { file: "test/cli/research.test.ts", title: "its slug cut at a word within 40 characters" },
	},
	"research-request-bytes": {
		value: 16 * 1024,
		unit: "bytes",
		enforcedAt: [{ path: "src/research/requests.ts", at: "REQUEST_BYTES" }],
		reason:
			"the research account's scan removes a larger file of the spool as no request, since the submit writes none so large, and reads no more of it",
		source: "T-10",
		test: { file: "test/research/requests.test.ts", title: "a file of 16,385 bytes is no request" },
	},
	"research-run-minutes": {
		value: 180,
		unit: "minutes",
		enforcedAt: [
			{ path: "seat/units.ts", at: "RUN_BOUND_SECONDS" },
			{ path: "src/research/engine-run.ts", at: "RUN_BOUND_MS" },
		],
		reason:
			"the research runner's unit is stopped after this (TimeoutStartSec=), so a run whose route's timeout and stop grace exceed it fails before its engine starts, kind launch",
		source: "T-10",
		test: {
			file: "test/research/engine-run.test.ts",
			title: "a route whose timeout and grace exceed 180 minutes fails the run, kind launch",
		},
	},
	"research-end-bytes": {
		value: 1024 * 1024,
		unit: "bytes",
		enforcedAt: [{ path: "src/research/runs.ts", at: "RUN_FILE_BYTES" }],
		reason:
			"the research scan collects a larger end file of a run as failed, kind internal, and reads no more of it; the runner reads no larger hand-off",
		source: "T-10",
		test: { file: "test/research/runs.test.ts", title: "an end file of 1,048,577 bytes is no end" },
	},
	"research-sources": {
		value: 20,
		unit: "sources",
		enforcedAt: [{ path: "src/research/fetch.ts", at: "SOURCES" }],
		reason:
			"the research scan fetches at most this many cited sources of a report and records the rest failed; its unit is stopped after 120 s and this many times research-fetch-seconds",
		source: "T-10",
		test: { file: "test/research/fetch.test.ts", title: "T-10: a report's keys past the 20th fail, naming the cap" },
	},
	"research-source-bytes": {
		value: 5 * 1024 * 1024,
		unit: "bytes",
		enforcedAt: [
			{ path: "src/research/fetch.ts", at: "SOURCE_BYTES" },
			{ path: "src/research/runs.ts", at: "SOURCE_BYTES" },
		],
		reason:
			"the research scan records a cited source with a larger body failed and keeps none of it, and the reader of a run's fetched sources reads no larger file",
		source: "T-10",
		test: {
			file: "test/research/fetch.test.ts",
			title: "T-10: a body of 5,242,880 bytes is kept, and one of 5,242,881 bytes fails with no file",
		},
	},
	"research-fetch-seconds": {
		value: 60,
		unit: "seconds",
		enforcedAt: [{ path: "src/research/fetch.ts", at: "KEY_MS" }],
		reason:
			"the research scan ends the fetch of a cited source, its redirects, or its repository's clone and read, after this and records it failed",
		source: "T-10",
		test: { file: "test/research/fetch.test.ts", title: "T-10: a key whose fetch passes its time fails" },
	},
	"research-fetch-hops": {
		value: 5,
		unit: "redirects",
		enforcedAt: [{ path: "src/research/fetch.ts", at: "HOPS" }],
		reason:
			"the research scan follows at most this many redirects of a cited URL, each to a URL the question's sources cover, and records it failed past them",
		source: "T-10",
		test: {
			file: "test/research/fetch.test.ts",
			title: "T-10: five redirects within the named sources are followed, and a sixth fails the key",
		},
	},
	"research-reason-characters": {
		value: 200,
		unit: "characters",
		enforcedAt: [{ path: "src/job/filing.ts", at: "REASON_CHARACTERS" }],
		reason:
			"a filed research report's or judgment's header cuts a guessed citation's reason, which names the cited source as the model wrote it, to this length with a visible …",
		source: "T-10",
		test: {
			file: "test/job/filing.test.ts",
			title: "T-10: a guessed citation's reason longer than 200 characters is cut to 200",
		},
	},
	"research-results-days": {
		value: 14,
		unit: "days",
		enforcedAt: [{ path: "seat/research-account.ts", at: "RESULTS_MS" }],
		reason:
			"the research scan removes, once a day, a question's results and refusal older than this, but those of a question it still runs; a result the agents' sweep has not filed by then is lost",
		source: "T-10",
		test: {
			file: "test/seat/research-account.test.ts",
			title: "T-10: a scan prunes results and refusals older than 14 days",
		},
	},
	"sleep-seconds": {
		value: 30,
		unit: "seconds",
		enforcedAt: [{ path: "src/runtime/mistake-guard.ts", at: "sleepRefusal" }],
		reason: "the coordinator's session refuses a Bash sleep this long or longer, since Limen wakes it",
		source: "T-34",
		test: {
			file: "test/runtime/mistake-guard.test.ts",
			title: "T-34: sleep 240 is refused with a reason that names the sleep and the 30 s rule",
		},
	},
	"bash-call-seconds": {
		value: 120,
		unit: "seconds",
		enforcedAt: [{ path: "src/runtime/mistake-guard.ts", at: "callTimeout" }],
		reason: "a coordinator's Bash call that is not one limen command is ended after this",
		source: "T-34",
		test: {
			file: "test/runtime/mistake-guard.test.ts",
			title: "D-153: a call that is not one limen command runs at most 120 s",
		},
	},
	"status-days": {
		value: 7,
		unit: "days",
		enforcedAt: [{ path: "src/project/summary.ts", at: "scanJob" }],
		reason: "limen status counts a job that ended earlier as older, and limen status --all shows it",
		source: "T-10",
		test: { file: "test/cli/status.test.ts", title: "limen status: --all prints the summary without the 7-day window" },
	},
	"signal-events": {
		value: 3,
		unit: "events",
		enforcedAt: [{ path: "src/job/signals.ts", at: "SIGNAL_MIN" }],
		reason:
			"limen stats --signals shows a recurring pattern only from this many events, and a week of its cost trend only from this many landed tickets",
		source: "T-10",
		test: {
			file: "test/cli/stats.test.ts",
			title: "limen stats --signals shows a failure kind on one route from its third job there",
		},
	},
	"signal-weeks": {
		value: 8,
		unit: "weeks",
		enforcedAt: [{ path: "src/job/signals.ts", at: "COST_WEEKS" }],
		reason: "limen stats --signals shows the cost per landed ticket of this many latest weeks that reach its minimum",
		source: "T-10",
		test: {
			file: "test/job/signals.test.ts",
			title: "the cost signal keeps the latest 8 weeks that landed three tickets each",
		},
	},
	// R-146 Decision 2: a forecast from fewer lands would give percentiles too wide to plan by.
	"forecast-lands": {
		value: 5,
		unit: "landings",
		enforcedAt: [{ path: "src/job/forecasting.ts", at: "HISTORY_MIN" }],
		reason: "limen forecast refuses while the records hold fewer lands with a ticket and a lead time",
		source: "T-10",
		test: {
			file: "test/cli/forecast.test.ts",
			title: "FORECAST_NO_HISTORY: limen forecast refuses 4 lands with a ticket and a lead time, fewer than 5",
		},
	},
	"forecast-trials": {
		value: 10_000,
		unit: "trials",
		enforcedAt: [{ path: "src/job/forecasting.ts", at: "TRIALS" }],
		reason: "limen forecast of several tickets runs its simulation of the history's days this many times",
		source: "T-10",
		test: {
			file: "test/job/forecasting.test.ts",
			title: "the simulation runs 10,000 trials",
		},
	},
	"foreign-work-characters": {
		value: 300,
		unit: "characters",
		enforcedAt: [{ path: "src/runtime/foreign-work.ts", at: "kept" }],
		reason:
			"the seat sweep's report of foreign work keeps this much of a timer, crontab or at line or an engine's command",
		source: "T-10",
		test: {
			file: "test/runtime/foreign-work.test.ts",
			title: "the report keeps the first 300 characters of a longer crontab line, its last one an ellipsis",
		},
	},
	"picture-files": {
		value: 10_000,
		unit: "files",
		enforcedAt: [{ path: "src/picture/dataset.ts", at: "readDataset" }],
		reason: "the picture check reads this many map files and reports more as an error",
		source: "T-10",
		test: { file: "test/picture/dataset.test.ts", title: "a map of more than 10000 files" },
	},
	"picture-summary-characters": {
		value: 200,
		unit: "characters",
		enforcedAt: [{ path: "src/picture/picture-model.ts", at: "firstSentence" }],
		reason: "a picture place's summary, its body's first sentence, is cut at a word to this many, with an ellipsis",
		source: "T-10",
		test: {
			file: "test/picture/picture-model.test.ts",
			title: "a place's summary is its body's first sentence, cut at a word to at most 200 characters",
		},
	},
	"picture-reason-characters": {
		value: 160,
		unit: "characters",
		enforcedAt: [{ path: "src/picture/activity.ts", at: "jobActivity" }],
		reason: "the picture page shows this much of the reason of a job that failed or was stopped",
		source: "T-10",
		test: {
			file: "test/picture/activity.test.ts",
			title: "the page shows the first 160 characters of a failed job's longer reason",
		},
	},
	"quiet-minutes": {
		value: 5,
		unit: "minutes",
		enforcedAt: [{ path: "src/picture/activity.ts", at: "QUIET_MS" }],
		reason: "the picture page shows a live job as quiet, not working, once it has had no event this long",
		source: "T-10",
		test: { file: "test/picture/activity.test.ts", title: "a job turns quiet after 5 minutes without an event" },
	},
	"check-quiet-minutes": {
		value: 15,
		unit: "minutes",
		enforcedAt: [{ path: "src/picture/activity.ts", at: "CHECK_QUIET_MS" }],
		reason: "the picture page shows a live job that runs a test or check command as quiet after this long instead",
		source: "T-10",
		test: { file: "test/picture/activity.test.ts", title: "or 15 while it runs a test or check" },
	},
	"finished-shown-minutes": {
		value: 60,
		unit: "minutes",
		enforcedAt: [{ path: "src/picture/activity.ts", at: "FINISHED_SHOWN_MS" }],
		reason: "the picture page lists a finished job for this long after its end, then leaves it out",
		source: "T-10",
		test: {
			file: "test/picture/activity.test.ts",
			title: "a finished job shows its end for an hour, then leaves the page",
		},
	},
	"tool-detail-characters": {
		value: 80,
		unit: "characters",
		enforcedAt: [
			{ path: "src/runtime/stream.ts", at: "toolDetail" },
			{ path: "src/picture/activity.ts", at: "commandDetail" },
		],
		reason: "a job's log keeps this much of a tool call's command or path, and the picture page shows as much of it",
		source: "T-10",
		test: { file: "test/runtime/stream.test.ts", title: "a tool's start keeps the first 80 characters of its command" },
	},
	"github-excerpt-characters": {
		value: 1200,
		unit: "characters",
		enforcedAt: [{ path: "src/integrations/github-poller.ts", at: "writersOnly" }],
		reason: "a GitHub claim's discussion keeps this much of each comment, with a note that it is an excerpt",
		source: "T-10",
		test: {
			file: "test/integrations/github-poller.test.ts",
			title: "a new claim keeps the first 1200 characters of a longer comment of the discussion",
		},
	},
	"github-listing-characters": {
		value: 3500,
		unit: "characters",
		enforcedAt: [{ path: "src/integrations/github-poller.ts", at: "writersOnly" }],
		reason: "a GitHub claim's discussion keeps a listing's comments until they hold this much, then names the thread",
		source: "T-10",
		test: {
			file: "test/integrations/github-poller.test.ts",
			title: "a new claim keeps a listing's comments until they hold 3500 characters",
		},
	},
	"github-listing-comments": {
		value: 100,
		unit: "comments",
		enforcedAt: [{ path: "src/integrations/github-poller.ts", at: "discussionOf" }],
		reason: "a GitHub claim's discussion reads this many first comments of a listing, and a line says more may exist",
		source: "T-10",
		test: {
			file: "test/integrations/github-poller.test.ts",
			title: "a new claim reads the first 100 comments of a listing and says that more may exist",
		},
	},
	"github-receipt-characters": {
		value: 250,
		unit: "characters",
		enforcedAt: [{ path: "src/integrations/github-poller.ts", at: "unconfirmedReceipt" }],
		reason: "the receipt of a GitHub claim whose handoff Herdr did not confirm keeps this much of Herdr's words",
		source: "T-10",
		test: {
			file: "test/integrations/github-poller.test.ts",
			title: "an unconfirmed handoff's receipt keeps the first 250 characters of Herdr's words",
		},
	},
	"github-unconfirmed-seconds": {
		value: 90,
		unit: "seconds",
		enforcedAt: [{ path: "src/integrations/github-poller.ts", at: "reconcileWithoutJob" }],
		reason:
			"a GitHub claim whose accepted prompt has shown no job this long gets a notice on its thread that none started",
		source: "T-10",
		test: {
			file: "test/integrations/github-poller.test.ts",
			title: "a claim whose accepted prompt shows no job for 90 seconds gets a notice that no job was started",
		},
	},
	"team-reason-characters": {
		value: 240,
		unit: "characters",
		enforcedAt: [{ path: "src/job/group-rounds.ts", at: "teamEnding" }],
		reason: "a group's result for its coordinator keeps this much of the reason a team did not finish",
		source: "A-075",
		test: {
			file: "test/job/group-rounds.test.ts",
			title: "a team's end keeps the first 240 characters of the reason it did not finish",
		},
	},
	"group-delivery-events": {
		value: 8,
		unit: "events",
		enforcedAt: [{ path: "src/job/group-events.ts", at: "acceptBatch" }],
		reason: "one delivery of a group's events to a member holds this many, and says how many wait",
		source: "A-075",
		test: { file: "test/job/group-events.test.ts", title: "one delivery holds the first 8 of 9 events" },
	},
	"group-delivery-characters": {
		value: 8000,
		unit: "characters",
		enforcedAt: [{ path: "src/job/group-events.ts", at: "acceptBatch" }],
		reason: "one delivery of a group's events holds at most this much of their text, but its first event whole",
		source: "A-075",
		test: {
			file: "test/job/group-events.test.ts",
			title: "one delivery holds events while their text stays within 8000 characters",
		},
	},
	"steer-log-characters": {
		value: 120,
		unit: "characters",
		enforcedAt: [{ path: "hook/steering.ts", at: "preview" }],
		reason: "a job's log names a delivered steer by this much of its first line, the last an ellipsis",
		source: "A-028",
		test: {
			file: "test/hook/steering.test.ts",
			title: "the job's log names a delivered steer by the first 120 characters of its first line",
		},
	},
	"start-wakes": {
		value: 3,
		unit: "wakes",
		enforcedAt: [{ path: "hook/wake.ts", at: "SUMMARY_ABOVE" }],
		reason: "a coordinator that starts with more owed wakes than this gets them as one summary",
		source: "A-033",
		test: {
			file: "test/hook/wake.test.ts",
			title: "A-033: a coordinator started after four jobs finished gets one summary",
		},
	},
	"tab-jobs": {
		value: 3,
		unit: "jobs",
		enforcedAt: [{ path: "hook/wake.ts", at: "jobDisplay" }],
		reason: "the coordinator's status line and tab title name this many jobs of a kind and count the rest",
		source: "T-10",
		test: { file: "test/hook/wake.test.ts", title: "the status line names three of five running jobs" },
	},
	"status-value-characters": {
		value: 160,
		unit: "characters",
		enforcedAt: [{ path: "src/job/listing.ts", at: "displayed" }],
		reason: "limen status and the human view of limen show cut a longer label, branch or tool, the last an ellipsis",
		source: "T-10",
		test: { file: "test/job/listing.test.ts", title: "the human view cuts a label longer than 160 characters" },
	},
	"status-tool-characters": {
		value: 24,
		unit: "characters",
		enforcedAt: [{ path: "src/job/view.ts", at: "runningFacts" }],
		reason: "the line of a running job shows this much of the tool it runs, the last an ellipsis",
		source: "T-10",
		test: {
			file: "test/job/view.test.ts",
			title: "a running job's line shows the first 24 characters of a longer tool's name",
		},
	},
	"silence-seconds": {
		value: 90,
		unit: "seconds",
		enforcedAt: [
			{ path: "src/job/view.ts", at: "runningFacts" },
			{ path: "src/project/summary.ts", at: "runningAttention" },
		],
		reason: "limen status and limen show warn that a running job is silent once its log has had no line this long",
		source: "T-10",
		test: { file: "test/job/view.test.ts", title: "shows its silence in yellow once it is silent 90 seconds" },
	},
	"silence-red-minutes": {
		value: 5,
		unit: "minutes",
		enforcedAt: [{ path: "src/job/view.ts", at: "runningFacts" }],
		reason: "limen show in a terminal paints that warning red once a running job's log has had no line this long",
		source: "T-10",
		test: { file: "test/job/view.test.ts", title: "shows its silence in red once it is silent 5 minutes" },
	},
	"log-tail-lines": {
		value: 20,
		unit: "lines",
		enforcedAt: [{ path: "src/job/listing.ts", at: "readLog" }],
		reason: "the human view of limen status and limen show shows this many last lines of a job's log",
		source: "T-10",
		test: { file: "test/job/listing.test.ts", title: "the human view shows the last 20 lines of a job's log" },
	},
	"log-tail-bytes": {
		value: 4096,
		unit: "bytes",
		enforcedAt: [{ path: "src/job/listing.ts", at: "readLog" }],
		reason: "the human view shows at most this many last bytes of those lines, after a line that marks the cut",
		source: "T-10",
		test: { file: "test/job/listing.test.ts", title: "the human view shows at most the last 4 KiB of those lines" },
	},
	"reference-candidates": {
		value: 10,
		unit: "jobs",
		enforcedAt: [{ path: "src/job/reference.ts", at: "listed" }],
		reason: "a refused job reference lists this many matching jobs, newest first, and counts the rest",
		source: "T-20",
		test: {
			file: "test/job/reference.test.ts",
			title: "the refusal of a label prefix that twelve jobs match lists the ten newest and counts the other two",
		},
	},
	"reference-hint-characters": {
		value: 3,
		unit: "characters",
		enforcedAt: [{ path: "src/job/reference.ts", at: "hints" }],
		reason: "a refused job reference shorter than this lists no job by an end of its id or a start of its label",
		source: "T-20",
		test: {
			file: "test/job/reference.test.ts",
			title: "a reference of two characters lists no job whose id ends with it",
		},
	},
	"changed-paths": {
		value: 5,
		unit: "paths",
		enforcedAt: [{ path: "src/job/read-only.ts", at: "difference" }],
		reason: "the change a read-only job made to its worktree names this many changed paths and counts them all",
		source: "T-10",
		test: { file: "test/job/read-only.test.ts", title: "counts every changed path and names the first five" },
	},
	"named-files": {
		value: 20,
		unit: "files",
		enforcedAt: [
			{ path: "src/job/landing.ts", at: "checkOwnerFiles" },
			{ path: "seat/owner-channel.ts", at: "named" },
		],
		reason: "a refusal of land or land-owner for owner files names this many of them and counts the rest",
		source: "T-10",
		test: {
			file: "test/cli/land.test.ts",
			title: "OWNER_FILES: the refusal of a branch that changes 25 owner files names the first 20",
		},
	},
	"failure-tail-lines": {
		value: 20,
		unit: "lines",
		enforcedAt: [
			{ path: "src/spec/lanes.ts", at: "passHook" },
			{ path: "seat/deploy.ts", at: "verify" },
		],
		reason: "the failure of a git hook that rejects or of a deploy's verification holds this many last lines of output",
		source: "T-10",
		test: {
			file: "test/spec/lanes.test.ts",
			title: "HOOK_REJECTED: a pre-commit hook that rejects the closing commit ends the close with the hook's last 20",
		},
	},
	"quoted-value-characters": {
		value: 40,
		unit: "characters",
		enforcedAt: [
			{ path: "src/boundary.ts", at: "cut" },
			{ path: "src/job/migration.ts", at: "migrateFolder" },
		],
		reason: "a message about a value Limen refuses, or one a migration does not know, quotes this much of it",
		source: "T-10",
		test: {
			file: "test/boundary.test.ts",
			title: "the message shows at most 40 characters of the value it got",
		},
	},
	"ticket-quote-characters": {
		value: 60,
		unit: "characters",
		enforcedAt: [{ path: "src/spec/acceptance.ts", at: "quoted" }],
		reason: "a problem of a ticket check quotes this much of its line, the last an ellipsis",
		source: "T-22",
		test: {
			file: "test/spec/acceptance.test.ts",
			title: "a problem quotes the first 60 characters of a longer line, the last of them an ellipsis",
		},
	},
	"ask-fewest-options": {
		value: 2,
		unit: "options",
		enforcedAt: [{ path: "src/owner/question-changes.ts", at: "checkedParts" }],
		reason: "limen ask refuses a decision with fewer options",
		source: "T-05",
		test: {
			file: "test/cli/ask.test.ts",
			title: "QUESTION_PARTS: a coordinator's decision with no --know, no --rule and one --option exits 1",
		},
	},
	"ask-most-options": {
		value: 3,
		unit: "options",
		enforcedAt: [{ path: "src/owner/question-changes.ts", at: "checkedParts" }],
		reason: "limen ask refuses a decision with more options",
		source: "T-05",
		test: {
			file: "test/cli/ask.test.ts",
			title: "QUESTION_PARTS: a coordinator's decision with four --option exits 1",
		},
	},
	"gh-reason-characters": {
		value: 200,
		unit: "characters",
		enforcedAt: [{ path: "src/runtime/checks-step.ts", at: "callFailure" }],
		reason: "a failed read of the published commit's check runs keeps this much of the last line gh said",
		source: "T-10",
		test: {
			file: "test/runtime/checks-step.test.ts",
			title: "a failed call of gh keeps the first 200 characters of the last line of its message",
		},
	},
	"engine-line-characters": {
		value: 200,
		unit: "characters",
		enforcedAt: [{ path: "src/runtime/engine-login.ts", at: "noLoginLine" }],
		reason:
			"a job or a research run whose route's provider has no login fails, kind launch, with this much of the engine's first stderr line, cut at a word, the last an ellipsis",
		source: "A-116",
		test: {
			file: "test/runtime/engine-login.test.ts",
			title: "a no-login line of 200 characters is kept whole, and a longer one is cut at a word to at most 200",
		},
	},
	"ranked-units": {
		value: 3,
		unit: "units",
		enforcedAt: [{ path: "src/runtime/queue-diagnosis.ts", at: "ranked" }],
		reason: "the start queue's diagnosis names this many largest units by memory and by CPU",
		source: "A-036",
		test: {
			file: "test/runtime/queue-diagnosis.test.ts",
			title: "the diagnosis names the three largest units by memory and by CPU",
		},
	},
	"queue-diagnosis-minutes": {
		value: 30,
		unit: "minutes",
		enforcedAt: [{ path: "src/runtime/queue-reading.ts", at: "DEFAULT_WAIT" }],
		reason:
			"a job that waits this long in the start queue gets a diagnosis its coordinator hears; the seat's start-gate.json may set another",
		source: "A-036",
		test: {
			file: "test/runtime/start-queue.test.ts",
			title: "a job queued past diagnoseAfter gets its diagnosis in queueWait and in one advisory",
		},
	},
	"queue-fail-hours": {
		value: 2,
		unit: "hours",
		enforcedAt: [{ path: "src/runtime/queue-reading.ts", at: "DEFAULT_WAIT" }],
		reason: "a job that waits this long in the start queue ends failed; the seat's start-gate.json may set another",
		source: "A-036",
		test: {
			file: "test/runtime/start-queue.test.ts",
			title: "a job queued past failAfter leaves the queue and ends its wait failed",
		},
	},
	"queue-cpu-idle-percent": {
		value: 25,
		unit: "percent",
		enforcedAt: [{ path: "src/runtime/queue-reading.ts", at: "DEFAULT_GATE" }],
		reason:
			"a job waits in the start queue while the seat's CPU is less idle than this; the seat's start-gate.json may set another",
		source: "A-036",
		test: {
			file: "test/runtime/queue-reading.test.ts",
			title: "the default gate holds a start while the CPU is less than 25 % idle",
		},
	},
	"queue-memory-free-percent": {
		value: 20,
		unit: "percent",
		enforcedAt: [{ path: "src/runtime/queue-reading.ts", at: "DEFAULT_GATE" }],
		reason:
			"a job waits in the start queue while less than this share of the seat's memory is free; the seat's start-gate.json may set another",
		source: "A-036",
		test: {
			file: "test/runtime/queue-reading.test.ts",
			title: "the default gate holds a start while less than 20 % of the memory is free",
		},
	},
	"queue-settle-seconds": {
		value: 60,
		unit: "seconds",
		enforcedAt: [{ path: "src/runtime/queue-reading.ts", at: "DEFAULT_GATE" }],
		reason:
			"a job waits in the start queue until this long after the seat's last start; the seat's start-gate.json may set another",
		source: "A-036",
		test: {
			file: "test/runtime/queue-reading.test.ts",
			title: "the default gate holds a start for 60 seconds after the seat's last start",
		},
	},
	"egress-target-characters": {
		value: 260,
		unit: "characters",
		enforcedAt: [{ path: "seat/egress-proxy.ts", at: "shortened" }],
		reason: "the egress proxy's log line shows this much of a refused target or method, above a DNS name's 253",
		source: "T-10",
		test: {
			file: "test/seat/egress-proxy.test.ts",
			title: "the log line of a refused target longer than 260 characters shows its first 260",
		},
	},
	"egress-head-bytes": {
		value: 8 * 1024,
		unit: "bytes",
		enforcedAt: [{ path: "seat/egress-proxy.ts", at: "HEAD_LIMIT" }],
		reason: "the egress proxy refuses a request head longer than this, its empty line included",
		source: "T-10",
		test: { file: "test/seat/egress-proxy.test.ts", title: "a request head over 8 KiB is refused with 403" },
	},
	"bridge-excerpt-bytes": {
		value: 60,
		unit: "bytes",
		enforcedAt: [{ path: "seat/bridge-contract.ts", at: "excerpt" }],
		reason: "the bridge contract's mismatch shows this many bytes of each side from the first byte that differs",
		source: "T-31",
		test: { file: "test/seat/bridge-contract.test.ts", title: "a mismatch shows the first 60 bytes of the record" },
	},
} as const satisfies Readonly<Record<string, LimitFields>>;

/** The id of a limit of the registry. */
export type LimitId = keyof typeof ENTRIES;
/** The id of a limit whose unit is a duration. */
type DurationId = { [K in LimitId]: (typeof ENTRIES)[K]["unit"] extends DurationUnit ? K : never }[LimitId];

/** Every limit, in the order of the docs table. */
export const LIMITS: readonly Limit[] = Object.entries(ENTRIES).map(([id, fields]) => ({ id, ...fields }));

/** The value of the limit `id`, in its unit. */
export function limitValue(id: LimitId): number {
	return ENTRIES[id].value;
}

/** The value of the duration limit `id` in milliseconds. */
export function limitMilliseconds(id: DurationId): number {
	const { value, unit } = ENTRIES[id];
	return value * DURATION_MS[unit];
}

/** A value with its unit as the docs table shows it: bytes in MiB or KiB when they are whole, numbers with commas. */
function valueWithUnit({ value, unit }: Limit): string {
	if (unit === "bytes" && value % 1024 === 0) {
		return value % (1024 * 1024) === 0 ? `${value / (1024 * 1024)} MiB` : `${value / 1024} KiB`;
	}
	return `${value.toLocaleString("en-US")} ${unit}`;
}

/**
 * The list of docs/setup.md between its limits markers (A-084): one item per limit, with its id, its value and unit,
 * why, with its source, where it is enforced, and the owner key that sets it when it has one. A list, not a table, so
 * that src/doc-sections.ts lays each item out in lines of the registry's line width (T-10), which this module, which
 * imports nothing, does not do itself.
 */
export function limitTable(limits: readonly Limit[] = LIMITS): string {
	const items = limits.map((limit) => {
		const where = limit.enforcedAt.map(({ path, at }) => `\`${path}\` \`${at}\``).join("; ");
		const key = limit.ownerKey === undefined ? "" : `; owner key \`${limit.ownerKey}\``;
		return `- \`${limit.id}\`, ${valueWithUnit(limit)}: ${limit.reason} (${limit.source}); enforced at ${where}${key}`;
	});
	return [...items, ""].join("\n");
}
