// The one parser of a reviewer's reply (A-013 V1, A-031 (4), T-08, R-064 Decisions 4 and 5). Line 1 is `PASS <sha>` or
// `FAIL <sha>`; a line `<ID>: met|not met|unknown: <evidence>` answers an asked criterion; a line that starts with
// `blocking · ` or `note · ` is a finding `<weight> · <certainty> · <text> · <evidence>`; every other line is free
// text. A reply that disagrees with itself is no verdict, so a drift from the form is loud and never a silent PASS:
// the first rule it breaks gives the reason. A reason is Limen's own words with the asked IDs and line numbers, never
// the reply's text, since the wake carries it to the coordinator's model (A-008, z. 15). Pure: it reads and writes
// nothing, and src/job/finalize.ts records what it returns in the reviewer's terminal record.
import { SHORT_ID_TEXT } from "../git-names.ts";

/** The answers a criterion takes (A-031 (4)); `unknown` blocks a PASS as `not met` does. */
export const ANSWERS = ["met", "not met", "unknown"] as const;
/** The weights of a finding (T-08). */
export const WEIGHTS = ["blocking", "note"] as const;
/** The certainties of a finding, the claims' vocabulary of T-08. */
export const CERTAINTIES = ["proven", "observed", "guessed"] as const;
/** An answer's line as the reviewer's prompt and a review's task show it. */
export const ANSWER_FORM = `<ID>: ${ANSWERS.join(" | ")}: <evidence>`;
/** A finding's line as the reviewer's prompt shows it. */
export const FINDING_FORM = `${WEIGHTS.join("|")} · ${CERTAINTIES.join("|")} · <finding> · <evidence>`;

/** One answer of the reply: an asked ID, its answer and its evidence. */
export type Answer = { readonly id: string; readonly answer: (typeof ANSWERS)[number]; readonly evidence: string };
/** One finding of the reply. */
export type Finding = {
	readonly weight: (typeof WEIGHTS)[number];
	readonly certainty: (typeof CERTAINTIES)[number];
	readonly text: string;
	readonly evidence: string;
};
/**
 * A review as the reviewer's record keeps it (R-064 Decision 7): its verdict with the sha line 1 names, or no verdict
 * with the reason; the answers and findings that are in their form, in the reply's order, either way.
 */
export type Review = {
	readonly answers: readonly Answer[];
	readonly findings: readonly Finding[];
} & (
	| { readonly verdict: "PASS" | "FAIL"; readonly sha: string; readonly reason: null }
	| { readonly verdict: null; readonly sha: null; readonly reason: string }
);

/** Line 1: the word and a sha of 7 to 40 lower-case hex digits, a short id, with nothing before or after them. */
const FIRST = new RegExp(`^(PASS|FAIL) (${SHORT_ID_TEXT})$`);
/** An answer's form: an ID, the answer, and what follows, its evidence once trimmed. */
const ANSWER = new RegExp(`^([^\\s:]+): (${ANSWERS.join("|")}): (.*)$`);
/** The start that makes a line a finding. */
const FINDING_START = new RegExp(`^(?:${WEIGHTS.join("|")}) · `);
/** A finding's form; the text runs to the last separator, so the evidence is what follows it. */
const FINDING = new RegExp(`^(${WEIGHTS.join("|")}) · (${CERTAINTIES.join("|")}) · (\\S.*) · (\\S.*)$`);

/** A line of the reply read as an answer or a finding, with its line number from 1. */
type Read =
	| { readonly kind: "answer"; readonly line: number; readonly answer: Answer }
	| { readonly kind: "finding"; readonly line: number; readonly finding: Finding }
	| { readonly kind: "broken"; readonly line: number };

/**
 * The review of the reviewer's reply `result`, or of its absence, `missing` with the reason its reader gives (no result,
 * a file the read rule refuses, one over its bound), for the record's `candidate` and the IDs the review asks, `asked`
 * (R-064 Decisions 4 and 5).
 */
export function reviewVerdict(
	result: string | { readonly missing: string },
	candidate: string | null,
	asked: readonly string[],
): Review {
	if (typeof result !== "string") {
		return { verdict: null, sha: null, reason: result.missing, answers: [], findings: [] };
	}
	const lines = result.split("\n").map((line) => line.replace(/[ \t\r]+$/, ""));
	const askedIds = new Set(asked);
	const reads = lines.slice(1).flatMap((line, index) => lineRead(line, index + 2, askedIds));
	const answers = reads.flatMap((read) => (read.kind === "answer" ? [read] : []));
	const findings = reads.flatMap((read) => (read.kind === "finding" ? [read] : []));
	const parts = { answers: answers.map(({ answer }) => answer), findings: findings.map(({ finding }) => finding) };
	const none = (reason: string): Review => ({ verdict: null, sha: null, reason, ...parts });
	const [, word, sha] = FIRST.exec(lines[0] ?? "") ?? [];
	if (word === undefined || sha === undefined) {
		return none("line 1 is not PASS <sha> or FAIL <sha>");
	}
	if (candidate === null) {
		return none("the record names no candidate to compare the sha of line 1 with");
	}
	if (!candidate.startsWith(sha)) {
		return none(`the sha of line 1 is not a prefix of the candidate ${candidate}`);
	}
	const reason = disagreement(word, reads, asked);
	return reason === undefined
		? { verdict: word === "PASS" ? "PASS" : "FAIL", sha, reason: null, ...parts }
		: none(reason);
}

/** The answer or finding of the reply's line `line`, numbered `number`, or none for free text. */
function lineRead(line: string, number: number, asked: ReadonlySet<string>): Read[] {
	if (FINDING_START.test(line)) {
		const [, weightWord, certaintyWord, text, evidence] = FINDING.exec(line) ?? [];
		const weight = WEIGHTS.find((one) => one === weightWord);
		const certainty = CERTAINTIES.find((one) => one === certaintyWord);
		if (weight === undefined || certainty === undefined || text === undefined || evidence === undefined) {
			return [{ kind: "broken", line: number }];
		}
		return [{ kind: "finding", line: number, finding: { weight, certainty, text, evidence } }];
	}
	const [, id = "", word, rest = ""] = ANSWER.exec(line) ?? [];
	const answer = ANSWERS.find((one) => one === word);
	const evidence = rest.trim();
	if (answer === undefined || !asked.has(id) || evidence === "") {
		return [];
	}
	return [{ kind: "answer", line: number, answer: { id, answer, evidence } }];
}

/**
 * The reason a reply whose line 1 holds the candidate's `word` disagrees with its other lines `reads`, by the rules of
 * Decision 5 after line 1's, in their order: an ID answered twice, a broken finding, a blocking finding not proven, a
 * PASS with an asked ID not met or a blocking finding, a FAIL with none; undefined when it agrees.
 */
function disagreement(word: string, reads: readonly Read[], asked: readonly string[]): string | undefined {
	const first = new Map<string, number>();
	for (const read of reads) {
		if (read.kind !== "answer") {
			continue;
		}
		const earlier = first.get(read.answer.id);
		if (earlier !== undefined) {
			return `${read.answer.id} is answered twice, on lines ${earlier} and ${read.line}`;
		}
		first.set(read.answer.id, read.line);
	}
	const broken = reads.find((read) => read.kind === "broken");
	if (broken !== undefined) {
		return `line ${broken.line} starts as a finding and breaks its form`;
	}
	const blocking = reads.flatMap((read) =>
		read.kind === "finding" && read.finding.weight === "blocking" ? [read] : [],
	);
	const unproven = blocking.find(({ finding }) => finding.certainty !== "proven");
	if (unproven !== undefined) {
		return `the blocking finding on line ${unproven.line} is ${unproven.finding.certainty}, not proven`;
	}
	if (word === "FAIL") {
		return blocking.length === 0 ? "FAIL with no blocking finding" : undefined;
	}
	const answers = new Map(reads.flatMap((read) => (read.kind === "answer" ? [[read.answer.id, read.answer]] : [])));
	for (const id of asked) {
		const answer = answers.get(id)?.answer;
		if (answer !== "met") {
			return `PASS with ${id} ${answer ?? "unanswered"}`;
		}
	}
	return blocking[0] === undefined ? undefined : `PASS with the blocking finding on line ${blocking[0].line}`;
}
