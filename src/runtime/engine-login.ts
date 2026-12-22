// The one reading of Pi 1.11.0's end on a route whose provider has no login (A-116, R-223). Pi's prompt checks the
// provider's login before its run starts and throws `No API key found for <provider>.`, or for an OAuth provider
// `Authentication failed for "<provider>". …` (pi-coding-agent@1.11.0/dist/core/agent-session.js#L1848-L1857); print
// mode, which Limen runs, writes that message on stderr and exits 1 before any model call
// (dist/modes/print-mode.js#L141-L143). Pi alone decides whether a provider has a login, so Limen reads Pi's own words
// at the end instead of a check of its own at the start. The job's wrapper (src/runtime/wrapper.ts) and the research
// runner (src/research/engine-run.ts) both read the engine's first stderr line here (T-25 (1), A-016 (1)) and end such
// a run `failed`, kind `launch`, since its engine never got to work. The line kept is cut to the registry's bound,
// since stderr is the engine's text (T-10).
import { StringDecoder } from "node:string_decoder";
import { limitValue } from "../limit-registry.ts";
import { fitted } from "../word-cut.ts";

/** The most characters a failure keeps of the engine's line (T-10). */
const LINE_CHARACTERS = limitValue("engine-line-characters");
/** Pi's line for a provider with no API key, its provider one word as a route names it. */
const NO_API_KEY = /^No API key found for (\S+)\.$/u;
/** Pi's line for an OAuth provider with no valid login: its first sentence names the provider. */
const AUTHENTICATION_FAILED = /^Authentication failed for "([^"\s]+)"\.(?: |$)/u;

/** Pi's no-login end as one line of stderr names it: the provider, and the line cut to its bound. */
export type NoLoginLine = { readonly provider: string; readonly line: string };

/**
 * The provider that `line`, the first line of the engine's stderr, names when it is one of Pi's two no-login lines, and
 * the line cut at a word to the registry's bound (`fitted`); undefined for any other line.
 */
export function noLoginLine(line: string): NoLoginLine | undefined {
	const text = line.trimEnd();
	const provider = (NO_API_KEY.exec(text) ?? AUTHENTICATION_FAILED.exec(text))?.[1];
	return provider === undefined ? undefined : { provider, line: fitted(text, LINE_CHARACTERS) };
}

/**
 * The failure of a run whose engine exited non-zero with `line` as its first stderr line, on a route whose provider is
 * `routeProvider`: kind `launch`, its detail the route's provider and Pi's line, nothing else of stderr; undefined when
 * the line is no no-login line, so the end stays the engine's exit. A route that names no provider, as a record from
 * before the routes file can, takes the provider the line names.
 */
export function noLoginFailure(
	line: string,
	routeProvider: string | null,
): { readonly kind: "launch"; readonly detail: string } | undefined {
	const read = noLoginLine(line);
	if (read === undefined) {
		return undefined;
	}
	const provider = routeProvider ?? read.provider;
	return { kind: "launch", detail: `the route's provider ${provider} has no login for the engine: ${read.line}` };
}

/**
 * The first line of an engine's stderr as its chunks come: `add` takes each chunk, decoded as UTF-8 across chunks, up
 * to the first line break, and keeps at most one character past the registry's bound, so an engine that writes no
 * line break makes it hold no more, and `noLoginLine` still sees that the line was longer; `line` gives what it holds.
 */
export function stderrFirstLine(): { readonly add: (chunk: Buffer | string) => void; readonly line: () => string } {
	const decoder = new StringDecoder("utf8");
	const most = LINE_CHARACTERS + 1;
	let kept = "";
	let ended = false;
	return {
		add(chunk: Buffer | string): void {
			if (ended) {
				return;
			}
			const text = typeof chunk === "string" ? chunk : decoder.write(chunk);
			const end = text.indexOf("\n");
			// Two UTF-16 units hold at least one character, so this slice keeps every character the bound can take.
			const points = [...kept, ...(end === -1 ? text : text.slice(0, end)).slice(0, 2 * most)];
			kept = points.slice(0, most).join("");
			ended = end !== -1 || points.length > LINE_CHARACTERS;
		},
		line: () => kept,
	};
}
