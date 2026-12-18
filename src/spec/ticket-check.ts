// The strict check of the tickets a branch changes, which `limen land` runs before it merges and `limen ticket check`
// runs on demand, so that main takes no board, map source or ticket that code refuses (T-26 (2), A-072). T-22's rules
// of a ticket's body run only where a command commits or moves its content, so an older ticket holds back no work
// until it changes (R-155 Decisions 1, 5 and 6).
import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { transport } from "../config.ts";
import { type CommandText, LimenError, refused, usageError } from "../outcome.ts";
import { limenCommand } from "../parser.ts";
import {
	currentBranch,
	fileAtCommit,
	gitText,
	hasCommit,
	headCommit,
	isGitRepository,
	limenRoot,
	repoRoot,
} from "../project/git.ts";
import { acceptanceMessage, ticketAcceptance } from "./acceptance.ts";
import { BOARD, boardDiffers } from "./board.ts";
import { type FrontMatter, parseFrontMatter } from "./front-matter.ts";
import { mapSourceProblems, pictureMapCheck } from "./map-check.ts";
import { sectionNamed } from "./sections.ts";
import { nextFreeCode, takenElsewhere } from "./series.ts";
import { TICKET_FOLDER_NAME, TICKET_FORM } from "./ticket-number.ts";
import { type DocsReader, type RuleProblem, ruleMessage, ticketRules } from "./ticket-rules.ts";
import {
	type Diagnostic,
	ESTIMATE_BASIS,
	ESTIMATE_SECTION,
	laneFolders,
	readTickets,
	ticketFileLane,
	ticketFolderOf,
	ticketTextDiagnostics,
} from "./tickets.ts";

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
 * The text of a ticket's number that a commit holds already, and the name of that commit, `HEAD` or the branch a land
 * merges into, which an error of `keptEstimate` names.
 */
export type HeldTicket = { readonly text: string; readonly at: string };

/**
 * The one check of a ticket's own text `text`, whose file is `path` from the project's root (T-22, R-065 Decision 7
 * (b)): `limen ticket commit` runs it on the text it commits, `limen ticket start` on a planned ticket moved to
 * `active/` by hand, whose files its commit takes as the checkout holds them (`activeStart` in
 * src/spec/ticket-moves.ts), `landTicketCheck` on each ticket a branch changes, and a spawn on the published text its
 * criteria come from. The start of a ticket in `planned/` does not run it: its commit moves the folder as HEAD holds it
 * and adds the `started` date alone (R-155 Decision 6). A spawn changes no ticket, so it passes `change` `unchanged`,
 * and T-22's rules do not run on its ticket (R-155 Decisions 1 and 5 (1)). `docs` reads a file of `docs/` at the commit
 * the ticket is checked for, HEAD for a ticket commit and a start, the branch's tip for land, by which the rules check a
 * `milestone:` (R-066 Decision (7) (g)); with none, no file exists. `held` is the text of the ticket's number that the
 * commit the text goes onto holds, whose estimate it keeps in any lane (`keptEstimate`); with none, any estimate
 * stands that has its basis in the ticket's `## Estimate` (`estimateBasis`, where T-22's rules run, R-219). A check
 * that needs other tickets or the map, a duplicate number or a place of `touches:`, stays the land check's.
 */
export function checkTicketText(
	path: string,
	text: string,
	change: "changed" | "unchanged" = "changed",
	docs: DocsReader = () => undefined,
	held: HeldTicket | undefined = undefined,
): TicketFindings {
	const diagnostics = ticketTextDiagnostics(path, text);
	const lane = ticketFileLane(path);
	const open = lane === "planned" || lane === "active";
	const read = open ? ticketAcceptance(text) : undefined;
	const code = open && change === "changed" ? TICKET_FOLDER_NAME.exec(path.split("/").at(-2) ?? "")?.[1] : undefined;
	const fixed = held === undefined ? undefined : keptEstimate(text, held);
	const basis = code === undefined || held !== undefined ? undefined : estimateBasis(text);
	const rules = [
		...(code === undefined ? [] : ticketRules(text, code, docs)),
		...[fixed, basis].filter((problem) => problem !== undefined),
	];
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

/**
 * `ticket.estimate-fixed` (D-204 (1), R-145 Decision (3)): the one decision whether a ticket's new text `text` keeps
 * the estimate of the text of its number that a commit holds already, `held`. The value must stand as written there,
 * and so must its absence, since the estimate is set when the ticket is made and never changed after, so it can be
 * checked against what happened; a ticket no commit holds yet takes any, which its caller says by passing no `held`.
 * The error stands at the key's line, or at line 1 when the text has no estimate, and names the one `held` holds.
 */
export function keptEstimate(text: string, held: HeldTicket): RuleProblem | undefined {
	const front = parseFrontMatter(text);
	const now = estimateLine(front);
	const before = estimateLine(parseFrontMatter(held.text));
	if (now === before) {
		return undefined;
	}
	const holds = before === undefined ? "no estimate" : `"${before}"`;
	return {
		code: "ticket.estimate-fixed",
		line: front.keyLines.get("estimate") ?? 1,
		fragment: now ?? text.split("\n")[0] ?? "",
		problem: `the estimate stays as the ticket's first commit holds it, and ${held.at} holds ${holds}`,
		fix: before === undefined ? 'remove the "estimate" line' : `write "${before}" back`,
	};
}

/** An HTML comment of a Markdown text, or an unclosed one, which runs to the text's end. */
const HTML_COMMENT = /<!--[\s\S]*?(?:-->|$)/g;

/**
 * `ticket.estimate-basis` (D-263 (4), R-219 Decision 3): a ticket's text `text` that holds an estimate needs its basis,
 * a `## Estimate` section with a line outside an HTML comment, since `limen ticket new --estimate` writes the section
 * with a placeholder comment alone. Its caller runs it only where the estimate is first committed, an open ticket whose
 * text changed and that no commit holds yet (no `held`), the one commit that can hold the estimate (`keptEstimate`).
 * What the basis says is the coordinator's judgment (V-1), so only its presence is checked. The error stands at the
 * `estimate:` key's line.
 */
export function estimateBasis(text: string): RuleProblem | undefined {
	const front = parseFrontMatter(text);
	const estimate = estimateLine(front);
	if (estimate === undefined) {
		return undefined;
	}
	const body = front.body.split("\n");
	const section = sectionNamed(body, ESTIMATE_SECTION);
	const written = section === undefined ? "" : body.slice(section.start + 1, section.end).join("\n");
	if (/\S/.test(written.replace(HTML_COMMENT, ""))) {
		return undefined;
	}
	const missing =
		section === undefined
			? `the ticket has no ## ${ESTIMATE_SECTION}`
			: `## ${ESTIMATE_SECTION} holds no line outside an HTML comment`;
	return {
		code: "ticket.estimate-basis",
		line: front.keyLines.get("estimate") ?? 1,
		fragment: estimate,
		problem: `the estimate has no basis: ${missing}`,
		fix: `write the estimate's basis in its ## ${ESTIMATE_SECTION}: ${ESTIMATE_BASIS}`,
	};
}

/** The estimate line of the front matter `front` as written, `estimate: <value>`; undefined when it holds none. */
function estimateLine(front: FrontMatter): string | undefined {
	const value = front.fields.get("estimate");
	return value === undefined ? undefined : `estimate: ${[value].flat().join(", ")}`;
}

/** The print-ready line of the diagnostic `d`: its level, its file and line, and its message with its fix. */
function diagnosticLine(d: Diagnostic): string {
	return `${d.level} ${d.source}:${d.line ?? 1}: ${d.message}`;
}

/** A ticket's file at any depth below spec/features/, with its number: the paths a branch's changes are read by. */
export const TICKET_PATH = new RegExp(`^spec/features/(?:[^/]+/)*(${TICKET_FORM})-[^/]+/ticket\\.md$`);

/**
 * The board check of the project at `root` (A-072, T-23, R-165 Change 1): it refuses (BOARD_DIFFERS) while the board
 * that HEAD of its checked-out branch, main, holds differs from the one HEAD's ticket folders generate
 * (`boardDiffers`), or, in a root with no Git or no commit yet, while its board differs from the one its folders
 * generate, with `limen spec fix`, which writes the generated board, in `next`. It only reads, so land's validate and
 * `limen ticket check` run it before anything is written (T-38, T-04).
 */
export async function checkBoard(root: string): Promise<undefined> {
	if (!(await boardDiffers(root))) {
		return undefined;
	}
	const at = isGitRepository(root) && hasCommit(root) ? `at ${headCommit(root).slice(0, 12)}` : "in place";
	throw refused(
		"BOARD_DIFFERS",
		`${BOARD} differs from the board generated from spec/features/ ${at}`,
		"limen spec fix",
	);
}

/**
 * The check of the picture map's sources of the project at `root` (A-072, R-167 Change 3): every source that names a
 * ticket's folder, not only a changed ticket's, against the ticket folders of HEAD (`mapSourceProblems`, through the
 * one seam of src/spec/map-check.ts, so a project with the module off reads no map). It refuses with each source's
 * line: MAP_SOURCE_GONE, `next` null, while one names a folder HEAD holds nowhere, since only a person knows where it
 * should point (T-37); else MAP_SOURCE_MOVED, with `limen spec fix`, which rewrites each, in `next`. It only reads, so
 * land's validate and `limen ticket check` run it before anything is written (T-38, T-04).
 */
export async function checkMapSources(root: string): Promise<undefined> {
	const problems = await mapSourceProblems(root);
	if (problems.length === 0) {
		return undefined;
	}
	const gone = problems.some((problem) => problem.code === "map.source-gone");
	const head = `the picture map's sources name ticket folders that HEAD of ${root} does not hold:`;
	const message = [head, ...problems.map((problem) => problem.line)].join("\n");
	throw gone ? refused("MAP_SOURCE_GONE", message) : refused("MAP_SOURCE_MOVED", message, "limen spec fix");
}

/**
 * `limen ticket check`: the land gate on demand, so a hand merge can check a branch before it reaches main: the board
 * of main first (`checkBoard`), then the picture map's sources (`checkMapSources`), then the tickets the branch
 * changes. A failing ticket is a refusal (D-028): its lines go to stderr, then the refusal that `main` ends with. A
 * branch name that starts with `-`, which git takes for an option, is BAD_BRANCH, and a branch that is the one it is
 * checked against, named or checked out, is BRANCH_IS_TARGET; both are usage errors with no `next`, since only the
 * caller knows the branch to name (T-02, T-37).
 */
export async function checkBranchTickets(named: string | undefined, cwd: string, out: CommandText): Promise<void> {
	if (named?.startsWith("-")) {
		throw usageError("BAD_BRANCH", `${JSON.stringify(named)} is no branch name: a branch name does not start with -`);
	}
	const repository = repoRoot(cwd);
	const project = transport("LIMEN_CONTEXT_ROOT") ?? limenRoot(cwd);
	const target = currentBranch(project);
	const branch = named ?? currentBranch(repository);
	if (branch === target) {
		throw usageError(
			"BRANCH_IS_TARGET",
			`ticket check compares a branch with ${target}, and ${branch} is that branch; name the branch to check, as in limen ticket check <branch>`,
		);
	}
	await checkBoard(project);
	await checkMapSources(project);
	const job =
		branch.startsWith("limen/") && existsSync(join(project, ".limen", "jobs", branch.slice("limen/".length)))
			? branch.slice("limen/".length)
			: "<id>";
	const gate = await landTicketCheck(repository, project, branch, target, continuationFix(job));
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
 * The command of a fix line that has the job of a branch change it by an instruction, given the instruction: the
 * continuation of the job `job`, the job's own way to change its branch (R-165 Decision (3)).
 */
export type BranchFix = (instruction: string) => string;

/** The fix of the branch of the job `job` by its continuation, as `limen ticket check` and land name it. */
export function continuationFix(job: string): BranchFix {
	return (instruction) => `limen continue ${job} "${instruction}"`;
}

/**
 * The strict ticket check for tickets that `branch` adds, changes or moves against `target`, read at the branch tip,
 * each one's estimate kept as `target` holds it for its number (`targetTicket`). `lines` is print-ready: the no-map
 * note, warnings, errors, the errors of each open ticket's `## Acceptance`, then, when a ticket fails, the fix by the
 * branch's job, `fix`: its continuation, or the command its caller gives in its place for a job that has none, as land
 * gives for a group's land job (R-205 Decision 6).
 */
export async function landTicketCheck(
	repository: string,
	root: string,
	branch: string,
	target = "HEAD",
	fix: BranchFix = continuationFix("<id>"),
): Promise<{ readonly ok: boolean; readonly tickets: readonly string[]; readonly lines: readonly string[] }> {
	const changed = changedTickets(repository, branch, target);
	const tickets = [...changed.keys()];
	if (tickets.length === 0) {
		return { ok: true, tickets, lines: [] };
	}
	const map = await pictureMapCheck(root);
	const fromMap = map ? await map.mapPlaces(root) : undefined;
	const lines = [...(fromMap?.lines ?? [])];
	const tip = await mkdtemp(join(tmpdir(), "limen-land-"));
	try {
		extractTicketsAtTip(repository, branch, tip);
		const own = await changedFindings(tip, changed, {
			docs: (path) => fileAtCommit(repository, branch, path),
			held: targetTicket(repository, target),
		});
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
		const errors = [
			...own.flatMap(({ findings }) => findings.errors),
			...failing.map(diagnosticLine),
			...duplicateTicketErrors(repository, root, { branch, target, fix }, changed),
		];
		lines.push(
			...own.flatMap(({ findings }) => findings.warnings),
			...[...duplicated, ...touched].filter((d) => d.level === "warn").map(diagnosticLine),
		);
		const untyped = own.flatMap(({ findings }) => findings.acceptance);
		lines.push(...errors, ...untyped);
		if (errors.length === 0 && untyped.length === 0) {
			return { ok: true, tickets, lines };
		}
		lines.push(`fix: ${fix("Fix the tickets limen ticket check names")}`);
		return { ok: false, tickets, lines };
	} finally {
		await rm(tip, { recursive: true, force: true });
	}
}
/**
 * The check of each ticket of `changed` that the lanes hold at the branch's tip in `tip` (`checkTicketText`), its
 * `milestone:` against the files `at.docs` reads at that tip and its estimate against the text `at.held` gives for its
 * path, in the order the reader reads the lanes; a changed file elsewhere below `spec/features/` is no ticket the
 * reader reads.
 */
async function changedFindings(
	tip: string,
	changed: ReadonlyMap<string, string>,
	at: { readonly docs: DocsReader; readonly held: (path: string) => HeldTicket | undefined },
): Promise<{ readonly path: string; readonly findings: TicketFindings }[]> {
	const found: { path: string; findings: TicketFindings }[] = [];
	for (const folder of laneFolders(tip)) {
		const path = `${folder.path}/ticket.md`;
		if (changed.has(path) && existsSync(join(tip, path))) {
			const text = await readFile(join(tip, path), "utf8");
			found.push({ path, findings: checkTicketText(path, text, "changed", at.docs, at.held(path)) });
		}
	}
	return found;
}

/**
 * The reader of the ticket text that `target`, the branch a land merges into, holds for the number of a ticket file's
 * path, in any lane, by which the branch check keeps each estimate (`keptEstimate`, R-145 Change 4): the first file of
 * that number in the tree's order, since a second folder of a number is the duplicate check's; none when `target` holds
 * no ticket of the number.
 */
function targetTicket(repository: string, target: string): (path: string) => HeldTicket | undefined {
	const files = new Map<string, string>();
	for (const path of gitText(repository, ["ls-tree", "-r", "--name-only", target, "--", "spec/features"]).split("\n")) {
		const code = ticketFolderOf(path)?.code;
		if (code !== undefined && !files.has(code)) {
			files.set(code, path);
		}
	}
	return (path) => {
		const file = files.get(ticketFolderOf(path)?.code ?? "");
		const text = file === undefined ? undefined : fileAtCommit(repository, target, file);
		return text === undefined ? undefined : { text, at: target };
	};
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
/**
 * Writes the branch's tickets into `tip`, a folder of this process's own: git writes their archive there, so a branch
 * git cannot read is GIT_FAILED with git's words, and tar unpacks it in place. A tar that cannot is the environment's
 * failure of the check, CHECK_FAILED, as land's validate names it, with tar's words (R-082 Decision 4 (a)).
 */
function extractTicketsAtTip(repository: string, branch: string, tip: string): void {
	const archive = join(tip, "tickets.tar");
	const tickets = ":(glob)spec/features/**/ticket.md";
	gitText(repository, ["archive", "--format=tar", `--output=${archive}`, branch, "--", tickets]);
	const unpacked = spawnSync("tar", ["-x", "-f", archive, "-C", tip], { encoding: "utf8" });
	if (unpacked.error !== undefined || unpacked.status !== 0) {
		const end = `tar exited ${unpacked.status ?? unpacked.signal}`;
		const words = unpacked.error?.message ?? (unpacked.stderr.trim() || end);
		throw new LimenError({
			class: "environment",
			code: "CHECK_FAILED",
			message: `tar cannot unpack the tickets of ${branch} into ${tip}: ${words}`,
			next: null,
			cause: unpacked.error,
		});
	}
}
/**
 * The error line of each added ticket whose F number another ticket of the merge or the project's archive already uses,
 * with its fix (A-045, R-166 Change 2): the renumber of the other ticket when `target` holds it in `planned/`, so the
 * job's keeps its number, else the fix by the branch's job, `fix` (`landTicketCheck`), which moves its own ticket on its
 * branch, each to a free number of its own, after the branch's tickets too. The merge's tickets are the target's,
 * without those the branch deletes or moves away, and the ones it adds, changes or moves in (Decision (8)): a ticket the
 * target added after the branch's base is one of them, and one the target renumbered since is not.
 */
function duplicateTicketErrors(
	repository: string,
	root: string,
	refs: { readonly branch: string; readonly target: string; readonly fix: BranchFix },
	changed: ReadonlyMap<string, string>,
): string[] {
	const { branch, target } = refs;
	const tickets = (ref: string) =>
		gitText(repository, ["ls-tree", "-r", "--name-only", ref, "--", "spec/features"])
			.split("\n")
			.filter((path) => TICKET_PATH.test(path));
	const atTarget = tickets(target);
	const gone = removedTickets(repository, branch, target);
	const merged = [...atTarget.filter((path) => !gone.has(path)), ...changed.keys()];
	const elsewhere = takenElsewhere(root);
	const numberOf = (path: string) => TICKET_PATH.exec(path)?.[1] ?? "";
	const branchNumbers = tickets(branch).map((path) => Number(numberOf(path).slice(1)));
	const duplicates: string[] = [];
	const assigned: number[] = [];
	for (const [path, status] of changed) {
		if (status !== "A") {
			continue;
		}
		const code = numberOf(path);
		const other = merged.find((candidate) => candidate !== path && numberOf(candidate) === code) ?? elsewhere.get(code);
		if (!other) {
			continue;
		}
		// Each collision takes its own number, so the fixes of two do not collide in turn (review round 1, finding 4).
		const next = nextFreeCode([root], [...branchNumbers, ...assigned]);
		assigned.push(Number(next.slice(1)));
		const fix =
			atTarget.includes(other) && other.startsWith("spec/features/planned/")
				? limenCommand("ticket renumber", { positionals: [code, next] })
				: refs.fix(`Move ${code} to ${next}: its folder name and its title line`);
		duplicates.push(`error ${path}:1: ${code} is also used by ${other}; fix: ${fix}`);
	}
	return duplicates;
}
/** Ticket paths the branch deletes, or moves away, against the target. */
function removedTickets(repository: string, branch: string, target: string): ReadonlySet<string> {
	const removed = new Set<string>();
	for (const row of gitText(repository, ["diff", "--name-status", "-M", `${target}...${branch}`]).split("\n")) {
		const [status = "", path = ""] = row.split("\t");
		if (/^[DR]/.test(status) && TICKET_PATH.test(path)) {
			removed.add(path);
		}
	}
	return removed;
}
