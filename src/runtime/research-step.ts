// The seat sweep's research step (A-046, D-251 (9), (10), R-202): Limen itself files a research question's two
// reports and its judgment on the project's `main` and ends the question, which frees its job slot. The research
// account's scan cannot write a project (its unit hides every home), so the agents' account reads what it left: the
// refusal in `refused/` and each collected run in `results/` of the research state, by their modes (0644 files in
// 0755 folders, src/research/requests.ts, src/research/runs.ts). For each `queued` record of the project, under the
// lock of the ticket lanes, where every commit of `spec/` on `main` is made: the module switched off ends it `failed`,
// and nothing is filed for it afterwards (B9 (a)); a refusal ends it `refused`; report n is filed as soon as run n is
// collected `done` with its index of fetched sources, and the judgment once both reports are filed and run 3 is
// collected `done`, which ends it `done` with its count of open divergences (B16, src/job/filing.ts); a collected run
// that failed, of any kind, ends it `failed` with the run's kind and detail, the reports filed so far staying (R-216
// re-queues a `quota` run later); and a record with none of the spool's request, a refusal and its results folder,
// past a grace of two sweep periods, lost its request and ends `failed` (B8 (a)). A try that fails keeps its file
// `pending` on the record with its reason, which `limen status` shows, and the next minute's sweep tries again, so no
// filing ends `not filed` (B6 (i): the sweep's step, not `limen file-review`, is the retry D-251 (9) names, since a
// question's runs have no job record on the agents' account). A results folder of the project that no record names,
// a request a job wrote past the submit, gets one line and is never filed. Each end, `done`, `refused` or `failed`,
// leaves the coordinator the project's wake `research` keyed by the question's folder once, after the record is written
// (src/project/project-wake.ts, R-215 Change 1); a question that ended with none, as a run cut between the two leaves
// it, gets it from the next run, and one that is there, delivered or not, stays as it is.
import { realpathSync } from "node:fs";
import { join } from "node:path";
import { fileResearch, filingReason, TICKET_LANES } from "../job/filing.ts";
import { withLock } from "../lock.ts";
import { cleanedUp } from "../operation.ts";
import type { CommandText } from "../outcome.ts";
import { RESEARCH_FILES, type ResearchFile, researchPath } from "../project/coverage-rule.ts";
import { moduleOn } from "../project/modules.ts";
import { leaveProjectWake } from "../project/project-wake.ts";
import {
	inSpool,
	type QuestionFailure,
	type QuestionRecord,
	questionRecords,
	type RequestRefusal,
	readQuestion,
	readRefusal,
	writeQuestion,
} from "../research/requests.ts";
import {
	hasResultsFolder,
	hasSourcesIndex,
	JUDGE_RUN,
	RESEARCHER_RUNS,
	type RunEnd,
	readCollected,
	resultFolders,
} from "../research/runs.ts";
import { coordinatorId } from "./coordinator-session.ts";
import type { JobFailure } from "./reap.ts";

/** The command whose next run tries a failed filing again, the `next` of its failure. */
const AGAIN = "limen seat sweep";
/**
 * How long a question's record may stand with none of its request, its refusal and its results folder before it counts
 * as lost: two periods of the sweep's timer, which runs every minute (src/platform/systemd-units.ts), and the scan's
 * timer runs as often; a constant, as no setting chooses it (B8 (a)).
 */
const LOST_MS = 2 * 60_000;
/** The first digits of a commit that the step's lines show. */
const SHORT = 12;
/** A question's runs in their order, each the run of one of its files: its two researchers', then its judge's. */
const QUESTION_RUNS: readonly number[] = [...RESEARCHER_RUNS, JUDGE_RUN];

/**
 * The open question the step settles: the project's real root and id, the question's folder, and its module's
 * switch.
 */
type Question = { readonly root: string; readonly project: string; readonly folder: string; readonly on: boolean };
/** How a question ends: refused with the scan's refusal, or failed with its failure. */
type Ending =
	| { readonly state: "refused"; readonly refusal: RequestRefusal }
	| { readonly state: "failed"; readonly failure: QuestionFailure };

/**
 * The research step of the project at `root`: one line for each results folder of the project that no record names,
 * the wake of each question that ended with none (R-215), then each `queued` question settled under the lock of the
 * ticket lanes (`settleQuestion`), each on its own, so one that fails stops no other (z. 10); each failure is returned
 * with the question's record as where it failed, for the sweep to name. A project with no open question reads no module
 * switch.
 */
export async function researchStep(root: string, out: CommandText): Promise<readonly JobFailure[]> {
	const real = realpathSync(root);
	const project = coordinatorId(real);
	const records = questionRecords(real);
	const recorded = new Set(records.map(({ folder }) => folder));
	for (const folder of await resultFolders(project)) {
		if (!recorded.has(folder)) {
			out.line(
				`the research state holds results of ${folder}, which no question of this project records; nothing is filed for it`,
			);
		}
	}
	const failed: JobFailure[] = [];
	const failedAt = (folder: string, error: unknown) =>
		failed.push({ jobDir: join(real, ".limen", "research", `${folder}.json`), error });
	for (const { folder } of records.filter((record) => record.state !== "queued")) {
		try {
			// A run cut after a question's end left no wake; one that is there, delivered or not, stays as it is.
			await leaveProjectWake(real, "research", folder);
		} catch (error) {
			failedAt(folder, error);
		}
	}
	const open = records.filter((record) => record.state === "queued");
	if (open.length === 0) {
		return failed;
	}
	const on = moduleOn(real, "research");
	for (const { folder } of open) {
		const question: Question = { root: real, project, folder, on };
		try {
			await withLock({ file: join(real, ".limen", TICKET_LANES) }, () => settleQuestion(question, out));
		} catch (error) {
			failedAt(folder, error);
		}
	}
	return failed;
}

/**
 * Settles the question `question`, its record read again under the lock: nothing for one that is no longer `queued`;
 * else, in this order, its end by the module's switch or the scan's refusal, then each run in its order, whose file is
 * filed once it is collected `done`, a researcher's with its index, and which ends the question when it failed; with
 * no collected run 1, the check of a lost request (`lostRequest`). A judgment filed now ends it `done`, which leaves its
 * project's wake `research` (R-215), as each other end does (`ended`).
 */
async function settleQuestion(question: Question, out: CommandText): Promise<void> {
	const { project, folder } = question;
	let record = readQuestion(question.root, folder);
	if (record?.state !== "queued") {
		return;
	}
	if (!question.on) {
		await ended(question, record, failedWith("module-off", "the research module is off"), out);
		return;
	}
	const refusal = await readRefusal(project, folder);
	if (refusal !== undefined) {
		const how: Ending =
			"why" in refusal ? failedWith("internal", `its refusal is none: ${refusal.why}`) : { state: "refused", refusal };
		await ended(question, record, how, out);
		return;
	}
	for (const n of QUESTION_RUNS) {
		const run = { project, folder, n };
		const end = await readCollected(run);
		if (end === undefined) {
			if (n === 1) {
				await lostRequest(question, record, out);
			}
			return;
		}
		if ("why" in end || end.state === "failed") {
			await ended(question, record, runFailure(n, end), out);
			return;
		}
		if (n !== JUDGE_RUN && !(await hasSourcesIndex(run))) {
			return;
		}
		const file = RESEARCH_FILES[n - 1];
		if (file !== undefined && !isFiled(record, file)) {
			record = await fileOne(question, record, file, out);
		}
	}
	if (record.state === "done") {
		await leaveProjectWake(question.root, "research", folder);
	}
}

/** Whether `record` holds `file` filed. */
function isFiled(record: QuestionRecord, file: ResearchFile): boolean {
	return (record.filed ?? []).some(({ path }) => path === researchPath(record.folder, file));
}

/**
 * Files `file` of the question on `main` (`fileResearch`) and writes it on the record, with no pending filing, and for
 * the judgment the state `done` and its count, which frees the slot; the record as written. A try that fails writes the
 * file `pending` on the record with its reason first and fails as the step's (`cleanedUp`), so the next sweep tries
 * again.
 */
async function fileOne(
	question: Question,
	record: QuestionRecord,
	file: ResearchFile,
	out: CommandText,
): Promise<QuestionRecord> {
	const { root, folder } = question;
	try {
		const placed = await fileResearch(root, record, file, AGAIN);
		const { pending: _pending, ...rest } = record;
		const filed = [...(record.filed ?? []), { path: placed.path, commit: placed.commit }];
		const written: QuestionRecord =
			placed.judgment === undefined ? { ...rest, filed } : { ...rest, filed, state: "done", judgment: placed.judgment };
		await writeQuestion(root, written);
		const short = placed.commit.slice(0, SHORT);
		const where = placed.kind === "found" ? `, which ${short} committed already` : ` in ${short}`;
		out.line(`filed ${placed.path} of the research question ${folder}${where}`);
		if (written.state === "done") {
			out.line(`the research question ${folder} is done`);
		}
		return written;
	} catch (error) {
		throw await cleanedUp(error, () =>
			writeQuestion(root, { ...record, pending: { file, reason: filingReason(error) } }),
		);
	}
}

/**
 * Ends the question of `record` with no collected run 1 `failed`, its request lost (B8 (a)), once two sweep periods
 * passed since its submit and the research state holds, read in the order the scan writes them backwards, none of its
 * request in the spool, its refusal and its results folder; a refusal found now is the next run's to end it by.
 */
async function lostRequest(question: Question, record: QuestionRecord, out: CommandText): Promise<void> {
	const { project, folder } = question;
	if (Date.now() - Date.parse(record.submitted) < LOST_MS || inSpool(project, folder)) {
		return;
	}
	if ((await readRefusal(project, folder)) !== undefined || (await hasResultsFolder({ project, folder }))) {
		return;
	}
	await ended(question, record, failedWith("request-lost", "its request was lost"), out);
}

/** The ending of a question whose collected run `n`, `end`, failed or does not read: its kind, and its detail. */
function runFailure(n: number, end: RunEnd | { readonly why: string }): Ending {
	if ("why" in end) {
		return failedWith("internal", `run ${n}: its collected end is none: ${end.why}`);
	}
	return failedWith(end.failure?.kind ?? "internal", `run ${n}: ${end.failure?.detail ?? "it failed with no detail"}`);
}

/** The ending `failed` with the failure of `kind` and `detail`. */
function failedWith(kind: QuestionFailure["kind"], detail: string): Ending {
	return { state: "failed", failure: { kind, detail } };
}

/**
 * Writes the question of `record` ended as `how`, which frees its slot, with no pending filing, since nothing is filed
 * for it afterwards, says so in one line, and leaves its project's wake `research` (R-215).
 */
async function ended(question: Question, record: QuestionRecord, how: Ending, out: CommandText): Promise<void> {
	const { pending: _pending, ...rest } = record;
	await writeQuestion(question.root, { ...rest, ...how });
	const said =
		how.state === "refused" ? `is refused: ${how.refusal.code}` : `failed: ${how.failure.kind}, ${how.failure.detail}`;
	out.line(`the research question ${question.folder} ${said}`);
	await leaveProjectWake(question.root, "research", question.folder);
}
