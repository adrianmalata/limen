/**
 * The usage poll (D-165, A-047, A-016 (4)): one request to the subscription's usage endpoint with this account's
 * Claude Code login, whose answer it writes to the seat's `usage.json` (src/project/provider-usage.ts). A user timer of
 * the agents' account runs it every 2 minutes, the endpoint's budget of one request per 2 minutes per account, so
 * Limen's readers only read the file and check its age. The timer is Limen's one caller of the endpoint: the
 * coordinator's Polish status line (hook/statusline.ts) only reads the file (D-174). A failed request keeps the last
 * reading that succeeded and records why, so a reader knows the reading's age. It never refreshes the login (R-059
 * Decision 2), and the token goes only into the request's header: no file, line or message holds it. A failure of the
 * login names, as its step, the command that renews it, Claude Code's executable of root's install with `auth login`,
 * and an expired token records when it expired, so the alerts can ring a login Claude Code could not renew
 * (seat/alerts.ts, R-192). A failure is Limen's error type, its step at its message's end, and ends with T-02's final
 * line (seat/tool-outcome.ts, D-269 (4) (a)), after the run's line on stdout.
 *
 *   node /opt/limen/seat/usage-poll.ts run      the user service, every 2 minutes, on the agents' account
 */
import { existsSync, realpathSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { homedir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { at, nullOr, numberIn, object, optional, parseJson, shownField, string, zonedTime } from "../src/boundary.ts";
import { environmentError, LimenError, usageError } from "../src/outcome.ts";
import { claudeEntry, engineInstall } from "../src/platform/engine-install.ts";
import {
	readUsage,
	type UsageFailure,
	type UsageReading,
	type UsageWindow,
	type UsageWindows,
	usageFile,
	writeUsage,
} from "../src/project/provider-usage.ts";
import { seatDir } from "../src/project/seat.ts";
import { bestEffort } from "../src/side.ts";
import { hasCode } from "../src/system-error.ts";
import { counted, printable, problemSink, reason, type SeatOutcome, toolOutcome } from "./tool-outcome.ts";

const SCRIPT = "/opt/limen/seat/usage-poll.ts";
const USAGE = `usage: node ${SCRIPT} run`;
/** The usage endpoint, as the seat's Polish status line called it with its own requests before this poll (A-047). */
export const USAGE_URL = "https://api.anthropic.com/api/oauth/usage";
/** The beta header that the endpoint needs for an OAuth login. */
const BETA = "oauth-2025-04-20";
/** How long the request may take, its answer read whole included. */
const REQUEST_MS = 10_000;
/** The step of a transient failure: the timer runs the poll again, or a person runs it now. */
const AGAIN = `nothing: the timer runs the poll again within 2 minutes; to read now, node ${SCRIPT} run`;
/**
 * The codes of a failure of the account's login, exit 4 with the step that renews it, in one place, since the alerts
 * ring each of them from `usage.json` (seat/alerts.ts, R-192). `TOKEN_EXPIRED` is also the reading of an idle seat:
 * only Claude Code renews an expired token, before its next request.
 */
export const LOGIN_CODES = [
	"NO_CREDENTIALS",
	"CREDENTIALS_UNREADABLE",
	"NO_TOKEN",
	"TOKEN_EXPIRED",
	"TOKEN_REFUSED",
] as const;
export type LoginCode = (typeof LOGIN_CODES)[number];

/** The request the poll sends: the endpoint, its headers and the signal of its time limit. */
export type UsageRequest = { readonly headers: Readonly<Record<string, string>>; readonly signal: AbortSignal };
/** A fetch as the poll calls it; the global `fetch` is one, and a test gives its own. */
export type UsageFetch = (url: string, init: UsageRequest) => Promise<Response>;

export type UsagePollInput = {
	/** The command-line arguments: the subcommand and its flags. */
	readonly args: readonly string[];
	/** Claude Code's login file of the account the poll runs as: `~/.claude/.credentials.json`. */
	readonly credentials: string;
	/** Claude Code's package folder of root's install of the engine, whose executable renews the login. */
	readonly claudeCode: string;
	readonly fetch: UsageFetch;
	/** The epoch time of the run, in milliseconds. */
	readonly now: () => number;
	/** The seat folder that holds `usage.json`: the agents' `~/.limen`. */
	readonly seatFolder: string;
};

/**
 * Why a request gave no reading: its code and its words, which `usage.json` keeps with the expiry of an expired token,
 * and its exit class (T-02: 4 for the account's login, whose next step renews it, 3 for the network, the endpoint's
 * answer and its limit, which the timer's next run may get past).
 */
type PollFailure = {
	readonly code: string;
	readonly detail: string;
	readonly exitCode: 3 | 4;
	readonly expiredAt?: string;
};
/** What one request gave: the windows, or why none. */
type Polled = { readonly windows: UsageWindows } | Failed;
/** A failure of the poll as `pollOnce` gives it, which `pollRun` records in `usage.json` and ends the run with. */
type Failed = { readonly failure: PollFailure };
/** The token once the poll has read it, so that no text of the run can hold it. */
type Secret = { token?: string };

/**
 * The poll's exit code and its text, the token hidden in both; only the entry point sets the code. The run's line goes
 * to stdout, on a failure too, before its message and final line on stderr.
 */
export async function runUsagePoll(input: UsagePollInput): Promise<SeatOutcome> {
	const secret: Secret = {};
	const hidden = (text: string) => (secret.token ? text.split(secret.token).join("<token>") : text);
	const said: string[] = [];
	const stdout = () => hidden(said.map((line) => `${printable(line, "escape")}\n`).join(""));
	return toolOutcome(
		async () => {
			const [command, ...rest] = input.args;
			if (command !== "run" || rest.length > 0) {
				const given = command === undefined ? "no subcommand" : `unknown words: ${input.args.join(" ")}`;
				// The usage line is the step, so no other step follows it.
				throw usageError("BAD_ARGUMENT", `${given}\n${USAGE}`);
			}
			await pollRun(input, secret, hidden, said);
			return { code: 0, stdout: stdout(), stderr: "" };
		},
		(failure) => ({ code: failure.code, stdout: stdout(), stderr: hidden(failure.stderr) }),
	);
}

/**
 * One run: the reading before, one request, and the file written. On success `attemptedAt` and `readAt` are the run's
 * time and the windows the answer's; on a failure `attemptedAt` is the run's time, the failure is recorded, and the
 * time and windows of the reading before stay, none when there was none or it did not read. `said` gets the run's line;
 * a failed request ends the run with its code and class, 4 for the account's login and 3 for the rest, and its step.
 */
async function pollRun(
	input: UsagePollInput,
	secret: Secret,
	hidden: (text: string) => string,
	said: string[],
): Promise<void> {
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
					failure: keptFailure(polled.failure, hidden),
					readAt: before?.readAt ?? null,
					windows: before?.windows ?? { fiveHour: null, sevenDay: null },
				};
	try {
		await writeUsage(path, reading);
	} catch (error) {
		const failure = "failure" in polled ? `; the request itself: ${polled.failure.detail}` : "";
		throw environmentError(
			"USAGE_UNWRITTEN",
			`cannot write ${path}: ${reason(error)}${failure}; make ${input.seatFolder} writable for this account, then run node ${SCRIPT} run`,
		);
	}
	if ("windows" in polled) {
		said.push(readLine(attemptedAt, polled.windows));
		return;
	}
	const { code, detail, exitCode } = polled.failure;
	said.push(`usage not read (${code}): ${detail}; ${keptLine(before, now)}`);
	const step = exitCode === 4 ? await renewal(input.claudeCode) : AGAIN;
	throw new LimenError({
		class: exitCode === 4 ? "environment" : "transient",
		code,
		message: `${detail}; ${step}`,
		next: null,
	});
}

/** What `usage.json` keeps of `failure`: its code, its words with no token, and an expired token's expiry. */
function keptFailure(failure: PollFailure, hidden: (text: string) => string): UsageFailure {
	const { code, detail, expiredAt } = failure;
	return { code, detail: hidden(detail), ...(expiredAt === undefined ? {} : { expiredAt }) };
}

/**
 * The next step of a failure of the account's login (A-108, R-192): renew it with Claude Code's executable of root's
 * install, the file that `bin.claude` of the package.json in its package folder `folder` names
 * (src/platform/engine-install.ts), as this account in a login shell, whose profile sets the proxy names that the
 * login's requests need (docs/seat/README.md, Egress). The read of the package.json is a side channel of the login's
 * failure, which the run throws whatever it gives (T-01): one that does not read is named in the step.
 */
async function renewal(folder: string): Promise<string> {
	const renew = (executable: string) =>
		`log in to Claude Code on this account: as this account, in a login shell (bash -l, so its profile sets the proxy names), run ${executable} auth login and open the link it prints`;
	const file = join(folder, "package.json");
	const unknown: string[] = [];
	const text = await bestEffort(problemSink(unknown), "its path is unknown", () => readFile(file, "utf8"));
	if (text === undefined) {
		return `${renew("Claude Code's executable")}; ${unknown.join("; ")}`;
	}
	const entry = parseJson(file, text, claudeEntry);
	return entry instanceof LimenError
		? `${renew("Claude Code's executable")}; its path is unknown: ${entry.message}`
		: renew(join(folder, entry));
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
	const answer = await usageAnswer(input, login.token);
	if ("failure" in answer) {
		return answer;
	}
	const { response, text } = answer;
	if (response.status === 401 || response.status === 403) {
		const detail = `the usage endpoint answered ${response.status}: it refused this account's Claude Code login`;
		return loginFailure("TOKEN_REFUSED", detail);
	}
	if (!response.ok) {
		return transient("ENDPOINT_STATUS", `the usage endpoint answered ${response.status}`);
	}
	const windows = parseJson("the usage endpoint's answer", text, answerOf);
	return windows instanceof LimenError ? transient("ANSWER_INVALID", windows.message) : { windows };
}

/**
 * The answer of one request to the usage endpoint with the account's `token`, its response and its text, or
 * ENDPOINT_UNREACHABLE when it got none (T-01): fetch reports a request with no answer only by rejecting, and the poll
 * records that failure in `usage.json`, which the alerts ring from, before the run ends with it (exit 3). Its one
 * handler holds this request alone, listed with this reason among the handler scan's exceptions
 * (test/structure.test.ts, R-240 Decision 1, R-249).
 */
async function usageAnswer(
	input: UsagePollInput,
	token: string,
): Promise<{ readonly response: Response; readonly text: string } | Failed> {
	try {
		const response = await input.fetch(USAGE_URL, {
			headers: { Authorization: `Bearer ${token}`, "anthropic-beta": BETA },
			signal: AbortSignal.timeout(REQUEST_MS),
		});
		return { response, text: await response.text() };
	} catch (error) {
		return transient("ENDPOINT_UNREACHABLE", unreachable(error));
	}
}

/** What a request that got no answer says: no answer within the time limit, or the network's error. */
function unreachable(error: unknown): string {
	if (error instanceof Error && error.name === "TimeoutError") {
		return `no answer from ${USAGE_URL} within ${REQUEST_MS / 1000} s`;
	}
	const cause = error instanceof Error && error.cause instanceof Error ? error.cause.message : reason(error);
	return `the request to ${USAGE_URL} failed: ${cause}`;
}

function transient(code: string, detail: string): Failed {
	return { failure: { code, detail, exitCode: 3 } };
}

/** A failure of the account's login: one of `LOGIN_CODES`, exit 4, with an expired token's expiry, an ISO time. */
function loginFailure(code: LoginCode, detail: string, expiredAt?: string): Failed {
	return { failure: { code, detail, exitCode: 4, ...(expiredAt === undefined ? {} : { expiredAt }) } };
}

/** The login file's fields that the poll reads: the access token and when it expires, in epoch milliseconds. */
type Login = { readonly token: string | undefined; readonly expiresAt: number | undefined };

/**
 * The access token of the login file at `path`, checked against the epoch time `now`: a failure, exit 4, when the file
 * is missing or does not read, holds no token, or holds one past its `expiresAt`. A file that does not read is named
 * by its field and the expectation alone, never by its text, which holds the token.
 */
async function loginToken(path: string, now: number): Promise<{ readonly token: string } | Failed> {
	const text = await loginText(path);
	if (typeof text !== "string") {
		return text;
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
			expired,
		);
	}
	return { token: login.token };
}

/**
 * The text of the login file at `path`, or the login's failure when it does not read (T-01): readFile reports a file it
 * cannot read only by rejecting, and the poll records NO_CREDENTIALS for `ENOENT` and CREDENTIALS_UNREADABLE for any
 * other failure in `usage.json`, which the alerts ring `seat login <code>` from (R-192), before the run ends with it
 * (exit 4). Its one handler holds this read alone, listed with this reason among the handler scan's exceptions
 * (test/structure.test.ts, R-240 Decision 1, R-249).
 */
async function loginText(path: string): Promise<string | Failed> {
	try {
		return await readFile(path, "utf8");
	} catch (error) {
		return hasCode(error, "ENOENT")
			? loginFailure("NO_CREDENTIALS", `${path} does not exist: this account has no Claude Code login`)
			: loginFailure("CREDENTIALS_UNREADABLE", `cannot read ${path}: ${reason(error)}`);
	}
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
		claudeCode: engineInstall().claudeCode,
		fetch,
		now: () => Date.now(),
		seatFolder: seatDir(),
	});
	process.stdout.write(outcome.stdout);
	process.stderr.write(outcome.stderr);
	process.exitCode = outcome.code;
}
