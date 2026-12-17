// seat/usage-poll.ts: one run against a fake fetch: the request it sends, the reading it writes and its line, each
// failure class with the reading before kept, its step and its final line, an expired token's expiry, its usage error,
// and that the token reaches only the request's header.
import assert from "node:assert/strict";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test, { type TestContext } from "node:test";
import type { SeatOutcome } from "../../seat/tool-outcome.ts";
import { runUsagePoll, USAGE_URL, type UsageFetch, type UsageRequest } from "../../seat/usage-poll.ts";
import { LimenError, type Outcome } from "../../src/outcome.ts";
import { engineInstallAt } from "../../src/platform/engine-install.ts";
import { readUsage, type UsageReading, usageFile, writeUsage } from "../../src/project/provider-usage.ts";
import { outputText, readOutcome } from "../final-line.ts";

/** The time of every run of these tests. */
const NOW = Date.parse("2026-12-01T12:00:00.000Z");
const HOUR = 3_600_000;
/** The access token of the tests' login file: no real login's. */
const TOKEN = "fake-oauth-access-token-of-the-tests";

/** Claude Code's login file of the tests: its access token, expiring at `expiresAt`, beside fields the poll skips. */
const login = (expiresAt = NOW + HOUR) =>
	JSON.stringify({
		claudeAiOauth: { accessToken: TOKEN, refreshToken: "fake-refresh", expiresAt, subscriptionType: "max" },
	});

/**
 * An answer of the usage endpoint, synthetic, in the shape of the fields that the seat's Polish status line read from
 * it with its own requests before this poll: each window's `utilization` in percent and `resets_at` with microseconds
 * and an offset, and a window the poll does not read.
 */
const ANSWER = JSON.stringify({
	five_hour: { utilization: 37, resets_at: "2026-12-01T15:00:00.457231+00:00" },
	seven_day: { utilization: 12.5, resets_at: "2026-12-05T08:00:00.457251+00:00" },
	seven_day_opus: null,
});

/** The reading the seat held before a run: taken 6 minutes before it, at its limit. */
const EARLIER: UsageReading = {
	version: 1,
	attemptedAt: new Date(NOW - 6 * 60_000).toISOString(),
	failure: null,
	readAt: new Date(NOW - 6 * 60_000).toISOString(),
	windows: {
		fiveHour: { utilization: 100, resetsAt: "2026-12-01T13:00:00.000Z" },
		sevenDay: { utilization: 40, resetsAt: null },
	},
};

/** Where a run of the tests reads and writes: the seat folder, the login file and Claude Code's package folder. */
type Where = { readonly seat: string; readonly credentials: string; readonly claudeCode: string };

/**
 * A seat folder, a login file, and Claude Code's package folder of an engine install, whose package.json names its
 * executable as the seat's does, in a new folder of the OS temporary folder, removed after the test.
 */
async function folders(t: TestContext, credentials: string | null = login()): Promise<Where> {
	const parent = await mkdtemp(join(tmpdir(), "limen-usage-poll-"));
	t.after(() => rm(parent, { recursive: true, force: true }));
	const [seat, file] = [join(parent, "home", ".limen"), join(parent, "home", ".claude", ".credentials.json")];
	await mkdir(join(parent, "home", ".claude"), { recursive: true });
	if (credentials !== null) {
		await writeFile(file, credentials);
	}
	const claudeCode = engineInstallAt(join(parent, "engine")).claudeCode;
	await mkdir(claudeCode, { recursive: true });
	await writeFile(join(claudeCode, "package.json"), JSON.stringify({ bin: { claude: "bin/claude.exe" } }));
	return { seat, credentials: file, claudeCode };
}

/** A fetch that keeps each call and gives `answer`'s response, or its rejection. */
function fakeFetch(answer: () => Promise<Response>) {
	const calls: { readonly url: string; readonly init: UsageRequest }[] = [];
	const fetch: UsageFetch = async (url, init) => {
		calls.push({ url, init });
		return answer();
	};
	return { calls, fetch };
}

/** An answer of `status` with `body`. */
const answered =
	(status: number, body: string | null = null) =>
	async () =>
		new Response(body, { status });

/** One run of the poll with `args`, the folders of `where`, the fake `fetch` and the time `NOW`. */
function run(where: Where, fetch: UsageFetch, args = ["run"]) {
	const { credentials, claudeCode, seat } = where;
	return runUsagePoll({ args, credentials, claudeCode, fetch, now: () => NOW, seatFolder: seat });
}

/** The text of `usage.json` in `seat`. */
const fileText = (seat: string) => readFile(usageFile(seat), "utf8");

/** The reading usage.json of the seat folder `seat` holds, read by its module's reader (T-27 (2)). */
async function written(seat: string): Promise<UsageReading> {
	const reading = await readUsage(usageFile(seat));
	if (reading instanceof LimenError) {
		throw reading;
	}
	return reading ?? assert.fail(`${usageFile(seat)} holds no reading`);
}

test("a run writes the answer's two windows to usage.json, read and attempted now, and names both on its line", async (t) => {
	const where = await folders(t);
	const outcome = await run(where, fakeFetch(answered(200, ANSWER)).fetch);
	const now = new Date(NOW).toISOString();
	assert.deepEqual(
		[outcome, JSON.parse(await fileText(where.seat))],
		[
			{
				code: 0,
				stdout: `read the usage at ${now}: 5-hour window 37% (resets 2026-12-01T15:00:00.457Z), 7-day window 12.5% (resets 2026-12-05T08:00:00.457Z)\n`,
				stderr: "",
			},
			{
				version: 1,
				attemptedAt: now,
				failure: null,
				readAt: now,
				windows: {
					fiveHour: { utilization: 37, resetsAt: "2026-12-01T15:00:00.457Z" },
					sevenDay: { utilization: 12.5, resetsAt: "2026-12-05T08:00:00.457Z" },
				},
			},
		],
	);
});

test("a window of the answer with no resets_at, or a null one, is written with no reset time", async (t) => {
	const where = await folders(t);
	const answer = JSON.stringify({ five_hour: { utilization: 0, resets_at: null }, seven_day: { utilization: 3 } });
	assert.equal((await run(where, fakeFetch(answered(200, answer)).fetch)).code, 0);
	assert.deepEqual(JSON.parse(await fileText(where.seat)).windows, {
		fiveHour: { utilization: 0, resetsAt: null },
		sevenDay: { utilization: 3, resetsAt: null },
	});
});

// A-067, D-165: one GET of the fixed endpoint, with the account's token in its header and a bound on its time.
test("a run sends one request to the usage endpoint with the bearer token and the beta header, under a time limit", async (t) => {
	const where = await folders(t);
	const { calls, fetch } = fakeFetch(answered(200, ANSWER));
	await run(where, fetch);
	assert.deepEqual(
		calls.map(({ url, init }) => [url, init.headers, init.signal instanceof AbortSignal]),
		[[USAGE_URL, { Authorization: `Bearer ${TOKEN}`, "anthropic-beta": "oauth-2025-04-20" }, true]],
	);
	assert.equal(USAGE_URL, "https://api.anthropic.com/api/oauth/usage");
});

/** A failure class of one run: what sets it up, its code, its exit code (T-02) and the start of its next step. */
type FailureCase = {
	readonly title: string;
	readonly credentials?: string | null;
	readonly answer?: () => Promise<Response>;
	readonly code: string;
	readonly exit: 3 | 4;
};

/** The words of a login failure's step before Claude Code's executable, which renews the login (R-192). */
const LOG_IN =
	"log in to Claude Code on this account: as this account, in a login shell (bash -l, so its profile sets the proxy names), run";
/** The words of that step after the executable. */
const RENEWED = "auth login and open the link it prints";
const AGAIN = "nothing: the timer runs the poll again within 2 minutes";

/**
 * The final line of the poll's run `outcome` (T-02), read as every caller of Limen reads it, which checks its class
 * against the exit code; a failure without one fails the test.
 */
const ended = (outcome: SeatOutcome): Outcome =>
	readOutcome({ status: outcome.code, stdout: outcome.stdout, stderr: outcome.stderr });

/** The last line of the failure's message of the run `outcome`, which ends with its step. */
const lastLine = (outcome: SeatOutcome): string =>
	outputText({ status: outcome.code, stdout: outcome.stdout, stderr: outcome.stderr }).trimEnd().split("\n").at(-1) ??
	"";

const FAILURES: readonly FailureCase[] = [
	{ title: "with no login file", credentials: null, code: "NO_CREDENTIALS", exit: 4 },
	{
		title: "with a login file that is not JSON",
		credentials: login().slice(0, 60),
		code: "CREDENTIALS_UNREADABLE",
		exit: 4,
	},
	{
		title: "with a login file that holds no access token",
		credentials: JSON.stringify({ claudeAiOauth: { expiresAt: NOW + HOUR } }),
		code: "NO_TOKEN",
		exit: 4,
	},
	{ title: "with a token past its expiresAt", credentials: login(NOW), code: "TOKEN_EXPIRED", exit: 4 },
	{ title: "that the endpoint answers 401", answer: answered(401), code: "TOKEN_REFUSED", exit: 4 },
	{ title: "that the endpoint answers 403", answer: answered(403), code: "TOKEN_REFUSED", exit: 4 },
	{
		title: "whose request the network fails",
		answer: () => Promise.reject(new TypeError("fetch failed", { cause: new Error("getaddrinfo EAI_AGAIN") })),
		code: "ENDPOINT_UNREACHABLE",
		exit: 3,
	},
	{
		title: "whose request gets no answer in time",
		answer: () => Promise.reject(new DOMException("The operation was aborted due to timeout", "TimeoutError")),
		code: "ENDPOINT_UNREACHABLE",
		exit: 3,
	},
	{ title: "that the endpoint answers 429, its rate limit", answer: answered(429), code: "ENDPOINT_STATUS", exit: 3 },
	{ title: "that the endpoint answers 503", answer: answered(503), code: "ENDPOINT_STATUS", exit: 3 },
	{ title: "that the endpoint answers with another status", answer: answered(418), code: "ENDPOINT_STATUS", exit: 3 },
	{
		title: "whose answer lacks a window's utilization",
		answer: answered(200, JSON.stringify({ five_hour: { resets_at: null }, seven_day: { utilization: 3 } })),
		code: "ANSWER_INVALID",
		exit: 3,
	},
];

// R-059 Decision 2, T-02: a failed request keeps the last good reading and records why; 4 for the account's login, 3
// for what the timer's next run may get past.
for (const failure of FAILURES) {
	test(`${failure.code}: a run ${failure.title} exits ${failure.exit} and keeps the reading before with its failure`, async (t) => {
		const where = await folders(t, failure.credentials === undefined ? login() : failure.credentials);
		await writeUsage(usageFile(where.seat), EARLIER);
		const outcome = await run(where, fakeFetch(failure.answer ?? answered(200, ANSWER)).fetch);
		const kept = await written(where.seat);
		assert.deepEqual(
			[outcome.code, kept.attemptedAt, kept.failure?.code, kept.readAt, kept.windows],
			[failure.exit, new Date(NOW).toISOString(), failure.code, EARLIER.readAt, EARLIER.windows],
			outcome.stderr,
		);
		assert.ok(outcome.stdout.startsWith(`usage not read (${failure.code}): `), outcome.stdout);
		assert.ok(outcome.stdout.endsWith(`; kept the reading of ${EARLIER.readAt}, 6 minutes old\n`), outcome.stdout);
		assert.deepEqual(ended(outcome), {
			class: failure.exit === 4 ? "environment" : "transient",
			code: failure.code,
			next: null,
		});
		assert.ok(lastLine(outcome).includes(`; ${failure.exit === 4 ? LOG_IN : AGAIN}`), outcome.stderr);
	});
}

// A-108, R-192: the step of a login failure is the command that renews the login, Claude Code's executable of root's
// install, which the `bin.claude` of its package.json names, so the poll's journal holds it whole.
for (const failure of FAILURES.filter(({ exit }) => exit === 4)) {
	test(`${failure.code}: the next step of a run ${failure.title} runs Claude Code's executable with auth login`, async (t) => {
		const where = await folders(t, failure.credentials === undefined ? login() : failure.credentials);
		const outcome = await run(where, fakeFetch(failure.answer ?? answered(200, ANSWER)).fetch);
		const executable = join(where.claudeCode, "bin", "claude.exe");
		assert.deepEqual(
			[outcome.code, lastLine(outcome).endsWith(`; ${LOG_IN} ${executable} ${RENEWED}`)],
			[4, true],
			outcome.stderr,
		);
	});
}

test("a login failure whose Claude Code package.json does not read names it in the next step, in the executable's place", async (t) => {
	const where = await folders(t, null);
	await rm(join(where.claudeCode, "package.json"));
	const outcome = await run(where, fakeFetch(answered(200, ANSWER)).fetch);
	const next = lastLine(outcome);
	assert.equal(outcome.code, 4, outcome.stderr);
	assert.ok(next.includes(`; ${LOG_IN} Claude Code's executable ${RENEWED}; its path is unknown: `), next);
	assert.ok(next.includes(join(where.claudeCode, "package.json")), next);
});

// R-192: the expiry, the instant the detail names, which the alerts compare with the engine work after it.
test("TOKEN_EXPIRED: a run with a token past its expiresAt records that instant as the failure's expiredAt", async (t) => {
	const expiresAt = NOW - HOUR;
	const where = await folders(t, login(expiresAt));
	await run(where, fakeFetch(answered(200, ANSWER)).fetch);
	const expired = new Date(expiresAt).toISOString();
	assert.deepEqual(JSON.parse(await fileText(where.seat)).failure, {
		code: "TOKEN_EXPIRED",
		detail: `the token of ${where.credentials} expired at ${expired}, and the poll does not refresh it`,
		expiredAt: expired,
	});
});

test("a failed run with no reading before writes its failure with no reading time and no windows, and says so", async (t) => {
	const where = await folders(t);
	const outcome = await run(where, fakeFetch(answered(503)).fetch);
	assert.deepEqual(
		[outcome.code, outcome.stdout, JSON.parse(await fileText(where.seat))],
		[
			3,
			"usage not read (ENDPOINT_STATUS): the usage endpoint answered 503; no earlier reading is kept\n",
			{
				version: 1,
				attemptedAt: new Date(NOW).toISOString(),
				failure: { code: "ENDPOINT_STATUS", detail: "the usage endpoint answered 503" },
				readAt: null,
				windows: { fiveHour: null, sevenDay: null },
			},
		],
	);
});

test("a failed run whose usage.json before does not read keeps no reading from it", async (t) => {
	const where = await folders(t);
	await mkdir(where.seat, { recursive: true });
	await writeFile(usageFile(where.seat), "{ damaged");
	await run(where, fakeFetch(answered(503)).fetch);
	const kept = await written(where.seat);
	assert.deepEqual([kept.readAt, kept.windows], [null, { fiveHour: null, sevenDay: null }]);
});

// T-02: the file system is the environment's.
test("USAGE_UNWRITTEN: a run whose seat folder cannot hold usage.json exits 4 and names the folder", async (t) => {
	const where = await folders(t);
	await mkdir(join(where.seat, ".."), { recursive: true });
	await writeFile(where.seat, "a file where the seat folder should be");
	const outcome = await run(where, fakeFetch(answered(200, ANSWER)).fetch);
	assert.deepEqual(
		[outcome.code, outcome.stdout, ended(outcome)],
		[4, "", { class: "environment", code: "USAGE_UNWRITTEN", next: null }],
	);
	assert.ok(outcome.stderr.startsWith(`cannot write ${usageFile(where.seat)}: `), outcome.stderr);
});

test("a run with no subcommand or with extra words exits 2 with the usage, sends no request and writes no file", async (t) => {
	const where = await folders(t);
	const { calls, fetch } = fakeFetch(answered(200, ANSWER));
	const outcomes = [await run(where, fetch, []), await run(where, fetch, ["run", "--now"])];
	assert.deepEqual(
		[
			outcomes.map((outcome) => [outcome.code, ended(outcome).code]),
			calls.length,
			await readFile(usageFile(where.seat)).catch(() => "none"),
		],
		[
			[
				[2, "BAD_ARGUMENT"],
				[2, "BAD_ARGUMENT"],
			],
			0,
			"none",
		],
	);
	assert.match(outcomes[0]?.stderr ?? "", /^no subcommand\nusage: node \/opt\/limen\/seat\/usage-poll\.ts run\n/);
});

// A-067, AC-13: the token goes into the request's header and nowhere else, also when the answer echoes it.
test("the token is in no file, line or message of a run, also when the endpoint's answer holds it", async (t) => {
	const where = await folders(t);
	const echo = JSON.stringify({ five_hour: { utilization: TOKEN }, seven_day: { utilization: 1 } });
	const answers = [answered(200, echo), () => Promise.reject(new Error(`refused ${TOKEN}`)), answered(200, ANSWER)];
	const codes: number[] = [];
	const seen: string[] = [];
	for (const answer of answers) {
		const outcome = await run(where, fakeFetch(answer).fetch);
		codes.push(outcome.code);
		seen.push(outcome.stdout, outcome.stderr, await fileText(where.seat));
	}
	assert.deepEqual([codes, seen.filter((text) => text.includes(TOKEN))], [[3, 3, 0], []]);
	assert.ok(
		seen.some((text) => text.includes("<token>")),
		"the echoed token is shown as <token>",
	);
});

// A file that does not read is named by its field and the expectation, never by its text, which holds the token.
test("CREDENTIALS_UNREADABLE: the failure of a login file that does not read holds no part of its text", async (t) => {
	const where = await folders(t, login().slice(0, 60));
	const outcome = await run(where, fakeFetch(answered(200, ANSWER)).fetch);
	const kept = await written(where.seat);
	assert.deepEqual(
		[outcome.code, kept.failure, [outcome.stdout, outcome.stderr].some((text) => text.includes(TOKEN.slice(0, 8)))],
		[4, { code: "CREDENTIALS_UNREADABLE", detail: `${where.credentials}: expected JSON` }, false],
	);
});
