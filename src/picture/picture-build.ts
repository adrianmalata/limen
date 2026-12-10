import { existsSync } from "node:fs";
import { mkdir } from "node:fs/promises";
import { dirname, join } from "node:path";
import { atomicWrite } from "../atomic-write.ts";
import { questionTicket } from "../job/rounds.ts";
import { openQuestions, type QuestionEntry } from "../owner/questions.ts";
import { readBoard } from "../spec/board.ts";
import { readTickets } from "../spec/tickets.ts";
import { readDataset } from "./dataset.ts";
import { buildModel, type PictureModel, type PictureRequest, withOutcome } from "./picture-model.ts";
import { primaryCheckoutOf } from "./primary-checkout.ts";

/**
 * The model of the map at `dir`. With `root`, the checkout whose tickets and board join the map: every cited source is
 * checked against it and a missing path warns, and the open requests of the project that holds the map, those of the
 * primary checkout of the repository at `dir` (`primaryCheckoutOf`), pin their work items (R-080 Change 2). Without
 * `root`, as the land's and `limen ticket new`'s reads of the map, none of these. A question record that does not read
 * is the refusal `openQuestions` makes.
 */
export async function readPicture(dir: string, root?: string): Promise<PictureModel> {
	const dataset = await readDataset(dir);
	if (root === undefined) {
		return buildModel({ files: dataset.files, diagnostics: dataset.diagnostics });
	}
	const [tickets, board, questions] = await Promise.all([
		readTickets(root),
		readBoard(root),
		openQuestions(primaryCheckoutOf(dir)),
	]);
	return buildModel({
		files: dataset.files,
		diagnostics: [...dataset.diagnostics, ...tickets.diagnostics],
		tickets: tickets.tickets.map(withOutcome),
		board,
		requests: openRequests(questions),
		exists: (path) => existsSync(join(root, path)),
	});
}

/**
 * The questions of kind `request` among the open `entries` that are about a ticket (`questionTicket`), as the model
 * pins them; decisions and escalations stay in `limen status` (R-080 Decision 3).
 */
function openRequests(entries: readonly QuestionEntry[]): PictureRequest[] {
	return entries.flatMap((entry) => {
		const ticket = questionTicket(entry);
		const { kind, asked, question } = entry.question;
		return kind === "request" && ticket !== undefined ? [{ ticket, asked, question }] : [];
	});
}

/** Writes `model` to the file `json`, whole or not at all (src/atomic-write.ts), with its folder. */
export async function writePictureModel(json: string, model: PictureModel): Promise<void> {
	await mkdir(dirname(json), { recursive: true });
	await atomicWrite(json, `${JSON.stringify(model, null, 2)}\n`);
}
