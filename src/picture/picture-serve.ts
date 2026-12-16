// `limen picture serve`, the one streaming command (D-061 (3)): it serves this project's job activity until it is
// stopped, so a failed read while it serves, or a group's tree that did not read, is printed when it happens, the side
// channel's sink of T-01, and the page keeps what it served before.
import { createServer, type IncomingMessage, type Server, type ServerResponse } from "node:http";
import { join } from "node:path";
import { environmentError, usageError } from "../outcome.ts";
import { bestEffort, type SideFailureSink } from "../side.ts";
import { hasCode } from "../system-error.ts";
import { activityReader } from "./activity.ts";
import { primaryCheckoutOf } from "./primary-checkout.ts";

const HOST = "127.0.0.1";
const SERVE_PORT = 4747;
const ACTIVITY = "/activity.json";
const EVENTS = "/events";
const READ_MS = 1_000;
const PING_MS = 15_000;

export type ServeOptions = {
	readonly jobsRoot: string;
	readonly port: number;
};

/**
 * Serves the job activity of the project at `cwd` on 127.0.0.1 at `port` (4747 when not given); returns the line that
 * says where. A job worktree serves the same jobs as the primary checkout. A port of another form is a usage error,
 * BAD_PORT (T-02, exit 2).
 */
export async function serveActivity(cwd: string, port = String(SERVE_PORT)): Promise<string> {
	if (!/^\d{1,5}$/.test(port) || Number(port) > 65_535) {
		throw usageError("BAD_PORT", `invalid picture serve port ${JSON.stringify(port)}; give a number from 0 to 65535`);
	}
	const served = await servePicture({ jobsRoot: primaryJobs(cwd), port: Number(port) });
	return `picture: serving ${served.url}activity.json and /events; Ctrl-C stops`;
}

/** The `.limen/jobs` of the primary checkout of the repository at `cwd`, so a job worktree serves the same jobs. */
function primaryJobs(cwd: string): string {
	return join(primaryCheckoutOf(cwd), ".limen", "jobs");
}

/**
 * The sink of the serve's side channels (T-01): each failure is a line on stderr, `picture serve: <channel> failed:
 * <message>`, for the person who runs the serve.
 */
const PRINTED: SideFailureSink = {
	add: ({ channel, error }) => {
		console.error(`picture serve: ${channel} failed: ${error instanceof Error ? error.message : String(error)}`);
	},
};

/**
 * Serves the job activity of `jobsRoot` on 127.0.0.1: `/activity.json` answers the current snapshot, and `/events`
 * pushes it over Server-Sent Events. Activity is read once a second and sent only when it changed; the server reads
 * only the job folders and the group records beside them, never a map, and every other path answers 404. The first
 * read is the command's own; each later read is a side channel of the serve, whose failure `PRINTED` names while the
 * page keeps the snapshot it had.
 */
export async function servePicture(options: ServeOptions): Promise<{ url: string; close(): Promise<void> }> {
	const read = activityReader(options.jobsRoot, PRINTED);
	const first = await read();
	let snapshot = JSON.stringify(first);
	// Everything but the clock: a snapshot goes out only when a job or a group tree changed.
	let jobs = JSON.stringify([first.jobs, first.groups]);
	let reading = false;
	const clients = new Set<ServerResponse>();
	const refresh = async () => {
		if (reading) {
			return;
		}
		reading = true;
		const next = await bestEffort(PRINTED, "reading jobs", read).finally(() => {
			reading = false;
		});
		if (next === undefined) {
			return;
		}
		snapshot = JSON.stringify(next);
		const changed = JSON.stringify([next.jobs, next.groups]);
		if (changed !== jobs) {
			jobs = changed;
			for (const client of clients) {
				client.write(`event: activity\ndata: ${snapshot}\n\n`);
			}
		}
	};
	const server = createServer();
	const port = await listen(server, options.port);
	server.on("request", (request: IncomingMessage, response: ServerResponse) => {
		respond(request, response, port, () => snapshot, clients);
	});
	const reader = setInterval(() => {
		void refresh();
	}, READ_MS);
	// A named event, not an SSE comment, so a client of the feed sees it and can tell a stalled feed from a quiet one.
	const pinger = setInterval(() => {
		for (const client of clients) {
			client.write(`event: ping\ndata: {"at":"${new Date().toISOString()}"}\n\n`);
		}
	}, PING_MS);
	return {
		url: `http://${HOST}:${port}/`,
		close: async () => {
			clearInterval(reader);
			clearInterval(pinger);
			for (const client of clients) {
				client.end();
			}
			await new Promise<void>((resolve) => server.close(() => resolve()));
		},
	};
}

/**
 * The answer to one request, which writes the response and throws nothing: a request whose path does not parse is
 * one for no path the server serves, 404, where it was a 500 with the parse's words.
 */
function respond(
	request: IncomingMessage,
	response: ServerResponse,
	port: number,
	snapshot: () => string,
	clients: Set<ServerResponse>,
): void {
	// Another site that rebinds its name to 127.0.0.1 sends its own Host; only this address may read job activity.
	if (request.headers.host !== `${HOST}:${port}` && request.headers.host !== `localhost:${port}`) {
		response.writeHead(403, { "content-type": "text/plain; charset=utf-8" }).end("wrong host\n");
		return;
	}
	const url = URL.parse(request.url ?? "/", `http://${HOST}`);
	const path = url?.pathname ?? "";
	if (request.method !== "GET" || ![ACTIVITY, EVENTS].includes(path)) {
		response.writeHead(404, { "content-type": "text/plain; charset=utf-8" }).end("not found\n");
		return;
	}
	if (path === ACTIVITY) {
		response
			.writeHead(200, { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" })
			.end(`${snapshot()}\n`);
		return;
	}
	response.writeHead(200, {
		"content-type": "text/event-stream; charset=utf-8",
		"cache-control": "no-store",
		connection: "keep-alive",
	});
	response.write(`retry: 2000\n\nevent: activity\ndata: ${snapshot()}\n\n`);
	clients.add(response);
	request.on("close", () => clients.delete(response));
}

/**
 * Listens on `port` of 127.0.0.1 and gives the port it took. A port another server holds is the environment's,
 * PORT_IN_USE (T-02, exit 4); any other failure of the listen goes on as it is.
 */
async function listen(server: Server, port: number): Promise<number> {
	await new Promise<void>((resolve, reject) => {
		server.once("error", (error: Error) =>
			reject(
				hasCode(error, "EADDRINUSE")
					? environmentError("PORT_IN_USE", `port ${port} on ${HOST} is in use; pass another --port`)
					: error,
			),
		);
		server.listen(port, HOST, () => resolve());
	});
	const address = server.address();
	return typeof address === "object" && address ? address.port : port;
}
