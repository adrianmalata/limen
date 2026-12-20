/* PL: Sprawdzenie raportu z przebudowy (D-294, AC-1 i AC-2 z ticket.md): tabela znalezisk raportu ma dokładnie jeden
   wiersz na każde znalezisko audit.md (A-001–A-124) z dozwolonym pochodzeniem, wagą i decyzją zgodnymi z audytem
   oraz stanem przy a1.0.1, który pasuje do decyzji; każde `ścieżka:linia` z kolumny dowodów istnieje przy tagu a1.0.1,
   a wiersz `resolved` albo `partly` cytuje co najmniej jedno. Jednorazowe narzędzie raportu, bez zależności. Stan:
   działa. */
// Usage: node adrian-rebuild/evidence/rebuild-review/check-report.mjs [report.md]   (from the repository root)
// Exit 0 when every check holds; 1 with one line per problem on stderr; 2 on a usage or read failure.
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";

const TAG = "a1.0.1";
const LAST_AUDIT_ID = 86;
const STATES = new Set(["resolved", "partly", "open", "accepted-risk", "rejected"]);
const FIX_STATES = new Set(["resolved", "partly", "open"]);
const REF = /`?([A-Za-z0-9_.][A-Za-z0-9_./-]*\/?[A-Za-z0-9_.-]+\.[A-Za-z0-9]+|bin\/limen):(\d+)(?:[-–](\d+))?`?/g;

const reportPath = process.argv[2] ?? "adrian-rebuild/evidence/rebuild-review/report.md";

function read(path) {
	try {
		return readFileSync(path, "utf8");
	} catch (error) {
		console.error(`check-report: cannot read ${path}: ${error.message}`);
		process.exit(2);
	}
}

/** The audit's findings: id → { severity, decision }, the decision as its prefix (fix, rejected, …). */
function auditFindings(text) {
	const findings = new Map();
	let id;
	for (const line of text.split("\n")) {
		const heading = /^### (A-\d{3}) /.exec(line);
		if (heading) {
			id = heading[1];
			findings.set(id, {});
			continue;
		}
		if (!id) {
			continue;
		}
		const severity = /^- Severity: (\w+)/.exec(line);
		if (severity) {
			findings.get(id).severity = severity[1];
		}
		const decision = /^- Decision: (.+?)(?: — |$)/.exec(line);
		if (decision) {
			findings.get(id).decision = decision[1].replace(/\s*\(.*?\)\s*/g, "").trim();
		}
	}
	return findings;
}

const lineCounts = new Map();
/** The number of lines of `path` at the tag, or undefined when the tag holds no such file. */
function linesAt(path) {
	if (!lineCounts.has(path)) {
		const shown = spawnSync("git", ["cat-file", "-p", `${TAG}:${path}`], { encoding: "utf8", maxBuffer: 1 << 28 });
		lineCounts.set(
			path,
			shown.status === 0 ? shown.stdout.split("\n").length - (shown.stdout.endsWith("\n") ? 1 : 0) : undefined,
		);
	}
	return lineCounts.get(path);
}

const audit = auditFindings(read("adrian-rebuild/audit.md"));
const rows = new Map();
const problems = [];
for (const line of read(reportPath).split("\n")) {
	if (!/^\|\s*A-\d{3}\s*\|/.test(line)) {
		continue;
	}
	const cells = line
		.split("|")
		.slice(1, -1)
		.map((cell) => cell.trim());
	if (cells.length !== 7) {
		problems.push(
			`${cells[0]}: ${cells.length} columns, expected 7 (ID, origin, severity, decision, tickets, state, evidence)`,
		);
		continue;
	}
	const [id, origin, severity, decision, , state, evidence] = cells;
	if (rows.has(id)) {
		problems.push(`${id}: more than one row`);
		continue;
	}
	rows.set(id, true);
	const found = audit.get(id);
	if (!found) {
		problems.push(`${id}: no such finding in audit.md`);
		continue;
	}
	const number = Number(id.slice(2));
	const expectedOrigin = number <= LAST_AUDIT_ID ? /^audit$/ : /^stage \d$/;
	if (!expectedOrigin.test(origin)) {
		problems.push(`${id}: origin '${origin}', expected ${number <= LAST_AUDIT_ID ? "'audit'" : "'stage N'"}`);
	}
	if (severity !== found.severity) {
		problems.push(`${id}: severity '${severity}', audit.md says '${found.severity}'`);
	}
	if (decision !== found.decision) {
		problems.push(`${id}: decision '${decision}', audit.md says '${found.decision}'`);
	}
	if (!STATES.has(state)) {
		problems.push(`${id}: state '${state}' is not one of ${[...STATES].join(", ")}`);
	} else if (found.decision.endsWith("fix") ? !FIX_STATES.has(state) : state !== found.decision) {
		problems.push(`${id}: state '${state}' does not fit the decision '${found.decision}'`);
	}
	const refs = [...evidence.matchAll(REF)].filter((match) => !/^https?$/.test(match[1]));
	if ((state === "resolved" || state === "partly") && refs.length === 0) {
		problems.push(`${id}: a '${state}' row cites no path:line`);
	}
	for (const [, path, from, to] of refs) {
		const count = linesAt(path);
		const last = Number(to ?? from);
		if (count === undefined) {
			problems.push(`${id}: ${path} does not exist at ${TAG}`);
		} else if (last > count) {
			problems.push(`${id}: ${path}:${last} is past the file's ${count} lines at ${TAG}`);
		}
	}
}
for (const id of audit.keys()) {
	if (!rows.has(id)) {
		problems.push(`${id}: no row in the report`);
	}
}
for (const problem of problems) {
	console.error(`check-report: ${problem}`);
}
console.log(`check-report: ${rows.size} rows, ${audit.size} findings, ${problems.length} problems`);
process.exit(problems.length === 0 ? 0 : 1);
