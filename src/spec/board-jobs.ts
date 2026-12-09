// `limen board`, a read (T-04, R-066 Change 6): the board generated from the ticket folders at HEAD (src/spec/board.ts)
// with each active ticket's running or last job under its Now line, and a line naming `limen spec fix` when the file
// differs; `limen spec fix` writes it. Its Now section is the one section reader's (src/spec/sections.ts). A job
// belongs to the ticket its record names, never to a number of its label, its task or its commits (T-24, R-189), and
// every line goes through the one wrap of a view at the registry's line width (T-10, D-244 (10)).
import { join } from "node:path";
import { shownState } from "../job/listing.ts";
import { jobFolders, readRecord } from "../job/record.ts";
import { ticketNumberOf } from "../job/rounds.ts";
import { formatAge } from "../job/view.ts";
import { limenRoot, unlandedBranches, workspaceRepository } from "../project/git.ts";
import { wrappedView } from "../word-cut.ts";
import { BOARD, checkoutBoard, generateBoard } from "./board.ts";
import { sectionNamed } from "./sections.ts";
import { TICKET_FORM } from "./ticket-number.ts";

/** A Now line's ticket: `- <title> (FNNN)`, as the generator writes it (src/spec/board.ts). */
const NOW_TICKET = new RegExp(`^- .* \\((${TICKET_FORM})\\)$`);

interface BoardJob {
	readonly id: string;
	readonly label: string;
	readonly state: string;
	/** The number of the ticket the job's record names (R-063); none for a record that names none. */
	readonly ticket: string | undefined;
	readonly branch: string;
	readonly repository: string;
	readonly startedAt: number;
	readonly finishedAt: number;
}

/**
 * The board of the project at `cwd` generated from its ticket folders at HEAD, with each active ticket's jobs, and a
 * last line naming `limen spec fix` when the checkout's board differs from it, an older board written by hand too;
 * each line within the registry's line width (`wrappedView`).
 */
export async function projectBoard(cwd: string): Promise<string> {
	const root = limenRoot(cwd);
	const board = await generateBoard(root);
	const stale = (await checkoutBoard(root)) !== board;
	return wrappedView(
		[
			withJobs(board, await readJobs(root)).trimEnd(),
			...(stale ? [`\n${BOARD} differs from the board of the ticket folders; limen spec fix writes it.`] : []),
		].join("\n"),
	);
}

/**
 * Puts each active ticket's jobs under its Now line, and lists running jobs whose record names no active ticket, or
 * none, below Now.
 */
function withJobs(board: string, jobs: readonly BoardJob[]): string {
	const now = Date.now();
	const lines = board.split("\n");
	// The generator writes a Now section into every board.
	const { start, end } = sectionNamed(lines, "Now") ?? { start: lines.length, end: lines.length };
	const codes = lines.slice(start, end).flatMap((line) => NOW_TICKET.exec(line)?.[1] ?? []);
	const shown = new Map(codes.map((code) => [code, ticketJobs(jobs.filter((job) => job.ticket === code))]));
	const landed = landedJobs([...shown.values()].flatMap((show) => (show.last?.state === "done" ? [show.last] : [])));
	const section = lines.slice(start, end).flatMap((line) => {
		const code = NOW_TICKET.exec(line)?.[1] ?? "";
		const show = shown.get(code);
		if (show?.running.length) {
			return [
				line,
				...show.running.map(
					(job) => `  - running: ${job.label} (\`${job.id}\`, started ${formatAge(now - job.startedAt)})`,
				),
			];
		}
		const last = show?.last;
		if (!last) {
			return [line];
		}
		const ended = `${last.label} (\`${last.id}\`, ${formatAge(now - last.finishedAt)})`;
		if (last.state !== "done") {
			return [line, `  - last job ${last.state}: ${ended}`];
		}
		if (landed.has(last.id)) {
			return [
				line,
				`  - last job landed: ${ended}; nothing runs. If the ticket is finished: limen ticket done ${code}`,
			];
		}
		return [line, `  - last job done, not landed: ${ended}; limen land ${last.id}`];
	});
	const loose = jobs.filter((job) => job.state === "running" && !shown.has(job.ticket ?? ""));
	const trailing = section.at(-1) === "" ? [""] : [];
	const body = trailing.length ? section.slice(0, -1) : section;
	const extra = loose.map((job) => `- ${job.label} (\`${job.id}\`, started ${formatAge(now - job.startedAt)})`);
	if (extra.length) {
		extra.unshift("", "Running without an active ticket:");
	}
	return [...lines.slice(0, start), ...body, ...extra, ...trailing, ...lines.slice(end)].join("\n");
}

/** A ticket's running jobs; with none, the job that finished last. */
function ticketJobs(jobs: readonly BoardJob[]): { readonly running: readonly BoardJob[]; readonly last?: BoardJob } {
	const running = jobs.filter((job) => job.state === "running");
	const last = running.length ? undefined : jobs.toSorted((a, b) => b.finishedAt - a.finishedAt)[0];
	return last ? { running, last } : { running };
}

/** IDs of done jobs whose branch is in HEAD by ancestry or patch, or is gone. */
function landedJobs(done: readonly BoardJob[]): ReadonlySet<string> {
	const landed = new Set<string>();
	for (const repository of new Set(done.map((job) => job.repository))) {
		const own = done.filter((job) => job.repository === repository && job.branch);
		const unlanded = unlandedBranches(
			repository,
			own.map((job) => job.branch),
		);
		for (const job of own) {
			if (!unlanded.has(job.branch)) {
				landed.add(job.id);
			}
		}
	}
	return landed;
}

/** The jobs of the project at `root`, each with the number of the ticket its record names. */
async function readJobs(root: string): Promise<BoardJob[]> {
	const jobsRoot = join(root, ".limen", "jobs");
	const ids = await jobFolders(jobsRoot);
	return Promise.all(
		ids.map(async (id) => {
			const record = await readRecord(join(jobsRoot, id));
			const state = shownState(record);
			const branch = record?.branch ?? "";
			const repository = record?.repo ? workspaceRepository(root, record.repo) : root;
			const [started, finished] = [record?.startedAt ?? "", record?.finishedAt ?? ""];
			return {
				id,
				label: record?.label || id,
				state,
				ticket: record?.ticket === undefined ? undefined : ticketNumberOf(record.ticket),
				branch,
				repository,
				startedAt: Date.parse(started) || 0,
				finishedAt: Date.parse(finished) || 0,
			};
		}),
	);
}
