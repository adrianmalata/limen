/**
 * The seat's system units as typed data (D-010): the alerts' service and timer (D-085), the owner channel's (R-055),
 * the GitHub poller's (A-047), and the research scan's (R-201) and runner's (R-210), rendered by the one renderer of
 * src/platform/systemd-units.ts, which holds the unit model and the seat sweep's user units too (R-032).
 * `seat/alerts.ts install` writes the alerts' units, `seat/owner-channel.ts install` the owner channel's and
 * `seat/research-account.ts install` the research scan's and runner's; `seat/github-setup.ts install` writes the
 * poller's at each run; and `seat/deploy.ts` has the new version's `units` step of each write them again at each
 * deployment. Root's seat files in `/etc/limen/` are named here too: the alerts' topic, the `main` watcher's entries,
 * and the owner channel's token and entries. Each of those tools, and `seat/egress.ts install` with its own units,
 * places its units through `placeSystemUnits`, the one placement of the seat's system units (T-25 (1)).
 */
import { join } from "node:path";
import { POLLER, RELEASE_CLI } from "../src/integrations/github-settings.ts";
import { limitMilliseconds, limitValue } from "../src/limit-registry.ts";
import { LimenError } from "../src/outcome.ts";
import { RESEARCH_STORES, ROOT_NODE } from "../src/platform/engine-install.ts";
import type { ManagerCall } from "../src/platform/platform.ts";
import { placeUnitFiles, renderUnit, type UnitDefinition } from "../src/platform/systemd-units.ts";
import { COPY_FOLDER } from "../src/project/published-copy.ts";
import { RESEARCH_SPOOL, RESEARCH_STATE_NAME } from "../src/research/requests.ts";
import { RESEARCH_RUN_NAME } from "../src/research/runs.ts";
import { failed, type Runner, why } from "./program.ts";
import { internalFailure } from "./tool-outcome.ts";

export const ALERTS_SERVICE = "limen-alerts.service";
export const ALERTS_TIMER = "limen-alerts.timer";
/** The root-owned file, mode 0600, whose text is the ntfy topic; the service gets it as the credential `topic`. */
export const TOPIC_FILE = "/etc/limen/alerts-topic";
/**
 * The root-owned folder, mode 0700, of the `main` watcher's entries (seat/main-watch.ts, D-117 (3)). The service loads
 * it as the credential `watch`, which systemd hands over as one credential per file, `watch_<file name>`.
 */
export const WATCH_FOLDER = "/etc/limen/watch";
export const WATCH_CREDENTIAL = "watch";
/** What the service runs, by absolute paths: root's Node and the deployed checkout (A-025, D-010, the D-080 note). */
const ALERTS_RUN = `${ROOT_NODE} /opt/limen/seat/alerts.ts run`;
/**
 * The run's Node tries a name's IPv4 address first (D-108): the ntfy relay refuses the seat's IPv6 sender for its daily
 * quota and takes IPv4. Unquoted, since the value holds no white space, quote, backslash or `%`, which systemd's
 * quoting is for.
 */
const ALERTS_NODE_OPTIONS = "NODE_OPTIONS=--dns-result-order=ipv4first";
/** A system account's name as `useradd` takes it by default, so a unit's `User=` holds nothing else. */
const ACCOUNT = /^[a-z_][a-z0-9_-]{0,31}$/;
/** The first line of each alerts unit; at most 100 characters, as every line Limen generates (T-10). */
const HEADER = "# Written by /opt/limen/seat/alerts.ts install; seat/deploy.ts rewrites it at each deployment.";

/** Whether `name` has the form of a system account's name. */
export function accountName(name: string): boolean {
	return ACCOUNT.test(name);
}

/**
 * The alerts' service and timer for the account `account` (D-085): a oneshot run every minute from boot, on its own
 * account, with the topic and the `main` watcher's entries as credentials (D-117), its reported events and the
 * watcher's copies in its own state folder, and no write right anywhere else (`ProtectSystem=strict`,
 * `ProtectHome=read-only`).
 */
export function alertsUnits(account: string): readonly UnitDefinition[] {
	if (!accountName(account)) {
		throw internalFailure(`the alerts account ${JSON.stringify(account)} is not a system account name`);
	}
	return [
		{
			file: ALERTS_SERVICE,
			header: HEADER,
			sections: [
				{
					name: "Unit",
					directives: [["Description", "Limen alerts: one ntfy line for each failed job and long start-queue wait"]],
				},
				{
					name: "Service",
					directives: [
						["Type", "oneshot"],
						["User", account],
						["ExecStart", ALERTS_RUN],
						["Environment", ALERTS_NODE_OPTIONS],
						["LoadCredential", `topic:${TOPIC_FILE}`],
						["LoadCredential", `${WATCH_CREDENTIAL}:${WATCH_FOLDER}`],
						["StateDirectory", "limen-alerts"],
						["StateDirectoryMode", "0700"],
						["TimeoutStartSec", "120"],
						["NoNewPrivileges", "yes"],
						["ProtectSystem", "strict"],
						["ProtectHome", "read-only"],
						["PrivateTmp", "yes"],
					],
				},
			],
		},
		{
			file: ALERTS_TIMER,
			header: HEADER,
			sections: [
				{ name: "Unit", directives: [["Description", "Run the Limen alerts every minute"]] },
				{
					name: "Timer",
					directives: [
						["OnBootSec", "1min"],
						["OnUnitActiveSec", "1min"],
						["AccuracySec", "1s"],
						["Unit", ALERTS_SERVICE],
					],
				},
				{ name: "Install", directives: [["WantedBy", "timers.target"]] },
			],
		},
	];
}

export const OWNER_SERVICE = "limen-owner-channel.service";
export const OWNER_TIMER = "limen-owner-channel.timer";
/**
 * The root-owned file, mode 0600, of the only GitHub token with write access (B1″); the owner channel's service gets
 * it as the credential `token`, which git reads only through the tool's credential helper (seat/owner-channel.ts).
 */
export const OWNER_TOKEN_FILE = "/etc/limen/owner-token";
/**
 * The root-owned folder, mode 0700, of the owner channel's entries: per project `<project>.checkout`, the checkout's
 * absolute path, and `<project>.remote`, its `https://github.com/` address (D-117 (3)). The service loads it as the
 * credential `owner`, which systemd hands over as one credential per file, `owner_<file name>`.
 */
export const OWNER_FOLDER = "/etc/limen/owner";
export const OWNER_CREDENTIAL = "owner";
/**
 * The owner channel's state folder, which holds each project's clone: the unit's `StateDirectory=`, which systemd
 * names to the service as STATE_DIRECTORY, and the path the forced command, which ssh runs with no such variable, reads
 * the clones at (R-135 Decision 5).
 */
const OWNER_STATE = "limen-owner-channel";
export const OWNER_STATE_FOLDER = `/var/lib/${OWNER_STATE}`;
/** What the owner channel's service runs, by absolute paths: root's Node and the deployed checkout (D-010). */
const OWNER_RUN = `${ROOT_NODE} /opt/limen/seat/owner-channel.ts run`;
/** The first line of each owner channel unit; at most 100 characters, as every line Limen generates (T-10). */
const OWNER_HEADER =
	"# Written by /opt/limen/seat/owner-channel.ts install; seat/deploy.ts writes it again at each tag.";

/**
 * The owner channel's service and timer for the account `account` (R-055, B1″): a oneshot run every minute from boot,
 * on its own account, with the write token and root's entries as credentials, its clones in its own state folder, and
 * no write right outside it but the folder of the copies, whose every entry its `UMask=0022` leaves unwritable by group
 * and others, so the agents' account reads the copies and writes none (D-181 (2)).
 */
export function ownerChannelUnits(account: string): readonly UnitDefinition[] {
	if (!accountName(account)) {
		throw internalFailure(`the owner channel's account ${JSON.stringify(account)} is not a system account name`);
	}
	return [
		{
			file: OWNER_SERVICE,
			header: OWNER_HEADER,
			sections: [
				{
					name: "Unit",
					directives: [["Description", "Limen owner channel: publish main of each project by the coverage rule"]],
				},
				{
					name: "Service",
					directives: [
						["Type", "oneshot"],
						["User", account],
						["UMask", "0022"],
						["ExecStart", OWNER_RUN],
						["LoadCredential", `token:${OWNER_TOKEN_FILE}`],
						["LoadCredential", `${OWNER_CREDENTIAL}:${OWNER_FOLDER}`],
						["StateDirectory", OWNER_STATE],
						["StateDirectoryMode", "0700"],
						["ReadWritePaths", COPY_FOLDER],
						["TimeoutStartSec", "300"],
						["NoNewPrivileges", "yes"],
						["ProtectSystem", "strict"],
						["ProtectHome", "read-only"],
						["PrivateTmp", "yes"],
					],
				},
			],
		},
		{
			file: OWNER_TIMER,
			header: OWNER_HEADER,
			sections: [
				{ name: "Unit", directives: [["Description", "Run the Limen owner channel every minute"]] },
				{
					name: "Timer",
					directives: [
						["OnBootSec", "1min"],
						["OnUnitActiveSec", "1min"],
						["AccuracySec", "1s"],
						["Unit", OWNER_SERVICE],
					],
				},
				{ name: "Install", directives: [["WantedBy", "timers.target"]] },
			],
		},
	];
}

/** The owner channel's units for `account` as the files systemd reads: each one's name and its rendered text. */
export function ownerChannelUnitFiles(account: string): readonly { readonly file: string; readonly text: string }[] {
	return ownerChannelUnits(account).map((unit) => ({ file: unit.file, text: renderUnit(unit) }));
}

export const GITHUB_SERVICE = "limen-github.service";
export const GITHUB_TIMER = "limen-github.timer";
/** The first line of each GitHub poller unit; at most 100 characters, as every line Limen generates (T-10). */
const GITHUB_HEADER = "# Written by /opt/limen/seat/github-setup.ts install, which writes it again at each run.";

/**
 * The GitHub poller's service and timer (A-047, D-010): a oneshot poll of every registered project by root's Node and the
 * release's CLI, by absolute paths (A-025), on the poller's own account, with the narrow PATH of its Herdr handoff, a
 * minute after boot and a minute after each poll ends. The service loads no environment file: the poller's settings
 * come from root's settings file alone (T-03, src/integrations/github-settings.ts).
 */
export function githubUnits(): readonly UnitDefinition[] {
	return [
		{
			file: GITHUB_SERVICE,
			header: GITHUB_HEADER,
			sections: [
				{
					name: "Unit",
					directives: [
						["Description", "Poll GitHub App comments for registered Limen projects"],
						["After", "network-online.target"],
						["Wants", "network-online.target"],
					],
				},
				{
					name: "Service",
					directives: [
						["Type", "oneshot"],
						["User", POLLER],
						["Environment", "PATH=/usr/bin:/usr/local/bin"],
						["ExecStart", `${ROOT_NODE} ${RELEASE_CLI} github poll`],
					],
				},
			],
		},
		{
			file: GITHUB_TIMER,
			header: GITHUB_HEADER,
			sections: [
				{ name: "Unit", directives: [["Description", "Poll GitHub App comments for Limen"]] },
				{
					name: "Timer",
					directives: [
						["OnBootSec", "1min"],
						["OnUnitInactiveSec", "1min"],
						["Persistent", "true"],
						["Unit", GITHUB_SERVICE],
					],
				},
				{ name: "Install", directives: [["WantedBy", "timers.target"]] },
			],
		},
	];
}

/** The GitHub poller's units as the files systemd reads: each one's name and its rendered text. */
export function githubUnitFiles(): readonly { readonly file: string; readonly text: string }[] {
	return githubUnits().map((unit) => ({ file: unit.file, text: renderUnit(unit) }));
}

export const RESEARCH_SERVICE = "limen-research-scan.service";
export const RESEARCH_TIMER = "limen-research-scan.timer";
/** What the research scan's service runs, by absolute paths: root's Node and the deployed checkout (D-010). */
const RESEARCH_RUN = `${ROOT_NODE} /opt/limen/seat/research-account.ts scan`;
/** The seconds of a scan run's own work: the spool, the queue, the hand-offs and the collected runs. */
const SCAN_SECONDS = 120;
/**
 * The scan's bound, its `TimeoutStartSec=` in seconds: its own work, and the fetch of one collected run's sources, the
 * most a scan run fetches, at most `research-sources` keys of `research-fetch-seconds` each (R-211 Change 4,
 * Decision 3), from the registry, so a fetch is never cut by the unit while every key keeps its time.
 */
const SCAN_BOUND_SECONDS =
	SCAN_SECONDS + (limitValue("research-sources") * limitMilliseconds("research-fetch-seconds")) / 1000;
/** The first line of each research scan unit; at most 100 characters, as every line Limen generates (T-10). */
const RESEARCH_HEADER =
	"# Written by /opt/limen/seat/research-account.ts install; seat/deploy.ts rewrites it at each tag.";

export const RESEARCH_RUN_SERVICE = "limen-research-run.service";
export const RESEARCH_RUN_TIMER = "limen-research-run.timer";
/** What the research runner's service runs, by absolute paths: root's Node and the deployed checkout (D-010). */
const RESEARCH_RUNNER = `${ROOT_NODE} /opt/limen/seat/research-account.ts run`;
/**
 * The runner's bound, its `TimeoutStartSec=` in seconds: the registry's `research-run-minutes`, which the runner
 * reads too, so a run whose route's timeout would pass it fails before its engine starts (R-210 Decision 5).
 */
const RUN_BOUND_SECONDS = limitMilliseconds("research-run-minutes") / 1000;

/**
 * The research scan's and the research runner's services and timers for the research account `account` (R-201,
 * R-210, G2 B2c), each a oneshot run a minute after boot and a minute after each run ends, so no run of either starts
 * while one runs (B6). The scan runs no model; it sees no home and writes only its state folder, which holds the queue,
 * the refusals, the hand-offs, the collected runs with their fetched sources and the fetch's clones (R-211), and the
 * spool, whose files it removes. Its state folder has mode 0755 and its umask is 0022, so the agents' side reads
 * `refused/` and `results/` (B4); the queue, the hand-offs and the clones are folders of mode 0700
 * (src/research/requests.ts, src/research/runs.ts, src/research/fetch.ts).
 */
export function researchUnits(account: string): readonly UnitDefinition[] {
	if (!accountName(account)) {
		throw internalFailure(`the research account ${JSON.stringify(account)} is not a system account name`);
	}
	return [...researchScanUnits(account), ...researchRunUnits(account)];
}

/** The research scan's service and timer for `account` (R-201). */
function researchScanUnits(account: string): readonly UnitDefinition[] {
	return [
		{
			file: RESEARCH_SERVICE,
			header: RESEARCH_HEADER,
			sections: [
				{
					name: "Unit",
					directives: [
						["Description", "Limen research: scan each request of the spool again, then queue or refuse it"],
					],
				},
				{
					name: "Service",
					directives: [
						["Type", "oneshot"],
						["User", account],
						["UMask", "0022"],
						["ExecStart", RESEARCH_RUN],
						["StateDirectory", RESEARCH_STATE_NAME],
						["StateDirectoryMode", "0755"],
						["ReadWritePaths", RESEARCH_SPOOL],
						["TimeoutStartSec", String(SCAN_BOUND_SECONDS)],
						["NoNewPrivileges", "yes"],
						["ProtectSystem", "strict"],
						["ProtectHome", "yes"],
						["PrivateTmp", "yes"],
					],
				},
			],
		},
		{
			file: RESEARCH_TIMER,
			header: RESEARCH_HEADER,
			sections: [
				{ name: "Unit", directives: [["Description", "Run the Limen research scan every minute"]] },
				{
					name: "Timer",
					directives: [
						["OnBootSec", "1min"],
						["OnUnitInactiveSec", "1min"],
						["Unit", RESEARCH_SERVICE],
					],
				},
				{ name: "Install", directives: [["WantedBy", "timers.target"]] },
			],
		},
	];
}

/**
 * The research runner's service and timer for `account` (R-210, D-251 (7), B18): one engine a run, a researcher's or
 * the judge's (R-214), in a sandbox that applies to the whole unit, the runner's own code included. It writes only its
 * state folder (`StateDirectory=`, mode 0700, umask 0077) and the research account's stores of logins, which Pi locks
 * at every read; it sees no home, so no repository of a project (B12), and neither the spool nor the published copies;
 * and it is stopped after `research-run-minutes`. It sets no memory or CPU budget (T-43) and no
 * `MemoryDenyWriteExecute=`, which breaks Node's JIT. Every directive is checked on the seat at step 8.2 (T-28 (5)).
 */
function researchRunUnits(account: string): readonly UnitDefinition[] {
	return [
		{
			file: RESEARCH_RUN_SERVICE,
			header: RESEARCH_HEADER,
			sections: [
				{
					name: "Unit",
					directives: [
						["Description", "Limen research: run one researcher or the judge of a queued question in a sandbox"],
					],
				},
				{
					name: "Service",
					directives: [
						["Type", "oneshot"],
						["User", account],
						["UMask", "0077"],
						["ExecStart", RESEARCH_RUNNER],
						["StateDirectory", RESEARCH_RUN_NAME],
						["StateDirectoryMode", "0700"],
						["ReadWritePaths", `-${RESEARCH_STORES}`],
						["InaccessiblePaths", `-${RESEARCH_SPOOL} -${COPY_FOLDER}`],
						["TimeoutStartSec", String(RUN_BOUND_SECONDS)],
						["ProtectSystem", "strict"],
						["ProtectHome", "yes"],
						["PrivateTmp", "yes"],
						["PrivateDevices", "yes"],
						["PrivateIPC", "yes"],
						["NoNewPrivileges", "yes"],
						["ProtectProc", "invisible"],
						["ProtectKernelTunables", "yes"],
						["ProtectKernelModules", "yes"],
						["ProtectKernelLogs", "yes"],
						["ProtectControlGroups", "yes"],
						["ProtectClock", "yes"],
						["ProtectHostname", "yes"],
						["RestrictSUIDSGID", "yes"],
						["RestrictNamespaces", "yes"],
						["LockPersonality", "yes"],
						["CapabilityBoundingSet", ""],
						["RestrictAddressFamilies", "AF_UNIX AF_INET AF_INET6"],
					],
				},
			],
		},
		{
			file: RESEARCH_RUN_TIMER,
			header: RESEARCH_HEADER,
			sections: [
				{ name: "Unit", directives: [["Description", "Run the Limen research runner every minute"]] },
				{
					name: "Timer",
					directives: [
						["OnBootSec", "1min"],
						["OnUnitInactiveSec", "1min"],
						["Unit", RESEARCH_RUN_SERVICE],
					],
				},
				{ name: "Install", directives: [["WantedBy", "timers.target"]] },
			],
		},
	];
}

/**
 * The research scan's and runner's units for `account` as the files systemd reads: each one's name and its rendered
 * text.
 */
export function researchUnitFiles(account: string): readonly { readonly file: string; readonly text: string }[] {
	return researchUnits(account).map((unit) => ({ file: unit.file, text: renderUnit(unit) }));
}

/** The alerts' units for `account` as the files systemd reads: each one's name and its rendered text. */
export function alertsUnitFiles(account: string): readonly { readonly file: string; readonly text: string }[] {
	return alertsUnits(account).map((unit) => ({ file: unit.file, text: renderUnit(unit) }));
}

/**
 * Places the system units `files`, each by its name and its text, in `folder`, the system manager's, through the one
 * placement policy of unit files (src/platform/systemd-units.ts): only a unit whose text differs is written, all are
 * verified with `systemd-analyze verify` (D-010), run by the tool's `run`, when one was, and a failure puts every unit
 * back as it was; the paths it wrote. Every seat tool that installs system units places them here (T-25 (1)), so a
 * failure keeps its code with class environment (exit 4) and itself as the cause, and its message ends with the fix,
 * of the units or of the file it names, then `rerun`, the tool's step that runs it again (R-226 Decision 2 (4)).
 */
export async function placeSystemUnits(
	run: Runner,
	folder: string,
	files: readonly { readonly file: string; readonly text: string }[],
	rerun: string,
): Promise<readonly string[]> {
	const units = files.map((unit) => ({ path: join(folder, unit.file), text: unit.text }));
	const verify = (paths: readonly string[]): ManagerCall => {
		const result = run(["systemd-analyze", "verify", ...paths]);
		return failed(result) ? { kind: "failed", detail: why(result) } : { kind: "done" };
	};
	try {
		return await placeUnitFiles(units, { name: "systemd-analyze verify", verify }, null);
	} catch (error) {
		if (!(error instanceof LimenError)) {
			throw error;
		}
		const fix = error.code === "UNITS_INVALID" ? "fix the units" : "fix it";
		throw new LimenError({
			class: "environment",
			code: error.code,
			message: `${error.message}; ${fix}, then ${rerun}`,
			next: null,
			cause: error,
		});
	}
}

/** The account the unit text `text` runs as: the last `User=` of its `[Service]` section, as systemd reads it. */
export function unitUser(text: string): string | undefined {
	let section = "";
	let user: string | undefined;
	for (const line of text.split("\n").map((each) => each.trim())) {
		if (line.startsWith("[") && line.endsWith("]")) {
			section = line;
		} else if (section === "[Service]" && line.startsWith("User=")) {
			user = line.slice("User=".length).trim();
		}
	}
	return user;
}
