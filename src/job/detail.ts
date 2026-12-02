// `limen show`: one job's record in detail. In a terminal it is a view for people; through a pipe, the compact text
// that tools read. The terminal alone chooses the view (R-015), and `NO_COLOR` removes the color. It is a read (T-04):
// a dead job shows as dead, and the seat sweep finalizes it. With `--result` it prints the result the job wrote
// (src/job/result.ts), the same in every terminal, since the coordinator reads it as a tool's result (A-008).
import { limenRoot } from "../project/git.ts";
import { renderJobDirectory } from "./listing.ts";
import { type JobReference, resolveJob } from "./reference.ts";
import { resultView } from "./result.ts";
import { colorWanted, humanDetail, paintWhen } from "./view.ts";

/** The detail of the job `query` names, as text for this terminal. */
export async function jobDetail(cwd: string, query: JobReference): Promise<string> {
	const human = process.stdout.isTTY === true;
	const paint = paintWhen(colorWanted(human, process.env.NO_COLOR, process.env.TERM));
	const root = limenRoot(cwd);
	const jobsRoot = `${root}/.limen/jobs`;
	const { id } = await resolveJob(cwd, query, "read");
	const loaded = await renderJobDirectory(root, jobsRoot, id, "detail");
	return human ? humanDetail(loaded.record, paint) : loaded.compact;
}

/** The result that the job `query` names wrote, as `resultView` prints it. */
export async function jobResult(cwd: string, query: JobReference): Promise<string> {
	const { id, jobDir } = await resolveJob(cwd, query, "read");
	return resultView(id, jobDir);
}
