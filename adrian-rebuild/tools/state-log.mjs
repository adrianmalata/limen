/* PL: Jedyny moduł kształtu sekcji `## State` planu i dziennika `state-log.md` (D-220 (2)). `checkState` wymaga
   wskaźnika na dziennik jako pierwszego akapitu, dokładnie jednego akapitu `Next` i najwyżej jednego wpisu (sesji
   albo nocy); `logPrevious` przenosi na koniec dziennika każdy akapit sekcji poza wskaźnikiem i ostatnim `Next`
   (którego kopię też dopisuje; blok kodu w całości), przy samym wskaźniku i `Next` nie robi nic i zakłada dziennik
   ze streszczeniem, gdy go nie ma; `checkLog` sprawdza, że dziennik
   tylko rośnie względem HEAD. Używają go check.mjs i `handover.mjs log-previous`. Stan: działa; test w
   tools/test-state-log.mjs. */

export const LOG = "adrian-rebuild/state-log.md";
const POINTER_START = `Older entries: \`${LOG}\``;
export const POINTER =
	`${POINTER_START}, oldest first (D-220 (2)). This section holds only the newest entry\n` +
	"and `Next`. A session's first act after `close-previous`, and a night run's first act, is\n" +
	"`node adrian-rebuild/tools/handover.mjs log-previous`, which appends every paragraph here but this one to the log,\n" +
	"with a copy of `Next`, and keeps `Next`; the session then writes its entry above `Next`, opening it with its name in\n" +
	"backticks and its date in parentheses, or with `Night run`. `check.mjs` refuses a second entry and a second `Next`.";
// An entry opens with a session's name and the parenthesis of its date, or with a night run's heading; a paragraph
// that only starts with a name ("`limen-rebuild-9` starts …") is no entry.
const ENTRY = /^(`limen-rebuild-\d+` \(|Night run\b)/;
const NEXT = /^Next\b/;
const LOG_HEAD = `<!-- PL: Dziennik starszych wpisów sekcji \`## State\` planu przebudowy, od najstarszego. Dopisuje je
polecenie \`handover.mjs log-previous\`, które zostawia w planie tylko wskaźnik, najnowszy wpis i \`Next\`, a check.mjs
odrzuca zmianę lub usunięcie wcześniejszego tekstu (D-220 (2)). Stan: rośnie z każdą sesją; najnowszy wpis jest w
plan.md. -->

# State log

The older paragraphs of \`plan.md\` → \`## State\`, oldest first, as \`node adrian-rebuild/tools/handover.mjs
log-previous\` moved them; text is only appended (D-220 (2)).
`;

/** A refusal of `logPrevious`: the plan's state cannot be moved as it stands. */
export class StateRefusal extends Error {}

/** The `## State` section of `text`: the text before it, its paragraphs, and the text from the next heading on. */
function stateSection(text) {
	const lines = text.split("\n");
	let fenced = false;
	let start = -1;
	let end = lines.length;
	for (const [index, line] of lines.entries()) {
		if (line.startsWith("```")) {
			fenced = !fenced;
		}
		if (fenced || !line.startsWith("## ")) {
			continue;
		}
		if (start >= 0) {
			end = index;
			break;
		}
		if (line === "## State") {
			start = index;
		}
	}
	if (start < 0) {
		return undefined;
	}
	const body = lines
		.slice(start + 1, end)
		.join("\n")
		.trim();
	return {
		before: lines.slice(0, start).join("\n"),
		paragraphs: paragraphsOf(body),
		after: lines.slice(end).join("\n"),
	};
}

/** Paragraphs split at blank lines outside fenced blocks, so a fenced block moves whole, with its own blank lines. */
function paragraphsOf(body) {
	const paragraphs = [];
	let current = [];
	let fenced = false;
	for (const line of body.split("\n")) {
		if (line.startsWith("```")) {
			fenced = !fenced;
		}
		if (fenced || line.trim() !== "") {
			current.push(line);
		} else if (current.length > 0) {
			paragraphs.push(current.join("\n"));
			current = [];
		}
	}
	if (current.length > 0) {
		paragraphs.push(current.join("\n"));
	}
	return paragraphs;
}

function joinSection({ before, after }, paragraphs) {
	const section = `## State\n\n${paragraphs.join("\n\n")}\n`;
	return `${before}\n${section}${after === "" ? "" : `\n${after}`}`;
}

/** The errors of the section's shape, each a sentence without the file's name. */
export function checkState(planText) {
	const section = stateSection(planText);
	if (section === undefined) {
		return ["no section `## State`"];
	}
	const errors = [];
	if (!section.paragraphs[0]?.startsWith(POINTER_START)) {
		errors.push(`\`## State\` does not open with the pointer "${POINTER_START} …" (D-220 (2))`);
	}
	const nexts = section.paragraphs.filter((paragraph) => NEXT.test(paragraph)).length;
	if (nexts !== 1) {
		errors.push(`\`## State\` holds ${nexts} paragraphs that start with \`Next\`; it holds exactly one (D-220 (2))`);
	}
	const entries = section.paragraphs.filter((paragraph) => ENTRY.test(paragraph)).length;
	if (entries > 1) {
		errors.push(
			`\`## State\` holds ${entries} entries; it holds only the newest: run \`node adrian-rebuild/tools/handover.mjs ` +
				"log-previous` before writing a new one (D-220 (2))",
		);
	}
	return errors;
}

/**
 * Moves every paragraph of `## State` but the pointer and the last `Next` to the end of the log, with a copy of that
 * `Next`; inserts the pointer when the section has none. `logText` undefined starts a new log. Returns undefined when
 * the section holds nothing besides the pointer and `Next` (T-02: nothing to do). Throws a StateRefusal when the
 * section is missing or holds no `Next`.
 */
export function logPrevious(planText, logText) {
	const section = stateSection(planText);
	if (section === undefined) {
		throw new StateRefusal("no section `## State` in the plan");
	}
	const { paragraphs } = section;
	const next = paragraphs.findLastIndex((paragraph) => NEXT.test(paragraph));
	if (next < 0) {
		throw new StateRefusal("`## State` holds no paragraph that starts with `Next`");
	}
	const pointer = paragraphs[0].startsWith(POINTER_START) ? 0 : -1;
	const moving = paragraphs.filter((_, index) => index !== pointer);
	if (moving.length === 1 && pointer === 0) {
		return undefined;
	}
	return {
		plan: joinSection(section, [pointer === 0 ? paragraphs[0] : POINTER, paragraphs[next]]),
		log: `${(logText ?? LOG_HEAD).trimEnd()}\n\n${moving.join("\n\n")}\n`,
		moved: moving.length - 1,
	};
}

/** The log's text after its summary comment, which may change with the file's content. */
const body = (text) => text.slice(text.indexOf("-->") + 3);

/** The errors when the log does not keep `HEAD`'s text whole at its start; `undefined` is a missing file. */
export function checkLog(logText, headLogText) {
	if (headLogText === undefined) {
		return [];
	}
	if (logText === undefined) {
		return [`${LOG} is missing; HEAD has it (D-220 (2))`];
	}
	// The whole of HEAD's text, its last newline included, so text added to its last line counts as an edit.
	if (!body(logText).startsWith(body(headLogText))) {
		return [`${LOG} changes or removes text of HEAD's log; it is only appended to (D-220 (2))`];
	}
	return [];
}
