/**
 * The egress allow-list of the agents' account (B2c, D-175) as typed definitions (D-010), and root's tool that installs
 * it. The account's outbound traffic reaches only loopback, where Limen's own proxy (seat/egress-proxy.ts) tunnels
 * `CONNECT <host>:443` to the names of `EGRESS_HOSTS`; the nftables rule for the account's uid rejects every other
 * packet of it, a resolver's on port 53 included, so only the proxy resolves names. The list starts from B2c's
 * categories and Claude Code's documented sign-in hosts, and grows by the install's measurement (step 6.6, D-223), each
 * name by a commit.
 *
 *   node /opt/limen/seat/egress.ts install --account <agents> --proxy-account <name>   root, once
 *   node /opt/limen/seat/egress.ts uninstall                                          root: rules and proxy removed
 *   node seat/egress.ts rules                          root, from seat/deploy.ts: the new checkout's rules, nft -c
 */
import { existsSync, realpathSync } from "node:fs";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { inspect } from "node:util";
import { atomicWrite, makeDurableFolder } from "../src/atomic-write.ts";
import { LimenError } from "../src/outcome.ts";
import type { ManagerCall } from "../src/platform/platform.ts";
import { placeUnitFiles, renderUnit, type UnitDefinition, unitNames } from "../src/platform/systemd-units.ts";
import { hasCode } from "../src/system-error.ts";
import { accountEntry } from "./accounts.ts";
import { failed, type Ran, type Runner, runProgram, why } from "./program.ts";
import { printable, reason, requiredText, SeatFailure, type SeatOutcome } from "./tool-outcome.ts";
import { accountName } from "./units.ts";

const SCRIPT = "/opt/limen/seat/egress.ts";
const INSTALL = `node ${SCRIPT} install --account <agents> --proxy-account <name>`;
const USAGE = [`usage: ${INSTALL}`, `       node ${SCRIPT} uninstall`, `       node ${SCRIPT} rules`].join("\n");

/** The port of the egress proxy on 127.0.0.1, which the agents' profile names in its proxy names. */
export const EGRESS_PORT = 3128;
/**
 * The names the proxy tunnels to, each compared exactly with the host of a `CONNECT` (B2c). The starting list holds
 * B2c's categories by the default host of each tool, the one Anthropic host Limen's code names, and Claude Code's
 * documented sign-in hosts (D-223); every other name comes from the measurement of the install (step 6.6 of the plan's
 * `## Deployment`, D-223) and is added here by a commit (R-056 Decision 1).
 */
export const EGRESS_HOSTS: readonly string[] = [
	// Anthropic: the model's API, which the usage poll calls too (seat/usage-poll.ts).
	"api.anthropic.com",
	// A claude.ai login (D-223, Claude Code's network requirements): its OAuth token exchange and refresh; its sign-in.
	"platform.claude.com",
	"claude.ai",
	// GitHub read: the host git fetches from, the API gh calls, and the host of source archives.
	"github.com",
	"api.github.com",
	"codeload.github.com",
	// npm's registry.
	"registry.npmjs.org",
	// Maven Central, by both of its names.
	"repo.maven.apache.org",
	"repo1.maven.org",
];
export const EGRESS_RULES_SERVICE = "limen-egress-rules.service";
export const EGRESS_SERVICE = "limen-egress.service";
/** The installed rules, root's with mode 0644, which `EGRESS_RULES_SERVICE` loads. */
export const EGRESS_RULES_FILE = "/etc/limen-egress/rules.nft";
/** The table of the rules; each load replaces it whole, so a second load adds no second copy of a rule. */
const TABLE = "inet limen_egress";
/** The lines that make the table if it is missing and then delete it, in the one transaction of `nft -f`. */
const REPLACE_TABLE = [`table ${TABLE}`, `delete table ${TABLE}`] as const;
/** The uid deploy's check renders the rules for: nobody's, which every seat has; the agents' uid is the seat's. */
const CHECK_UID = 65_534;
/** The highest uid; 2^32 - 1 is the kernel's "no uid". */
const MAX_UID = 4_294_967_294;
/** The first line of each egress unit; at most 100 characters, as every line Limen generates (T-10). */
const HEADER = `# Written by ${SCRIPT} install, which writes it again only when its text changes.`;

/**
 * The nftables rules for the agents' account of uid `uid` (B2c): in the output hook, its TCP and UDP to port 53 are
 * rejected, a stub resolver on loopback included (R-056 Decision 3); then every packet of it through `lo`, where the
 * proxy listens, is accepted; then every other packet of it is rejected, so a client fails at once instead of after a
 * timeout. Every other account's packets pass.
 */
export function egressRules(uid: number): string {
	if (!Number.isSafeInteger(uid) || uid < 1 || uid > MAX_UID) {
		throw new Error(`the uid ${uid} is no whole number from 1 to ${MAX_UID}; root's 0 is no agents' account`);
	}
	const account = `meta skuid ${uid}`;
	return [
		`# Written by ${SCRIPT} install for uid ${uid}; a load replaces the table whole.`,
		...REPLACE_TABLE,
		"",
		`table ${TABLE} {`,
		"\tchain output {",
		"\t\ttype filter hook output priority filter; policy accept;",
		`\t\t${account} tcp dport 53 reject`,
		`\t\t${account} udp dport 53 reject`,
		`\t\t${account} oifname "lo" accept`,
		`\t\t${account} reject`,
		"\t}",
		"}",
		"",
	].join("\n");
}

/**
 * The egress units for the proxy's account `proxyAccount` (D-010, D-175): a oneshot load of the installed rules before
 * any network is set up, and the proxy under root's Node on its own account, with no write right outside its private
 * temporary folder, restarted whenever it ends.
 */
export function egressUnits(proxyAccount: string): readonly UnitDefinition[] {
	if (!accountName(proxyAccount)) {
		throw new Error(`the proxy account ${JSON.stringify(proxyAccount)} is not a system account name`);
	}
	return [
		{
			file: EGRESS_RULES_SERVICE,
			header: HEADER,
			sections: [
				{
					name: "Unit",
					directives: [
						["Description", "Limen egress rules: the agents' account reaches only loopback and no resolver"],
						// As Debian's nftables.service: a firewall loaded before network-pre.target takes no default dependencies,
						// which would order it after basic.target; the two shutdown lines keep the stop those dependencies give.
						["DefaultDependencies", "no"],
						["Wants", "network-pre.target"],
						["Before", "network-pre.target shutdown.target"],
						["Conflicts", "shutdown.target"],
					],
				},
				{
					name: "Service",
					directives: [
						["Type", "oneshot"],
						["RemainAfterExit", "yes"],
						["ExecStart", `/usr/sbin/nft -f ${EGRESS_RULES_FILE}`],
					],
				},
				{ name: "Install", directives: [["WantedBy", "multi-user.target"]] },
			],
		},
		{
			file: EGRESS_SERVICE,
			header: HEADER,
			sections: [
				{
					name: "Unit",
					directives: [
						["Description", "Limen egress proxy: tunnels the agents' account's HTTPS to the listed hosts"],
						// Every model call passes the proxy, so systemd's default limit of 5 starts in 10 s, which would leave a
						// proxy that failed fast stopped for good, does not apply.
						["StartLimitIntervalSec", "0"],
					],
				},
				{
					name: "Service",
					directives: [
						["Type", "simple"],
						["User", proxyAccount],
						["ExecStart", "/usr/bin/node /opt/limen/seat/egress-proxy.ts run"],
						["Restart", "always"],
						["RestartSec", "1s"],
						["NoNewPrivileges", "yes"],
						["ProtectSystem", "strict"],
						["ProtectHome", "yes"],
						["PrivateTmp", "yes"],
					],
				},
				{ name: "Install", directives: [["WantedBy", "multi-user.target"]] },
			],
		},
	];
}

export type EgressInput = {
	/** The command-line arguments: the subcommand and its flags. */
	readonly args: readonly string[];
	/** The checkout whose rules `rules` checks, which its line names. */
	readonly checkout: string;
	/** The password file whose lines name the accounts and their uids. */
	readonly passwd: string;
	/** The user id this runs as, and the one that counts as root's: 0 on the seat; a test gives its own. */
	readonly uid: number;
	readonly rootUid: number;
	readonly run: Runner;
	/** The folder of the system manager's units. */
	readonly unitFolder: string;
	/** Where the install writes the rules: `EGRESS_RULES_FILE` on the seat. */
	readonly rulesFile: string;
	/** The folder of the temporary files that `nft -c -f` and `nft -f` read. */
	readonly temporary: string;
};

/** The tool's exit code and its text; only the entry point sets the code. */
export async function runEgress(input: EgressInput): Promise<SeatOutcome> {
	const said: string[] = [];
	const stdout = () => said.map((line) => `${printable(line, "escape")}\n`).join("");
	try {
		await egressCommand(input, said);
		return { code: 0, stdout: stdout(), stderr: "" };
	} catch (error) {
		if (error instanceof SeatFailure) {
			const stderr = `${printable(error.message, "keep")}\nnext: ${printable(error.next, "keep")}\n`;
			return { code: error.exitCode, stdout: stdout(), stderr };
		}
		return { code: 5, stdout: stdout(), stderr: `internal error: ${printable(inspect(error), "keep")}\n` };
	}
}

async function egressCommand(input: EgressInput, said: string[]): Promise<void> {
	const [command, ...rest] = input.args;
	if (command === "install") {
		return installEgress(input, installAccounts(rest), said);
	}
	if ((command === "uninstall" || command === "rules") && rest.length > 0) {
		throw egressUsage(`${command} takes no arguments (given: ${rest.join(" ")})`);
	}
	if (command === "uninstall") {
		return uninstallEgress(input, said);
	}
	if (command === "rules") {
		return checkEgressRules(input, said);
	}
	throw egressUsage(command === undefined ? "no subcommand" : `unknown subcommand ${JSON.stringify(command)}`);
}

function egressUsage(why: string): SeatFailure {
	return new SeatFailure(2, `${why}\n${USAGE}`, `${INSTALL} (root, once; docs/seat/README.md, Egress)`);
}

/** The two accounts of `install`: the agents', which the rule restricts, and the proxy's, which reaches the network. */
type Accounts = { readonly agents: string; readonly proxy: string };

/** The accounts of `--account <agents>` and `--proxy-account <name>`, each given once, in either order. */
function installAccounts(rest: readonly string[]): Accounts {
	const given = new Map<string, string>();
	for (let index = 0; index < rest.length; index += 2) {
		const [flag, value] = [rest[index] ?? "", rest[index + 1]];
		if (!["--account", "--proxy-account"].includes(flag) || value === undefined || given.has(flag)) {
			break;
		}
		given.set(flag, value);
	}
	const [agents, proxy] = [given.get("--account"), given.get("--proxy-account")];
	if (agents === undefined || proxy === undefined || given.size * 2 !== rest.length) {
		throw egressUsage(`expected --account <agents> --proxy-account <name> (given: ${rest.join(" ") || "nothing"})`);
	}
	for (const name of [agents, proxy]) {
		if (!accountName(name)) {
			throw egressUsage(`${JSON.stringify(name)} is not a system account name (lower-case letters, digits, - and _)`);
		}
	}
	return { agents, proxy };
}

/**
 * Root's install (D-175): it refuses before any change unless it runs as root, both accounts exist, they differ and
 * neither is root's; then it checks the agents' rules with `nft -c -f`, writes them, places and verifies both units,
 * reloads systemd and enables the rules, then the proxy, each at once. A failed step names what this run put in place
 * and the command to run again; run again, the install changes nothing that is in place.
 */
async function installEgress(input: EgressInput, accounts: Accounts, said: string[]): Promise<void> {
	refuseOutsideRoot(input, "install");
	const again = `node ${SCRIPT} install --account ${accounts.agents} --proxy-account ${accounts.proxy}`;
	if (accounts.agents === accounts.proxy) {
		throw new SeatFailure(
			1,
			`refused: --account and --proxy-account both name ${accounts.agents}; the agents and the proxy run on accounts of their own, since the rule cuts the agents' account off the network the proxy must reach`,
			`as root, create a system account for the proxy alone (useradd --system), then ${INSTALL}`,
		);
	}
	const passwd = await requiredText(input.passwd, again);
	const uid = accountUid(passwd, accounts.agents, input.passwd);
	accountUid(passwd, accounts.proxy, input.passwd);
	const placed: string[] = [];
	const failure = (step: string, cause: string) =>
		new SeatFailure(4, `${step} failed: ${cause}; ${inPlace(placed)}`, `fix the cause, then run ${again}`);
	const rules = egressRules(uid);
	const checked = await withTemporaryFile(input.temporary, "rules.nft", rules, (path) =>
		input.run(["nft", "-c", "-f", path]),
	);
	if (failed(checked)) {
		throw failure(`nft -c -f of the rules for ${accounts.agents} (uid ${uid})`, why(checked));
	}
	said.push(`checked the rules for ${accounts.agents} (uid ${uid}) with nft -c`);
	const written = await writeRules(input.rulesFile, rules).catch((error: unknown) => {
		throw failure(`writing ${input.rulesFile}`, reason(error));
	});
	placed.push(`the rules for uid ${uid} in ${input.rulesFile}`);
	said.push(written ? `wrote ${input.rulesFile}, root's with mode 0644` : `${input.rulesFile} unchanged`);
	said.push(await placeEgressUnits(input, accounts.proxy, failure));
	placed.push(`${EGRESS_RULES_SERVICE} and ${EGRESS_SERVICE} in ${input.unitFolder}`);
	enableEgress(input, accounts, placed, failure, said);
}

/** Reloads systemd and enables the rules, then the proxy; each step joins `placed` once it is done. */
function enableEgress(
	input: EgressInput,
	accounts: Accounts,
	placed: string[],
	failure: (step: string, cause: string) => SeatFailure,
	said: string[],
): void {
	systemStep(input.run, ["systemctl", "daemon-reload"], failure);
	placed.push("systemd reloaded");
	systemStep(input.run, ["systemctl", "enable", "--now", EGRESS_RULES_SERVICE], failure);
	placed.push(`${EGRESS_RULES_SERVICE} enabled and started`);
	said.push(`enabled ${EGRESS_RULES_SERVICE}: ${accounts.agents} reaches only loopback, and no resolver`);
	systemStep(input.run, ["systemctl", "enable", "--now", EGRESS_SERVICE], failure);
	said.push(
		`enabled ${EGRESS_SERVICE}: the proxy on 127.0.0.1:${EGRESS_PORT} runs as ${accounts.proxy} and tunnels port 443 of ${EGRESS_HOSTS.length} hosts`,
		`next: export the proxy names in the profile of ${accounts.agents}, then run limen seat sweep --install there from a new login shell (docs/seat/README.md, Egress)`,
	);
}

/** What this run of the install put in place, for the message of a failed step. */
function inPlace(placed: readonly string[]): string {
	return placed.length === 0 ? "nothing is in place from this run" : `in place: ${placed.join(", ")}`;
}

/** Refuses unless the tool runs as root: it writes into `/etc` and loads nftables rules and system units. */
function refuseOutsideRoot(input: EgressInput, command: "install" | "uninstall"): void {
	if (input.uid !== input.rootUid) {
		throw new SeatFailure(
			1,
			`refused: ${command} changes the system's nftables rules and units, so it runs only as root`,
			`as root: ${command === "install" ? INSTALL : `node ${SCRIPT} uninstall`}`,
		);
	}
}

/**
 * The uid of `account` in the password file's text `passwd`, read from `path`, through the seat's one lookup
 * (seat/accounts.ts); a missing account or one of uid 0 is refused.
 */
function accountUid(passwd: string, account: string, path: string): number {
	const create = `as root, create the account (step 5.16 of the seat), then ${INSTALL}`;
	const field = accountEntry(passwd, account, path, create).uid;
	const uid = Number(field);
	if (!/^\d+$/.test(field) || uid > MAX_UID) {
		throw new SeatFailure(4, `the line of ${account} in ${path} holds no uid`, `check ${path}`);
	}
	if (uid === 0) {
		throw new SeatFailure(
			1,
			`refused: ${account} has uid 0, root's; the agents and the proxy each run on an account of their own`,
			`as root, create a system account (useradd --system), then ${INSTALL}`,
		);
	}
	return uid;
}

/** Writes `rules` to `path`, atomically and root's with mode 0644, when its text differs; whether it wrote. */
async function writeRules(path: string, rules: string): Promise<boolean> {
	await makeDurableFolder(dirname(path));
	let earlier: string | undefined;
	try {
		earlier = await readFile(path, "utf8");
	} catch (error) {
		if (!hasCode(error, "ENOENT")) {
			throw error;
		}
	}
	if (earlier === rules) {
		return false;
	}
	await atomicWrite(path, rules, { mode: 0o644 });
	return true;
}

/**
 * Places both units in the system manager's folder through the one placement policy of unit files
 * (src/platform/systemd-units.ts): only a unit whose text differs is written, both are verified with `systemd-analyze
 * verify` when one was, and a failure puts every unit back as it was. Its line says what it did.
 */
async function placeEgressUnits(
	input: EgressInput,
	proxyAccount: string,
	failure: (step: string, cause: string) => SeatFailure,
): Promise<string> {
	const units = egressUnits(proxyAccount);
	const files = units.map((unit) => ({ path: join(input.unitFolder, unit.file), text: renderUnit(unit) }));
	const verify = (paths: readonly string[]): ManagerCall => {
		const result = input.run(["systemd-analyze", "verify", ...paths]);
		return failed(result) ? { kind: "failed", detail: why(result) } : { kind: "done" };
	};
	let written: readonly string[];
	try {
		written = await placeUnitFiles(files, { name: "systemd-analyze verify", verify }, null);
	} catch (error) {
		if (!(error instanceof LimenError)) {
			throw error;
		}
		throw failure("placing the units", error.message);
	}
	const names = unitNames(units.map((unit) => unit.file));
	return written.length === 0
		? `${names} unchanged in ${input.unitFolder}`
		: `wrote ${names} in ${input.unitFolder}; verified`;
}

/**
 * Root's removal: it disables the proxy and the rules at once, removes both units and the rules file, deletes the
 * table and reloads systemd. Every step runs again on a rerun, so a run after one that stopped half-way finishes it: a
 * disable that fails once its unit's file is gone and the unit is not active had nothing left to do, as systemd
 * refuses to disable a unit with no file, and the table is made before it is deleted.
 */
async function uninstallEgress(input: EgressInput, said: string[]): Promise<void> {
	refuseOutsideRoot(input, "uninstall");
	const failure = (step: string, cause: string) =>
		new SeatFailure(4, `${step} failed: ${cause}`, `fix the cause, then run node ${SCRIPT} uninstall`);
	for (const unit of [EGRESS_SERVICE, EGRESS_RULES_SERVICE]) {
		const disabled = input.run(["systemctl", "disable", "--now", unit]);
		if (failed(disabled) && unitLeft(input, unit)) {
			throw failure(`systemctl disable --now ${unit}`, why(disabled));
		}
	}
	const files = [EGRESS_RULES_SERVICE, EGRESS_SERVICE].map((unit) => join(input.unitFolder, unit));
	const removed: string[] = [];
	for (const path of [...files, input.rulesFile]) {
		if (existsSync(path)) {
			removed.push(path);
		}
		await rm(path, { force: true }).catch((error: unknown) => {
			throw failure(`removing ${path}`, reason(error));
		});
	}
	const table = `${REPLACE_TABLE.join("\n")}\n`;
	const deleted = await withTemporaryFile(input.temporary, "delete.nft", table, (path) =>
		input.run(["nft", "-f", path]),
	);
	if (failed(deleted)) {
		throw failure(`deleting the table ${TABLE}`, why(deleted));
	}
	systemStep(input.run, ["systemctl", "daemon-reload"], failure);
	said.push(
		removed.length === 0 ? "no unit and no rules file was in place" : `removed ${removed.join(", ")}`,
		`${EGRESS_SERVICE} and ${EGRESS_RULES_SERVICE} are disabled; the table ${TABLE} is deleted; reloaded`,
	);
}

/** Whether a unit whose disable failed is still there: its file is in place, or systemd says it is active. */
function unitLeft(input: EgressInput, unit: string): boolean {
	if (existsSync(join(input.unitFolder, unit))) {
		return true;
	}
	const state = input.run(["systemctl", "is-active", unit]);
	return state.error !== undefined || state.status === 0;
}

/**
 * Deploy's check (D-010): the rules of this checkout, rendered for nobody's uid into a temporary file and checked with
 * `nft -c -f`, which loads nothing; it writes nothing else.
 */
async function checkEgressRules(input: EgressInput, said: string[]): Promise<void> {
	const rules = egressRules(CHECK_UID);
	const checked = await withTemporaryFile(input.temporary, "rules.nft", rules, (path) =>
		input.run(["nft", "-c", "-f", path]),
	);
	if (failed(checked)) {
		throw new SeatFailure(
			4,
			`nft -c -f failed for the egress rules of ${input.checkout}: ${why(checked)}`,
			"fix the rules of seat/egress.ts in a new commit, then deploy that commit",
		);
	}
	said.push(`checked the egress rules of ${input.checkout} with nft -c`);
}

/**
 * Writes `text` as the file `name` of a new folder below `temporary`, readable by root alone, gives its path to `use`,
 * and removes the folder whatever `use` did; a file that cannot be written is an environment failure (T-02).
 */
async function withTemporaryFile(
	temporary: string,
	name: string,
	text: string,
	use: (path: string) => Ran,
): Promise<Ran> {
	const unwritten = (path: string) => (error: unknown) => {
		throw new SeatFailure(
			4,
			`cannot write the temporary file ${path}: ${reason(error)}`,
			`make ${temporary} writable for root, then run the same command again`,
		);
	};
	const folder = await mkdtemp(join(temporary, "limen-egress-")).catch(unwritten(temporary));
	try {
		const path = join(folder, name);
		await atomicWrite(path, text, { mode: 0o600 }).catch(unwritten(path));
		return use(path);
	} finally {
		await rm(folder, { recursive: true, force: true });
	}
}

/** Runs one step of the install or the removal; a step that fails ends it with `failure`, naming the step. */
function systemStep(
	run: Runner,
	argv: readonly [string, ...string[]],
	failure: (step: string, cause: string) => SeatFailure,
): void {
	const result = run(argv);
	if (failed(result)) {
		throw failure(argv.join(" "), why(result));
	}
}

// As in seat/deploy.ts: the entry point compares the real path of the script Node started, so a start through a
// symlinked path runs the tool too, and an import by a test or by the proxy runs nothing.
const started = process.argv[1];
if (started !== undefined && existsSync(started) && realpathSync(started) === fileURLToPath(import.meta.url)) {
	const outcome = await runEgress({
		args: process.argv.slice(2),
		checkout: dirname(dirname(fileURLToPath(import.meta.url))),
		passwd: "/etc/passwd",
		uid: process.getuid?.() ?? -1,
		rootUid: 0,
		run: runProgram,
		unitFolder: "/etc/systemd/system",
		rulesFile: EGRESS_RULES_FILE,
		temporary: tmpdir(),
	});
	process.stdout.write(outcome.stdout);
	process.stderr.write(outcome.stderr);
	process.exitCode = outcome.code;
}
