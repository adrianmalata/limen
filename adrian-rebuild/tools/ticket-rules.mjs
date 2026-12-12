/* PL: Reguły wierszy `## Tickets` zależne od plików ticket.md (Node, bez zależności), wydzielone z check.mjs, żeby
   dało się je testować na napisach (D-054). Status `ready` wymaga ticket.md albo, gdy zależności nie są `done`,
   wpisu decyzji wskazanego w statusie; ticket pair może mieć `Run` = `night` dopiero z datowanym wpisem w swoim
   `## Decisions`; polecenia kryteriów ticketów `ready` i `active` są dopasowywane do allow-listy Claude Code, a ich
   `## Change` nie może trzymać ścieżki w jednym spanie z `git rm` albo `git mv` (D-099), także za blokiem kodu, który
   skan pomija (D-264); każdy plik, który uruchamia
   test ich kryterium albo nazywa pathspec `git grep`, istnieje albo stoi sam w spanie `## Change` (D-105); plik po
   `--out` narzędzia jest zapisywany, nie czytany, więc nie musi istnieć (D-146 (7)). Ticket, którego kolumna API
   wymienia `pi` albo `bridge`, nazywa sam w spanie istniejącą ścieżkę pod `adrian-rebuild/input/vendor/`, z której
   cytuje kod silnika (D-209 (1)). Stan: działa; test w tools/test-ticket-rules.mjs. */

import { changePaths, covered, withoutFences } from "./review-guard.mjs";

const PLAN = "adrian-rebuild/plan.md";

// `blocked`: a night run's question waits in `.night/questions.md`; `ready (D-NNN)` names the decisions a ticket whose
// dependencies are not done relies on, so code and not prose links them (D-054 (1)).
export const STATUS = /^(planned|ready( \(D-\d{3}(, D-\d{3})*\))?|active|blocked|done|dropped \(.+\))$/;
const DATED_ENTRY = /^- \d{4}-\d{2}-\d{2} /m;
// The night logs show that a `|` inside single quotes does not split a command, so the split follows the shell's quotes.
const OPERATORS = ["&&", "||", ";", "|", "&", "\n"];
const EXPANSION = "holds a variable or command expansion ($ or `) outside single quotes";
// D-105 (2): the commands of a criterion that name files, each up to where its files start: the test runs, and the
// pathspecs after a `git grep`'s `--`, since a pathspec that matches no file makes the grep exit 1 whatever the text,
// so a criterion `→ exit 1` on a removed file would pass without checking anything. A grep's pattern is no file.
const FILE_LISTS = [/^node --test\s+/, /^node \S*fails-before\.mjs\s+/, /^sh\s+/, /^git grep\s.*?\s--\s+/];
// D-209 (1): the engines of the `API` column whose code is vendored; Herdr and systemd have no vendored source.
const VENDORED = new Set(["pi", "bridge"]);
const VENDOR = "adrian-rebuild/input/vendor/";

/** The body of the level-2 section `## <name>`, up to the next level-2 heading. */
export function section(text, name) {
	// A `## ` line inside a fenced code block (the ticket.md template, a reply format) is not a heading.
	const lines = text.split("\n");
	let fenced = false;
	let inside = false;
	const body = [];
	for (const line of lines) {
		if (line.startsWith("```")) {
			fenced = !fenced;
		}
		const heading = !fenced && line.startsWith("## ");
		if (heading) {
			inside = line === `## ${name}`;
		} else if (inside) {
			body.push(line);
		}
	}
	return body.length === 0 ? "" : `${body.join("\n")}\n`;
}

/** The tickets a ticket depends on, directly or through others (the ticket itself is included only on a cycle). */
function dependencyClosure(ticket, byId) {
	const closure = new Set();
	const queue = [ticket];
	while (queue.length > 0) {
		for (const id of queue.pop().Depends.split(", ")) {
			const target = byId.get(id);
			if (target !== undefined && !closure.has(target)) {
				closure.add(target);
				queue.push(target);
			}
		}
	}
	return closure;
}

/** D-054 (3): Adrian's answers to a pair ticket's variants sheet are dated entries of its `ticket.md` → `## Decisions`. */
function choicesRecorded(ticket, files) {
	return DATED_ENTRY.test(section(files.get(ticket.ID)?.text ?? "", "Decisions"));
}

/**
 * D-011: no delegated ticket depends on a pair ticket of its stage; `Run` follows from the mode and the dependencies,
 * except that a pair ticket whose `ticket.md` records its choices may run at night (D-054 (3)), and then counts as a
 * night ticket of its stage for the tickets after it.
 */
export function checkRuns(tickets, files) {
	const errors = [];
	const byId = new Map(tickets.map((ticket) => [ticket.ID, ticket]));
	for (const ticket of tickets) {
		const closure = dependencyClosure(ticket, byId);
		if (closure.has(ticket)) {
			errors.push(`${PLAN}: ${ticket.ID}: lies on a cycle of dependencies`);
		}
		const sameStage = [...closure].filter(({ Stage }) => Stage === ticket.Stage);
		const pairs = sameStage.filter(({ Mode }) => Mode === "pair").map(({ ID }) => ID);
		if (ticket.Mode === "delegated" && pairs.length > 0) {
			errors.push(
				`${PLAN}: ${ticket.ID}: delegated, but depends on the pair ticket(s) ${pairs.join(", ")} of its stage`,
			);
		}
		const night = (other) => other.Mode === "delegated" || (other.Run === "night" && choicesRecorded(other, files));
		const run = ticket.Mode === "delegated" ? "night" : sameStage.some(night) ? "day-after" : "day";
		if (ticket.Mode === "pair" && ticket.Run === "night") {
			if (!choicesRecorded(ticket, files)) {
				errors.push(
					`${PLAN}: ${ticket.ID}: Run is "night", but its ticket.md records no choices in ## Decisions (D-054 (3))`,
				);
			}
		} else if (ticket.Run !== run) {
			errors.push(`${PLAN}: ${ticket.ID}: Run is "${ticket.Run}", but its mode and dependencies make it "${run}"`);
		}
	}
	return errors;
}

/** The criteria of `## Acceptance`; a command is a backticked span followed by `→ exit` (D-025). */
export function criteria(ticketText) {
	const found = [];
	let current;
	for (const line of section(ticketText, "Acceptance").split("\n")) {
		// A line without the template's colon still opens a criterion, so its command cannot escape the checks.
		const start = line.match(/^- (AC-\d+)\b(.*)$/);
		if (start) {
			current = { id: start[1], judgment: /^\s*\(judgment\)/.test(start[2]), text: start[2] };
			found.push(current);
		} else if (current && /^\s+\S/.test(line)) {
			current.text += ` ${line.trim()}`;
		} else {
			current = undefined;
		}
	}
	return found.map(({ id, judgment, text }) => ({
		id,
		judgment,
		commands: [...text.matchAll(/`([^`]+)` → exit\b/g)].map(([, command]) => command),
	}));
}

/** A rule's `*` matches any text; a trailing ` *` also matches the bare command, as the night logs show. */
function ruleRegex(pattern) {
	const bareToo = pattern.endsWith(" *");
	const body = bareToo ? pattern.slice(0, -2) : pattern;
	const source = body
		.split("*")
		.map((piece) => piece.replace(/[.+?^${}()|[\]\\]/g, "\\$&"))
		.join(".*");
	return new RegExp(`^${source}${bareToo ? "( .*)?" : ""}$`);
}

/**
 * The `Bash` rules of a Claude Code settings file; a bare `Bash` stands for `Bash(*)`. A night run is in `dontAsk`
 * mode, which refuses what an `ask` rule would ask, so an `ask` rule refuses as a deny rule does.
 */
export function loadPermissions(json) {
	const permissions = JSON.parse(json).permissions ?? {};
	const bash = (name) => {
		const rules = permissions[name] ?? [];
		if (!Array.isArray(rules)) {
			throw new Error(`permissions.${name} must be an array`);
		}
		return rules
			.map((rule) => (typeof rule === "string" ? rule.match(/^Bash(?:\((.*)\))?$/) : null))
			.filter((match) => match !== null)
			.map(([rule, pattern = "*"]) => ({ rule: `${name} rule ${rule}`, regex: ruleRegex(pattern) }));
	};
	return { allow: bash("allow"), deny: [...bash("deny"), ...bash("ask")] };
}

/** The index just after the quote that closes the one at `index`, or -1; a backslash escapes only in double quotes. */
function closingQuote(command, index) {
	const quote = command[index];
	for (let at = index + 1; at < command.length; at += 1) {
		if (quote === '"' && command[at] === "\\") {
			at += 1;
		} else if (command[at] === quote) {
			return at + 1;
		}
	}
	return -1;
}

/** The token at `index`: where it ends, whether it is an operator, or why the command is refused. */
function token(command, index) {
	const char = command[index];
	if (char === "'" || char === '"') {
		const next = closingQuote(command, index);
		if (next < 0) {
			return { reason: "has an unbalanced quote" };
		}
		return char === '"' && /[$`]/.test(command.slice(index, next)) ? { reason: EXPANSION } : { next };
	}
	if (char === "$" || char === "`") {
		return { reason: EXPANSION };
	}
	if (char === ">" || char === "<") {
		return { reason: "holds a redirection (> or <); a tool writes its file with --out <file> (D-016)" };
	}
	if (char === "\\") {
		return { next: index + 2 };
	}
	const operator = OPERATORS.find((candidate) => command.startsWith(candidate, index));
	return operator ? { next: index + operator.length, operator } : { next: index + 1 };
}

/** The parts of a compound command, or the reason it is refused before any rule is read. */
function splitCommand(command) {
	const parts = [""];
	for (let index = 0; index < command.length; ) {
		const { next, operator, reason } = token(command, index);
		if (reason) {
			return { reason };
		}
		if (operator) {
			parts.push("");
		} else {
			parts[parts.length - 1] += command.slice(index, next);
		}
		index = next;
	}
	return { parts: parts.map((part) => part.trim()) };
}

/** Why Claude Code's permissions refuse the command, or `undefined` when every part matches an allow rule. */
export function refusal(command, { allow, deny }) {
	const { parts, reason } = splitCommand(command);
	if (reason) {
		return `\`${command}\` ${reason}`;
	}
	for (const part of parts) {
		const denied = deny.find(({ regex }) => regex.test(part));
		if (denied) {
			return `\`${part}\` matches the ${denied.rule}`;
		}
		if (!allow.some(({ regex }) => regex.test(part))) {
			return `\`${part}\` matches no allow rule of .claude/settings.local.json`;
		}
	}
	return undefined;
}

/** The entry `- YYYY-MM-DD D-NNN …` of `## Decisions` with its indented lines, or `undefined`. */
function decisionEntry(decisions, id) {
	const lines = decisions.split("\n");
	const start = lines.findIndex((line) => new RegExp(`^- \\d{4}-\\d{2}-\\d{2} ${id}\\b`).test(line));
	if (start < 0) {
		return undefined;
	}
	const end = lines.findIndex((line, index) => index > start && !/^\s+\S/.test(line));
	return lines.slice(start, end < 0 ? undefined : end).join("\n");
}

/** D-054 (1): a ready ticket has its `ticket.md`, or, while a dependency is not done, a decision entry it names. */
function readyRecordErrors(ticket, file, done, decisions) {
	const named = [...ticket.Status.matchAll(/D-\d{3}/g)].map(([id]) => id);
	const errors = [];
	for (const id of named) {
		const entry = decisionEntry(decisions, id);
		if (entry === undefined) {
			errors.push(`${PLAN}: ${ticket.ID}: ${id} is no entry of ## Decisions`);
		} else if (!new RegExp(`\\b${ticket.ID}\\b`).test(entry)) {
			errors.push(`${PLAN}: ${ticket.ID}: ${id} does not name ${ticket.ID}`);
		}
	}
	const dependencies = ticket.Depends === "—" ? [] : ticket.Depends.split(", ");
	if (file !== undefined) {
		return errors;
	}
	if (dependencies.every((id) => done.has(id))) {
		errors.push(`${PLAN}: ${ticket.ID}: ready with its dependencies done, but it has no ticket.md (D-054 (1))`);
	} else if (named.length === 0) {
		errors.push(
			`${PLAN}: ${ticket.ID}: ready with no ticket.md and no decision entry named as ready (D-NNN) (D-054 (1))`,
		);
	}
	return errors;
}

/** D-025, D-036: every criterion that is no judgment names a command with its exit code, which the allow-list passes. */
function criterionErrors({ path, text }, permissions) {
	const errors = [];
	for (const { id, judgment, commands } of criteria(text)) {
		if (!judgment && commands.length === 0) {
			errors.push(`${path}: ${id}: no command with its exit code (\`<command>\` → exit N, D-025)`);
		}
		for (const command of permissions === undefined ? [] : commands) {
			const reason = refusal(command, permissions);
			if (reason !== undefined) {
				errors.push(`${path}: ${id}: ${reason} (D-036)`);
			}
		}
	}
	return errors;
}

/**
 * D-089, D-099 (2): `review-guard.mjs` reads a deleted or moved path of `## Change` only from a backtick span without
 * spaces, so a span that holds `git rm` or `git mv` with a path would void the implementer's run. The scan reads the
 * section without its fenced blocks, whose quoted backticks would shift its pairing (D-264).
 */
function changeFormErrors({ path, text }) {
	const errors = [];
	for (const [span, body] of withoutFences(section(text, "Change")).matchAll(/`([^`]+)`/g)) {
		const [git, verb, ...rest] = body.trim().split(/\s+/);
		if (git === "git" && (verb === "rm" || verb === "mv") && rest.some((word) => /\/|\.\w+$/.test(word))) {
			errors.push(`${path}: ## Change: ${span} holds a path; write each path in its own backticks (D-089, D-099)`);
		}
	}
	return errors;
}

/**
 * The files that the lists of FILE_LISTS in a command name, read from the parts the allow-list reads. A word that
 * starts with `-` is an option (one whose value stands as its own word is not told apart: criteria write `--name=value`;
 * only the tools' `--out <file>` is, since its file is written, not read: D-146 (7)), one that starts with `:` is a
 * pathspec's magic, and a glob is a pattern the runner or git expands. A command the allow-list rule refuses names none.
 */
function namedFiles(command) {
	return (splitCommand(command).parts ?? []).flatMap((part) => {
		const list = FILE_LISTS.find((start) => start.test(part));
		const words = list === undefined ? [] : part.replace(list, "").split(/\s+/);
		const out = words.indexOf("--out");
		if (out >= 0) {
			words.splice(out, 2);
		}
		return words.map((word) => word.replace(/^['"]|['"]$/g, "")).filter((word) => !/^[-:]|[*?[]/.test(word));
	});
}

/**
 * D-105 (2): every file a criterion's test runs and grep pathspecs name exists, or `## Change` names it alone in
 * backticks as one the ticket creates or removes (D-089), so a criterion cannot name a test an earlier ticket removed
 * (R-103 Decision 24).
 */
function namedFileErrors({ path, text }, exists) {
	// The reading of `## Change` that the implementer's run is held to (D-015), so both agree on what a ticket names.
	const named = changePaths(text);
	const errors = [];
	for (const { id, commands } of criteria(text)) {
		for (const file of new Set(commands.flatMap(namedFiles))) {
			if (!exists(file) && !covered(file, named)) {
				errors.push(
					`${path}: ${id}: names the file ${file}, which does not exist; a file the ticket creates is named in ## Change in its own backticks (D-105)`,
				);
			}
		}
	}
	return errors;
}

/**
 * D-209 (1): a ticket whose `API` names Pi or the bridge quotes the code it relies on from their vendored copy, so it
 * names a path under VENDOR alone in backticks, one that exists when `exists` is given; a `path:line` is looked up as
 * its path. Whether the quote is right is the reviewer's check.
 */
function vendorErrors({ path, text }, api, exists) {
	if (!api.split(", ").some((name) => VENDORED.has(name))) {
		return [];
	}
	// The reading of a backticked path that `changePaths` uses: a span without spaces.
	const named = [...text.matchAll(/`([^`\s]+)`/g)]
		.map(([, span]) => span.replace(/:\d+(-\d+)?$/, ""))
		.filter((span) => span.startsWith(VENDOR) && span.length > VENDOR.length);
	if (named.length === 0) {
		return [
			`${path}: API "${api}": names no path under ${VENDOR} alone in backticks; quote the Pi or bridge code the change relies on and name the vendored file it comes from (D-209 (1))`,
		];
	}
	if (exists === undefined || named.some((vendored) => exists(vendored))) {
		return [];
	}
	return [
		`${path}: API "${api}": no path it names under ${VENDOR} exists (${[...new Set(named)].join(", ")}); name the vendored file the quote comes from, the bridge's tarball while its unpacked copy is missing (D-209 (1))`,
	];
}

/**
 * D-054 (1): the record a ready ticket needs, and the criteria and the `## Change` form of every ready or active
 * ticket, and the vendored source of one that relies on Pi or the bridge (D-209 (1)). Other statuses are not checked,
 * so a blocked ticket keeps the criterion that blocked it, and a done one its history. `permissions` is absent without
 * a settings file; `exists` (whether a path of the checkout exists) is absent in the string tests of the other rules.
 */
export function checkReady(tickets, { files, decisions, permissions, exists }) {
	const done = new Set(tickets.filter(({ Status }) => Status === "done").map(({ ID }) => ID));
	const errors = [];
	for (const ticket of tickets) {
		const file = files.get(ticket.ID);
		if (ticket.Status.startsWith("ready")) {
			errors.push(...readyRecordErrors(ticket, file, done, decisions));
		}
		if (file !== undefined && /^(ready|active)\b/.test(ticket.Status)) {
			errors.push(...criterionErrors(file, permissions), ...changeFormErrors(file));
			errors.push(...(exists === undefined ? [] : namedFileErrors(file, exists)));
			errors.push(...vendorErrors(file, ticket.API, exists));
		}
	}
	return errors;
}
