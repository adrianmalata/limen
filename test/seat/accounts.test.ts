// seat/accounts.ts: the lookup of an account's line in the password file's text, and its refusal of a missing account.
import assert from "node:assert/strict";
import test from "node:test";
import { accountEntry } from "../../seat/accounts.ts";
import { LimenError } from "../../src/outcome.ts";

const PASSWD = [
	"root:x:0:0:root:/root:/bin/sh",
	"agents-old:x:1002:1002::/home/agents-old:/bin/bash",
	"agents:x:1001:1003:Agents:/home/agents:/bin/bash",
	"",
].join("\n");
const STEP = "as root, create the account, then run the install again";

// R-201: the research spool's group is the agents' primary group, which the line's gid names.
test("the lookup gives the uid, the primary group's id, the home and the login shell of the line whose name is the account, not of a name it starts", () => {
	assert.deepEqual(
		[accountEntry(PASSWD, "agents", "/etc/passwd", STEP), accountEntry(PASSWD, "root", "/etc/passwd", STEP)],
		[
			{ uid: "1001", gid: "1003", home: "/home/agents", shell: "/bin/bash" },
			{ uid: "0", gid: "0", home: "/root", shell: "/bin/sh" },
		],
	);
});

test("ACCOUNT_MISSING: the lookup refuses an account no line names, naming the account and the file, with the caller's step", () => {
	assert.throws(
		() => accountEntry(PASSWD, "agent", "/etc/passwd", STEP),
		(error: unknown) => {
			assert.ok(error instanceof LimenError, String(error));
			assert.deepEqual(
				{ class: error.class, code: error.code, message: error.message, next: error.next },
				{
					class: "refused",
					code: "ACCOUNT_MISSING",
					message: `refused: the account agent does not exist (no line of /etc/passwd names it); ${STEP}`,
					next: null,
				},
			);
			return true;
		},
	);
});
