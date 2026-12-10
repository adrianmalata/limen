import { randomBytes } from "node:crypto";
import {
	closeSync,
	constants,
	fchmodSync,
	fchownSync,
	fstatSync,
	fsyncSync,
	linkSync,
	openSync,
	renameSync,
	rmSync,
	type Stats,
	unlinkSync,
	writeFileSync,
} from "node:fs";
import { link, mkdir, open, rename, rm, unlink } from "node:fs/promises";
import { dirname, resolve } from "node:path";

// A-022, T-25 (1): the one module that writes, links or renames a file. A file written in place is left truncated when
// the disk fills or the writer dies, so every write goes to a temp beside its target, is synced, and replaces the target
// in one rename; the folder is synced after it, so the new name survives a crash. A second name for a file is made the
// same way, a link at a temp renamed onto the target. A new folder that a move goes into is made here too, with its name
// synced, since a move is durable only through the folders it ends in. A line of a log is the one write in place:
// appended at the end, a crash can cut that line but no earlier one; a process's output file is such a log, which the
// process appends to and Limen opens once (R-159). The scan in test/structure.test.ts bans the write primitives outside
// this file.

/** An append's flags: no link followed (ELOOP), no wait on a pipe, the file made when there is none. */
const APPEND_FLAGS =
	constants.O_WRONLY | constants.O_APPEND | constants.O_CREAT | constants.O_NOFOLLOW | constants.O_NONBLOCK;
/**
 * The flags of a process's output file: read and appended to, made new, never one that is there or a link (EEXIST),
 * so no file another process left or planted at the path takes the output.
 */
const OUTPUT_FLAGS =
	constants.O_RDWR | constants.O_APPEND | constants.O_CREAT | constants.O_EXCL | constants.O_NOFOLLOW;

export type WriteOptions = {
	/** The permission bits of a new file, before the umask; 0o666 by default, as `writeFile` has. */
	readonly mode?: number;
	/** Create the target only when no file has its name: fail with EEXIST, as the `wx` flag does, and change nothing. */
	readonly exclusive?: boolean;
	/**
	 * The owner and group of the new file, set with its mode on the temp's descriptor before the rename, so the file
	 * appears with them whatever the umask, and no change by path follows, which a link another account planted in the
	 * folder would carry onto another file (seat/github-setup.ts writes root's pins in a folder the poller owns).
	 */
	readonly owner?: { readonly uid: number; readonly gid: number };
};

/** The options of `atomicWrite`: those of every write, and a step on the temp before the commit point. */
export type AsyncWriteOptions = WriteOptions & {
	/**
	 * Runs on the temp once its data, owner and mode are written, before it is synced and takes the target's name, so the
	 * target never appears without what it gives the temp: the seat registry's writer gives it the old file's ACL there
	 * (R-153). A throw removes the temp, leaves the target as it was and is rethrown.
	 */
	readonly beforeCommit?: (temporary: string) => void;
};

/**
 * The temps of this module, `<target>.<pid>.<hex>.tmp`, and those the writers it replaced left with the same shape:
 * the old `atomicWrite` (the time in hex) and the seat registry writer (the time in decimal, whose digits are hex
 * digits too). The old temps of `saveJson`, Picture and the GitHub poller have other names, so this does not match
 * them and nothing sweeps them. A folder reader skips the names it matches.
 */
export const TEMPORARY_NAME = /\.(\d+)\.[0-9a-f]+\.tmp$/;

/** The pid of the process that writes the temp `name`; `undefined` when `TEMPORARY_NAME` does not match `name`. */
export function temporaryWriter(name: string): number | undefined {
	const writer = TEMPORARY_NAME.exec(name)?.[1];
	return writer === undefined ? undefined : Number(writer);
}

/** A new temp beside `target`. The random part keeps two writes of one process in one millisecond apart. */
export function temporaryPath(target: string): string {
	return `${target}.${process.pid}.${randomBytes(8).toString("hex")}.tmp`;
}

/**
 * Writes `data` to `path`: a temp beside it opened `wx` with `mode`, written, given `owner` and its mode when an owner
 * is asked for, passed to `beforeCommit` when one is given, synced and closed, then renamed onto
 * `path` (with `exclusive`, linked onto it, which fails with EEXIST like `wx`, and the temp removed), then the folder
 * synced. The rename or the link is the commit point: a failure before it removes the temp and leaves `path` as it was;
 * every failure is rethrown with its code.
 */
export async function atomicWrite(
	path: string,
	data: string | Uint8Array,
	options: AsyncWriteOptions = {},
): Promise<void> {
	const temporary = temporaryPath(path);
	const handle = await open(temporary, "wx", options.mode ?? 0o666);
	try {
		try {
			await handle.writeFile(data);
			if (options.owner !== undefined) {
				await handle.chown(options.owner.uid, options.owner.gid);
				await handle.chmod(options.mode ?? 0o666);
			}
			options.beforeCommit?.(temporary);
			await handle.sync();
		} finally {
			await handle.close();
		}
		if (options.exclusive) {
			await link(temporary, path);
			await unlink(temporary);
		} else {
			await rename(temporary, path);
		}
	} catch (error) {
		await rm(temporary, { force: true });
		throw error;
	}
	await syncFolder(dirname(path));
}

/** `atomicWrite` for a caller that cannot wait: a hook, or code that runs under a lock held by a sync function. */
export function atomicWriteSync(path: string, data: string | Uint8Array, options: WriteOptions = {}): void {
	const temporary = temporaryPath(path);
	const descriptor = openSync(temporary, "wx", options.mode ?? 0o666);
	try {
		try {
			writeFileSync(descriptor, data);
			if (options.owner !== undefined) {
				fchownSync(descriptor, options.owner.uid, options.owner.gid);
				fchmodSync(descriptor, options.mode ?? 0o666);
			}
			fsyncSync(descriptor);
		} finally {
			closeSync(descriptor);
		}
		if (options.exclusive) {
			linkSync(temporary, path);
			unlinkSync(temporary);
		} else {
			renameSync(temporary, path);
		}
	} catch (error) {
		rmSync(temporary, { force: true });
		throw error;
	}
	syncFolderSync(dirname(path));
}

/**
 * Appends `data` to the end of the file `path`, a log's line, made with mode 0o666 before the umask when there is none,
 * as `appendFile` makes it. The open follows no link, so a link at `path` fails with ELOOP, and `accept` sees the open
 * file's status before anything is written and throws for a file its caller does not take, such as one of another kind
 * or with a second name in a folder a job can write (R-052 Decision 8); every failure is rethrown with its code.
 */
export function appendInPlaceSync(path: string, data: string, accept: (info: Stats) => void): void {
	const descriptor = openSync(path, APPEND_FLAGS, 0o666);
	try {
		accept(fstatSync(descriptor));
		writeFileSync(descriptor, data);
	} finally {
		closeSync(descriptor);
	}
}

/**
 * Makes the new file `path`, mode 0o600, for the output of a process that Limen starts, and returns its descriptor, open
 * to read and to append (`OUTPUT_FLAGS`): the process writes its standard output and error there in place, as a log is
 * written, and its starter reads the file back through the descriptor it holds, so no file put at the path since counts
 * (R-159 Decision 8). A file or a link at `path` fails with EEXIST; the caller closes the descriptor.
 */
export function openOutputSync(path: string): number {
	return openSync(path, OUTPUT_FLAGS, 0o600);
}

/**
 * Gives the file `existing` the name `path` as well, a hard link, in place of the file `path` named: the link is made
 * at a temp beside `path` and renamed onto it, then the folder is synced, so `path` names the file before or the new
 * one at every moment, never nothing (R-141). Both names lie on one file system, or the link fails with EXDEV. A failure
 * removes the temp, leaves `path` as it was and is rethrown with its code. A rename between two names of one file
 * changes nothing and keeps both (rename(2)), so the temp is removed after a rename too.
 */
export async function atomicLink(existing: string, path: string): Promise<void> {
	const temporary = temporaryPath(path);
	await link(existing, temporary);
	try {
		await rename(temporary, path);
	} finally {
		await rm(temporary, { force: true });
	}
	await syncFolder(dirname(path));
}

/** Renames `from` to `to`, a file or a folder, then syncs the folder of each, so the move survives a crash. */
export async function atomicRename(from: string, to: string): Promise<void> {
	await rename(from, to);
	await syncFolder(dirname(to));
	if (dirname(from) !== dirname(to)) {
		await syncFolder(dirname(from));
	}
}

/**
 * Makes the folder `path` with each missing folder above it, each with `mode` before the umask (0o777 by default, as
 * `mkdir` has), then syncs the folder that holds `path` and the one that holds each folder it made, so a move into
 * `path` that follows survives a crash with every folder it needs (R-031, review round 2, G5). The folders above a
 * holder that was there, and a `path` that was there, are left as they are.
 */
export async function makeDurableFolder(path: string, mode = 0o777): Promise<void> {
	const target = resolve(path);
	// The folder nearest the root that mkdir made; undefined when `target` was there.
	const first = await mkdir(target, { recursive: true, mode });
	for (let made = target; ; made = dirname(made)) {
		await syncFolder(dirname(made));
		if (first === undefined || made === first || made === dirname(made)) {
			return;
		}
	}
}

/** `atomicRename` for a caller that cannot wait. */
export function atomicRenameSync(from: string, to: string): void {
	renameSync(from, to);
	syncFolderSync(dirname(to));
	if (dirname(from) !== dirname(to)) {
		syncFolderSync(dirname(from));
	}
}

/** Syncs the folder `path`, so the names it holds now survive a crash. */
async function syncFolder(path: string): Promise<void> {
	const handle = await open(path, "r");
	try {
		await handle.sync();
	} finally {
		await handle.close();
	}
}

function syncFolderSync(path: string): void {
	const descriptor = openSync(path, "r");
	try {
		fsyncSync(descriptor);
	} finally {
		closeSync(descriptor);
	}
}
