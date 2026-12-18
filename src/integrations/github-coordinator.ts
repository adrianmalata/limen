// The coordinator the GitHub module acts through on this seat: an account that cannot sudo, the project's binding of
// its origin, and the project's live registered coordinator in the Herdr pane the GitHub module prompts (R-131). These
// checks write nothing and take no lock, so `limen github ensure`, a read command the poller runs before its handoff,
// reaches no state transition through them (T-04, test/structure.test.ts); the change commands of
// src/integrations/github-claims.ts make the same checks.
import { spawnSync } from "node:child_process";
import { refused, usageError } from "../outcome.ts";
import { repoRoot } from "../project/git.ts";
import { COORDINATOR_START, liveRegistration, type Registration } from "../runtime/coordinator-registration.ts";
import { type GithubBinding, originRepository, readBinding } from "./github-review.ts";

// A worker shares its Unix identity with its coordinator. Neither may be able to sudo into the App user.
export function assertUnprivileged(): void {
	if (process.getuid?.() === 0) {
		throw refused("GITHUB_PRIVILEGED", "the GitHub module refuses a root coordinator");
	}
	const groups = spawnSync("id", ["-nG"], { encoding: "utf8" });
	if (groups.status !== 0 || /\b(?:sudo|wheel|admin)\b/.test(groups.stdout)) {
		throw refused(
			"GITHUB_PRIVILEGED",
			"the GitHub module requires a worker account outside sudo, wheel and admin groups",
		);
	}
	const sudo = spawnSync("sudo", ["-n", "-l"], { encoding: "utf8", timeout: 2000 });
	if (!sudo.error && sudo.status === 0) {
		throw refused("GITHUB_PRIVILEGED", "the GitHub module refuses an account with noninteractive sudo access");
	}
}

/**
 * The project's binding, which names its origin's repository; GITHUB_DISCONNECTED while it is disconnected or names
 * another. The one site of that condition, which every command that acts through the binding reads.
 */
export async function currentBinding(root: string): Promise<GithubBinding> {
	const binding = await readBinding(root);
	if (!binding || originRepository(root).toLowerCase() !== binding.repo.toLowerCase()) {
		throw refused("GITHUB_DISCONNECTED", "GitHub registration is disconnected or no longer matches origin");
	}
	return binding;
}

/**
 * The GitHub module's coordinator: the project's binding, its live registration and the Herdr pane the GitHub module
 * prompts.
 */
type GithubCoordinator = {
	readonly binding: GithubBinding;
	readonly registration: Registration;
	readonly pane: string;
};

/**
 * The binding, and the project's live registered coordinator with the Herdr pane its registration names, where the
 * GitHub module prompts (R-131 Decision 1): the pane is a location there, never a permission (T-03). A project whose
 * coordinator is gone or runs in no Herdr pane refuses with GITHUB_NO_COORDINATOR, naming the start tool.
 */
export async function githubCoordinator(root: string): Promise<GithubCoordinator> {
	const binding = await currentBinding(root);
	const registration = await liveRegistration(root);
	const start = `${COORDINATOR_START} ${root}`;
	if (registration === undefined) {
		throw refused(
			"GITHUB_NO_COORDINATOR",
			`the project ${root} has no live registered coordinator to prompt; start one in a Herdr pane with ${start}`,
		);
	}
	if (registration.pane === undefined) {
		throw refused(
			"GITHUB_NO_COORDINATOR",
			`the registered coordinator of ${root}, pid ${registration.pid}, runs in no Herdr pane,` +
				` where the GitHub module prompts; start it in one with ${start}`,
		);
	}
	return { binding, registration, pane: registration.pane };
}

/** `github ensure [<registered-root>]`: the registered coordinator is live in a Herdr pane; returns the line. */
export async function ensureRegisteredCoordinator(registered: string | undefined, cwd: string): Promise<string> {
	const root = repoRoot(registered ?? cwd);
	if (registered !== undefined && root !== registered) {
		throw usageError("BAD_ROOT", "GitHub ensure requires the exact registered repository root");
	}
	assertUnprivileged();
	const { binding, registration, pane } = await githubCoordinator(root);
	return `live coordinator pid ${registration.pid} in Herdr ${pane} for ${binding.repo}`;
}
