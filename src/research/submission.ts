// The operation of `limen research submit` (T-26 (2), T-38; R-200 Change 4): the registered coordinator queues a
// question for the research account. Its checks come before any write, in this order: the project's registered
// coordinator (NOT_COORDINATOR, gate 2 §2, T-41), after the shared step of src/main.ts has refused MODULE_OFF while the
// research module is off (G1.11); the scanner (src/research/scanner.ts); a free job slot of the project, which the
// question then holds (MAX_JOBS, D-251 (10)); and the spool folder (RESEARCH_NO_SPOOL, exit code 4, R-200 Decision 5).
// Under the jobs lock, where a job's start reads the slots again, it reads the slots and the folder's name again and
// writes the question's record and its request (src/research/requests.ts). The research account's scan and runner
// then run the question (seat/research-account.ts), and the seat sweep files its reports and judgment on main and ends
// it, which frees its slot (src/runtime/research-step.ts, R-202). Its rerun is null, so no final line carries the
// question's text (R-200 Decision 10 (3)).
import { statSync } from "node:fs";
import { holdJobSlots } from "../job/job-slots.ts";
import { jobsLock } from "../job/reference.ts";
import { limitValue } from "../limit-registry.ts";
import { runOperation } from "../operation.ts";
import { environmentError, isRefusal } from "../outcome.ts";
import { limenRoot } from "../project/git.ts";
import { registeredCoordinator } from "../runtime/coordinator-registration.ts";
import { coordinatorId } from "../runtime/coordinator-session.ts";
import { localDay } from "../spec/lanes.ts";
import { fitted, width } from "../word-cut.ts";
import { questionFolder, queueQuestion, spoolFolder } from "./requests.ts";
import { scanQuestion } from "./scanner.ts";

/** The widest line of the text a submit prints (T-10). */
const LINE_WIDTH = limitValue("line-width");

/** What a validated submit queues: the project's root, the question's folder name, its text and the session. */
type SubmitPlan = {
	readonly root: string;
	readonly folder: string;
	readonly question: string;
	readonly session: string | null;
};

/**
 * Queues `question` from the project at `cwd` and returns the text of its success: `queued <folder>: ` and the
 * question's first line that holds a word, cut at a word within the registry's line width.
 */
export async function submitQuestion(question: string, cwd: string): Promise<string> {
	const { folder } = await runOperation<SubmitPlan, SubmitPlan>({
		again: null,
		validate: async (view) => {
			const root = limenRoot(cwd);
			const coordinator = await registeredCoordinator(root);
			if (isRefusal(coordinator)) {
				return coordinator;
			}
			const refusal = scanQuestion(question);
			if (refusal !== undefined) {
				return refusal;
			}
			await holdJobSlots(view, root, 1, "this question");
			const spool = spoolFolder();
			if (statSync(spool, { throwIfNoEntry: false })?.isDirectory() !== true) {
				throw environmentError(
					"RESEARCH_NO_SPOOL",
					`the spool folder ${spool}, where a question waits for the research account, is no folder on this seat, so the seat has no research install; nothing was queued`,
				);
			}
			const day = localDay();
			const folder = await view.hold(`the research questions of ${root}`, () => questionFolder(root, question, day));
			return { root, folder, question, session: coordinator.sessions?.at(-1) ?? null };
		},
		lock: ({ root }) => jobsLock(root),
		apply: async (plan) => {
			await queueQuestion({ ...plan, project: coordinatorId(plan.root) });
			return plan;
		},
	});
	const head = `queued ${folder}: `;
	const first = question.split("\n").find((line) => line.trim() !== "") ?? "";
	return `${head}${fitted(first.trim(), LINE_WIDTH - width(head))}`;
}
