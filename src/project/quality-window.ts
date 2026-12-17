// The window of a quality pass (G1.13, A-071, R-079 Change 2): what `main` of a project landed since its newest findings
// file under `spec/quality/`, read from git so that no prompt counts landings. A landing is a closing commit of
// `limen land` or of `limen ticket done` (src/spec/lanes.ts) that names only ticket numbers (Decision 13), each with the
// tickets it closed; the window starts after the newest commit that added a file under `spec/quality/`, or holds the
// whole history with no such file (Decisions 2, 3). The one rule of when a pass is due lives here too (`dueWindow`), so
// the seat sweep's quality step that leaves the wake and the coordinator's hook that computes its header at delivery
// decide alike (T-25 (1)), and so does the one rule of how the window's start is named (`windowStart`), which shows a
// findings file's path only in the form the quality role writes (Decision 9).
import { existsSync } from "node:fs";
import { join } from "node:path";
import { limitValue } from "../limit-registry.ts";
import { closingCodes, landedJobOf, ticketDoneCodes } from "../spec/lanes.ts";
import { TICKET_NUMBER } from "../spec/ticket-number.ts";
import { branchTip, historyAfter, newestAddition } from "./git.ts";
import { limitCount } from "./limits.ts";
import { moduleOn } from "./modules.ts";
import { missingCopy } from "./published-copy.ts";

/** The folder of a project's findings files, which the quality role writes (templates/quality.md). */
const FINDINGS = "spec/quality";
/** The branch whose history the window reads: the project's `main`, which land and `ticket done` close on. */
const MAIN = "main";
/** The landings that make a pass due, which `qualityLandings` of the project's limits file replaces (Change 1). */
const QUALITY_LANDINGS = limitValue("quality-landings");
/** Where a window starts that no findings file opens. */
const FIRST_LANDING = "the project's first landing";
/**
 * The path of a findings file as the quality role writes it (templates/quality.md): `spec/quality/YYYY-MM.md`, or with
 * `-N` before `.md`. Only a path of this form is Limen's to show; a job chose any other (R-079 Decision 9).
 */
const ROLE_PATH = /^spec\/quality\/[0-9]{4}-[0-9]{2}(?:-[0-9]+)?\.md$/;
/** The digits of a commit that names a findings file of another path. */
const SHORT_COMMIT = 12;

/** A landing of the window: the full id of its closing commit and the ticket numbers it closed. */
export type Landing = { readonly sha: string; readonly codes: readonly string[] };
/**
 * The window of a project: its newest findings file on `main`, the commit that added it and its path as git names it,
 * none when it has none, and the landings after that commit, oldest first.
 */
export type QualityWindow = {
	readonly findings: { readonly sha: string; readonly path: string } | undefined;
	readonly landings: readonly Landing[];
};
/** A window that makes a pass due: its first landing, the wake's key, and the limit in force it reached. */
export type DueWindow = QualityWindow & { readonly first: Landing; readonly limit: number };

/**
 * The window of the project at `root`, read from the history of its `main` (Change 2): none with no `main`, and none
 * in a folder with no `.git`, a workspace that is no Git repository, where git is not asked. A git that fails throws
 * GIT_FAILED (src/project/git.ts), so a read that failed never reads as no `main` (R-255).
 */
export function qualityWindow(root: string): QualityWindow {
	const main = existsSync(join(root, ".git")) ? branchTip(root, MAIN) : undefined;
	if (main === undefined) {
		return { findings: undefined, landings: [] };
	}
	const findings = newestAddition(root, main, FINDINGS);
	const landings = historyAfter(root, main, findings?.sha).flatMap(({ sha, subject }) => {
		const codes = closedCodes(subject);
		return codes === undefined ? [] : [{ sha, codes }];
	});
	return { findings, landings };
}

/**
 * Where `window` starts, as the wake's header, spawn's task and its refusal name it: the project's first landing with
 * no findings file; the file's path when it has the form the quality role writes; else the commit that added it. A wake
 * and a task hold only what Limen computed, never text a job wrote (A-008, R-079 Decision 9), and a job chose the
 * file's name, which can hold a sentence to the coordinator.
 */
export function windowStart(window: QualityWindow): string {
	const { findings } = window;
	if (findings === undefined) {
		return FIRST_LANDING;
	}
	return ROLE_PATH.test(findings.path)
		? findings.path
		: `the findings file of commit ${findings.sha.slice(0, SHORT_COMMIT)}`;
}

/**
 * The window of the project at `root` when a quality pass is due (Changes 3 and 4): the quality module is on in its
 * published copy, and the window holds at least `qualityLandings` landings, the copy's limits file's or the registry's
 * 10; undefined otherwise, and for a project with no published copy, whose switches would not read: the step skips it
 * as the seat sweep's checks step does (src/runtime/checks-step.ts), so the sweep fails on none.
 */
export function dueWindow(root: string): DueWindow | undefined {
	if (missingCopy(root) !== undefined || !moduleOn(root, "quality")) {
		return undefined;
	}
	const limit = limitCount("qualityLandings", QUALITY_LANDINGS, root);
	const window = qualityWindow(root);
	const [first] = window.landings;
	return first === undefined || window.landings.length < limit ? undefined : { ...window, first, limit };
}

/**
 * The ticket codes a commit with `subject` closed, when it is a closing commit of `limen land` or of `limen ticket
 * done` (Fact 5) whose every code is a ticket number; undefined for any other subject. A job's own branch commit reaches
 * main by land with a subject the job chose, and its text must reach no task (R-079 Decision 13, A-008).
 */
function closedCodes(subject: string): readonly string[] | undefined {
	if (landedJobOf(subject) === undefined && ticketDoneCodes(subject).length === 0) {
		return undefined;
	}
	const codes = closingCodes(subject).split(", ");
	return codes.every((code) => TICKET_NUMBER.test(code)) ? codes : undefined;
}
