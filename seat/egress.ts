/**
 * The egress allow-list of the agents' account (B2c, D-175) as typed definitions (D-010), and root's tool that installs
 * it. The account's outbound traffic reaches only loopback, where Limen's own proxy (seat/egress-proxy.ts) tunnels
 * `CONNECT <host>:443` to the hosts `listedHost` accepts, the names of `EGRESS_HOSTS` and those a pattern of
 * `EGRESS_HOST_PATTERNS` matches; the nftables rule for the account's uid rejects every other packet of it, a
 * resolver's on port 53 included, so only the proxy resolves names. systemd-resolved also answers on two local
 * interfaces that no packet rule sees (A-103), so the install closes both to the account alone: a bus policy denies it
 * resolved's bus service, and a unit that each start of resolved pulls in takes its uid's rights on the varlink socket
 * resolved made. The list starts from B2c's categories and Claude Code's documented sign-in hosts, and grows by the
 * install's measurement (step 6.6, D-223), each name or pattern by a commit.
 *
 *   node /opt/limen/seat/egress.ts install --account <agents> --proxy-account <name>   root, once
 *   node /opt/limen/seat/egress.ts uninstall              root: rules, proxy, resolver unit and bus policy removed
 *   node seat/egress.ts rules                          root, from seat/deploy.ts: the new checkout's rules, nft -c
 */
import { chmodSync, existsSync, realpathSync } from "node:fs";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { atomicWrite, makeDurableFolder } from "../src/atomic-write.ts";
import { environmentError, type LimenError, type Refusal, refused, usageError } from "../src/outcome.ts";
import { ROOT_NODE } from "../src/platform/engine-install.ts";
import { renderUnit, type UnitDefinition, unitNames } from "../src/platform/systemd-units.ts";
import { hasCode } from "../src/system-error.ts";
import { accountEntry } from "./accounts.ts";
import { failed, type Ran, type Runner, runProgram, why } from "./program.ts";
import { internalFailure, printable, reason, requiredText, type SeatOutcome, toolOutcome } from "./tool-outcome.ts";
import { accountName, placeSystemUnits } from "./units.ts";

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
	// GitHub Actions' logs (A-104): the host a coordinator reads a failed check's log from, measured at step 6.6.
	"results-receiver.actions.githubusercontent.com",
	// npm's registry.
	"registry.npmjs.org",
	// Maven Central, by both of its names.
	"repo.maven.apache.org",
	"repo1.maven.org",
];
/**
 * The hosts the proxy tunnels to beside `EGRESS_HOSTS`: each pattern is anchored at both ends and has no flag, so it
 * matches a whole name and keeps no state between calls, and each is added by a commit from the measurement, as a name.
 */
export const EGRESS_HOST_PATTERNS: readonly RegExp[] = [
	// GitHub Actions' logs (A-104): the storage hosts GitHub serves them from, whose names carry a number that varies;
	// the journal at step 6.6 named one of this form. GitHub documents `*.blob.core.windows.net`, which would admit every
	// Azure storage account, anyone's, so the pattern admits only the measured form (z. 14).
	/^productionresultssa\d{1,3}\.blob\.core\.windows\.net$/,
];

/**
 * Whether the proxy tunnels to `host`, given in lower case and without a trailing dot: a name of `EGRESS_HOSTS`, or a
 * host a pattern of `EGRESS_HOST_PATTERNS` matches.
 */
export function listedHost(host: string): boolean {
	return EGRESS_HOSTS.includes(host) || EGRESS_HOST_PATTERNS.some((pattern) => pattern.test(host));
}

export const EGRESS_RULES_SERVICE = "limen-egress-rules.service";
export const EGRESS_SERVICE = "limen-egress.service";
export const EGRESS_RESOLVER_SERVICE = "limen-egress-resolver.service";
/** The installed rules, root's with mode 0644, which `EGRESS_RULES_SERVICE` loads. */
export const EGRESS_RULES_FILE = "/etc/limen-egress/rules.nft";
/**
 * The system bus's policy for the agents' account, root's with mode 0644 in the folder of the bus's system
 * configuration, which dbus-daemon and dbus-broker both read (dbus-daemon(1)).
 */
export const EGRESS_BUS_POLICY_FILE = "/etc/dbus-1/system.d/limen-egress.conf";
/** systemd-resolved's varlink socket (resolved.service(8)), which it makes again at each start. */
export const RESOLVE_SOCKET = "/run/systemd/resolve/io.systemd.Resolve";
/** resolved's unit, and its service's name on the system bus (org.freedesktop.resolve1(5)). */
const RESOLVED_SERVICE = "systemd-resolved.service";
const RESOLVE_BUS_NAME = "org.freedesktop.resolve1";
/** The unit that opens the system to logins at boot; `user@.service` is ordered after it as well. */
const USER_SESSIONS_SERVICE = "systemd-user-sessions.service";
/** The system bus's unit; both bus implementations read their configuration again at its reload. */
const BUS_SERVICE = "dbus.service";
/** The ACL tool of the package acl, which the resolver unit runs by this path. */
const SETFACL = "/usr/bin/setfacl";
/** The words before the agents' uid in the resolver unit's command, after which uninstall reads the uid. */
const RESOLVER_COMMAND = `${SETFACL} -m u:`;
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
/** The first line of the bus policy, an XML comment; at most 100 characters, as the units' header (T-10). */
const POLICY_HEADER = `<!-- Written by ${SCRIPT} install, which rewrites it only when its text changes. -->`;

/**
 * `uid` when it can be the agents' account's: a whole number from 1, since root's 0 is no agents' account; the install
 * checks the uid it reads first (`accountUid`), so another is a broken invariant, INTERNAL (R-226 Decision 1).
 */
function agentsUid(uid: number): number {
	if (!Number.isSafeInteger(uid) || uid < 1 || uid > MAX_UID) {
		throw internalFailure(`the uid ${uid} is no whole number from 1 to ${MAX_UID}; root's 0 is no agents' account`);
	}
	return uid;
}

/**
 * The nftables rules for the agents' account of uid `uid` (B2c): in the output hook, its TCP and UDP to port 53 are
 * rejected, a stub resolver on loopback included (R-056 Decision 3); then every packet of it through `lo`, where the
 * proxy listens, is accepted; then every other packet of it is rejected, so a client fails at once instead of after a
 * timeout. Every other account's packets pass.
 */
export function egressRules(uid: number): string {
	const account = `meta skuid ${agentsUid(uid)}`;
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
 * The egress units for the agents' uid `agents` and the proxy's account `proxyAccount` (D-010, D-175): a oneshot load
 * of the installed rules before any network is set up; the proxy under root's Node on its own account, with no write
 * right outside its private temporary folder, restarted whenever it ends; and the resolver unit (A-103).
 */
export function egressUnits(agents: number, proxyAccount: string): readonly UnitDefinition[] {
	if (!accountName(proxyAccount)) {
		throw internalFailure(`the proxy account ${JSON.stringify(proxyAccount)} is not a system account name`);
	}
	return [...rulesAndProxyUnits(proxyAccount), resolverUnit(agentsUid(agents))];
}

/** The rules' unit and the proxy's, in the order the install places them. */
function rulesAndProxyUnits(proxyAccount: string): readonly UnitDefinition[] {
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
						["ExecStart", `${ROOT_NODE} /opt/limen/seat/egress-proxy.ts run`],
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

/**
 * The resolver unit for the agents' uid `uid` (A-103, R-172): a connect to a Unix socket needs write rights on its file,
 * which the kernel checks with its ACL, so a named entry with no rights refuses the account whatever the socket's mode
 * gives every other one (unix(7), acl(5)). resolved makes its socket again at each start, so the start of resolved
 * pulls this unit in and it sets the entry after it. The entry names the uid, as the rules do, so the line fits 100
 * characters for every account and setfacl looks up no name at resolved's start (R-172 Decision 2).
 */
function resolverUnit(uid: number): UnitDefinition {
	return {
		file: EGRESS_RESOLVER_SERVICE,
		header: HEADER,
		sections: [
			{
				name: "Unit",
				directives: [
					["Description", "Limen egress resolver: resolved's varlink socket refuses the agents' account"],
					// Bound to resolved, not a step of its own unit: a failure here fails this unit alone and never stops the
					// resolver of root and the proxy (R-172 Decision 1).
					["After", RESOLVED_SERVICE],
					["BindsTo", RESOLVED_SERVICE],
					// No login and no lingering user manager of the agents' account starts at boot before the entry is set
					// (user@.service comes after systemd-user-sessions.service); an order only, so a failure here stops no
					// login (R-172, review round 1).
					["Before", USER_SESSIONS_SERVICE],
				],
			},
			{
				name: "Service",
				directives: [
					["Type", "oneshot"],
					["RemainAfterExit", "yes"],
					["ExecStart", `${RESOLVER_COMMAND}${uid}:--- ${RESOLVE_SOCKET}`],
				],
			},
			{ name: "Install", directives: [["WantedBy", RESOLVED_SERVICE]] },
		],
	};
}

/**
 * The system bus's policy for the agents' account `agents` (A-103, R-172): a `<policy user=…>` applies after the
 * default context, so its deny overrides the allow that resolved's own policy gives every sender, for this account
 * alone (dbus-daemon(1), the order of policies).
 */
export function egressBusPolicy(agents: string): string {
	if (!accountName(agents)) {
		throw internalFailure(`the agents' account ${JSON.stringify(agents)} is not a system account name`);
	}
	return [
		POLICY_HEADER,
		'<!DOCTYPE busconfig PUBLIC "-//freedesktop//DTD D-BUS Bus Configuration 1.0//EN"',
		' "http://www.freedesktop.org/standards/dbus/1.0/busconfig.dtd">',
		"<busconfig>",
		`\t<policy user="${agents}">`,
		`\t\t<deny send_destination="${RESOLVE_BUS_NAME}"/>`,
		"\t</policy>",
		"</busconfig>",
		"",
	].join("\n");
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
	/** Where the install writes the bus policy: `EGRESS_BUS_POLICY_FILE` on the seat. */
	readonly busPolicyFile: string;
	/** The socket whose entry uninstall removes: `RESOLVE_SOCKET` on the seat. */
	readonly resolveSocket: string;
	/** The folder of the temporary files that `nft -c -f` and `nft -f` read. */
	readonly temporary: string;
};

/** The tool's exit code and its text; only the entry point sets the code. */
export async function runEgress(input: EgressInput): Promise<SeatOutcome> {
	const said: string[] = [];
	const stdout = () => said.map((line) => `${printable(line, "escape")}\n`).join("");
	return toolOutcome(
		async () => {
			await egressCommand(input, said);
			return { code: 0, stdout: stdout(), stderr: "" };
		},
		(failure) => ({ ...failure, stdout: stdout() }),
	);
}

async function egressCommand(input: EgressInput, said: string[]): Promise<void> {
	const [command, ...rest] = input.args;
	if (command === "install") {
		return installEgress(input, installAccounts(rest), said);
	}
	if ((command === "uninstall" || command === "rules") && rest.length > 0) {
		throw egressUsage("BAD_ARGUMENT", `${command} takes no arguments (given: ${rest.join(" ")})`);
	}
	if (command === "uninstall") {
		return uninstallEgress(input, said);
	}
	if (command === "rules") {
		return checkEgressRules(input, said);
	}
	throw command === undefined
		? egressUsage("BAD_ARGUMENT", "no subcommand")
		: egressUsage("UNKNOWN_COMMAND", `unknown subcommand ${JSON.stringify(command)}`);
}

/**
 * A usage error (exit 2) with the code `code`: what is wrong, `why`, then the usage lines, which are its step, so no
 * other step follows them (R-225 `outcome.md`, Deviation 2).
 */
function egressUsage(code: string, why: string): Refusal {
	return usageError(code, `${why}\n${USAGE}`);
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
		throw egressUsage(
			"BAD_ARGUMENT",
			`expected --account <agents> --proxy-account <name> (given: ${rest.join(" ") || "nothing"})`,
		);
	}
	for (const name of [agents, proxy]) {
		if (!accountName(name)) {
			throw egressUsage(
				"BAD_ACCOUNT_NAME",
				`${JSON.stringify(name)} is not a system account name (lower-case letters, digits, - and _)`,
			);
		}
	}
	return { agents, proxy };
}

/**
 * The failure of a step of the install or the removal (exit 4): its code, STEP_FAILED unless the step names its own,
 * a message that names the step and its cause, and the step that sets it right at its end.
 */
type StepFailure = (step: string, cause: string, code?: string) => LimenError;

/**
 * What an install has done so far: the lines of what it put in place, for the message of a failed step; the lines it
 * says; and the failure of a step, which names those in place and the command to run again.
 */
type Progress = {
	readonly placed: string[];
	readonly said: string[];
	readonly failure: StepFailure;
};

/**
 * Root's install (D-175, R-172): it refuses before any change unless it runs as root, both accounts exist, they differ
 * and neither is root's; then it checks the agents' rules with `nft -c -f`, writes them, places and verifies the three
 * units, writes the bus policy, reloads the bus and systemd, and enables the rules, the resolver unit and the proxy, in
 * this order, each at once. A failed step names what this run put in place and the command to run again, but the
 * placement of the units, which puts them back on a failure and fails as every seat tool's does (seat/units.ts), names
 * the command alone; run again, the install changes nothing that is in place.
 */
async function installEgress(input: EgressInput, accounts: Accounts, said: string[]): Promise<void> {
	refuseOutsideRoot(input, "install");
	const again = `node ${SCRIPT} install --account ${accounts.agents} --proxy-account ${accounts.proxy}`;
	if (accounts.agents === accounts.proxy) {
		throw refused(
			"ACCOUNT_NOT_OWN",
			`refused: --account and --proxy-account both name ${accounts.agents}; the agents and the proxy run on accounts of their own, since the rule cuts the agents' account off the network the proxy must reach; as root, create a system account for the proxy alone (useradd --system), then ${INSTALL}`,
		);
	}
	const passwd = await requiredText(input.passwd, again);
	const uid = accountUid(passwd, accounts.agents, input.passwd);
	accountUid(passwd, accounts.proxy, input.passwd);
	const placed: string[] = [];
	const failure: StepFailure = (step, cause, code = "STEP_FAILED") =>
		environmentError(code, `${step} failed: ${cause}; ${inPlace(placed)}; fix the cause, then run ${again}`);
	const progress: Progress = { placed, said, failure };
	const rules = egressRules(uid);
	const checked = await withTemporaryFile(input.temporary, "rules.nft", rules, (path) =>
		input.run(["nft", "-c", "-f", path]),
	);
	if (failed(checked)) {
		throw failure(`nft -c -f of the rules for ${accounts.agents} (uid ${uid})`, why(checked), "RULES_INVALID");
	}
	said.push(`checked the rules for ${accounts.agents} (uid ${uid}) with nft -c`);
	await installFile(input.rulesFile, rules, `the rules for uid ${uid}`, progress);
	said.push(await placeEgressUnits(input, uid, accounts.proxy, again));
	placed.push(`${unitNames(EGRESS_UNIT_FILES)} in ${input.unitFolder}`);
	const policy = egressBusPolicy(accounts.agents);
	await installFile(input.busPolicyFile, policy, `the bus policy for ${accounts.agents}`, progress);
	enableEgress(input, accounts, progress);
}

/** The egress units' files, in the order `egressUnits` gives them. */
const EGRESS_UNIT_FILES = [EGRESS_RULES_SERVICE, EGRESS_SERVICE, EGRESS_RESOLVER_SERVICE];

/** Writes one of the install's files where its text differs, names it in place, and says what it did. */
async function installFile(path: string, text: string, what: string, progress: Progress): Promise<void> {
	const written = await writeWhenChanged(path, text).catch((error: unknown) => {
		throw progress.failure(`writing ${path}`, reason(error));
	});
	progress.placed.push(`${what} in ${path}`);
	progress.said.push(written ? `wrote ${path}, root's with mode 0644` : `${path} unchanged`);
}

/**
 * Reloads the bus, so it reads the policy, and systemd, then enables the rules, the resolver unit and the proxy; each
 * step joins those in place once it is done. After the rules the agents' account reaches only loopback, and after the
 * resolver unit no resolver there, neither the stub on port 53 nor resolved's two local interfaces. The proxy's line
 * counts the names and the patterns it tunnels to, as its own start line does, and it and the next step each take two
 * lines, so every line fits 100 characters for two 32-character account names (T-10, R-085 Change 4).
 */
function enableEgress(input: EgressInput, accounts: Accounts, { placed, said, failure }: Progress): void {
	systemStep(input.run, ["systemctl", "reload", BUS_SERVICE], failure);
	placed.push("the system bus reloaded");
	systemStep(input.run, ["systemctl", "daemon-reload"], failure);
	placed.push("systemd reloaded");
	systemStep(input.run, ["systemctl", "enable", "--now", EGRESS_RULES_SERVICE], failure);
	placed.push(`${EGRESS_RULES_SERVICE} enabled and started`);
	said.push(`enabled ${EGRESS_RULES_SERVICE}: ${accounts.agents} reaches only loopback`);
	systemStep(input.run, ["systemctl", "enable", "--now", EGRESS_RESOLVER_SERVICE], failure);
	placed.push(`${EGRESS_RESOLVER_SERVICE} enabled and started`);
	said.push(`enabled ${EGRESS_RESOLVER_SERVICE}: ${accounts.agents} reaches no local resolver`);
	systemStep(input.run, ["systemctl", "enable", "--now", EGRESS_SERVICE], failure);
	said.push(
		`enabled ${EGRESS_SERVICE}: the proxy runs as ${accounts.proxy} on 127.0.0.1:${EGRESS_PORT}`,
		`the proxy tunnels port 443 of listed hosts (${listedHosts()})`,
		`next: export the proxy names in the profile of ${accounts.agents},`,
		"then run limen seat sweep --install there from a new login shell (docs/seat/README.md, Egress)",
	);
}

/** How many names and patterns of hosts the proxy tunnels to, as the proxy's start line counts them too. */
export function listedHosts(): string {
	return `names: ${EGRESS_HOSTS.length}, patterns: ${EGRESS_HOST_PATTERNS.length}`;
}

/** What this run of the install put in place, for the message of a failed step. */
function inPlace(placed: readonly string[]): string {
	return placed.length === 0 ? "nothing is in place from this run" : `in place: ${placed.join(", ")}`;
}

/**
 * Refuses with NOT_ROOT (exit 1) unless the tool runs as root: it writes into `/etc` and loads nftables rules and
 * system units.
 */
function refuseOutsideRoot(input: EgressInput, command: "install" | "uninstall"): void {
	if (input.uid !== input.rootUid) {
		throw refused(
			"NOT_ROOT",
			`refused: ${command} changes the system's nftables rules and units, so it runs only as root; as root: ${command === "install" ? INSTALL : `node ${SCRIPT} uninstall`}`,
		);
	}
}

/**
 * The uid of `account` in the password file's text `passwd`, read from `path`, through the seat's one lookup
 * (seat/accounts.ts); a missing account is refused with ACCOUNT_MISSING and one of uid 0 with ACCOUNT_NOT_OWN (exit 1),
 * and a line with no uid ends with ACCOUNT_NO_UID (exit 4).
 */
function accountUid(passwd: string, account: string, path: string): number {
	const create = `as root, create the account (step 5.16 of the seat), then ${INSTALL}`;
	const field = accountEntry(passwd, account, path, create).uid;
	const uid = Number(field);
	if (!/^\d+$/.test(field) || uid > MAX_UID) {
		throw environmentError("ACCOUNT_NO_UID", `the line of ${account} in ${path} holds no uid; check ${path}`);
	}
	if (uid === 0) {
		throw refused(
			"ACCOUNT_NOT_OWN",
			`refused: ${account} has uid 0, root's; the agents and the proxy each run on an account of their own; as root, create a system account (useradd --system), then ${INSTALL}`,
		);
	}
	return uid;
}

/**
 * Writes `text` to `path`, atomically and root's with mode 0644, when its text differs; whether it wrote. The mode is
 * set on the file whatever root's umask, since dbus-daemon reads its configuration again at a reload as its own
 * account, having given up root's rights after its start (dbus-daemon(1), `<user>`).
 */
async function writeWhenChanged(path: string, text: string): Promise<boolean> {
	await makeDurableFolder(dirname(path));
	let earlier: string | undefined;
	try {
		earlier = await readFile(path, "utf8");
	} catch (error) {
		if (!hasCode(error, "ENOENT")) {
			throw error;
		}
	}
	if (earlier === text) {
		return false;
	}
	await atomicWrite(path, text, { mode: 0o644, beforeCommit: (temporary) => chmodSync(temporary, 0o644) });
	return true;
}

/**
 * Places the three units in the system manager's folder through the one placement of the seat's system units
 * (`placeSystemUnits`, seat/units.ts): only a unit whose text differs is written, all are verified with
 * `systemd-analyze verify` when one was, and a failure puts every unit back as it was and names the install's command
 * as its step, `again`. Its line says what it did.
 */
async function placeEgressUnits(
	input: EgressInput,
	agents: number,
	proxyAccount: string,
	again: string,
): Promise<string> {
	const units = egressUnits(agents, proxyAccount);
	const files = units.map((unit) => ({ file: unit.file, text: renderUnit(unit) }));
	const written = await placeSystemUnits(input.run, input.unitFolder, files, `run ${again}`);
	// The three names leave no room for the folder within 100 characters (T-10); a later step's failure names it in place.
	const names = unitNames(units.map((unit) => unit.file));
	return written.length === 0 ? `${names} unchanged` : `wrote ${names}; verified`;
}

/**
 * Root's removal (R-172 Decision 2): it reads the agents' uid from the resolver unit, disables the proxy, the resolver
 * unit and the rules at once, removes the uid's entry from resolved's socket, removes the three units, the rules file
 * and the bus policy, reloads the bus, deletes the table and reloads systemd. Every step runs again on a rerun, so a
 * run after one that stopped half-way finishes it: the entry goes before the unit that names its uid, a disable that
 * fails once its unit's file is gone and the unit is not active had nothing left to do, as systemd refuses to disable
 * a unit with no file, and the table is made before it is deleted.
 */
async function uninstallEgress(input: EgressInput, said: string[]): Promise<void> {
	refuseOutsideRoot(input, "uninstall");
	const failure: StepFailure = (step, cause, code = "STEP_FAILED") =>
		environmentError(code, `${step} failed: ${cause}; fix the cause, then run node ${SCRIPT} uninstall`);
	const uid = await resolverUid(input, failure);
	for (const unit of [EGRESS_SERVICE, EGRESS_RESOLVER_SERVICE, EGRESS_RULES_SERVICE]) {
		const disabled = input.run(["systemctl", "disable", "--now", unit]);
		if (failed(disabled) && unitLeft(input, unit)) {
			throw failure(`systemctl disable --now ${unit}`, why(disabled));
		}
	}
	said.push(removeResolverEntry(input, uid, failure));
	const files = EGRESS_UNIT_FILES.map((unit) => join(input.unitFolder, unit));
	const removed: string[] = [];
	for (const path of [...files, input.rulesFile, input.busPolicyFile]) {
		if (existsSync(path)) {
			removed.push(path);
		}
		await rm(path, { force: true }).catch((error: unknown) => {
			throw failure(`removing ${path}`, reason(error));
		});
	}
	systemStep(input.run, ["systemctl", "reload", BUS_SERVICE], failure);
	const table = `${REPLACE_TABLE.join("\n")}\n`;
	const deleted = await withTemporaryFile(input.temporary, "delete.nft", table, (path) =>
		input.run(["nft", "-f", path]),
	);
	if (failed(deleted)) {
		throw failure(`deleting the table ${TABLE}`, why(deleted));
	}
	systemStep(input.run, ["systemctl", "daemon-reload"], failure);
	// T-10, R-085 Change 4: one removed path per line, and the summary on two lines, so each fits 100 characters.
	said.push(
		...(removed.length === 0
			? ["no unit, no rules file and no bus policy was in place"]
			: removed.map((path) => `removed ${path}`)),
		`${unitNames([EGRESS_SERVICE, EGRESS_RESOLVER_SERVICE, EGRESS_RULES_SERVICE])} are disabled`,
		`the bus is reloaded; the table ${TABLE} is deleted; systemd is reloaded`,
	);
}

/**
 * The agents' uid in the installed resolver unit, read before uninstall removes it; undefined when no resolver unit is
 * in place, so no install set an entry of it. A unit it cannot read ends with PATH_UNREADABLE, and one whose
 * `ExecStart` names no uid leaves the entry unknown, RESOLVER_UID_UNKNOWN (exit 4 each), so the removal stops before it
 * changes anything.
 */
async function resolverUid(input: EgressInput, failure: StepFailure): Promise<number | undefined> {
	const path = join(input.unitFolder, EGRESS_RESOLVER_SERVICE);
	let text: string;
	try {
		text = await readFile(path, "utf8");
	} catch (error) {
		if (hasCode(error, "ENOENT")) {
			return undefined;
		}
		throw failure(`reading ${path}`, reason(error), "PATH_UNREADABLE");
	}
	const exec = `ExecStart=${RESOLVER_COMMAND}`;
	const field = text
		.split("\n")
		.find((line) => line.startsWith(exec))
		?.slice(exec.length)
		.split(":")[0];
	const uid = Number(field);
	if (field === undefined || !/^\d+$/.test(field) || uid < 1 || uid > MAX_UID) {
		throw environmentError(
			"RESOLVER_UID_UNKNOWN",
			`${path} names no uid in its ExecStart line, so the entry it set on ${input.resolveSocket} is not known; remove the entry with setfacl -x u:<uid> ${input.resolveSocket} and the file ${path}, then run node ${SCRIPT} uninstall`,
		);
	}
	return uid;
}

/**
 * Removes the entry of the agents' uid `uid` from resolved's socket with `setfacl -x`; with no resolver unit in place
 * there is none, and a failure on a socket that is not there had nothing to remove. Its line says what it did.
 */
function removeResolverEntry(input: EgressInput, uid: number | undefined, failure: StepFailure): string {
	if (uid === undefined) {
		return `no entry on ${input.resolveSocket}: no ${EGRESS_RESOLVER_SERVICE} was in place`;
	}
	const argv = ["setfacl", "-x", `u:${uid}`, input.resolveSocket] as const;
	const removed = input.run(argv);
	if (!failed(removed)) {
		return `removed the entry of uid ${uid} from ${input.resolveSocket}`;
	}
	if (existsSync(input.resolveSocket)) {
		throw failure(argv.join(" "), why(removed));
	}
	return `${input.resolveSocket} is not there, so it holds no entry of uid ${uid}`;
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
 * `nft -c -f`, which loads nothing; it writes nothing else. Rules nft refuses end with RULES_INVALID (exit 4).
 */
async function checkEgressRules(input: EgressInput, said: string[]): Promise<void> {
	const rules = egressRules(CHECK_UID);
	const checked = await withTemporaryFile(input.temporary, "rules.nft", rules, (path) =>
		input.run(["nft", "-c", "-f", path]),
	);
	if (failed(checked)) {
		throw environmentError(
			"RULES_INVALID",
			`nft -c -f failed for the egress rules of ${input.checkout}: ${why(checked)}; fix the rules of seat/egress.ts in a new commit, then deploy that commit`,
		);
	}
	said.push(`checked the egress rules of ${input.checkout} with nft -c`);
}

/**
 * Writes `text` as the file `name` of a new folder below `temporary`, readable by root alone, gives its path to `use`,
 * and removes the folder whatever `use` did; a file that cannot be written is an environment failure, STEP_FAILED
 * (exit 4, T-02).
 */
async function withTemporaryFile(
	temporary: string,
	name: string,
	text: string,
	use: (path: string) => Ran,
): Promise<Ran> {
	const unwritten = (path: string, error: unknown) =>
		environmentError(
			"STEP_FAILED",
			`cannot write the temporary file ${path}: ${reason(error)}; make ${temporary} writable for root, then run the same command again`,
		);
	const folder = await mkdtemp(join(temporary, "limen-egress-")).catch((error: unknown) => {
		throw unwritten(temporary, error);
	});
	try {
		const path = join(folder, name);
		await atomicWrite(path, text, { mode: 0o600 }).catch((error: unknown) => {
			throw unwritten(path, error);
		});
		return use(path);
	} finally {
		await rm(folder, { recursive: true, force: true });
	}
}

/** Runs one step of the install or the removal; a step that fails ends it with `failure`, naming the step. */
function systemStep(run: Runner, argv: readonly [string, ...string[]], failure: StepFailure): void {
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
		busPolicyFile: EGRESS_BUS_POLICY_FILE,
		resolveSocket: RESOLVE_SOCKET,
		temporary: tmpdir(),
	});
	process.stdout.write(outcome.stdout);
	process.stderr.write(outcome.stderr);
	process.exitCode = outcome.code;
}
