// T-01's one best-effort function. An error on the main path propagates; a side channel (a log line, a scope sample, the
// deadline steer, a reading taken for the record) may keep the work going only through `bestEffort`, which hands its
// failure to a sink and writes nothing itself. The sink decides where the failure goes: a job's end keeps its failures
// in a list (`listSink`) that the terminal transition writes into the record's `sideFailures` with the terminal state,
// so no failure is lost and `limen show` names each one. The handler scan of test/structure.test.ts counts every
// handler that can end without a throw, outside `bestEffort` here and outside an absence check (D-269 (2)), so the body
// of `bestEffort` holds no named function, whose handler the scan would count (R-235).
import type { SideFailure } from "./job/record.ts";

/** A side channel's failure as `bestEffort` hands it on: the channel's name and what its work threw. */
export type SideError = { readonly channel: string; readonly error: unknown };

/** Where `bestEffort` puts a side channel's failure (T-01); it decides whether the failure is kept, logged, or both. */
export type SideFailureSink = { readonly add: (failure: SideError) => void };

/**
 * Runs the side channel `work` of `channel` and gives its value; when it throws or rejects, adds that failure to `sink`
 * and gives undefined, so the caller goes on. It writes nothing itself (T-01: no helper that writes the record).
 */
export async function bestEffort<T>(
	sink: SideFailureSink,
	channel: string,
	work: () => T | Promise<T>,
): Promise<T | undefined> {
	try {
		return await work();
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
export function listSink(list: SideFailure[]): SideFailureSink {
	return {
		add: (failure) => {
			list.push(sideFailure(failure));
		},
	};
}
