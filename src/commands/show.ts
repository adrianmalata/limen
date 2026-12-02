import { jobDetail, jobResult } from "../job/detail.ts";
import { jobArgument } from "../job/reference.ts";
import type { Success } from "../outcome.ts";
import type { Parsed } from "../parser.ts";

/**
 * `limen show`: one job's record, for people in a terminal and compact through a pipe; with `--result`, the result the
 * job wrote, which reaches the coordinator so as the output of its own command (A-008).
 */
export async function showCommand(values: Parsed, cwd: string): Promise<Success> {
	const job = jobArgument(values);
	return { next: null, text: values.has("result") ? await jobResult(cwd, job) : await jobDetail(cwd, job) };
}
