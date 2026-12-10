// The one test that a quote stands in a text (A-034, T-05 (2), T-35 (2)): `limen decide` checks the owner's words in
// an owner message with it, `limen answer` a line of a file on main, and research a citation in its fetched source
// (src/research/sources.ts). Exact, with no change of blanks or case, since a quote that code adjusts no longer proves
// the words stand there (R-199 Decision 6). A pure function with no I/O, in a module of its own, since several domains
// need it (T-25 (2)).

/** True when `quote` is not blank and stands in `text` exactly. */
export function quoteStands(text: string, quote: string): boolean {
	return quote.trim() !== "" && text.includes(quote);
}
