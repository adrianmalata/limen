/**
 * The seat's system units as typed data (D-010): the alerts' service and timer (D-085) and the GitHub poller's (A-047),
 * rendered by the one renderer of src/platform/systemd-units.ts, which holds the unit model and the seat sweep's user
 * units too (R-032). `seat/alerts.ts install` writes the alerts' units, and `seat/deploy.ts` has the new version's
 * `units` step write them again at each deployment; `seat/github-setup.ts install` writes the poller's at each run.
 * Root's seat files in `/etc/limen/` are named here too: the alerts' topic and the coordinator's route.
 */
import { POLLER, RELEASE_CLI } from "../src/integrations/github-settings.ts";
import { renderUnit, type UnitDefinition } from "../src/platform/systemd-units.ts";

export const ALERTS_SERVICE = "limen-alerts.service";
export const ALERTS_TIMER = "limen-alerts.timer";
/** The root-owned file, mode 0600, whose text is the ntfy topic; the service gets it as the credential `topic`. */
export const TOPIC_FILE = "/etc/limen/alerts-topic";
/**
 * The root-owned file, mode 0644, that names the coordinator's route as a JSON object of three strings, `provider`,
 * `model` and `thinking`, which the coordinator's start tool reads (seat/coordinator.ts), never flags or the
 * environment (T-03, A-030), until routes come from an owner file (R-062).
 */
export const COORDINATOR_ROUTE_FILE = "/etc/limen/coordinator-route.json";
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
