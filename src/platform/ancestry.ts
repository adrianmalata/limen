// The ancestry of this process (gate 2 §2): its parent, that parent's parent and so on, as the process tree shows it
// now, which a registered process's descendant is recognized by. The group's coordinator is recognized as a live
// ancestor of a command that has no Pi session of its own (src/job/group-registry.ts), and the registered coordinator
// as the ancestor of every command its session runs (src/runtime/coordinator-registration.ts). The walk is bounded, so
// a tree the system describes oddly cannot hold a command, and it never reaches pid 1, whose descendant every process
// is.
import { platform } from "./platform.ts";

/** The most links the walk follows up from this process's parent. */
const MOST_LINKS = 32;

/**
 * The pids of this process's ancestors, nearest first: its parent, then each one's parent, at most 32 of them and
 * none at or below pid 1. The walk ends at an ancestor the system no longer describes, after naming it.
 */
export async function* ancestorPids(): AsyncGenerator<number> {
	let pid = process.ppid;
	for (let link = 0; link < MOST_LINKS && pid > 1; link++) {
		yield pid;
		const parent = await platform.processInfo(pid);
		if (parent.kind !== "present") {
			return;
		}
		pid = parent.process.ppid;
	}
}
