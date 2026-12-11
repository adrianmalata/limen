/* PL: Liczby kontroli kursu przebudowy (D-259 (1)): czyste funkcje na tekstach i wierszach, bez wejścia-wyjścia.
   `visionIds` czyta ponumerowane zdania `## Vision` (`- V-1: …` do `- V-k: …`, bez luki i powtórzenia);
   `checkVisionLines` wymaga w ticket.md każdego ticketu, który nie jest `done` ani `dropped`, dokładnie jednej linii
   `Vision: V-N[, V-M]` albo `Vision: none — <powód>` (linia w bloku kodu się nie liczy) i zwraca tickety z `none`;
   `distance` daje jedną linię `course:` z dystansem do zamknięcia: znaleziska `fix` zamknięte i otwarte, wpisy
   `unmeasured` w changes.md na etap i tickety etapu według rodzaju źródeł. Używa ich check.mjs; dystans to informacja,
   nie błąd. Stan: działa; test w tools/test-course.mjs. */
// Usage: imported by adrian-rebuild/tools/check.mjs, which prints the `course:` line before its summary line.
import { section } from "./ticket-rules.mjs";

const RULE = "D-259 (1)";
const LABEL = /^- (V-\d+): \S/gm;
// A finding whose Decision is a fix: `fix`, `fix (via …)`, `fix (removal)` and A-046's `rejected / fix`.
const FIX = /^(fix|rejected \/ fix)\b/;
const DROPPED = /^dropped \(/;
const UNMEASURED = /^unmeasured\b/;
// The audit at gate 2 ended at A-086; the findings after it were raised during the rebuild (the first course check,
// `evidence/course-2026-12-11.md` §1).
const LAST_GATE_FINDING = 86;
// The kinds of a ticket's sources in the order the first applies (D-259 (1)); a ticket none fits has only decisions
// and engine facts.
const KINDS = [
	["gate", (token) => /^(G1\.\d+|G[2-4]|§\d+|S1\+|H-\d{2})$/.test(token) || findingNumber(token) <= LAST_GATE_FINDING],
	["finding", (token) => findingNumber(token) > LAST_GATE_FINDING],
	["taste", (token) => /^T-\d{2}$/.test(token)],
];
const LAST_KIND = "decision";

/** Whether a finding's Decision is a fix; check.mjs's coverage and `fix (via …)` checks read it here too (T-25 (2)). */
export function isFix(decision) {
	return FIX.test(decision ?? "");
}

/** The number of a finding `A-NNN`, or NaN for any other source, which no comparison holds for. */
function findingNumber(token) {
	return /^A-\d{3}$/.test(token) ? Number(token.slice(2)) : Number.NaN;
}

/**
 * The labels of `## Vision`'s numbered sentences, in order, and the errors when they do not run `V-1` to `V-k`; the
 * first label out of place is reported, since every label after a gap would be out of place too.
 */
export function visionIds(planText) {
	const ids = [...section(planText, "Vision").matchAll(LABEL)].map(([, id]) => id);
	if (ids.length === 0) {
		return { ids, errors: [`## Vision has no numbered sentence "- V-1: <sentence>" (${RULE})`] };
	}
	const at = ids.findIndex((id, index) => id !== `V-${index + 1}`);
	if (at < 0) {
		return { ids, errors: [] };
	}
	const why = ids.indexOf(ids[at]) < at ? "a repeat" : "a gap or a break in the order";
	return {
		ids,
		errors: [`## Vision: sentence ${at + 1} is labelled ${ids[at]}, expected V-${at + 1} (${why}) (${RULE})`],
	};
}

/** The error of one `Vision:` line, or undefined when it names known sentences or gives a reason for none. */
function lineError(line, ids, path) {
	const rest = line.match(/^Vision: (.+)$/)?.[1];
	const fix = `write "Vision: V-N" (several joined by ", ") or "Vision: none — <why>" (${RULE})`;
	if (rest === undefined) {
		return `${path}: "${line}" names nothing; ${fix}`;
	}
	if (/^none\b/.test(rest)) {
		return /^none — \S/.test(rest) ? undefined : `${path}: "${line}" gives no reason; ${fix}`;
	}
	const named = rest.split(", ");
	const repeated = named.filter((label, index) => named.indexOf(label) !== index);
	if (repeated.length > 0) {
		return `${path}: "${line}" names ${repeated.map((label) => `"${label}"`).join(", ")} twice; ${fix}`;
	}
	const unknown = named.filter((label) => !ids.includes(label));
	if (unknown.length === 0) {
		return undefined;
	}
	const labels = unknown.map((label) => `"${label}"`).join(", ");
	return `${path}: "${line}": ${labels} is no label of plan.md → ## Vision (${ids.join(", ")}); ${fix}`;
}

/**
 * Every ticket that is neither `done` nor `dropped (…)` and has a `ticket.md` in `files` holds exactly one line
 * `Vision: <labels>` or `Vision: none — <why>`; a line in a fenced code block is a quote, not the ticket's line.
 * Returns the errors and the IDs of the tickets whose line is `none`, which the course check lists.
 */
export function checkVisionLines(tickets, files, ids) {
	const errors = [];
	const none = [];
	for (const { ID, Status } of tickets) {
		const file = files.get(ID);
		if (file === undefined || Status === "done" || DROPPED.test(Status)) {
			continue;
		}
		const lines = file.text
			.replace(/^```[\s\S]*?^```/gm, "")
			.split("\n")
			.map((line) => line.trimEnd())
			.filter((line) => line.startsWith("Vision:"));
		if (lines.length !== 1) {
			const found = lines.length === 0 ? "no line" : `${lines.length} lines`;
			errors.push(`${file.path}: ${found} "Vision: V-N" or "Vision: none — <why>", expected exactly one (${RULE})`);
			continue;
		}
		const error = lineError(lines[0], ids, file.path);
		if (error !== undefined) {
			errors.push(error);
		} else if (lines[0].startsWith("Vision: none")) {
			none.push(ID);
		}
	}
	return { errors, none };
}

/** Stages in numeric order; a stage that is no number (an entry whose ticket is not in the plan) comes last. */
function byStage([a], [b]) {
	return (Number(a) || Number.POSITIVE_INFINITY) - (Number(b) || Number.POSITIVE_INFINITY) || a.localeCompare(b);
}

/** The items in parentheses after a count, or nothing when there are none. */
function listed(items) {
	return items.length > 0 ? ` (${items.join(", ")})` : "";
}

/** A `fix` finding is closed when a ticket that is not dropped names it and every such ticket is `done`. */
function fixPart(tickets, findings) {
	const open = [];
	let closed = 0;
	for (const { id } of findings.filter(({ fields }) => isFix(fields.get("Decision")))) {
		const naming = tickets.filter(({ Sources, Status }) => !DROPPED.test(Status) && Sources.split(", ").includes(id));
		if (naming.length > 0 && naming.every(({ Status }) => Status === "done")) {
			closed += 1;
		} else {
			open.push(id);
		}
	}
	return `fix findings ${closed} closed, ${open.length} open${listed(open)}`;
}

/** The `unmeasured` entries of changes.md out of all, in total and per stage of the entry's ticket. */
function unmeasuredPart(tickets, entries) {
	const stageOf = new Map(tickets.map(({ ID, Stage }) => [ID, Stage]));
	const stages = new Map();
	for (const { id, fields } of entries) {
		const stage = stageOf.get(id) ?? "?";
		const [unmeasured, all] = stages.get(stage) ?? [0, 0];
		stages.set(stage, [unmeasured + (UNMEASURED.test(fields.Measurement ?? "") ? 1 : 0), all + 1]);
	}
	const total = [...stages.values()].reduce((sum, [unmeasured]) => sum + unmeasured, 0);
	const perStage = [...stages].sort(byStage).map(([stage, [unmeasured, all]]) => `S${stage} ${unmeasured}/${all}`);
	return `unmeasured ${total} of ${entries.length} changes${listed(perStage)}`;
}

/** Per stage, the tickets by the first kind of `KINDS` one of their sources fits. */
function sourcesPart(tickets) {
	const names = [...KINDS.map(([name]) => name), LAST_KIND];
	const stages = new Map();
	for (const { Stage, Sources } of tickets) {
		const tokens = Sources.split(", ");
		const kind = KINDS.find(([, fits]) => tokens.some(fits))?.[0] ?? LAST_KIND;
		const counts = stages.get(Stage) ?? new Map(names.map((name) => [name, 0]));
		counts.set(kind, counts.get(kind) + 1);
		stages.set(Stage, counts);
	}
	const perStage = [...stages].sort(byStage).map(([stage, counts]) => `S${stage} ${[...counts.values()].join("/")}`);
	return `${tickets.length} tickets by source ${names.join("/")}${listed(perStage)}`;
}

/**
 * The distance to the rebuild's close as one line for the course check (D-259 (1)): `tickets` are the rows of
 * `## Tickets`, `findings` as check.mjs's `findings` reads audit.md, `entries` as `parseEntries` reads changes.md.
 */
export function distance({ tickets, findings, entries }) {
	return `course: ${fixPart(tickets, findings)}; ${unmeasuredPart(tickets, entries)}; ${sourcesPart(tickets)}`;
}
