// seat/units.ts: the alerts' units, the owner channel's and the GitHub poller's as golden texts, the refusal of an
// account that is no system account name, and the User= reader. The renderer itself is src/platform/systemd-units.ts's
// (test/platform/systemd-units.test.ts).
import assert from "node:assert/strict";
import test from "node:test";
import {
	ALERTS_SERVICE,
	ALERTS_TIMER,
	alertsUnitFiles,
	alertsUnits,
	GITHUB_SERVICE,
	GITHUB_TIMER,
	githubUnitFiles,
	OWNER_SERVICE,
	OWNER_TIMER,
	ownerChannelUnitFiles,
	ownerChannelUnits,
	unitUser,
} from "../../seat/units.ts";

const ACCOUNT = "alerts-test";

/** The text of the alerts unit `name` for `ACCOUNT`. */
function rendered(name: string): string {
	const unit = alertsUnitFiles(ACCOUNT).find((each) => each.file === name);
	assert.ok(unit, `no unit ${name}`);
	return unit.text;
}

// D-117 (3): the `main` watcher's entries reach the service as a credential, loaded from root's folder.
test("limen-alerts.service renders as its golden text: a oneshot run of /usr/bin/node on the alerts account", () => {
	assert.equal(
		rendered(ALERTS_SERVICE),
		[
			"# Written by /opt/limen/seat/alerts.ts install; seat/deploy.ts rewrites it at each deployment.",
			"[Unit]",
			"Description=Limen alerts: one ntfy line for each failed job and long start-queue wait",
			"",
			"[Service]",
			"Type=oneshot",
			"User=alerts-test",
			"ExecStart=/usr/bin/node /opt/limen/seat/alerts.ts run",
			// D-108: the relay refuses the seat's IPv6 sender for its daily quota, so Node tries its IPv4 address first.
			"Environment=NODE_OPTIONS=--dns-result-order=ipv4first",
			"LoadCredential=topic:/etc/limen/alerts-topic",
			"LoadCredential=watch:/etc/limen/watch",
			"StateDirectory=limen-alerts",
			"StateDirectoryMode=0700",
			"TimeoutStartSec=120",
			"NoNewPrivileges=yes",
			"ProtectSystem=strict",
			"ProtectHome=read-only",
			"PrivateTmp=yes",
			"",
		].join("\n"),
	);
});

test("limen-alerts.timer renders as its golden text: every minute, from boot", () => {
	assert.equal(
		rendered(ALERTS_TIMER),
		[
			"# Written by /opt/limen/seat/alerts.ts install; seat/deploy.ts rewrites it at each deployment.",
			"[Unit]",
			"Description=Run the Limen alerts every minute",
			"",
			"[Timer]",
			"OnBootSec=1min",
			"OnUnitActiveSec=1min",
			"AccuracySec=1s",
			"Unit=limen-alerts.service",
			"",
			"[Install]",
			"WantedBy=timers.target",
			"",
		].join("\n"),
	);
});

// Review round 1, F6: the header line was 103 characters.
test("T-10: every line of both alerts units is at most 100 characters", () => {
	const wide = [ALERTS_SERVICE, ALERTS_TIMER]
		.flatMap((name) => rendered(name).split("\n"))
		.filter((line) => [...line].length > 100);
	assert.deepEqual(wide, []);
});

test("an account name that is not a system account name is refused before a unit holds it", () => {
	assert.throws(() => alertsUnits("Alerts Test"), /account/);
});

/** The text of the owner channel's unit `name` for `OWNER`. */
function owner(name: string): string {
	const unit = ownerChannelUnitFiles(OWNER).find((each) => each.file === name);
	assert.ok(unit, `no unit ${name}`);
	return unit.text;
}

const OWNER = "owner-test";

// R-055, B1″: the token and root's entries reach the service as credentials; its umask leaves the copies read-only.
test("limen-owner-channel.service renders as its golden text: a oneshot run on its account with umask 0022 and the copies' folder writable", () => {
	assert.equal(
		owner(OWNER_SERVICE),
		[
			"# Written by /opt/limen/seat/owner-channel.ts install; seat/deploy.ts writes it again at each tag.",
			"[Unit]",
			"Description=Limen owner channel: publish main of each project by the coverage rule",
			"",
			"[Service]",
			"Type=oneshot",
			"User=owner-test",
			"UMask=0022",
			"ExecStart=/usr/bin/node /opt/limen/seat/owner-channel.ts run",
			"LoadCredential=token:/etc/limen/owner-token",
			"LoadCredential=owner:/etc/limen/owner",
			"StateDirectory=limen-owner-channel",
			"StateDirectoryMode=0700",
			"ReadWritePaths=/var/lib/limen/published",
			"TimeoutStartSec=300",
			"NoNewPrivileges=yes",
			"ProtectSystem=strict",
			"ProtectHome=read-only",
			"PrivateTmp=yes",
			"",
		].join("\n"),
	);
});

test("limen-owner-channel.timer renders as its golden text: every minute, from boot", () => {
	assert.equal(
		owner(OWNER_TIMER),
		[
			"# Written by /opt/limen/seat/owner-channel.ts install; seat/deploy.ts writes it again at each tag.",
			"[Unit]",
			"Description=Run the Limen owner channel every minute",
			"",
			"[Timer]",
			"OnBootSec=1min",
			"OnUnitActiveSec=1min",
			"AccuracySec=1s",
			"Unit=limen-owner-channel.service",
			"",
			"[Install]",
			"WantedBy=timers.target",
			"",
		].join("\n"),
	);
});

test("T-10: every line of both owner channel units is at most 100 characters", () => {
	const wide = [OWNER_SERVICE, OWNER_TIMER]
		.flatMap((name) => owner(name).split("\n"))
		.filter((line) => [...line].length > 100);
	assert.deepEqual(wide, []);
});

test("an owner channel account name that is not a system account name is refused before a unit holds it", () => {
	assert.throws(() => ownerChannelUnits("Owner Test"), /account/);
});

/** The text of the GitHub poller's unit `name`. */
function github(name: string): string {
	const unit = githubUnitFiles().find((each) => each.file === name);
	assert.ok(unit, `no unit ${name}`);
	return unit.text;
}

// T-03: the poller's settings come from root's file, so the service loads no environment file.
test("limen-github.service renders as its golden text: a oneshot poll by root's Node on the poller's account, with no EnvironmentFile=", () => {
	assert.equal(
		github(GITHUB_SERVICE),
		[
			"# Written by /opt/limen/seat/github-setup.ts install, which writes it again at each run.",
			"[Unit]",
			"Description=Poll GitHub App comments for registered Limen projects",
			"After=network-online.target",
			"Wants=network-online.target",
			"",
			"[Service]",
			"Type=oneshot",
			"User=limen-github",
			"Environment=PATH=/usr/bin:/usr/local/bin",
			"ExecStart=/usr/bin/node /opt/limen/bin/limen github poll",
			"",
		].join("\n"),
	);
});

test("limen-github.timer renders as its golden text: a minute after boot and a minute after each poll ends", () => {
	assert.equal(
		github(GITHUB_TIMER),
		[
			"# Written by /opt/limen/seat/github-setup.ts install, which writes it again at each run.",
			"[Unit]",
			"Description=Poll GitHub App comments for Limen",
			"",
			"[Timer]",
			"OnBootSec=1min",
			"OnUnitInactiveSec=1min",
			"Persistent=true",
			"Unit=limen-github.service",
			"",
			"[Install]",
			"WantedBy=timers.target",
			"",
		].join("\n"),
	);
});

test("T-10: every line of both GitHub poller units is at most 100 characters", () => {
	const wide = [GITHUB_SERVICE, GITHUB_TIMER]
		.flatMap((name) => github(name).split("\n"))
		.filter((line) => [...line].length > 100);
	assert.deepEqual(wide, []);
});

test("unitUser reads the account from the last User= of the [Service] section and nothing from another section", () => {
	assert.equal(unitUser("[Unit]\nUser=other\n\n[Service]\nUser=first\nUser=alerts-test\n"), ACCOUNT);
	assert.equal(unitUser("[Unit]\nUser=other\n\n[Service]\nType=oneshot\n"), undefined);
	assert.equal(unitUser(rendered(ALERTS_SERVICE)), ACCOUNT);
});
