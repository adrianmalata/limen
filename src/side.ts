// T-01's best-effort functions. An error on the main path propagates; a side channel (a log line, a scope sample, the
// deadline steer, a reading taken for the record) may keep the work going only through `bestEffort`, or through
// `bestEffortSync` in synchronous code, which hand its failure to a sink and write nothing themselves. The sink decides
// where the failure goes: a job's end keeps its failures in a list (`listSink`) that the terminal transition writes into
// the record's `sideFailures` with the terminal state, so no failure is lost and `limen show` names each one. A hook's
// synchronous step keeps its failures in memory, and the hook's next asynchronous step writes them (R-234 Decision 3),
// since making a hook's synchronous chain asynchronous would change when its wakes and steers go. The handler scan of
// test/structure.test.ts counts every handler that can end without a throw, outside these two functions and outside an
// absence check (D-269 (2)), so their bodies hold no named function, whose handler the scan would count (R-235).
import type { SideFailure } from "./job/record.ts";

/** A side channel's failure as `bestEffort` hands it on: the channel's name and what its work threw. */
export type SideError = { readonly channel: string; readonly error: unknown };

/**
 * Where `bestEffort` puts a side channel's failure (T-01); it decides whether the failure is kept, logged, or both. A
 * sink that writes returns the write's promise, which `bestEffort` awaits, so a failed write is the caller's failure
 * and has no handler of its own (R-234 Decision 1).
 */
export type SideFailureSink = { readonly add: (failure: SideError) => void | Promise<void> };

/** Where `bestEffortSync` puts a failure: a sink that keeps it at once, for an asynchronous step to write later. */
export type SyncSideFailureSink = { readonly add: (failure: SideError) => void };

/**
 * Runs the side channel `work` of `channel` and gives its value; when it throws or rejects, adds that failure to `sink`,
 * awaiting the sink's write, and gives undefined, so the caller goes on. It writes nothing itself (T-01: no helper that
 * writes the record).
 */
export async function bestEffort<T>(
	sink: SideFailureSink,
	channel: string,
	work: () => T | Promise<T>,
): Promise<T | undefined> {
	try {
		return await work();
	} catch (error) {
		await sink.add({ channel, error });
		return undefined;
	}
}

/**
 * `bestEffort` for synchronous code whose caller takes the value at once (R-234 Decision 3): runs `work`, which returns no
 * promise, and gives its value; when it throws, adds that failure to `sink` and gives undefined. The sink keeps the
 * failure, and the caller's next asynchronous step writes it where `limen status` or the record names it.
 */
export function bestEffortSync<T>(sink: SyncSideFailureSink, channel: string, work: () => T): T | undefined {
	try {
		return work();
	} catch (error) {
		sink.add({ channel, error });
		return undefined;
	}
}

/** The record's entry of the side failure `failure`: its channel, the message of what was thrown, and the time now. */
export function sideFailure({ channel, error }: SideError): SideFailure {
	return { channel, message: error instanceof Error ? error.message : String(error), at: new Date().toISOString() };
}

/**
 * A sink that adds each failure to `list` as the record holds it (`sideFailure`), in the order they come, for a writer
 * that writes the list later, as the terminal transition of a job's end does (src/job/finalize.ts).
 */
export function listSink(list: SideFailure[]): SyncSideFailureSink {
	return {
		add: (failure) => {
			list.push(sideFailure(failure));
		},
	};
}
