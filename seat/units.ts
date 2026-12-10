/**
 * The seat's system units as typed data (D-010): the alerts' service and timer (D-085), the owner channel's (R-055),
 * the GitHub poller's (A-047) and the research scan's (R-201), rendered by the one renderer of
 * src/platform/systemd-units.ts, which holds the unit model and the seat sweep's user units too (R-032).
 * `seat/alerts.ts install` writes the alerts' units, `seat/owner-channel.ts install` the owner channel's and
 * `seat/research-account.ts install` the research scan's; `seat/github-setup.ts install` writes the poller's at each
 * run; and `seat/deploy.ts` has the new version's `units` step of each write them again at each deployment. Root's
 * seat files in `/etc/limen/` are named here too: the alerts' topic, the `main` watcher's entries, and the owner
 * channel's token and entries.
 */
import { POLLER, RELEASE_CLI } from "../src/integrations/github-settings.ts";
import { renderUnit, type UnitDefinition } from "../src/platform/systemd-units.ts";
import { COPY_FOLDER } from "../src/project/published-copy.ts";
import { RESEARCH_SPOOL, RESEARCH_STATE_NAME } from "../src/research/requests.ts";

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
const ALERTS_RUN = "/usr/bin/node /opt/limen/seat/alerts.ts run";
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
		throw new Error(`the alerts account ${JSON.stringify(account)} is not a system account name`);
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
const OWNER_RUN = "/usr/bin/node /opt/limen/seat/owner-channel.ts run";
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
		throw new Error(`the owner channel's account ${JSON.stringify(account)} is not a system account name`);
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
						["ExecStart", `/usr/bin/node ${RELEASE_CLI} github poll`],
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
const RESEARCH_RUN = "/usr/bin/node /opt/limen/seat/research-account.ts scan";
/** The first line of each research scan unit; at most 100 characters, as every line Limen generates (T-10). */
const RESEARCH_HEADER =
	"# Written by /opt/limen/seat/research-account.ts install; seat/deploy.ts rewrites it at each tag.";

/**
 * The research scan's service and timer for the research account `account` (R-201, G2 B2c): a oneshot run a minute
 * after boot and a minute after each run ends, so no run starts while one runs (B6), on its own account, which sees no
 * home and writes only its state folder, the queue and the refusals, and the spool, whose files it removes. Its state
 * folder has mode 0755 and its umask is 0022, so the agents' side reads `refused/` (B4); the queue is the scan's own
 * folder of mode 0700 (src/research/requests.ts).
 */
export function researchUnits(account: string): readonly UnitDefinition[] {
	if (!accountName(account)) {
		throw new Error(`the research account ${JSON.stringify(account)} is not a system account name`);
	}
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
						["TimeoutStartSec", "120"],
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

/** The research scan's units for `account` as the files systemd reads: each one's name and its rendered text. */
export function researchUnitFiles(account: string): readonly { readonly file: string; readonly text: string }[] {
	return researchUnits(account).map((unit) => ({ file: unit.file, text: renderUnit(unit) }));
}

/** The alerts' units for `account` as the files systemd reads: each one's name and its rendered text. */
export function alertsUnitFiles(account: string): readonly { readonly file: string; readonly text: string }[] {
	return alertsUnits(account).map((unit) => ({ file: unit.file, text: renderUnit(unit) }));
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
