// The job limit of a project (A-014): at most `maxJobs` of its jobs run at once, of any role, since the jobs of one
// project share the seat's subscription window, and jobs started beside each other hit its limit together. A research
// question holds one slot of its project from its submit on, as a job does (D-251 (10)): its record on the agents' side
// while it is `queued` (src/research/requests.ts), as the question waits in the spool, then in the research account's
// queue while its researchers and its judge run there (seat/research-account.ts), until the seat sweep's research step
// ends it `done` at its judgment's filing, `refused` or `failed` (src/runtime/research-step.ts, R-202). Every path that
// starts a job asks the one check here
// in its validate (T-25 (1)): spawn, which the GitHub jobs and a team's member launches go through, continue, which the
// seat sweep's resume goes through, group start for all its team jobs at once, and research submit. The check is a fact
// the runner reads again under the jobs lock, where the job or the question is created, so two starts that both found
// the last slot free never both start (T-38 (2)).
import type { StateView } from "../operation.ts";
import { refused } from "../outcome.ts";
import { limitsFile, maxJobs } from "../project/limits.ts";
import { queuedQuestions } from "../research/requests.ts";
import { isTerminal } from "./job.ts";

/** What holds a slot: a job, named by its id, role and label, or a research question, by its folder. */
type Holder = { readonly kind: "job" | "question"; readonly shown: string };

/**
 * Holds the job limit of the project at `root` for `what`, a start of `starting` jobs: what holds a slot, each job of
 * the project whose state is starting or running and each of its research questions that is queued, and the starting
 * ones together must be at most `maxJobs` of the published copy's limits file (`maxJobs`, which fails with
 * LIMITS_FIELD while the copy sets none). Otherwise it refuses with MAX_JOBS, naming maxJobs, the file and each holder
 * of a slot, with `limen status` as `next`. The fact it holds is only that a slot is free, so a job that ends before
 * the re-check changes nothing, while one that starts ends the command in STATE_CHANGED before its first write. A start
 * of no job holds nothing.
 */
export async function holdJobSlots(view: StateView, root: string, starting = 1, what = "this start"): Promise<void> {
	if (starting === 0) {
		return;
	}
	await view.hold(`the job slots of ${root}`, async () => {
		const max = maxJobs(root);
		const holders = await slotHolders(view, root);
		if (holders.length + starting > max) {
			throw refused("MAX_JOBS", slotsMessage({ max, file: limitsFile(root), holders, starting, what }), "limen status");
		}
		return "free";
	});
}

/** What holds a slot of the project at `root`: its jobs in the order of their folders, then its queued questions. */
async function slotHolders(view: StateView, root: string): Promise<Holder[]> {
	const jobsRoot = `${root}/.limen/jobs`;
	const holders: Holder[] = [];
	for (const id of await view.jobs(jobsRoot)) {
		const record = await view.record(`${jobsRoot}/${id}`);
		if (record !== undefined && !isTerminal(record.state)) {
			holders.push({ kind: "job", shown: `${id} (${record.role ?? "worker"}: ${record.label ?? id})` });
		}
	}
	for (const { folder } of queuedQuestions(root)) {
		holders.push({ kind: "question", shown: `${folder} (research question)` });
	}
	return holders;
}

/**
 * MAX_JOBS's message, one line, as the seat sweep's line of a resume it holds back repeats it: maxJobs and its file,
 * how many jobs and research questions hold a slot and each of them, how many jobs `what` would make run, and what lets
 * a start through: the end of a job or a research question that holds one, which the seat sweep's research step writes
 * for a question (R-202), or the owner's raise of maxJobs.
 */
function slotsMessage(refusal: {
	readonly max: number;
	readonly file: string;
	readonly holders: readonly Holder[];
	readonly starting: number;
	readonly what: string;
}): string {
	const { max, file, holders, starting, what } = refusal;
	const named = holders.map(({ shown }) => shown).join(", ");
	const jobs = holders.filter(({ kind }) => kind === "job").length;
	const questions = holders.length - jobs;
	const counted = [
		...(jobs === 0 ? [] : [`${jobs} ${jobs === 1 ? "job" : "jobs"}`]),
		...(questions === 0 ? [] : [`${questions} research ${questions === 1 ? "question" : "questions"}`]),
	].join(" and ");
	const held =
		holders.length === 0
			? "no job holds a slot"
			: `${counted} ${holders.length === 1 ? "holds a slot" : "hold a slot each"}: ${named}`;
	const ends = [...(jobs === 0 ? [] : ["a job"]), ...(questions === 0 ? [] : ["a research question"])].join(" or ");
	const until = ends === "" ? "the owner raises maxJobs" : `${ends} ends or the owner raises maxJobs`;
	return `maxJobs is ${max} in ${file}, and ${held}; ${what} would make ${holders.length + starting} jobs run at once, so it refuses until ${until} through the owner channel's land-owner`;
}
