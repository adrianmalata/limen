import * as fs from "node:fs";
import { homedir } from "node:os";
import { join, resolve } from "node:path";
import { atomicWrite } from "../atomic-write.ts";
import { testKnob } from "../config.ts";
import { withLock } from "../lock.ts";
import { environmentError } from "../outcome.ts";
import { platform } from "../platform/platform.ts";

const home = () => testKnob("LIMEN_HOME") || homedir();
/** The seat's own folder: one per machine, shared by every project. */
export const seatDir = () => join(home(), ".limen");
export const projectsFile = () => join(seatDir(), "projects");
export const registeredProjects = () => [
	...new Set(
		(fs.existsSync(projectsFile()) ? fs.readFileSync(projectsFile(), "utf8") : "").split(/\r?\n/).filter(Boolean),
	),
];
/**
 * Reads, changes and writes the registry while this process holds its lock (A-087, A-022): one writer at a time, and
 * the new list replaces the old one whole, with the old one's ACL (`keepAcl`). Returns the list as it is after the
 * change.
 */
export async function updateRegisteredProjects(
	update: (projects: readonly string[]) => readonly string[],
): Promise<readonly string[]> {
	return withLock({ file: projectsFile() }, async () => {
		const before = registeredProjects(),
			after = [...new Set(update(before))];
		if (before.length === after.length && before.every((project, index) => project === after[index])) {
			return before;
		}
		const registry = projectsFile();
		const text = after.length ? `${after.join("\n")}\n` : "";
		await atomicWrite(registry, text, fs.existsSync(registry) ? { beforeCommit: keepAcl(registry) } : {});
		return after;
	});
}

/**
 * The step that gives the registry's new version, its temp, the access ACL of the `registry` it replaces (D-107): the
 * alerts', the GitHub poller's and the owner channel's installs each grant their account a read of it by ACL, which a
 * rename alone would drop until root installs again. A seat without getfacl has no ACL to keep, since each install
 * sets one with setfacl of the same package. A copy that fails ends the write before the rename, so the registry stays
 * as it was, and the command fails with what the program said.
 */
function keepAcl(registry: string): (temporary: string) => void {
	return (temporary) => {
		const copy = platform.copyAccessAcl(registry, temporary);
		if (copy.kind === "failed") {
			throw environmentError(
				"REGISTRY_ACL",
				`${registry} is unchanged: its ACL, which grants root's installs their read of it, did not go onto its new version: ${copy.detail}`,
			);
		}
	};
}
export async function registerProject(root: string): Promise<void> {
	const project = resolve(root);
	await updateRegisteredProjects((projects) => (projects.includes(project) ? projects : [...projects, project]));
}
