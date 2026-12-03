// The job limit of a project (A-014): at most `maxJobs` of its jobs run at once, of any role, since the jobs of one
// project share the seat's subscription window, and jobs started beside each other hit its limit together. Every path
// that starts a job asks the one check here in its validate (T-25 (1)): spawn, which keeper, the GitHub jobs and a
// team's member launches go through, continue, which the seat sweep's resume goes through, and group start for all its
// team jobs at once. The check is a fact the runner reads again under the jobs lock, where the job is created, so two
// starts that both found the last slot free never both start (T-38 (2)).
import type { StateView } from "../operation.ts";
import { refused } from "../outcome.ts";
import { limitsFile, maxJobs } from "../project/limits.ts";
import { isTerminal } from "./job.ts";

/** A job that holds a slot: its id, role and label, which the refusal names. */
type Holder = { readonly id: string; readonly role: string; readonly label: string };

/**
 * Holds the job limit of the project at `root` for `what`, a start of `starting` jobs: the jobs that hold a slot, each
 * job of the project whose state is starting or running, and the starting ones together must be at most `maxJobs` of
 * the published copy's limits file (`maxJobs`, which fails with LIMITS_FIELD while the copy sets none). Otherwise it
 * refuses with MAX_JOBS, naming maxJobs, the file and each job that holds a slot, with `limen status` as `next`. The
 * fact it holds is only that a slot is free, so a job that ends before the re-check changes nothing, while one that
 * starts ends the command in STATE_CHANGED before its first write. A start of no job holds nothing.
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

/** The jobs of the project at `root` that hold a slot, in the order of their folders. */
async function slotHolders(view: StateView, root: string): Promise<Holder[]> {
	const jobsRoot = `${root}/.limen/jobs`;
	const holders: Holder[] = [];
	for (const id of await view.jobs(jobsRoot)) {
		const record = await view.record(`${jobsRoot}/${id}`);
		if (record !== undefined && !isTerminal(record.state)) {
			holders.push({ id, role: record.role ?? "worker", label: record.label ?? id });
		}
	}
	return holders;
}

/**
 * MAX_JOBS's message, one line, as the seat sweep's line of a resume it holds back repeats it: maxJobs and its file,
 * each job that holds a slot, how many jobs `what` would make run, and what lets a start through.
 */
function slotsMessage(refusal: {
	readonly max: number;
	readonly file: string;
	readonly holders: readonly Holder[];
	readonly starting: number;
	readonly what: string;
}): string {
	const { max, file, holders, starting, what } = refusal;
	const named = holders.map(({ id, role, label }) => `${id} (${role}: ${label})`).join(", ");
	const held =
		holders.length === 0
			? "no job holds a slot"
			: `${holders.length === 1 ? "1 job holds a slot" : `${holders.length} jobs hold a slot each`}: ${named}`;
	const until = holders.length === 0 ? "the owner raises maxJobs" : "a job ends or the owner raises maxJobs";
	return `maxJobs is ${max} in ${file}, and ${held}; ${what} would make ${holders.length + starting} jobs run at once, so it refuses until ${until} through the owner channel's land-owner`;
}
