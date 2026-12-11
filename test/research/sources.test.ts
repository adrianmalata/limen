// src/research/sources.ts: the sources a question names, the citations of a text, and when code calls a citation
// `proven` against a fixture text standing for its fetched source (T-35 (2), D-251 (4), R-199 Change 3).
import assert from "node:assert/strict";
import test from "node:test";
import { parseSynthesis, type Synthesis } from "../../src/job/synthesis.ts";
import {
	type Citation,
	checkCitation,
	citationsIn,
	isRepositoryPath,
	namedSources,
	normalSource,
	repositoryFile,
	unsettled,
	withoutUrls,
} from "../../src/research/sources.ts";

/** A fixture text standing for a page the fetch saved: what a quote is checked against. */
const PAGE = "URL.parse(input[, base]) returns null when input cannot be parsed, where new URL throws.";
/** A fixture text standing for a repository's file the fetch saved at a revision. */
const SETUP = "Install root's Node as the seat holds it, then run the smoke job on a ticket.";

/** A question that names a page's folder, a page with a path, a search with a query and a repository at a revision. */
const QUESTION =
	"Does URL.parse throw? Read https://nodejs.org/api/ and https://example.com/docs, the search " +
	"https://example.com/search?q=url and the setup of https://github.com/example/repo@0123abc.";
/** The sources the question names. */
const NAMED = namedSources(QUESTION);

/** The fetched text of each source the fixtures cite, by the form the fetch keys it, standing for the folder of the fetch. */
const FETCHED = new Map<string, string>([
	["https://nodejs.org/api/url.html", PAGE],
	["https://example.com/docs", PAGE],
	["https://example.com/docs/url/parse", PAGE],
	["https://example.com/docs/y", PAGE],
	["https://example.com/docs-other", PAGE],
	["https://example.com/doc", PAGE],
	["http://example.com/docs", PAGE],
	["https://example.com:8443/docs", PAGE],
	["https://example.com/docs/../admin", PAGE],
	["https://example.com/docs/%2e%2e/admin", PAGE],
	["https://example.com/search?q=url", PAGE],
	["https://example.com/search?q=other", PAGE],
	["https://example.com/search/more?q=url", PAGE],
	["https://example.com/search", PAGE],
	["https://github.com/example/repo@0123abc:docs/setup.md", SETUP],
	["https://github.com/example/repo@0123abd:docs/setup.md", SETUP],
	["https://github.com/example/repo@0123abcd:docs/setup.md", SETUP],
	["https://github.com/example/repo/blob/main/docs/setup.md", SETUP],
	["https://github.com/example/repo@0123abc:", SETUP],
	["https://github.com/example/repo@0123abc:/docs/setup.md", SETUP],
	["https://github.com/example/repo@0123abc:docs/../../etc/hosts", SETUP],
	["https://github.com/example/repo@0123abc:docs/%2e%2e/%2e%2e/etc/hosts", SETUP],
	["https://github.com/example/repo@0123abc:docs\\..\\..\\etc\\hosts", SETUP],
	["https://github.com/example/repo@0123abc:./docs/setup.md", SETUP],
	["https://github.com/example/repo@0123abc:docs//setup.md", SETUP],
	["https://github.com/example/repo@0123abc:docs/", SETUP],
	["https://other.example/page", PAGE],
]);

/** The fetched text of `source` from the fixture map, or none. */
const fetched = (source: string): string | undefined => FETCHED.get(source);

/** The citation of `source` with `quote`, as `citationsIn` gives it for line 1. */
const cited = (source: string, quote: string): Citation => ({ source, quote, line: 1 });

/** The certainty of the citation of `source` with `quote` against the question's sources and the fixture texts. */
const certainty = (source: string, quote = "returns null") =>
	checkCitation(cited(source, quote), NAMED, fetched).certainty;

/** The synthesis of `lines`, which the test expects to break no rule. */
function sound(lines: readonly string[]): Extract<Synthesis, { readonly reason: null }> {
	const result = parseSynthesis(lines.join("\n"));
	if (result.reason !== null) {
		assert.fail(result.reason);
	}
	return result;
}

test("a question names each http or https URL it holds, each ending at a blank, in its order and once each", () => {
	assert.deepEqual(
		namedSources(
			"Compare https://nodejs.org/api/url.html with http://example.com/a?b=1\nand https://nodejs.org/api/url.html again.",
		),
		[
			{ kind: "url", url: "https://nodejs.org/api/url.html" },
			{ kind: "url", url: "http://example.com/a?b=1" },
		],
	);
});

test("a mark that closes a sentence, a bracket or a quote around a URL is taken off its end", () => {
	const question =
		'(https://a.example/x). <https://a.example/y> "https://a.example/z", [page](https://a.example/w); ' +
		"'https://a.example/v'! `https://a.example/u`? “https://a.example/t”: https://a.example/s]";
	assert.deepEqual(
		namedSources(question).map((source) => source.url),
		["x", "y", "z", "w", "v", "u", "t", "s"].map((path) => `https://a.example/${path}`),
	);
});

test("a ) at a URL's end is taken off only when the URL holds more ) than (, so a page whose name ends in brackets is named whole", () => {
	const question =
		"Read https://en.wikipedia.org/wiki/Foo_(bar) and (see https://a.example/x). " +
		"(https://en.wikipedia.org/wiki/Baz_(qux)).";
	assert.deepEqual(
		namedSources(question).map((source) => source.url),
		["https://en.wikipedia.org/wiki/Foo_(bar)", "https://a.example/x", "https://en.wikipedia.org/wiki/Baz_(qux)"],
	);
});

test("a URL whose last @ is followed by 7 to 40 lower-case hexadecimal digits and nothing else is a repository at that revision", () => {
	const full = "0123456789abcdef0123456789abcdef01234567";
	assert.deepEqual(namedSources(`https://github.com/o/r@0123abc and https://git.example/o/r.git@${full}.`), [
		{ kind: "repository", url: "https://github.com/o/r", revision: "0123abc" },
		{ kind: "repository", url: "https://git.example/o/r.git", revision: full },
	]);
});

test("a URL whose last @ is followed by anything else stays a URL, an npm scope's page among them", () => {
	const urls = [
		"https://www.npmjs.com/package/@biomejs/biome",
		"https://github.com/o/r@main",
		"https://github.com/o/r@0123ab",
		"https://github.com/o/r@0123ABC",
		"https://github.com/o/r@0123abc/docs",
		"https://github.com/o/r@0123456789abcdef0123456789abcdef012345678",
	];
	assert.deepEqual(
		namedSources(urls.join(" ")),
		urls.map((url) => ({ kind: "url", url })),
	);
});

test("a question with no http or https URL that parses names no source", () => {
	assert.deepEqual(namedSources("What do ftp://a.example, www.example.com, https:// and https://[ say?"), []);
});

// R-200 Decision 10 (5): the scanner and the question's slug take URLs out by the form namedSources reads.
test("a text without its URLs keeps every other word, each URL up to its blank, a revision and closing marks with it, a blank", () => {
	assert.equal(
		withoutUrls("Read (https://example.com/a?b=c) and https://github.com/example/repo@0123abc, then\nsay why."),
		"Read (  and   then\nsay why.",
	);
});

test("a text's citations are each URL or repository file, one blank and a quote between two double quotes, with its line", () => {
	const text = [
		"Report A",
		'It returns null: https://nodejs.org/api/url.html "returns null" and https://github.com/o/r@0123abc:doc/url.md "URL.parse"',
		'- the folder (https://a.example/x "two / three")',
	].join("\n");
	assert.deepEqual(citationsIn(text), [
		{ source: "https://nodejs.org/api/url.html", quote: "returns null", line: 2 },
		{ source: "https://github.com/o/r@0123abc:doc/url.md", quote: "URL.parse", line: 2 },
		{ source: "https://a.example/x", quote: "two / three", line: 3 },
	]);
});

test("a source with no single blank and closed quote after it is no citation", () => {
	const text = [
		'https://a.example "an open quote',
		'https://a.example  "two blanks"',
		'https://a.example"no blank"',
		'https://a.example\t"a tab"',
		'https://a.example "a quote',
		'over two lines"',
		'a.example "no scheme"',
	].join("\n");
	assert.deepEqual(citationsIn(text), []);
});

test("T-35: a citation of a named source is proven when its quote stands in the fixture of its fetched text, and guessed when it does not", () => {
	assert.deepEqual(
		[certainty("https://example.com/docs"), certainty("https://example.com/docs", "returns undefined")],
		["proven", "guessed"],
	);
});

test("a citation whose quote does not stand is guessed with a reason that names the source and not the quote", () => {
	assert.deepEqual(checkCitation(cited("https://example.com/docs", "returns undefined"), NAMED, fetched), {
		certainty: "guessed",
		reason: "the quote does not stand, exactly and not blank, in the text fetched from https://example.com/docs",
	});
});

test("a blank quote is guessed, even from a named source whose text was fetched", () => {
	assert.deepEqual(
		[certainty("https://example.com/docs", ""), certainty("https://example.com/docs", "  ")],
		["guessed", "guessed"],
	);
});

test("a citation of a source the question does not name is guessed, and its fetched text is not read", () => {
	const read: string[] = [];
	const reading = (source: string) => {
		read.push(source);
		return fetched(source);
	};
	assert.deepEqual(
		[checkCitation(cited("https://other.example/page", "returns null"), NAMED, reading), read],
		[
			{
				certainty: "guessed",
				reason: "https://other.example/page is neither a URL the question names nor a URL under one",
			},
			[],
		],
	);
});

test("a named source whose text was not fetched is guessed", () => {
	assert.deepEqual(checkCitation(cited("https://nodejs.org/api/fs.html", "returns null"), NAMED, fetched), {
		certainty: "guessed",
		reason: "https://nodejs.org/api/fs.html was not fetched",
	});
});

test("a URL below a named URL's path at a slash is proven, and one that only extends the path's text is guessed", () => {
	assert.deepEqual(
		[
			certainty("https://example.com/docs/url/parse"),
			certainty("https://nodejs.org/api/url.html"),
			certainty("https://example.com/docs-other"),
			certainty("https://example.com/doc"),
		],
		["proven", "proven", "guessed", "guessed"],
	);
});

test("a URL with another scheme or port than the named one is guessed, and the scheme's default port is the same port", () => {
	assert.deepEqual(
		[
			certainty("http://example.com/docs"),
			certainty("https://example.com:8443/docs"),
			certainty("https://example.com:443/docs"),
		],
		["guessed", "guessed", "proven"],
	);
});

test("a dot segment that leads out of a named URL's path is guessed, written plain or encoded", () => {
	assert.deepEqual(
		[certainty("https://example.com/docs/../admin"), certainty("https://example.com/docs/%2e%2e/admin")],
		["guessed", "guessed"],
	);
});

test("a named URL with a query covers only its own path and query", () => {
	assert.deepEqual(
		[
			certainty("https://example.com/search?q=url"),
			certainty("https://example.com/search?q=other"),
			certainty("https://example.com/search/more?q=url"),
			certainty("https://example.com/search"),
		],
		["proven", "guessed", "guessed", "guessed"],
	);
});

test("the fragment of a cited URL is ignored, since a fetch never sends it", () => {
	assert.deepEqual(
		[certainty("https://example.com/search?q=url#top"), certainty("https://example.com/docs#part")],
		["proven", "proven"],
	);
});

test("a cited source's text is looked up by its normal form, never by the text the citation holds", () => {
	const read: string[] = [];
	const reading = (form: string) => {
		read.push(form);
		return fetched(form);
	};
	const certainties = [
		checkCitation(cited("https://example.com/docs/x/../../docs/y", "returns null"), NAMED, reading).certainty,
		checkCitation(cited("https://GitHub.com/example/repo@0123abc:docs/setup.md", "run the smoke job"), NAMED, reading)
			.certainty,
	];
	assert.deepEqual(
		[certainties, read],
		[
			["proven", "proven"],
			["https://example.com/docs/y", "https://github.com/example/repo@0123abc:docs/setup.md"],
		],
	);
});

test("the normal form of a URL the question's sources cover is its parsed href without the fragment", () => {
	const sources = [
		"https://example.com/docs/x/../../docs/y",
		"https://example.com/docs/%2e%2e/docs/y",
		"https://EXAMPLE.com:443/docs#part",
		"https://example.com/search?q=url#",
	];
	assert.deepEqual(
		sources.map((source) => normalSource(cited(source, "returns null"), NAMED)),
		[
			"https://example.com/docs/y",
			"https://example.com/docs/y",
			"https://example.com/docs",
			"https://example.com/search?q=url",
		],
	);
});

test("the normal form of a named repository's file is the repository's parsed URL, its revision and its path", () => {
	const sources = [
		"https://github.com/example/repo@0123abc:docs/setup.md",
		"https://GitHub.com:443/example/repo@0123abc:packages/@scope/x.md",
	];
	assert.deepEqual(
		sources.map((source) => normalSource(cited(source, "run the smoke job"), NAMED)),
		[
			"https://github.com/example/repo@0123abc:docs/setup.md",
			"https://github.com/example/repo@0123abc:packages/@scope/x.md",
		],
	);
});

test("a source the question's sources do not cover has no normal form, so the fetch never reads it", () => {
	const sources = [
		"https://other.example/page",
		"https://example.com/docs/../admin",
		"https://github.com/example/repo@0123abd:docs/setup.md",
		"https://github.com/example/repo@0123abc:docs/../../etc/hosts",
	];
	assert.deepEqual(
		sources.map((source) => normalSource(cited(source, "returns null"), NAMED)),
		sources.map(() => undefined),
	);
});

/** The fixture's fetched texts, which record each form a check reads into `read`. */
function recording(read: string[]): (form: string) => string | undefined {
	return (form) => {
		read.push(form);
		return fetched(form);
	};
}

// B15, R-211 Change 3: a normal form with user info would carry what the model wrote to the named host, so no
// citation that holds one gets a form, and its reason names neither the user name nor the password (A-008).
test("a cited URL with a user name or a password is guessed with a reason that names neither, and has no normal form", () => {
	const sources = [
		"https://someone:hunter2@example.com/docs/y",
		"https://someone@example.com/docs/y",
		"https://:hunter2@example.com/docs/y",
	];
	const read: string[] = [];
	const checks = sources.map((source) => checkCitation(cited(source, "returns null"), NAMED, recording(read)));
	const reason = "a cited URL holds a user name or a password, which the fetch never sends";
	assert.deepEqual(
		checks,
		sources.map(() => ({ certainty: "guessed", reason })),
	);
	assert.deepEqual(
		[sources.map((source) => normalSource(cited(source, "returns null"), NAMED)), read],
		[sources.map(() => undefined), []],
	);
});

test("a file of a named repository whose URL holds a user name or a password is guessed with a reason that names neither, and has no normal form", () => {
	const source = "https://someone:hunter2@github.com/example/repo@0123abc:docs/setup.md";
	const named = namedSources(`${QUESTION} and https://someone:hunter2@github.com/example/repo@0123abc`);
	const read: string[] = [];
	const check = checkCitation(cited(source, "run the smoke job"), named, recording(read));
	assert.deepEqual(check, {
		certainty: "guessed",
		reason: "a cited repository's URL holds a user name or a password, which the fetch never sends",
	});
	assert.deepEqual([normalSource(cited(source, "run the smoke job"), named), read], [undefined, []]);
});

// R-211 Change 3, T-25: the fetch splits a key by the rule the check used, so the module writes that rule once.
test("repositoryFile splits a repository file's form into its repository, revision and path, and gives none for any other text", () => {
	assert.deepEqual(
		[
			repositoryFile("https://github.com/example/repo@0123abc:docs/setup.md"),
			repositoryFile("https://github.com/example/repo@0123abc:"),
		],
		[
			{ repository: "https://github.com/example/repo", revision: "0123abc", path: "docs/setup.md" },
			{ repository: "https://github.com/example/repo", revision: "0123abc", path: "" },
		],
	);
	const others = [
		"https://example.com/docs/y",
		"https://github.com/example/repo@0123abc",
		"https://github.com/example/repo@0123ABC:docs",
		"https://github.com/example/repo@0123ab:docs",
	];
	assert.deepEqual(
		others.map((text) => repositoryFile(text)),
		others.map(() => undefined),
	);
});

test("a file of a named repository at its revision, by a relative path, is proven", () => {
	assert.equal(certainty("https://github.com/example/repo@0123abc:docs/setup.md", "run the smoke job"), "proven");
});

test("a file of a named repository at another revision is guessed", () => {
	const reasons = ["0123abd", "0123abcd"].map(
		(revision) =>
			checkCitation(
				cited(`https://github.com/example/repo@${revision}:docs/setup.md`, "run the smoke job"),
				NAMED,
				fetched,
			).reason,
	);
	assert.deepEqual(reasons, [
		"https://github.com/example/repo@0123abd:docs/setup.md is a file of no repository the question names at that revision",
		"https://github.com/example/repo@0123abcd:docs/setup.md is a file of no repository the question names at that revision",
	]);
});

test("a file of a named repository whose path is blank, absolute or holds a .. segment is guessed, and its text is not read", () => {
	const read: string[] = [];
	const reading = (source: string) => {
		read.push(source);
		return fetched(source);
	};
	const sources = ["", "/docs/setup.md", "docs/../../etc/hosts"].map(
		(path) => `https://github.com/example/repo@0123abc:${path}`,
	);
	assert.deepEqual(
		[sources.map((source) => checkCitation(cited(source, "run the smoke job"), NAMED, reading).reason), read],
		[
			sources.map(
				(source) => `${source} names a path that is blank or absolute, or holds a %, a \\ or an empty, . or .. segment`,
			),
			[],
		],
	);
});

test("a file of a named repository whose path holds a %, a backslash, or an empty or . segment is guessed, and its text is not read", () => {
	const read: string[] = [];
	const reading = (source: string) => {
		read.push(source);
		return fetched(source);
	};
	const sources = [
		"docs/%2e%2e/%2e%2e/etc/hosts",
		"docs\\..\\..\\etc\\hosts",
		"./docs/setup.md",
		"docs//setup.md",
		"docs/",
	].map((path) => `https://github.com/example/repo@0123abc:${path}`);
	assert.deepEqual(
		[sources.map((source) => checkCitation(cited(source, "run the smoke job"), NAMED, reading).certainty), read],
		[sources.map(() => "guessed"), []],
	);
});

test("a repository file's path is relative and holds no %, no backslash and no empty, . or .. segment", () => {
	const allowed = ["docs/setup.md", "a", ".github/workflows/ci.yml", "packages/@scope/x/..md"];
	const refused = [
		"",
		"/docs",
		"docs/",
		"docs//x",
		"./docs",
		"docs/.",
		"docs/../x",
		"..",
		"docs/%2e%2e/x",
		"a%20b",
		"docs\\x",
	];
	assert.deepEqual(
		[allowed.filter((path) => isRepositoryPath(path)), refused.filter((path) => isRepositoryPath(path))],
		[allowed, []],
	);
});

test("a URL under a named repository's URL is guessed, since the question names the repository at a revision", () => {
	assert.equal(certainty("https://github.com/example/repo/blob/main/docs/setup.md", "run the smoke job"), "guessed");
});

test("a repository's file under a named URL is guessed when the question names no repository it is of", () => {
	const source = "https://github.com/example/repo@0123abc:docs/setup.md";
	assert.deepEqual(
		checkCitation(cited(source, "run the smoke job"), namedSources("https://github.com/example/"), fetched),
		{
			certainty: "guessed",
			reason: `${source} is a file of no repository the question names at that revision`,
		},
	);
});

test("a resolved divergence whose every citation is proven is settled, and an open divergence is no concern of it", () => {
	const synthesis = sound([
		'D-1: resolved: https://example.com/docs "returns null" and https://nodejs.org/api/url.html "new URL throws"',
		"D-2: open: report A / report B",
	]);
	assert.deepEqual(unsettled(synthesis, NAMED, fetched), []);
});

test("a resolved divergence whose evidence cites no source is unsettled, with its reason", () => {
	const synthesis = sound(["D-1: resolved: both reports agree once they read the same page"]);
	assert.deepEqual(unsettled(synthesis, NAMED, fetched), [
		{ id: "D-1", line: 1, reason: 'the resolved divergence D-1 on line 1 cites no source as <source> "<quote>"' },
	]);
});

test("a resolved divergence with a proven citation beside a guessed one is unsettled, with the guessed one's reason", () => {
	const synthesis = sound([
		"Summary.",
		'D-1: resolved: https://example.com/docs "returns null", https://other.example/page "returns null"',
	]);
	assert.deepEqual(unsettled(synthesis, NAMED, fetched), [
		{
			id: "D-1",
			line: 2,
			reason:
				"the resolved divergence D-1 on line 2 rests on a guessed citation: https://other.example/page is neither a URL the question names nor a URL under one",
		},
	]);
});
