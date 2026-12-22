// The start of a project's coordinator by `limen start` (D-300 (2)): root's Node runs this package's start tool
// (seat/coordinator.ts), as the long form does. `limen` runs on the first `node` of the caller's PATH, on which the tool
// refuses to run a coordinator (D-201), so the tool runs as a program of its own, and every check of the start stays there.
import { accessSync, constants } from "node:fs";
import { join } from "node:path";
import { runOperation } from "../operation.ts";
import { environmentError } from "../outcome.ts";
import { limenCommand } from "../parser.ts";
import { rootNode } from "../platform/engine-install.ts";
import { packageRoot } from "../project/limen-package.ts";

/** The program that takes this process over, and its argv, the program's own name first. */
type StartPlan = { readonly node: string; readonly argv: readonly string[] };

/**
 * Runs the start tool with root's Node on the project folder `folder`, as given, in place of this process. The tool gets
 * its pid, terminal, working folder and environment, so the registered process is the tool's, a signal reaches it as in
 * the long form, and no process of `limen` stands above it that could end alone and leave Pi running. This call returns
 * only by a failure: the command ends with the tool's exit code and what the tool prints, its final line the last (T-02).
 */
export function startCoordinator(folder: string): Promise<never> {
	return runOperation<StartPlan, never>({
		validate: async () => {
			const node = rootNode();
			requireRootNode(node, folder);
			return { node, argv: [node, join(packageRoot(), "seat", "coordinator.ts"), "start", folder] };
		},
		apply: async ({ node, argv }) => {
			process.execve?.(node, argv);
			// Node.js 24 has the call on Linux, and it returns only by throwing, so this names a Node that lacks it.
			throw environmentError(
				"NODE_VERSION",
				`the Node that runs limen, ${process.execPath}, has no process.execve, which Node.js 24 has; run limen with Node.js 24 or newer`,
			);
		},
	});
}

/** Refuses with ENGINE_MISSING (exit code 4), before anything runs, while this account has no program at `node` to run. */
function requireRootNode(node: string, folder: string): void {
	try {
		accessSync(node, constants.X_OK);
	} catch (error) {
		const reason = error instanceof Error ? error.message : String(error);
		throw environmentError(
			"ENGINE_MISSING",
			`root's Node ${node} is missing or this account cannot run it: ${reason}; the coordinator runs only on root's Node; as root, install it as docs/seat/agent-setup.md phase 4 says, then run ${limenCommand("start", { positionals: [folder] })}`,
		);
	}
}
