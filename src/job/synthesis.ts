// The one reader of a synthesis result, a group's or a research judge's (T-35 (3), R-199 Change 2). A line
// `<ID>: resolved: <evidence>` or `<ID>: open: <A> / <B>` is a divergence, its ID of the form of a reviewer's answer
// line (src/job/verdict.ts) and chosen by the writer, unique in its result (R-199 Decision 2); every other line is free
// text. A result that breaks a rule is no synthesis, so a drift from the form is loud and never a count of zero open
// divergences (R-199 Decision 3): the first line, in the text's order, that breaks one gives the reason, in Limen's own
// words with the ID and the line number, never the text, and that line's number apart, which a group's wake gives
// alone, since the ID is the writer's (R-206 Change 1, A-008, z. 15). A result that breaks no rule and holds no line in
// the form is no synthesis either, with a reason of its own and no line, as a reviewer's reply with no verdict line is
// no verdict (src/job/verdict.ts), since prose settles nothing a reader can count (A-113, D-262 (1)). Pure: it reads and
// writes nothing; groups (src/project/project-wake.ts) and research (R-202, with src/research/sources.ts) read their
// results through it. Each form is a constant built from the parser's own words, which a test finds in the synthesis
// rule, templates/synthesis.md, so a change of a form fails until the rule shows it (D-262 (7), as src/job/verdict.ts
// does for a reviewer's lines).

/** The two words of a divergence line (T-35 (3)). */
const DIVERGENCE_WORDS = ["resolved", "open"] as const;
/** The separator of an open divergence's two sides. */
const SEPARATOR = " / ";
/** A settled divergence's line as the synthesis rule (templates/synthesis.md) shows it. */
export const RESOLVED_FORM = `<ID>: ${DIVERGENCE_WORDS[0]}: <evidence>`;
/** An open divergence's line as the synthesis rule shows it, its two sides around the separator. */
export const OPEN_FORM = `<ID>: ${DIVERGENCE_WORDS[1]}: <A>${SEPARATOR}<B>`;

/** A divergence of the result, with its line number from 1: settled by its evidence, or open between two sides. */
export type Divergence = { readonly id: string; readonly line: number } & (
	| { readonly word: "resolved"; readonly evidence: string }
	| { readonly word: "open"; readonly sides: readonly [string, string] }
);

/** The divergences of a result that are in their form, in the text's order. */
type Parts = { readonly divergences: readonly Divergence[] };
/**
 * A synthesis result as its readers take it: with no reason, a synthesis and its number of open divergences, which the
 * wakes of R-206 and R-202 carry; with a reason, no synthesis, which its readers treat as no result, and the number of
 * the line that gives the reason, or null when the reason is that no line is in the form (A-113).
 */
export type Synthesis =
	| (Parts & { readonly reason: null; readonly open: number })
	| (Parts & { readonly reason: string; readonly line: number | null; readonly open: null });

/** A divergence line's form: an ID as an answer line takes it, a word, and the rest after one blank, or nothing. */
const LINE = new RegExp(`^([^\\s:]+): (${DIVERGENCE_WORDS.join("|")}):( .*)?$`);
/**
 * What a line that is not in the form holds when it means to be a divergence line: a word between two colons, in any
 * letter case and with any blanks around it, so a missing or an added blank is loud too (R-199 Decision 10).
 */
const NEAR = new RegExp(`:\\s*(?:${DIVERGENCE_WORDS.join("|")})\\s*:`, "i");
/** Both forms, as a reason names them. */
const FORMS = `"${RESOLVED_FORM}" or "${OPEN_FORM}"`;
/** The reason of a result that breaks no rule and holds no line in the form (A-113, D-262 (1)). */
const NO_LINE = `the result holds no line ${FORMS}`;

/** A line read as a divergence, or as the reason it breaks a rule, with the line's number. */
type Read = { readonly divergence: Divergence } | { readonly broken: string; readonly line: number };

/** The reason that the first read, in the text's order, that breaks a rule gives, and its line's number. */
type Break = { readonly reason: string; readonly line: number };

/**
 * The synthesis result `text` read by the rules of T-35 (3) and R-199 Change 2: a line that breaks a rule gives the
 * reason first, and a text with no line in the form, which breaks none, is no synthesis by `NO_LINE` (A-113).
 */
export function parseSynthesis(text: string): Synthesis {
	const reads = text.split("\n").flatMap((line, index) => synthesisLineRead(line.replace(/[ \t\r]+$/, ""), index + 1));
	const divergences = reads.flatMap((read) => ("divergence" in read ? [read.divergence] : []));
	const broken = firstBreak(reads);
	if (broken !== undefined) {
		return { divergences, reason: broken.reason, line: broken.line, open: null };
	}
	if (divergences.length === 0) {
		return { divergences, reason: NO_LINE, line: null, open: null };
	}
	return { divergences, reason: null, open: divergences.filter(({ word }) => word === "open").length };
}

/** The divergence of the line `line`, numbered `number`, the reason it breaks a rule, or none for free text. */
function synthesisLineRead(line: string, number: number): Read[] {
	const [, id, written, rest = ""] = LINE.exec(line) ?? [];
	const word = DIVERGENCE_WORDS.find((one) => one === written);
	if (id === undefined || word === undefined) {
		const broken = `line ${number} holds "resolved" or "open" between two colons but does not start with ${FORMS}`;
		return NEAR.test(line) ? [{ broken, line: number }] : [];
	}
	if (word === "open") {
		return [openRead(id, rest, number)];
	}
	const evidence = rest.trim();
	if (evidence === "") {
		return [{ broken: `the resolved divergence ${id} on line ${number} has no evidence`, line: number }];
	}
	return [{ divergence: { id, line: number, word, evidence } }];
}

/**
 * The open divergence `id` of line `number`, whose text after its word is `rest`, or the rule it breaks: exactly one
 * separator outside double quotes, between two sides that are not blank (T-35 (3): the evidence of both sides).
 */
function openRead(id: string, rest: string, number: number): Read {
	const where = `the open divergence ${id} on line ${number}`;
	const cuts = separators(rest);
	const [cut] = cuts;
	if (cut === undefined || cuts.length > 1) {
		return {
			broken: `${where} holds ${cuts.length} separators "${SEPARATOR}" outside double quotes, and it needs exactly one between its two sides`,
			line: number,
		};
	}
	const before = rest.slice(0, cut).trim();
	const after = rest.slice(cut + SEPARATOR.length).trim();
	if (before === "" || after === "") {
		return {
			broken: `${where} has a blank side ${before === "" ? "before" : "after"} its "${SEPARATOR}"`,
			line: number,
		};
	}
	return { divergence: { id, line: number, word: "open", sides: [before, after] } };
}

/** Where `text` holds the separator outside double quotes, each `"` opening or closing a quote. */
function separators(text: string): number[] {
	const found: number[] = [];
	let quoted = false;
	for (let at = 0; at < text.length; at += 1) {
		if (text[at] === '"') {
			quoted = !quoted;
		} else if (!quoted && text.startsWith(SEPARATOR, at)) {
			found.push(at);
		}
	}
	return found;
}

/**
 * The reason of the first read, in the text's order, that breaks a rule, with its line: its own, or an ID that stood
 * before, whose second line it is.
 */
function firstBreak(reads: readonly Read[]): Break | undefined {
	const first = new Map<string, number>();
	for (const read of reads) {
		if ("broken" in read) {
			return { reason: read.broken, line: read.line };
		}
		const { id, line } = read.divergence;
		const earlier = first.get(id);
		if (earlier !== undefined) {
			return { reason: `${id} stands on lines ${earlier} and ${line}, and an ID stands once in a result`, line };
		}
		first.set(id, line);
	}
	return undefined;
}
