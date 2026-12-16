// What a research source is and when a claim from it is proven (T-35 (2), D-251 (4), R-199 Change 3). A question
// names its sources: URLs, and repositories at a revision. A report, or a divergence's evidence in the judgment, cites
// one as `<source> "<quote>"`, read by one parser here. Code calls a citation `proven` only when its source is named,
// under a named URL, or a file of a named repository at that revision by a path this module's rule allows, and its
// quote stands exactly in the text fetched for it (src/quote.ts, the test of A-034); any other citation is `guessed`,
// T-08's word for a claim with no proof, with a reason in Limen's words that names the source and never the quote
// (A-008). Pure: it reads and writes nothing; the fetch and its folder are R-211's (src/research/fetch.ts,
// src/research/runs.ts), so the caller gives the fetched text as a function (R-199 Decision 9), and R-200's scanner,
// R-211's fetch and R-202's filing read through this module. The fetch reads and keys a source only by the normal form
// this module gives it, the form the check compared, and splits a repository's file by this module's rule
// (`repositoryFile`), so a source is never fetched by the text a model wrote (R-199 Decision 14). A cited URL with a
// user name or a password gets no form, since its form would carry what the model wrote to the named host (R-211 B15).
import { SHORT_ID_TEXT } from "../git-names.ts";
import type { Synthesis } from "../job/synthesis.ts";
import type { CERTAINTIES } from "../job/verdict.ts";
import { quoteStands } from "../quote.ts";

/** A source a question names: a URL, or a repository's URL at a revision (R-199 Decision 4). */
export type Source =
	| { readonly kind: "url"; readonly url: string }
	| { readonly kind: "repository"; readonly url: string; readonly revision: string };

/** A citation `<source> "<quote>"` of a text, with its line number from 1. */
export type Citation = { readonly source: string; readonly quote: string; readonly line: number };

/** The text the fetch saved for a cited source, by the source's normal form (`normalSource`), or none (R-211). */
export type Fetched = (form: string) => string | undefined;

/** A repository's file as a citation or its normal form names it: the repository's URL, the revision and the path. */
export type RepositoryFile = { readonly repository: string; readonly revision: string; readonly path: string };

/** A claim's certainty, T-08's vocabulary, of which code gives a citation two (R-199 Decision 7). */
type Certainty = (typeof CERTAINTIES)[number];
/** A citation's certainty: `proven` when code checked it, else `guessed` with the rule it fails. */
export type CitationCheck =
	| { readonly certainty: Extract<Certainty, "proven">; readonly reason: null }
	| { readonly certainty: Extract<Certainty, "guessed">; readonly reason: string };

/** A `resolved` divergence that research counts as open, with the reason (R-199 Decision 8). */
export type Unsettled = { readonly id: string; readonly line: number; readonly reason: string };

/** A cited source that the question's sources cover, in its normal form, or the rule by which they do not. */
type SourceCoverage = { readonly form: string } | { readonly reason: string };

/** A URL in a text: `http://` or `https://` and what follows it up to a blank. */
const URL_TEXT = /https?:\/\/\S*/g;
/** The marks taken off a URL's end, which close a sentence, a bracket or a quote around it. */
const CLOSING = [...".,;:!?)]>\"'`“”‘’"];
/**
 * A repository at a revision: what stands before the last `@`, and 7 to 40 lower-case hexadecimal digits after it, a
 * short id.
 */
const REPOSITORY_AT = new RegExp(`^(.+)@(${SHORT_ID_TEXT})$`);
/** A citation: a source with no blank or `"`, one blank, and a quote between two `"` that holds none. */
const CITATION = /(https?:\/\/[^\s"]+) "([^"]*)"/g;
/** A repository's file as a citation names it: the repository's URL, `@`, the revision, `:` and the path. */
const REPOSITORY_FILE = new RegExp(`^(.+?)@(${SHORT_ID_TEXT}):(.*)$`);
/** The marks a repository's file path may not hold: `%`, which a URL's reader decodes, and `\`, which it reads as `/`. */
const PATH_MARK = /[%\\]/;
/** The segments a repository's file path may not hold: an empty one, and the two that name a folder or its parent. */
const PATH_SEGMENTS: readonly string[] = ["", ".", ".."];

/** The sources the text of a question names, in its order and once each (R-200's scanner refuses a question with none). */
export function namedSources(question: string): Source[] {
	const sources = new Map<string, Source>();
	for (const [found] of question.matchAll(URL_TEXT)) {
		const text = withoutClosing(found);
		const [, url, revision] = REPOSITORY_AT.exec(text) ?? [];
		if (url !== undefined && revision !== undefined && isWebUrl(url)) {
			sources.set(text, { kind: "repository", url, revision });
		} else if (isWebUrl(text)) {
			sources.set(text, { kind: "url", url: text });
		}
	}
	return [...sources.values()];
}

/**
 * `text` with each URL, from `http://` or `https://` up to its blank, a revision and the marks at its end included, a
 * blank: the form `namedSources` reads, so R-200's scanner reads no word of a URL and a question's slug takes none
 * (D-251 (11), R-200 Decision 7).
 */
export function withoutUrls(text: string): string {
	return text.replace(URL_TEXT, " ");
}

/** The citations of `text`, a report or a divergence's evidence alike, in its order (D-251 (4): one parser). */
export function citationsIn(text: string): Citation[] {
	return text
		.split("\n")
		.flatMap((line, index) =>
			[...line.matchAll(CITATION)].flatMap(([, source, quote]) =>
				source === undefined || quote === undefined ? [] : [{ source, quote, line: index + 1 }],
			),
		);
}

/**
 * The certainty of `citation`: `proven` when its source is one of the question's sources `named`, or under one, its
 * text `fetched` exists, and its quote stands in it; else `guessed`, with the first rule it fails. The fetched text is
 * read only for a source the question's sources cover, and only by the source's normal form (`normalSource`).
 */
export function checkCitation(citation: Citation, named: readonly Source[], fetched: Fetched): CitationCheck {
	const { source } = citation;
	const coverage = sourceCoverage(source, named);
	if ("reason" in coverage) {
		return { certainty: "guessed", reason: coverage.reason };
	}
	const text = fetched(coverage.form);
	if (text === undefined) {
		return { certainty: "guessed", reason: `${source} was not fetched` };
	}
	if (!quoteStands(text, citation.quote)) {
		return {
			certainty: "guessed",
			reason: `the quote does not stand, exactly and not blank, in the text fetched from ${source}`,
		};
	}
	return { certainty: "proven", reason: null };
}

/**
 * The normal form of `citation`'s source when the question's sources `named` cover it, else none. It is the one key by
 * which R-211's fetch reads a source and saves its text, and by which `checkCitation` looks that text up, so the fetch
 * reads what the check compared (R-199 Decision 14, T-25).
 */
export function normalSource(citation: Citation, named: readonly Source[]): string | undefined {
	const coverage = sourceCoverage(citation.source, named);
	return "form" in coverage ? coverage.form : undefined;
}

/**
 * True when `path` is a path a repository's file may have: relative, with no `%` and no `\`, and no empty, `.` or `..`
 * segment, so neither a fetch that decodes it nor one that reads `\` as a separator leaves the revision's tree. R-211's
 * fetch takes a repository's file only by this rule (R-199 Decision 11, T-25).
 */
export function isRepositoryPath(path: string): boolean {
	return !PATH_MARK.test(path) && path.split("/").every((segment) => !PATH_SEGMENTS.includes(segment));
}

/**
 * The `resolved` divergences of `synthesis` that research counts as open (T-35 (1), (3)): one whose evidence cites no
 * source, or cites one that is not `proven`, each with the reason of the first such citation (R-199 Decision 8).
 */
export function unsettled(
	synthesis: Extract<Synthesis, { readonly reason: null }>,
	named: readonly Source[],
	fetched: Fetched,
): Unsettled[] {
	return synthesis.divergences.flatMap((divergence) => {
		if (divergence.word !== "resolved") {
			return [];
		}
		const { id, line } = divergence;
		const where = `the resolved divergence ${id} on line ${line}`;
		const citations = citationsIn(divergence.evidence);
		if (citations.length === 0) {
			return [{ id, line, reason: `${where} cites no source as <source> "<quote>"` }];
		}
		const [guessed] = citations.flatMap((citation) => checkCitation(citation, named, fetched).reason ?? []);
		return guessed === undefined ? [] : [{ id, line, reason: `${where} rests on a guessed citation: ${guessed}` }];
	});
}

/**
 * The repository, revision and path of a repository's file as `text`, a citation's source or its normal form, names it:
 * what stands before the first `@` followed by 7 to 40 lower-case hexadecimal digits and a `:`, those digits, and what
 * follows the `:`; none for any other text. The one split of that form, which `sourceCoverage` and R-211's fetch take
 * alike, so the fetch splits a key as the check did (T-25).
 */
export function repositoryFile(text: string): RepositoryFile | undefined {
	const [, repository, revision, path] = REPOSITORY_FILE.exec(text) ?? [];
	return repository === undefined || revision === undefined || path === undefined
		? undefined
		: { repository, revision, path };
}

/**
 * The normal form of the source `source` when the question's sources `named` cover it, or why they do not (R-199
 * Decision 14). A repository's file must be of a named repository at that revision, whose URL holds no user name or
 * password, by a path the rule of `isRepositoryPath` allows; its form is the repository's parsed URL, `@`, the
 * revision, `:` and the path. Any other source must be a URL with no user name or password that a named URL covers;
 * its form is its parsed `href` without the fragment, so the parser has resolved its dot segments, a host's letter case
 * and a default port before the fetch reads it. A reason for user info names the source not at all, since its text
 * holds the user name or the password (R-211 B15, A-008).
 */
function sourceCoverage(source: string, named: readonly Source[]): SourceCoverage {
	const file = repositoryFile(source);
	if (file !== undefined) {
		const { repository, revision, path } = file;
		const parsed = URL.parse(repository);
		if (parsed !== null && holdsUserInfo(parsed)) {
			return { reason: "a cited repository's URL holds a user name or a password, which the fetch never sends" };
		}
		const url = parsed?.href;
		const ours =
			url !== undefined &&
			named.some((one) => one.kind === "repository" && one.revision === revision && URL.parse(one.url)?.href === url);
		if (!ours) {
			return { reason: `${source} is a file of no repository the question names at that revision` };
		}
		return isRepositoryPath(path)
			? { form: `${url}@${revision}:${path}` }
			: { reason: `${source} names a path that is blank or absolute, or holds a %, a \\ or an empty, . or .. segment` };
	}
	const cited = URL.parse(source);
	if (cited !== null && holdsUserInfo(cited)) {
		return { reason: "a cited URL holds a user name or a password, which the fetch never sends" };
	}
	if (cited === null || !named.some((one) => one.kind === "url" && covers(one.url, cited))) {
		return { reason: `${source} is neither a URL the question names nor a URL under one` };
	}
	cited.hash = "";
	return { form: cited.href };
}

/** True when `url` holds a user name or a password, which its `href` would carry to its host. */
function holdsUserInfo(url: URL): boolean {
	return url.username !== "" || url.password !== "";
}

/**
 * True when the named URL `name` covers the cited URL `cited` (R-199 Decision 5): the same scheme, host and port, and a
 * path equal to the named one or below it at a `/`; a named URL with a query covers only itself; a fragment, which a
 * fetch never sends, does not count.
 */
function covers(name: string, cited: URL): boolean {
	const named = URL.parse(name);
	if (named === null || named.protocol !== cited.protocol || named.host !== cited.host) {
		return false;
	}
	if (named.search !== "") {
		return cited.pathname === named.pathname && cited.search === named.search;
	}
	const below = named.pathname.endsWith("/") ? named.pathname : `${named.pathname}/`;
	return cited.pathname === named.pathname || cited.pathname.startsWith(below);
}

/** True when `text` parses as an `http:` or `https:` URL. */
function isWebUrl(text: string): boolean {
	const url = URL.parse(text);
	return url?.protocol === "http:" || url?.protocol === "https:";
}

/**
 * The URL `found` without the marks at its end that close something around it. A `)` goes only while the URL holds
 * more `)` than `(`, so a page whose name ends in brackets keeps its own (R-199 Decision 12).
 */
function withoutClosing(found: string): string {
	let text = found;
	for (let last = text.at(-1); last !== undefined && closesAround(text, last); last = text.at(-1)) {
		text = text.slice(0, -1);
	}
	return text;
}

/** True when `last`, the last mark of the URL `text`, closes something around it rather than being part of it. */
function closesAround(text: string, last: string): boolean {
	if (last === ")") {
		return text.split(")").length > text.split("(").length;
	}
	return CLOSING.includes(last);
}
