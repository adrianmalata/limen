/**
 * The research account's seat tool (G1.11, G2 B2c, D-251 (7), (14), R-201): root's install of the spool, where `limen
 * research submit` of the agents' account queues a question's request (src/research/requests.ts), and of the service
 * that scans every request of the spool again on the research account, outside the agents' account, since a job of
 * that account can write the spool past the submit. A run takes the spool's files one at a time in name order through
 * the one reader of a request, which follows no link. A request whose project's published copy has the research module
 * on and a researcher route, and which the scanner passes (src/research/scanner.ts), is written whole with that route
 * into the account's queue; any other request leaves its refusal's code and message, with no text of the question
 * (A-008), in `refused/`, where the agents' side reads it (R-202); either way the spool's file goes after the write. Any
 * other entry goes with a journal line and no refusal, since it names no project, and a temporary file of the
 * atomic-write module stays. The scan finds the copy by the project's id, which the reader checked against the
 * request's root, since its unit hides every home. Nothing runs a queued question yet: its run is R-210's.
 *
 *   node /opt/limen/seat/research-account.ts scan
 *       the service, every minute, on the research account
 *   node /opt/limen/seat/research-account.ts install --account <name> --agents <name>
 *       root, once: the spool, the units and the timer
 *   node /opt/limen/seat/research-account.ts units --account <name>
 *       root, from seat/deploy.ts: this version's units
 */
import { existsSync, realpathSync, type Stats } from "node:fs";
import { lstat, readdir, rmdir, stat, unlink } from "node:fs/promises";
import { basename, isAbsolute, join } from "node:path";
import { fileURLToPath } from "node:url";
import { inspect } from "node:util";
import { LimenError } from "../src/outcome.ts";
import type { ManagerCall } from "../src/platform/platform.ts";
import { placeUnitFiles } from "../src/platform/systemd-units.ts";
import { moduleOnInCopy, switchPlace } from "../src/project/modules.ts";
import { copyRootOf } from "../src/project/published-copy.ts";
import { copyJobRoute, type JobRoute } from "../src/project/routes.ts";
import {
	entryKind,
	type QuestionRequest,
	queueRequest,
	type RequestRefusal,
	readSpoolRequest,
	refuseRequest,
	spoolFolder,
} from "../src/research/requests.ts";
import { scanQuestion } from "../src/research/scanner.ts";
import { missingPath } from "../src/system-error.ts";
import { type AccountEntry, accountEntry } from "./accounts.ts";
import { failed, type Runner, runProgram, why } from "./program.ts";
import { registryOf } from "./registries.ts";
import { counted, printable, reason, requiredText, SeatFailure, type SeatOutcome } from "./tool-outcome.ts";
import { accountName, RESEARCH_TIMER, researchUnitFiles } from "./units.ts";

const SCRIPT = "/opt/limen/seat/research-account.ts";
const ACCOUNT_FLAGS = "--account <research account>";
const INSTALL_FLAGS = `${ACCOUNT_FLAGS} --agents <agents' account>`;
const INSTALL = `node ${SCRIPT} install ${INSTALL_FLAGS}`;
const USAGE = [
	`usage: node ${SCRIPT} scan`,
	`       node ${SCRIPT} install ${INSTALL_FLAGS}`,
	`       node ${SCRIPT} units ${ACCOUNT_FLAGS}`,
].join("\n");
/**
 * The modes of the spool (R-201 B1 as Decision 6 amends it): its owner, the research account, reads, lists and removes;
 * the agents' group makes files in it and reads it, since the atomic-write module's folder sync opens the folder to
 * read once a request is placed (src/atomic-write.ts); and the sticky bit keeps each file from being removed by any
 * account but its own and the folder's owner. Every file there is the agents' account's own, so its listing shows only
 * what it made.
 */
const SPOOL_MODE = "1770";
/** The end of the name of the atomic-write module's temporary file, which the scan leaves (src/atomic-write.ts). */
const TEMPORARY = ".tmp";
/**
 * The system tools the install needs, declared here and checked by the install before it changes anything (T-12), each
 * by a call that only prints its version.
 */
const SEAT_TOOLS: ReadonlyArray<{ readonly probe: readonly [string, ...string[]]; readonly need: string }> = [
	{ probe: ["setfacl", "--version"], need: "the install gives the spool its default ACL (the package acl)" },
	{ probe: ["systemd-analyze", "--version"], need: "the install verifies the units before they are loaded (D-010)" },
	{ probe: ["systemctl", "--version"], need: "the install reloads the units and enables the timer" },
];

export type ResearchInput = {
	/** The command-line arguments: the subcommand and its flags. */
	readonly args: readonly string[];
	/** The password file, whose lines name the accounts and their homes. */
	readonly passwd: string;
	/** The user id this runs as, and the one that counts as root's: 0 on the seat; a test gives its own. */
	readonly uid: number;
	readonly rootUid: number;
	readonly run: Runner;
	/** The folder of the system manager's units. */
	readonly unitFolder: string;
};

/** The two accounts of `install`: the research account, which runs the scan, and the agents' account. */
type Accounts = { readonly account: string; readonly agents: string };

/**
 * The tool's exit code and its text, each line made safe for root's terminal and the journal; only the entry point sets
 * the code.
 */
export async function runResearch(input: ResearchInput): Promise<SeatOutcome> {
	const said: string[] = [];
	const stdout = () => said.map((line) => `${printable(line, "escape")}\n`).join("");
	try {
		await perform(input, said);
		return { code: 0, stdout: stdout(), stderr: "" };
	} catch (error) {
		if (error instanceof SeatFailure) {
			const stderr = `${printable(error.message, "keep")}\nnext: ${printable(error.next, "keep")}\n`;
			return { code: error.exitCode, stdout: stdout(), stderr };
		}
		return { code: 5, stdout: stdout(), stderr: `internal error: ${printable(inspect(error), "keep")}\n` };
	}
}

async function perform(input: ResearchInput, said: string[]): Promise<void> {
	const [command, ...rest] = input.args;
	switch (command) {
		case "scan":
			if (rest.length > 0) {
				throw usage(`scan takes no arguments (given: ${rest.join(" ")})`);
			}
			return scan(said);
		case "install": {
			const flags = accountFlags(rest, ["--account", "--agents"], INSTALL_FLAGS);
			return install(input, { account: flags.get("--account") ?? "", agents: flags.get("--agents") ?? "" }, said);
		}
		case "units":
			return refreshUnits(input, accountFlags(rest, ["--account"], ACCOUNT_FLAGS).get("--account") ?? "", said);
		default:
			throw usage(command === undefined ? "no subcommand" : `unknown subcommand ${JSON.stringify(command)}`);
	}
}

function usage(problem: string): SeatFailure {
	return new SeatFailure(2, `${problem}\n${USAGE}`, `node ${SCRIPT} scan (the service) or ${INSTALL} (root, once)`);
}

/**
 * The account each flag of `flags` names in `rest`: each flag once with its account, in any order, and nothing else;
 * `expected` is how the usage error writes them.
 */
function accountFlags(
	rest: readonly string[],
	flags: readonly string[],
	expected: string,
): ReadonlyMap<string, string> {
	const given = new Map<string, string>();
	const wrong = () => usage(`expected ${expected} (given: ${rest.length === 0 ? "nothing" : rest.join(" ")})`);
	for (let index = 0; index < rest.length; index += 2) {
		const [flag = "", name] = [rest[index], rest[index + 1]];
		if (!flags.includes(flag) || given.has(flag) || name === undefined) {
			throw wrong();
		}
		if (!accountName(name)) {
			throw usage(`${JSON.stringify(name)} is not a system account name (lower-case letters, digits, - and _)`);
		}
		given.set(flag, name);
	}
	if (given.size !== flags.length) {
		throw wrong();
	}
	return given;
}

/**
 * Root's install (R-201 Change 1): it refuses before any change unless it runs as root, both accounts exist, and the
 * research account is its own (`requireOwnAccount`), and every seat tool runs. Then it makes the spool the research
 * account's, with the agents' primary group and `SPOOL_MODE`, and gives it the default ACL that lets the research
 * account read each file the agents make there, whatever their umask (B1); places and verifies the units; and enables
 * the timer. Run again, it changes nothing that is already in place.
 */
async function install(input: ResearchInput, accounts: Accounts, said: string[]): Promise<void> {
	refuseUnlessRoot(input, "install", INSTALL);
	const { account, agents } = accounts;
	const again = `node ${SCRIPT} install --account ${account} --agents ${agents}`;
	const passwd = await requiredText(input.passwd, again);
	const create = `as root, create the research account (useradd --system), then ${again}`;
	const research = accountEntry(passwd, account, input.passwd, create);
	const named = `name the agents' account, whose home holds the Limen registry: ${INSTALL}`;
	const agentsEntry = accountEntry(passwd, agents, input.passwd, named);
	await requireOwnAccount(research, agentsEntry, accounts);
	for (const { probe, need } of SEAT_TOOLS) {
		const ran = input.run(probe);
		if (failed(ran)) {
			throw new SeatFailure(4, `${probe[0]} cannot run (${why(ran)}); ${need}`, `install ${probe[0]}, then ${again}`);
		}
	}
	const spool = spoolFolder();
	const owner = ["-o", research.uid, "-g", agentsEntry.gid, "-m", SPOOL_MODE];
	step(input.run, ["install", "-d", ...owner, spool], "making the spool");
	step(input.run, ["setfacl", "-d", "-m", `u:${account}:r--`, spool], "giving the spool its default ACL");
	said.push(
		`made ${spool} ${account}'s with the group of ${agents} and mode ${SPOOL_MODE}, and a default ACL by which ${account} reads each file ${agents} makes there`,
	);
	await placeUnits(input, account, said);
	step(input.run, ["systemctl", "enable", "--now", RESEARCH_TIMER], "enabling the timer");
	said.push(`enabled ${RESEARCH_TIMER}: each minute it queues or refuses the spool's requests; none runs yet (R-210)`);
}

/** The units step of `seat/deploy.ts`: this version's units for the account the installed service holds. */
async function refreshUnits(input: ResearchInput, account: string, said: string[]): Promise<void> {
	const again = `node ${SCRIPT} units --account ${account}`;
	refuseUnlessRoot(input, "units", again);
	accountEntry(await requiredText(input.passwd, again), account, input.passwd, `as root, run ${INSTALL}`);
	await placeUnits(input, account, said);
}

function refuseUnlessRoot(input: ResearchInput, command: string, again: string): void {
	if (input.uid !== input.rootUid) {
		throw new SeatFailure(
			1,
			`refused: ${command} writes units into ${input.unitFolder}, so it runs only as root`,
			`as root: ${again}`,
		);
	}
}

/**
 * G2 B2c: the scan runs on an account of its own, outside the agents' account, whose jobs write the spool. Root's
 * account writes everything; the agents' account, by its name or its uid, is the one the scan guards against; and an
 * account whose home holds a Limen registry is an agents' account.
 */
async function requireOwnAccount(research: AccountEntry, agents: AccountEntry, accounts: Accounts): Promise<void> {
	const { account } = accounts;
	const another = `as root, create an account for the research scan alone (useradd --system), then ${INSTALL}`;
	if (research.uid === "0") {
		throw new SeatFailure(
			1,
			`refused: ${account} has uid 0, root's; the research scan runs on an account of its own`,
			another,
		);
	}
	if (account === accounts.agents || research.uid === agents.uid) {
		throw new SeatFailure(
			1,
			`refused: ${account} is the agents' account (${accounts.agents}, uid ${agents.uid}), whose jobs write the spool; the research scan runs outside it`,
			another,
		);
	}
	const registry = isAbsolute(research.home) ? registryOf(research.home) : undefined;
	if (registry !== undefined && (await entryAt(registry)) !== undefined) {
		throw new SeatFailure(
			1,
			`refused: the home of ${account} holds the Limen registry ${registry}, so it is an agents' account; the research scan runs on an account of its own`,
			another,
		);
	}
}

/** What is at `path`, its links followed; undefined when nothing is; a failed read ends the install with exit 4. */
async function entryAt(path: string): Promise<Stats | undefined> {
	try {
		return await stat(path);
	} catch (error) {
		if (missingPath(error)) {
			return undefined;
		}
		throw new SeatFailure(4, `cannot read ${path}: ${reason(error)}`, `fix it, then ${INSTALL}`);
	}
}

/**
 * Places this version's units in the system manager's folder through the one placement policy of unit files
 * (src/platform/systemd-units.ts): only a unit whose text differs is written, both are verified with `systemd-analyze
 * verify` (D-010) when one was, and a failure puts every unit back as it was. Then it reloads the manager, also when no
 * unit changed: a reload that failed before left the written units unloaded, and the next run finds them unchanged.
 */
async function placeUnits(input: ResearchInput, account: string, said: string[]): Promise<void> {
	const files = researchUnitFiles(account);
	const units = files.map((unit) => ({ path: join(input.unitFolder, unit.file), text: unit.text }));
	const verify = (paths: readonly string[]): ManagerCall => {
		const result = input.run(["systemd-analyze", "verify", ...paths]);
		return failed(result) ? { kind: "failed", detail: why(result) } : { kind: "done" };
	};
	let written: readonly string[];
	try {
		written = await placeUnitFiles(units, { name: "systemd-analyze verify", verify }, null);
	} catch (error) {
		if (!(error instanceof LimenError)) {
			throw error;
		}
		const fix = error.code === "UNITS_INVALID" ? "fix the units" : "fix it";
		throw new SeatFailure(4, error.message, `${fix}, then run the same command again`);
	}
	step(input.run, ["systemctl", "daemon-reload"], "reloading the units");
	const names = files.map((unit) => unit.file).join(" and ");
	said.push(
		written.length === 0
			? `${names} unchanged in ${input.unitFolder}; reloaded`
			: `wrote ${written.map((path) => basename(path)).join(" and ")} in ${input.unitFolder}; verified and reloaded`,
	);
}

/** Runs one step of the install; a step that fails ends it with exit 4, naming the step and what the program said. */
function step(run: Runner, argv: readonly [string, ...string[]], doing: string): void {
	const result = run(argv);
	if (failed(result)) {
		throw new SeatFailure(
			4,
			`${doing} failed: ${argv.join(" ")}: ${why(result)}`,
			"fix the cause, then run the same command again",
		);
	}
}

/**
 * One run of the service (R-201 Change 3): each file of the spool in name order but a temporary one, each on its own,
 * with one journal line for what became of it. A file it cannot take stays in the spool for the next run, and is named
 * once every other file is done, with exit 4, so one file never stops the rest (z. 10).
 */
async function scan(said: string[]): Promise<void> {
	const spool = spoolFolder();
	const problems: string[] = [];
	for (const name of (await spoolNames(spool)).filter((each) => !each.endsWith(TEMPORARY))) {
		try {
			const line = await takeEntry(join(spool, name), name);
			said.push(...(line === undefined ? [] : [line]));
		} catch (error) {
			problems.push(printable(`${name}: ${reason(error)}`, "escape"));
		}
	}
	if (problems.length > 0) {
		throw new SeatFailure(
			4,
			`the scan could not take ${counted(problems.length, "file")} of ${spool}, left there:\n${problems.join("\n")}`,
			"fix the cause; the next run of the scan takes each again",
		);
	}
}

/** The names in the spool `spool`, in order; a spool that is missing or cannot be read ends the run with exit 4. */
async function spoolNames(spool: string): Promise<string[]> {
	try {
		return (await readdir(spool)).sort();
	} catch (error) {
		const what = missingPath(error) ? "is missing" : `cannot be read: ${reason(error)}`;
		throw new SeatFailure(
			4,
			`the spool ${spool} ${what}, so no request reaches the research account`,
			`as root: ${INSTALL}`,
		);
	}
}

/**
 * Takes the spool's entry `name` at `path`, never through a link: an entry that is no regular file goes, and so does a
 * file the reader finds no request, each with the journal line that names why; a request is queued or refused
 * (`settle`), then goes. Its journal line names the file and what became of it, never the question's text; undefined
 * for an entry that went before the scan came to it.
 */
async function takeEntry(path: string, name: string): Promise<string | undefined> {
	const info = await entryInfo(path);
	if (info === undefined) {
		return undefined;
	}
	if (!info.isFile()) {
		await (info.isDirectory() ? rmdir(path) : unlink(path));
		return `removed ${name}: ${entryKind(info)}`;
	}
	const read = await readSpoolRequest(path);
	if ("why" in read) {
		await unlink(path);
		return `removed ${name}: ${read.why}`;
	}
	const refusal = await settle(read);
	await unlink(path);
	return refusal === undefined ? `queued ${name}` : `refused ${name}: ${refusal.code}`;
}

/** What the spool's entry at `path` is, not followed through a link; undefined when it is gone. */
async function entryInfo(path: string): Promise<Stats | undefined> {
	try {
		return await lstat(path);
	} catch (error) {
		if (missingPath(error)) {
			return undefined;
		}
		throw error;
	}
}

/**
 * Writes `request` into the queue with its project's researcher route, or its refusal among the refusals, and returns
 * the refusal, if any (R-201 B3, B4, B5 (a)).
 */
async function settle(request: QuestionRequest): Promise<RequestRefusal | undefined> {
	const checked = checkedRequest(request);
	if ("refusal" in checked) {
		await refuseRequest(request, checked.refusal);
		return checked.refusal;
	}
	await queueRequest(request, checked.route);
	return undefined;
}

/**
 * The researcher route of `request`'s project, or why the scan refuses it, in this order: MODULE_OFF while its
 * published copy, found by its id, has no research module on or there is no copy; ROUTE_MISSING while the copy's
 * routes file gives no researcher route; and the scanner's refusal of its question. A failed read of the copy but
 * those is the environment's, and throws, so the request waits for the next run.
 */
function checkedRequest(request: QuestionRequest): { readonly route: JobRoute } | { readonly refusal: RequestRefusal } {
	const { project } = request;
	const copy = copyRootOf(project);
	if (copy === undefined) {
		const message = `the project ${project} has no published copy, so its research module is on in none; it is switched on in ${switchPlace("research")}`;
		return { refusal: { code: "MODULE_OFF", message } };
	}
	if (!moduleOnInCopy(copy, "research")) {
		const message = `the research module is off in the published copy of the project ${project}; it is switched on in ${switchPlace("research")}`;
		return { refusal: { code: "MODULE_OFF", message } };
	}
	let route: JobRoute;
	try {
		route = copyJobRoute(copy, "researcher");
	} catch (error) {
		if (error instanceof LimenError && error.code === "ROUTE_MISSING") {
			return { refusal: { code: error.code, message: error.message } };
		}
		throw error;
	}
	const refusal = scanQuestion(request.question);
	return refusal === undefined ? { route } : { refusal: { code: refusal.code, message: refusal.message } };
}

// As in seat/deploy.ts: the entry point compares the real path of the script Node started, so a start through a
// symlinked path runs the tool too, and an import by a test runs nothing.
const started = process.argv[1];
if (started !== undefined && existsSync(started) && realpathSync(started) === fileURLToPath(import.meta.url)) {
	const outcome = await runResearch({
		args: process.argv.slice(2),
		passwd: "/etc/passwd",
		uid: process.getuid?.() ?? -1,
		rootUid: 0,
		run: runProgram,
		unitFolder: "/etc/systemd/system",
	});
	process.stdout.write(outcome.stdout);
	process.stderr.write(outcome.stderr);
	process.exitCode = outcome.code;
}
