// The strict check of the tickets a branch changes (T-26 (2)): `limen land` runs it before it merges, a keeper reads it
// into its task, and `limen ticket check` runs it on demand. With the picture module on it also checks each changed
// ticket's `touches:` against the map, through the one seam of src/spec/map-check.ts (A-048); with it off the map is
// never read. Each changed planned or active ticket's `## Acceptance` must hold typed criteria (A-031 (1), R-063). The
// check of one ticket's own text, `checkTicketText`, is the one that `limen ticket commit` and a spawn run too (R-065
// Decision 7 (b)). T-22's rules of a ticket's body (src/spec/ticket-rules.ts, R-155) run in it only on a planned or
// active ticket that a branch adds, changes or moves, whose text `limen ticket commit` commits, or that `limen ticket
// start` takes from `active/` after a hand move; never at a spawn, at the start of a ticket in `planned/` or in the
// reader of every ticket, so a ticket written before them holds back no work until it changes (R-155 Decisions 1, 5
// and 6).
import { execFileSync } from "node:child_process";
import { existsSync } from "node:fs";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { transport } from "../config.ts";
import { type CommandText, LimenError } from "../outcome.ts";
import { limenCommand } from "../parser.ts";
import { currentBranch, fileAtCommit, gitText, limenRoot, repoRoot } from "../project/git.ts";
import { acceptanceMessage, ticketAcceptance } from "./acceptance.ts";
import { pictureMapCheck } from "./map-check.ts";
import { takenElsewhere } from "./series.ts";
import { TICKET_FOLDER_NAME, TICKET_FORM } from "./ticket-number.ts";
import { type DocsReader, ruleMessage, ticketRules } from "./ticket-rules.ts";
import { type Diagnostic, laneFolders, readTickets, ticketFileLane, ticketTextDiagnostics } from "./tickets.ts";

/**
 * What the check of one ticket's text found, each a print-ready line `<level> <path>:<line>: <message>`: the errors and
 * warnings of its front matter as the reader reports them, then the errors of T-22's rules, `<rule ID>: "<fragment>";
 * <problem>; fix: <fix>`; and the errors of its `## Acceptance`. Only a planned or active ticket must keep the rules and
 * hold typed criteria, since a done or dropped one is history that no spawn reads again (R-063 Decision 3, R-155
 * Decision 5 (2)).
 */
export type TicketFindings = {
	readonly errors: readonly string[];
	readonly warnings: readonly string[];
	readonly acceptance: readonly string[];
};

/**
 * The one check of a ticket's own text `text`, whose file is `path` from the project's root (T-22, R-065 Decision 7
 * (b)): `limen ticket commit` runs it on the text it commits, `limen ticket start` on a planned ticket moved to
 * `active/` by hand, whose files its commit takes as the checkout holds them (`activeStart` in
 * src/spec/ticket-moves.ts), `landTicketCheck` on each ticket a branch changes, and a spawn on the published text its
 * criteria come from. The start of a ticket in `planned/` does not run it: its commit moves the folder as HEAD holds it
 * and adds the `started` date alone (R-155 Decision 6). A spawn changes no ticket, so it passes `change` `unchanged`,
 * and T-22's rules do not run on its ticket (R-155 Decisions 1 and 5 (1)). `docs` reads a file of `docs/` at the commit
 * the ticket is checked for, HEAD for a ticket commit and a start, the branch's tip for land, by which the rules check a
 * `milestone:` (R-066 Decision (7) (g)); with none, no file exists. A check that needs other tickets or the map, a
 * duplicate number or a place of `touches:`, stays the land check's.
 */
export function checkTicketText(
	path: string,
	text: string,
	change: "changed" | "unchanged" = "changed",
	docs: DocsReader = () => undefined,
): TicketFindings {
	const diagnostics = ticketTextDiagnostics(path, text);
	const lane = ticketFileLane(path);
	const open = lane === "planned" || lane === "active";
	const read = open ? ticketAcceptance(text) : undefined;
	const code = open && change === "changed" ? TICKET_FOLDER_NAME.exec(path.split("/").at(-2) ?? "")?.[1] : undefined;
	const rules = code === undefined ? [] : ticketRules(text, code, docs);
	return {
		errors: [
			...diagnostics.filter((d) => d.level === "error").map(diagnosticLine),
			...rules.map((problem) => `error ${path}:${problem.line}: ${ruleMessage(problem)}`),
		],
		warnings: diagnostics.filter((d) => d.level === "warn").map(diagnosticLine),
		acceptance:
			read === undefined || read.valid
				? []
				: read.problems.map((problem) => `error ${path}:${problem.line}: ${acceptanceMessage(problem)}`),
	};
}

/** The print-ready line of the diagnostic `d`: its level, its file and line, and its message with its fix. */
function diagnosticLine(d: Diagnostic): string {
	return `${d.level} ${d.source}:${d.line ?? 1}: ${d.message}`;
}

/** A ticket's file at any depth below spec/features/, with its number: the paths a branch's changes are read by. */
export const TICKET_PATH = new RegExp(`^spec/features/(?:[^/]+/)*(${TICKET_FORM})-[^/]+/ticket\\.md$`);

/**
 * `limen ticket check`: the land gate on demand, so a hand merge or a keeper can check a branch before it reaches the
 * plant branch. A failing ticket is a refusal (D-028): its lines go to stderr, then the refusal that `main` ends with.
 */
export async function checkBranchTickets(named: string | undefined, cwd: string, out: CommandText): Promise<void> {
	if (named?.startsWith("-")) {
		throw new Error(`a branch name does not start with -: ${named}`);
	}
	const repository = repoRoot(cwd);
	const plant = transport("LIMEN_CONTEXT_ROOT") ?? limenRoot(cwd);
	const target = currentBranch(plant);
	const branch = named ?? currentBranch(repository);
	if (branch === target) {
		throw new Error(
			`ticket check compares a branch with ${target}; name the branch to check: limen ticket check BRANCH`,
		);
	}
	const job =
		branch.startsWith("limen/") && existsSync(join(plant, ".limen", "jobs", branch.slice("limen/".length)))
			? branch.slice("limen/".length)
			: "<id>";
	const gate = await landTicketCheck(repository, plant, branch, target, job);
	for (const line of gate.lines) {
		(gate.ok ? out.line : out.diagnostic)(line);
	}
	if (!gate.ok) {
		// D-045 (5.1): the fix is prose, so it is the line after the refusal's own; `next` checks the same branch again.
		throw new LimenError({
			class: "refused",
			code: "TICKET_CHECK_FAILED",
			message: `ticket check: changed tickets on ${branch} fail against ${target}\nfix the tickets listed above`,
			next: limenCommand("ticket check", { positionals: [branch] }),
		});
	}
	out.line(
		`ticket check: ${gate.tickets.length} changed ticket${gate.tickets.length === 1 ? "" : "s"} on ${branch} pass against ${target}`,
	);
}

/**
 * The strict ticket check for tickets that `branch` adds, changes or moves against `target`, read at the branch tip.
 * `lines` is print-ready: the no-map note, warnings, errors, the errors of each open ticket's `## Acceptance`, then
 * the keeper command when another error refuses: a keeper never rewrites an Acceptance (templates/keeper.md).
 */
export async function landTicketCheck(
	repository: string,
	root: string,
	branch: string,
	target = "HEAD",
	job = "<id>",
): Promise<{ readonly ok: boolean; readonly tickets: readonly string[]; readonly lines: readonly string[] }> {
	const changed = changedTickets(repository, branch, target);
	const tickets = [...changed.keys()];
	if (tickets.length === 0) {
		return { ok: true, tickets, lines: [] };
	}
	const map = await pictureMapCheck(root);
	const fromMap = map ? await map.mapPlaces(repository, root, branch, tickets) : undefined;
	const lines = [...(fromMap?.lines ?? [])];
	const tip = await mkdtemp(join(tmpdir(), "limen-land-"));
	try {
		extractTicketsAtTip(repository, branch, tip);
		const own = await changedFindings(tip, changed, (path) => fileAtCommit(repository, branch, path));
		const read = await readTickets(tip);
		const places = fromMap?.places;
		const touched = (map && places ? map.checkTickets(read.tickets, places) : []).filter(
			(d) => d.source !== null && changed.has(d.source),
		);
		// A second folder with a used number is a fault of the tree, not of one ticket's text, so the reader names it.
		const duplicated = read.diagnostics.filter(
			(d) => d.code === "ticket.duplicate-id" && d.source !== null && changed.has(d.source),
		);
		const failing = touched.filter((d) => d.level === "error");
		const errors = [...own.flatMap(({ findings }) => findings.errors), ...failing.map(diagnosticLine)];
		let bad = own.find(({ findings }) => findings.errors.length > 0)?.path ?? failing[0]?.source ?? undefined;
		for (const duplicate of duplicateTicketErrors(repository, root, branch, changed)) {
			errors.push(duplicate.error);
			bad ??= duplicate.path;
		}
		lines.push(
			...own.flatMap(({ findings }) => findings.warnings),
			...[...duplicated, ...touched].filter((d) => d.level === "warn").map(diagnosticLine),
		);
		const untyped = own.flatMap(({ findings }) => findings.acceptance);
		lines.push(...errors, ...untyped);
		if (errors.length === 0) {
			return { ok: untyped.length === 0, tickets, lines };
		}
		bad ??= tickets[0];
		// The keeper runs on the keeper's route of the routes file, so its command names no route (R-152).
		lines.push(`fix: limen keeper ${bad} --job ${job}`);
		return { ok: false, tickets, lines };
	} finally {
		await rm(tip, { recursive: true, force: true });
	}
}
/**
 * The check of each ticket of `changed` that the lanes hold at the branch's tip in `tip` (`checkTicketText`), its
 * `milestone:` against the files `docs` reads at that tip, in the order the reader reads the lanes; a changed file
 * elsewhere below `spec/features/` is no ticket the reader reads.
 */
async function changedFindings(
	tip: string,
	changed: ReadonlyMap<string, string>,
	docs: DocsReader,
): Promise<{ readonly path: string; readonly findings: TicketFindings }[]> {
	const found: { path: string; findings: TicketFindings }[] = [];
	for (const folder of laneFolders(tip)) {
		const path = `${folder.path}/ticket.md`;
		if (changed.has(path) && existsSync(join(tip, path))) {
			const text = await readFile(join(tip, path), "utf8");
			found.push({ path, findings: checkTicketText(path, text, "changed", docs) });
		}
	}
	return found;
}
/** Ticket paths the branch adds, changes or moves against the target, with the first letter of their Git status. */
function changedTickets(repository: string, branch: string, target: string): Map<string, string> {
	const changed = new Map<string, string>();
	for (const row of gitText(repository, ["diff", "--name-status", "-M", `${target}...${branch}`]).split("\n")) {
		const [status = "", ...paths] = row.split("\t");
		const path = paths.at(-1) ?? "";
		if (/^[AMR]/.test(status) && TICKET_PATH.test(path)) {
			changed.set(path, status[0] ?? "");
		}
	}
	return changed;
}
/** Writes the branch's tickets into `tip`. */
function extractTicketsAtTip(repository: string, branch: string, tip: string): void {
	const archive = execFileSync("git", ["archive", branch, "--", ":(glob)spec/features/**/ticket.md"], {
		cwd: repository,
		maxBuffer: 256 * 1024 * 1024,
	});
	execFileSync("tar", ["-x", "-C", tip], { input: archive });
}
/** An added ticket whose F number another ticket at the branch or the plant's archive already uses. */
function duplicateTicketErrors(
	repository: string,
	root: string,
	branch: string,
	changed: ReadonlyMap<string, string>,
): { readonly path: string; readonly error: string }[] {
	const duplicates: { readonly path: string; readonly error: string }[] = [];
	const all = gitText(repository, ["ls-tree", "-r", "--name-only", branch, "--", "spec/features"]).split("\n");
	const elsewhere = takenElsewhere(root);
	for (const [path, status] of changed) {
		if (status !== "A") {
			continue;
		}
		const code = TICKET_PATH.exec(path)?.[1] ?? "";
		const other =
			all.find((candidate) => candidate !== path && TICKET_PATH.exec(candidate)?.[1] === code) ?? elsewhere.get(code);
		if (!other) {
			continue;
		}
		duplicates.push({
			path,
			error: `error ${path}:1: ${code} is also used by ${other}; fix: move this ticket to a free F number (limen ticket new picks one)`,
		});
	}
	return duplicates;
}
