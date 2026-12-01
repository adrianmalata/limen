/**
 * The usage poll (D-165, A-047, A-016 (4)): one request to the subscription's usage endpoint with this account's
 * Claude Code login, whose answer it writes to the seat's `usage.json` (src/project/provider-usage.ts). A user timer of
 * the agents' account runs it every 2 minutes, the endpoint's budget of one request per 2 minutes per account, so
 * Limen's readers only read the file and check its age. Besides the timer only the seat's Polish status line calls the
 * endpoint, with a poll of its own until R-125 moves it onto `usage.json`; the timer and that move reach the seat
 * together (D-174), so the seat never runs both polls. A failed request keeps the last reading that succeeded and
 * records why, so a reader knows the reading's age. It never refreshes the login (R-059 Decision 2), and the token goes
 * only into the request's header: no file, line or message holds it.
 *
 *   node /opt/limen/seat/usage-poll.ts run      the user service, every 2 minutes, on the agents' account
 */
import { existsSync, realpathSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { homedir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { inspect } from "node:util";
import { at, nullOr, numberIn, object, optional, parseJson, shownField, string, zonedTime } from "../src/boundary.ts";
import { LimenError } from "../src/outcome.ts";
import {
	readUsage,
	type UsageReading,
	type UsageWindow,
	type UsageWindows,
	usageFile,
	writeUsage,
} from "../src/project/provider-usage.ts";
import { seatDir } from "../src/project/seat.ts";
import { hasCode } from "../src/system-error.ts";
import { counted, printable, reason, SeatFailure, type SeatOutcome } from "./tool-outcome.ts";

const SCRIPT = "/opt/limen/seat/usage-poll.ts";
const USAGE = `usage: node ${SCRIPT} run`;
/** The usage endpoint, as Claude Code's own status line calls it (docs/seat/statusline.ts). */
export const USAGE_URL = "https://api.anthropic.com/api/oauth/usage";
/** The beta header that the endpoint needs for an OAuth login. */
const BETA = "oauth-2025-04-20";
/** How long the request may take, its answer read whole included. */
const REQUEST_MS = 10_000;
/** The next step of a failure of the account's login. */
const LOG_IN = "log in to Claude Code on this account";
/** The next step of a transient failure: the timer runs the poll again, or a person runs it now. */
const AGAIN = `nothing: the timer runs the poll again within 2 minutes; to read now, node ${SCRIPT} run`;

/** The request the poll sends: the endpoint, its headers and the signal of its time limit. */
export type UsageRequest = { readonly headers: Readonly<Record<string, string>>; readonly signal: AbortSignal };
/** A fetch as the poll calls it; the global `fetch` is one, and a test gives its own. */
export type UsageFetch = (url: string, init: UsageRequest) => Promise<Response>;

export type UsagePollInput = {
	/** The command-line arguments: the subcommand and its flags. */
	readonly args: readonly string[];
	/** Claude Code's login file of the account the poll runs as: `~/.claude/.credentials.json`. */
	readonly credentials: string;
	readonly fetch: UsageFetch;
	/** The epoch time of the run, in milliseconds. */
	readonly now: () => number;
	/** The seat folder that holds `usage.json`: the agents' `~/.limen`. */
	readonly seatFolder: string;
};

/**
 * Why a request gave no reading: its code, which `usage.json` keeps, its words, its exit class (T-02: 4 for the
 * account's login, 3 for the network, the endpoint's answer and its limit) and the next step.
 */
type PollFailure = { readonly code: string; readonly detail: string; readonly exitCode: 3 | 4; readonly next: string };
/** What one request gave: the windows, or why none. */
type Polled = { readonly windows: UsageWindows } | { readonly failure: PollFailure };
/** The token once the poll has read it, so that no text of the run can hold it. */
type Secret = { token?: string };

/** The poll's exit code and its text; only the entry point sets the code. */
export async function runUsagePoll(input: UsagePollInput): Promise<SeatOutcome> {
	const secret: Secret = {};
	const hidden = (text: string) => (secret.token ? text.split(secret.token).join("<token>") : text);
	try {
		const [command, ...rest] = input.args;
		if (command !== "run" || rest.length > 0) {
			const given = command === undefined ? "no subcommand" : `unknown words: ${input.args.join(" ")}`;
			throw new SeatFailure(2, `${given}\n${USAGE}`, `node ${SCRIPT} run`);
		}
		return await pollRun(input, secret, hidden);
	} catch (error) {
		if (error instanceof SeatFailure) {
			const stderr = hidden(`${printable(error.message, "keep")}\nnext: ${printable(error.next, "keep")}\n`);
			return { code: error.exitCode, stdout: "", stderr };
		}
		return { code: 5, stdout: "", stderr: hidden(`internal error: ${printable(inspect(error), "keep")}\n`) };
	}
}

/**
 * One run: the reading before, one request, and the file written. On success `attemptedAt` and `readAt` are the run's
 * time and the windows the answer's; on a failure `attemptedAt` is the run's time, the failure is recorded, and the
 * time and windows of the reading before stay, none when there was none or it did not read.
 */
async function pollRun(input: UsagePollInput, secret: Secret, hidden: (text: string) => string): Promise<SeatOutcome> {
	const path = usageFile(input.seatFolder);
	const earlier = await readUsage(path);
	const before = earlier === undefined || earlier instanceof LimenError ? undefined : earlier;
	const now = input.now();
	const attemptedAt = new Date(now).toISOString();
	const polled = await pollOnce(input, secret);
	const reading: UsageReading =
		"windows" in polled
			? { version: 1, attemptedAt, failure: null, readAt: attemptedAt, windows: polled.windows }
			: {
					version: 1,
					attemptedAt,
					failure: { code: polled.failure.code, detail: hidden(polled.failure.detail) },
					readAt: before?.readAt ?? null,
					windows: before?.windows ?? { fiveHour: null, sevenDay: null },
				};
	try {
		await writeUsage(path, reading);
	} catch (error) {
		const failure = "failure" in polled ? `; the request itself: ${polled.failure.detail}` : "";
		throw new SeatFailure(
			4,
			`USAGE_UNWRITTEN: cannot write ${path}: ${reason(error)}${failure}`,
			`make ${input.seatFolder} writable for this account, then run node ${SCRIPT} run`,
		);
	}
	const line = (text: string) => hidden(`${printable(text, "escape")}\n`);
	if ("windows" in polled) {
		return { code: 0, stdout: line(readLine(attemptedAt, polled.windows)), stderr: "" };
	}
	const { code, detail, exitCode, next } = polled.failure;
	return {
		code: exitCode,
		stdout: line(`usage not read (${code}): ${detail}; ${keptLine(before, now)}`),
		stderr: line(`${code}: ${detail}`) + line(`next: ${next}`),
	};
}

/** The line of a reading: each window's utilization and its reset. */
function readLine(readAt: string, windows: UsageWindows): string {
	const shown = (name: string, window: UsageWindow | null) =>
		window === null
			? `${name} not given`
			: `${name} ${window.utilization}% (${window.resetsAt === null ? "no reset time" : `resets ${window.resetsAt}`})`;
	return `read the usage at ${readAt}: ${shown("5-hour window", windows.fiveHour)}, ${shown("7-day window", windows.sevenDay)}`;
}

/** What a failed run keeps: the reading before and its age at the epoch time `now`, or none. */
function keptLine(before: UsageReading | undefined, now: number): string {
	if (before === undefined || before.readAt === null) {
		return "no earlier reading is kept";
	}
	const minutes = Math.max(0, Math.floor((now - Date.parse(before.readAt)) / 60_000));
	return `kept the reading of ${before.readAt}, ${counted(minutes, "minute")} old`;
}

/** The token of the account's login, then one request and its answer's windows; a failure at any point instead. */
async function pollOnce(input: UsagePollInput, secret: Secret): Promise<Polled> {
	const login = await loginToken(input.credentials, input.now());
	if ("failure" in login) {
		return login;
	}
	secret.token = login.token;
	let response: Response;
	let text: string;
	try {
		response = await input.fetch(USAGE_URL, {
			headers: { Authorization: `Bearer ${login.token}`, "anthropic-beta": BETA },
			signal: AbortSignal.timeout(REQUEST_MS),
		});
		text = await response.text();
	} catch (error) {
		return transient("ENDPOINT_UNREACHABLE", unreachable(error));
	}
	if (response.status === 401 || response.status === 403) {
		const detail = `the usage endpoint answered ${response.status}: it refused this account's Claude Code login`;
		return { failure: { code: "TOKEN_REFUSED", detail, exitCode: 4, next: LOG_IN } };
	}
	if (!response.ok) {
		return transient("ENDPOINT_STATUS", `the usage endpoint answered ${response.status}`);
	}
	const windows = parseJson("the usage endpoint's answer", text, answerOf);
	return windows instanceof LimenError ? transient("ANSWER_INVALID", windows.message) : { windows };
}

/** What a request that got no answer says: no answer within the time limit, or the network's error. */
function unreachable(error: unknown): string {
	if (error instanceof Error && error.name === "TimeoutError") {
		return `no answer from ${USAGE_URL} within ${REQUEST_MS / 1000} s`;
	}
	const cause = error instanceof Error && error.cause instanceof Error ? error.cause.message : reason(error);
	return `the request to ${USAGE_URL} failed: ${cause}`;
}

function transient(code: string, detail: string): { readonly failure: PollFailure } {
	return { failure: { code, detail, exitCode: 3, next: AGAIN } };
}

function loginFailure(code: string, detail: string): { readonly failure: PollFailure } {
	return { failure: { code, detail, exitCode: 4, next: LOG_IN } };
}

/** The login file's fields that the poll reads: the access token and when it expires, in epoch milliseconds. */
type Login = { readonly token: string | undefined; readonly expiresAt: number | undefined };

/**
 * The access token of the login file at `path`, checked against the epoch time `now`: a failure, exit 4, when the file
 * is missing or does not read, holds no token, or holds one past its `expiresAt`. A file that does not read is named
 * by its field and the expectation alone, never by its text, which holds the token.
 */
async function loginToken(
	path: string,
	now: number,
): Promise<{ readonly token: string } | { readonly failure: PollFailure }> {
	let text: string;
	try {
		text = await readFile(path, "utf8");
	} catch (error) {
		return hasCode(error, "ENOENT")
			? loginFailure("NO_CREDENTIALS", `${path} does not exist: this account has no Claude Code login`)
			: loginFailure("CREDENTIALS_UNREADABLE", `cannot read ${path}: ${reason(error)}`);
	}
	const login = parseJson(path, text, loginOf);
	if (login instanceof LimenError) {
		const place = login.field === "" ? "" : `${shownField(login.field)}: `;
		return loginFailure("CREDENTIALS_UNREADABLE", `${path}: ${place}expected ${login.expected}`);
	}
	if (login.token === undefined || login.token === "") {
		return loginFailure("NO_TOKEN", `${path} holds no claudeAiOauth.accessToken`);
	}
	if (login.expiresAt !== undefined && login.expiresAt <= now) {
		const expired = new Date(login.expiresAt).toISOString();
		return loginFailure(
			"TOKEN_EXPIRED",
			`the token of ${path} expired at ${expired}, and the poll does not refresh it`,
		);
	}
	return { token: login.token };
}

// The validators of what the poll reads from outside (src/boundary.ts): the login file and the endpoint's answer, each
// read only for the fields the poll needs, so a field that Claude Code or the endpoint adds stops nothing.

function loginOf(value: unknown, field: string): Login {
	const oauth = optional(object())(object()(value, field).get("claudeAiOauth"), at(field, "claudeAiOauth"));
	return {
		token: optional(string)(oauth?.get("accessToken"), at(field, "claudeAiOauth.accessToken")),
		expiresAt: optional(numberIn({}))(oauth?.get("expiresAt"), at(field, "claudeAiOauth.expiresAt")),
	};
}

/** The answer's 5-hour and 7-day windows: each an object that needs its `utilization` and may hold `resets_at`. */
function answerOf(value: unknown, field: string): UsageWindows {
	const fields = object()(value, field);
	return {
		fiveHour: answerWindowOf(fields.get("five_hour"), at(field, "five_hour")),
		sevenDay: answerWindowOf(fields.get("seven_day"), at(field, "seven_day")),
	};
}

function answerWindowOf(value: unknown, field: string): UsageWindow {
	const fields = object()(value, field);
	return {
		utilization: numberIn({ min: 0 })(fields.get("utilization"), at(field, "utilization")),
		resetsAt: optional(nullOr(zonedTime))(fields.get("resets_at"), at(field, "resets_at")) ?? null,
	};
}

// As in seat/deploy.ts: the entry point compares the real path of the script Node started, so a start through a
// symlinked path runs the tool too, and an import by a test runs nothing.
const started = process.argv[1];
if (started !== undefined && existsSync(started) && realpathSync(started) === fileURLToPath(import.meta.url)) {
	const outcome = await runUsagePoll({
		args: process.argv.slice(2),
		credentials: join(homedir(), ".claude", ".credentials.json"),
		fetch,
		now: () => Date.now(),
		seatFolder: seatDir(),
	});
	process.stdout.write(outcome.stdout);
	process.stderr.write(outcome.stderr);
	process.exitCode = outcome.code;
}
