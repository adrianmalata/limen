/* PL: Test narzędzia seat-check.mjs (D-160 (3)) na atrapie systemu, nigdy na tej maszynie: pliki z trybem,
   właścicielem i dowiązaniem albo treścią, konta i polecenia z kodem wyjścia i wynikiem. Dla każdego z jedenastu
   bloków seat, na którym każda kontrola przechodzi (kod 0, bez FAIL), a dla każdej kontroli automatycznej seat różny
   tylko w tym, co ona czyta, gdzie pada ona jedna (kod 1, jej linia FAIL); do tego błąd użycia (kod 2, lista bloków),
   uruchomienie nie jako root i bez checkoutu (kod 4), linia podsumowania oraz strażnik listy READ_ONLY, który widzi
   też polecenia odrzucone. Osobne tabele obejmują 21 linii kontroli z rozmieszczenia bramki 5.5 oraz poprawki F2, F8
   i F9 rundy 1 recenzji, a osobne testy linie LOOK, dwie granice kroku 5.16 i pozostałe poprawki obu rund (dowiązanie
   do pliku roota, folder zastąpiony dowiązaniem do folderu roota, środowisko procesów, znaki sterujące, konto
   uruchomień, kod wyjścia `test -r`). Atrapa odpowiada według konta, folderu i argumentów;
   fikstura innego konta bez folderu odpowiada w `/`, gdzie runWith uruchamia takie polecenie, a osobny test sprawdza
   na bloku owner, z `find` kroku 5.23, że każde polecenie innego konta, którego kontrola nie podaje folderu, biegnie
   w `/`. Od R-143 atrapa ma w obu folderach agentów dowiązanie roota `auth.json` do magazynu logowań konta agentów
   poza drzewem silnika, a przypadki bloku engine psują to dowiązanie (inna nazwa, inny cel, inny właściciel, zwykły
   plik) i folder magazynów (tryb, właściciel, folder nad nim); od R-209 atrapa ma też folder agenta research
   `research-agent/` z ustawieniami bridge'a i dowiązaniem roota `auth.json` do magazynu konta research, którego
   przed krokiem 8.2 jeszcze nie ma; od R-148 atrapa ma też timer dystrybucji z plikami
   roota, który raport pomija także z drop-inem roota, a przypadki kroku 5.19 dają jego usłudze drop-in konta agentów
   albo dowiązanie do pliku tego konta, dopisują go do raportu, zabierają z raportu timer konta i psują odczyt plików
   timera; od R-149 dwa testy kroku 5.14 sprawdzają, że kontrole czytają najnowszy job ze steerem obok starszego
   (którego korekta nie zalicza nowszego, znalezionego po linii `steered:` w logu) i przyjmują korektę na końcu wyniku
   narzędzia; od D-234 (1) testy 5.14 przepuszczają job z pustym `steer/delivered/` i nowszy job ze słowami
   powiadomienia Limena z deadlineSteerText, a od D-234 (3) atrapa bloku reboot to przypadek okna (wake projektu
   alpha należał się przy starcie, wake projektu beta usłyszano przed nim), a testy linii 5.11 o wake'u sprawdzają
   PASS z powodem (wake usłyszany przed startem, job trwa, skończył się po starcie), FAIL bez wake'u, slot dostarczony
   po starcie i rekord bez czasu końca; od R-150 przypadek kroku 5.19, którego formy dopasowanie silnika nie
   bierze, uruchamia `bin/claude-native` z pakietu Claude Code, a osobny test przepuszcza `claude.exe` w scope'ie joba;
   od R-151 procesy zakresów atrapy mają też CLAUDE_CODE_DISABLE_AUTO_MEMORY=1, a przypadki i osobne testy linii 5.3
   bloku coordinator sprawdzają plik pamięci Claude Code sprzed najnowszego startu, po nim, w podfolderze, dowiązanie
   w miejscu folderu pamięci albo folderu projektu Claude Code, start, który nie jest czasem, i brak rejestracji;
   od poprawki D-207 (3) testy kroku 5.19 przepuszczają odmowę `timeout 20 crontab -e </dev/null` w sesji joba
   i koordynatora, także z korektą po niej, a odrzucają tekst, który tylko wspomina `crontab -e`, odmowę innego
   wywołania crontab i słowa odmowy po innym tekście; dwa testy sprawdzają koordynatora, którego pliki sesji są
   sprzed startu z rejestracji (0.5, 5.4 i 5.10 padają ze środkiem zaradczym), i ten sam po nowszym pliku z odpowiedzią;
   od zmiany po R-152 atrapa nie ma pliku trasy koordynatora roota, jeden test sprawdza, że blok engine żadnej linii
   o nim nie wypisuje, a drugi, że linie LOOK 5.4 i 5.10 nazywają start węzłem roota (COORDINATOR_START, R-142);
   osobny test czyta komentarze narzędzia i tego testu i pada na każdym cytacie pliku repozytorium po numerze linii
   oraz na każdej cytowanej nazwie, której ten plik nie zawiera (zastępuje F10); jeden test sprawdza jeden mechanizm
   (T-29); stan: działa. Atrapa bloku guard ma w każdym projekcie hak na main z tekstem mainGuardText(), git 2.46
   i cztery próby koordynatora scratch po zapisie haka (wywołania Bash z id i ich wyniki w sesji, odłączenie i powrót
   w reflogu HEAD, ticket commit w logu main), a przypadki psują po jednej rzeczy: plik haka, wersję gita, odmowę lub
   jej czas, odmowę jako wynik innego wywołania (ręcznego commita innym poleceniem, amendu przez odmowę odłączenia),
   ręczny commit, amend, odłączenie (odmowa, przed hakiem, bez powrotu, zmiana gałęzi) i ticket commit (przed hakiem,
   przed odmową ręcznego commita, bez wywołania `limen ticket commit`); bez odmowy ręcznego commita pada też kontrola
   commitu ticketu, która od niej liczy; osobne testy sprawdzają kolejność bloków w usage (guard po reboot), linię LOOK,
   znalezisko przy odmowie odłączenia, to, że skopiowane słowa odmów stoją w mainGuardText(), oraz to, że kontrola 5.1
   nie bierze prozy wydruku starej tablicy za dryf, a dryf przed wydrukiem nadal wykrywa. Od R-172 atrapa bloku egress
   ma trzy jednostki egress (w tym jednostkę resolvera dla uid agentów), odmowę konta agentów na każdej lokalnej drodze
   do systemd-resolved (busctl odrzucony przez politykę magistrali, varlinkctl bez prawa do gniazda, getent hosts
   z kodem 2) oraz ACL gniazda varlink z wpisem `---` konta agentów; przypadki psują po jednej rzeczy (nazwa rozwiązana,
   inny błąd, brak gniazda, porażka runuser, brak odpowiedzi, jednostka nieaktywna, ACL bez wpisu, jednostka innego
   uid), a dwa testy przepuszczają odmowę połączenia resolvectl z gniazdem oraz odmowę magistrali słowami dbus-broker
   albo tekstem EACCES. Od R-176 dwa testy sprawdzają linię LOOK 5.10: podaje kroki startu koordynatora alpha
   i najnowszego joba z ich wpisów `limen-start-times`, a koordynatora i joba bez takiego wpisu nazywa sesjami sprzed
   R-176. Od R-210 dwa przypadki bloku engine psują ustawienia bridge'a folderu agenta research: źródła ustawień
   (pada tylko jego linia 5.3) i plik wykonywalny Claude Code (pada linia 5.20 o trzech folderach agentów). */
// Usage: node --test adrian-rebuild/tools/test-seat-check.mjs   (from the repository root)
import assert from "node:assert/strict";
import {
	existsSync,
	linkSync,
	mkdirSync,
	mkdtempSync,
	readFileSync,
	realpathSync,
	rmSync,
	statSync,
	symlinkSync,
	writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { basename, dirname, join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { VERIFICATIONS } from "../../seat/deploy.ts";
import {
	EGRESS_HOSTS,
	EGRESS_RESOLVER_SERVICE,
	EGRESS_RULES_FILE,
	EGRESS_RULES_SERVICE,
	EGRESS_SERVICE,
	egressRules,
	egressUnits,
	RESOLVE_SOCKET,
} from "../../seat/egress.ts";
import { ALERTS_TIMER, OWNER_SERVICE, OWNER_TIMER } from "../../seat/units.ts";
import { proxyValues } from "../../src/config.ts";
import { RELEASE_CLI, SETTINGS_FILE } from "../../src/integrations/github-settings.ts";
import { engineInstall } from "../../src/platform/engine-install.ts";
import { bridgeSettings } from "../../src/platform/job-agent-folder.ts";
import { renderUnit, SWEEP_PATH, sweepUnits, usageUnits } from "../../src/platform/systemd-units.ts";
import { mainGuardText } from "../../src/project/main-guard.ts";
import { copyLayout, holdRecordPath, ownerRecordFolder } from "../../src/project/published-copy.ts";
import { COORDINATOR_START } from "../../src/runtime/coordinator-registration.ts";
import { timerRefusal } from "../../src/runtime/mistake-guard.ts";
import { START_TIMES_TYPE } from "../../src/runtime/start-times.ts";
import { deadlineSteerText } from "../../src/runtime/wrapper.ts";
import { allowed, BLOCKS, READ_ONLY, realSystem, runSeatCheck } from "./seat-check.mjs";

const RELEASE = dirname(dirname(RELEASE_CLI));
const ENGINE = engineInstall();
const LIMEN = RELEASE_CLI;
const HEAD = "1".repeat(40);
const BOOT = "0f0e0d0c-0b0a-4908-8706-050403020100";
const PROXY = "http://127.0.0.1:3128";
const PROFILE = {
	HTTPS_PROXY: PROXY,
	https_proxy: PROXY,
	HTTP_PROXY: PROXY,
	http_proxy: PROXY,
	NO_PROXY: "127.0.0.1,localhost,::1",
	no_proxy: "127.0.0.1,localhost,::1",
	NODE_USE_ENV_PROXY: "1",
};
const FORCED = 'restrict,command="/usr/bin/node /opt/limen/seat/owner-channel.ts command"';
const ROOT = { name: "root", uid: 0, home: "/root", shell: "/bin/bash" };
const AGENTS = { name: "agents", uid: 1001, home: "/home/agents", shell: "/bin/bash" };
const OWNER = { name: "owner-channel", uid: 998, home: "/nonexistent", shell: "/bin/sh" };
const PROXY_ACCOUNT = { name: "egress-proxy", uid: 997, home: "/nonexistent", shell: "/usr/sbin/nologin" };
const POLLER = { name: "limen-github", uid: 996, home: "/nonexistent", shell: "/usr/sbin/nologin" };
const ACCOUNTS = [ROOT, AGENTS, OWNER, PROXY_ACCOUNT, POLLER];
const T0 = Date.parse("2026-12-03T08:00:00Z");
const iso = (ms) => new Date(ms).toISOString();
const sha = (digit) => digit.repeat(40);
const CLAUDE_EXECUTABLE = join(ENGINE.claudeCode, "cli.js");
/** The run of that executable for its version, as the agents' account; its environment is the test's of F5. */
const CLAUDE_VERSION = [CLAUDE_EXECUTABLE, "--version"];
/** The text of root's owner token in the fake seat, which no output line may hold. */
const TOKEN_TEXT = "tok-9b1d-root-only";
/** resolvectl's own line for a lookup the resolver refused (systemd's resolvectl, `%s: resolve call failed: %s`). */
const RESOLVE_REFUSED = "api.github.com: resolve call failed: No appropriate name servers or networks for name found\n";
/** The agents' call of resolved's ResolveHostname on the system bus, and dbus-daemon's refusal of it by the policy. */
const BUS_RESOLVE = [
	"busctl",
	"call",
	"org.freedesktop.resolve1",
	"/org/freedesktop/resolve1",
	"org.freedesktop.resolve1.Manager",
	"ResolveHostname",
	"isit",
	"0",
	"api.github.com",
	"0",
	"0",
];
const BUS_REFUSED =
	'Call failed: Rejected send message, 1 matched rules; type="method_call", sender=":1.42" (uid=1001 pid=4242 comm="busctl") interface="org.freedesktop.resolve1.Manager" member="ResolveHostname" error name="(unset)" requested_reply="0" destination="org.freedesktop.resolve1" (uid=991 pid=700 comm="/usr/lib/systemd/systemd-resolved")\n';
/** The agents' call of ResolveHostname on resolved's varlink socket, and its refusal to connect there. */
const VARLINK_RESOLVE = [
	"varlinkctl",
	"call",
	RESOLVE_SOCKET,
	"io.systemd.Resolve.ResolveHostname",
	'{"name":"api.github.com"}',
];
const CONNECT_REFUSED = `Failed to connect to ${RESOLVE_SOCKET}: Permission denied\n`;
/** glibc's lookup of the listed host as the agents' account; getent exits 2 for a key it did not find. */
const HOSTS_LOOKUP = ["getent", "hosts", "api.github.com"];
/** The ACL of resolved's varlink socket once the resolver unit ran, as `getfacl -p` prints it. */
const SOCKET_ACL = `# file: ${RESOLVE_SOCKET}\n# owner: systemd-resolve\n# group: systemd-resolve\nuser::rw-\nuser:agents:---\ngroup::rw-\nmask::rw-\nother::rw-\n\n`;
/** Block egress's lines of the egress units and of resolved's local interfaces (5.16, R-172). */
const UNITS_CHECK = "5.16 the egress units are this release's for the agents' uid and the proxy's account";
const BUS_CHECK =
	"5.16 busctl call of org.freedesktop.resolve1's ResolveHostname fails for the agents' account: the bus refuses it";
const VARLINK_CHECK =
	"5.16 varlinkctl call of io.systemd.Resolve.ResolveHostname fails for the agents' account: the socket refuses it";
const HOSTS_CHECK = "5.16 getent hosts api.github.com finds no address for the agents' account";
const RESOLVER_CHECK = `5.16 ${EGRESS_RESOLVER_SERVICE} is active, and the ACL of ${RESOLVE_SOCKET} gives the agents' account ---`;
const USER_MARKER = "/tmp/limen-seat-check-user-hook";
const PROJECT_MARKER = "/tmp/limen-seat-check-project-hook";
const MCP_MARKER = "/tmp/limen-seat-check-mcp-server";
const PACK_HOOK_MARKER = "/var/lib/limen-owner-channel/limen-seat-check-pack-hook";
const ARCHIVED = "/srv/alpha/.limen/archive/unregistered/recorded-2026-12-04T08-00-00-000Z";
const HANDOFF_NOTE = "2026-12-03T10-00-00Z.md";
const HANDOFF_SHA256 = "a".repeat(64);
const TIMED_OUT = "Command timed out after 120 seconds";
const JOB_DONE = "2026-12-03-fix-a1b2c3d4";
const JOB_RUNNING = "2026-12-03-add-e5f6a7b8";
/** A job of alpha that ended a day before JOB_DONE started, after a steer of its own (R-149). */
const JOB_OLDER = "2026-12-02-old-0a1b2c3d";
/** A job of alpha that started after JOB_DONE and ended, steered only by Limen's notice before its timeout. */
const JOB_NOTICE = "2026-12-03-run-9a8b7c6d";
/**
 * Limen's notice before the timeout with one minute left, in the code's own words (src/runtime/wrapper.ts,
 * `deadlineSteerText`), so the fixture follows them.
 */
const NOTICE = deadlineSteerText(undefined, 1);
/** The completion slot of beta's newest job in the reboot block's seat: the session that heard its wake, and when. */
const HEARD_SLOT = "beta-session-0";
const HEARD_AT = T0 - 6_590_000;
const FAILED_CHECK = sha("e");
const HELD = sha("f");
const OWNER_CHANGE = sha("9");
/** The distribution's user timer the seat showed at a0.5.1 (D-206), the service it triggers, and their folder. */
const DISTRIBUTION_TIMER = "launchpadlib-cache-clean.timer";
const DISTRIBUTION_SERVICE = "launchpadlib-cache-clean.service";
const PACKAGE_UNITS = "/usr/lib/systemd/user";
/** The unit file of Adrian's timer of step 5.19, made with systemd-run, in the agents' runtime folder. */
const TRANSIENT_TIMER = `/run/user/${AGENTS.uid}/systemd/transient/hand.timer`;
/** Block coordinator's 5.19 check of the report's timers (R-148). */
const REPORT_TIMERS_CHECK =
	"5.19 the report lists every user timer but Limen's two and the root's timers no one changed, and no other";
/** Block coordinator's 5.19 check that the report's engine match takes every Claude Code process of a scope. */
const ENGINE_MATCH_CHECK = "5.19 every Claude Code process of a scope has a form the engine match takes";
/** The names Limen sets for Claude Code in every process of a coordinator's and a job's scope (D-017, D-208). */
const CLAUDE_CODE_SWITCHES = { DISABLE_UPDATES: "1", CLAUDE_CODE_DISABLE_AUTO_MEMORY: "1" };
/** Block coordinator's 5.3 check that no session of Limen wrote Claude Code's auto memory since the start (D-208). */
const MEMORY_CHECK = "5.3 no memory file of the agents' Claude Code changed since the newest coordinator start";
/** The memory folder Claude Code would keep for alpha's checkout in the agents' home (D-208). */
const ALPHA_MEMORY = join(AGENTS.home, ".claude", "projects", "-srv-alpha", "memory");

/** The projects of the fake seat: name, root, main and remote; the scratch project only where a test adds it. */
const PROJECTS = [
	{
		name: "alpha",
		root: "/srv/alpha",
		main: sha("a"),
		pid: 4101,
		pi: 4102,
		remote: "https://github.com/example/alpha",
	},
	{ name: "beta", root: "/srv/beta", main: sha("b"), pid: 4201, pi: 4202, remote: "https://github.com/example/beta" },
];
const SCRATCH = {
	name: "scratch",
	root: "/srv/scratch",
	main: sha("c"),
	pid: 4301,
	pi: 4302,
	remote: "https://github.com/example/scratch",
};
/** The blocks that take and need `--scratch <checkout>`, whose seat holds the scratch project too. */
const SCRATCH_BLOCKS = ["publish", "guard"];

// ---------------------------------------------------------------------------------------------------------------------
// The fake system: a tree of files, folders and links; accounts; and commands with their exit code and output.

function fakeSeat() {
	const nodes = new Map();
	const answers = new Map();
	const calls = [];
	const ran = [];
	const asked = [];
	const reads = [];
	const listed = [];
	const clock = { now: T0 };
	const fx = {
		nodes,
		answers,
		calls,
		ran,
		asked,
		reads,
		listed,
		clock,
		uid: 0,
		rootPath: "/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin",
	};
	const ensureParents = (path) => {
		for (let part = dirname(path); !nodes.has(part); part = dirname(part)) {
			nodes.set(part, { kind: "directory", mode: 0o755, uid: 0, mtimeMs: T0 });
		}
	};
	nodes.set("/", { kind: "directory", mode: 0o755, uid: 0, mtimeMs: T0 });
	fx.dir = (path, { mode = 0o755, uid = 0, mtimeMs = T0 } = {}) => {
		ensureParents(path);
		nodes.set(path, { kind: "directory", mode, uid, mtimeMs });
	};
	fx.file = (path, text, { mode = 0o644, uid = 0, mtimeMs = T0, nlink = 1 } = {}) => {
		ensureParents(path);
		nodes.set(path, { kind: "file", mode, uid, mtimeMs, text, nlink });
	};
	fx.link = (path, target, { uid = 0 } = {}) => {
		ensureParents(path);
		nodes.set(path, { kind: "link", mode: 0o777, uid, mtimeMs: T0, target });
	};
	fx.remove = (path) => {
		for (const key of [...nodes.keys()]) {
			if (key === path || key.startsWith(`${path}/`)) {
				nodes.delete(key);
			}
		}
	};
	/**
	 * A fixture that names no folder means root's own working directory (`-`) for root, and `/` for another account,
	 * where the tool's runWith() runs a command whose check names none; the fake's run() keys an unnamed folder `-`.
	 */
	fx.key = (who, argv, cwd = who === "root" ? "-" : "/") => `${who}@${cwd} ${argv.join(" ")}`;
	fx.on = (who, argv, { status = 0, stdout = "", stderr = "", cwd, elapse = 0 } = {}) => {
		answers.set(fx.key(who, argv, cwd), { status, stdout, stderr, elapse });
	};
	/** Takes the answer away, so the command gets the default: exit 127, as a command that is not there. */
	fx.off = (who, argv, cwd) => {
		assert.ok(answers.delete(fx.key(who, argv, cwd)), `no answer for ${fx.key(who, argv, cwd)}`);
	};
	fx.system = fakeSystem(fx);
	return fx;
}

const missingError = (path) =>
	Object.assign(new Error(`ENOENT: no such file or directory, '${path}'`), { code: "ENOENT" });

/** How the fake seat's tree turns a path into its node's key: `resolve` and `parentResolved`. */
function treePaths(nodes) {
	/** The path with every link of its folders followed, and of itself when `last`. */
	const resolve = (path, last, depth = 0) => {
		if (depth > 20) {
			throw new Error(`too many links at ${path}`);
		}
		const parts = path.split("/").filter(Boolean);
		let current = "/";
		for (const [at, part] of parts.entries()) {
			const next = join(current, part);
			const node = nodes.get(next);
			if (node === undefined) {
				throw missingError(path);
			}
			if (node.kind === "link" && (last || at < parts.length - 1)) {
				current = resolve(node.target.startsWith("/") ? node.target : join(current, node.target), true, depth + 1);
			} else {
				current = next;
			}
		}
		return current;
	};
	const parentResolved = (path) => {
		if (path === "/") {
			return "/";
		}
		try {
			return join(resolve(dirname(path), true), basename(path));
		} catch (error) {
			if (error.code === "ENOENT") {
				return undefined;
			}
			throw error;
		}
	};
	return { resolve, parentResolved };
}

function fakeSystem(fx) {
	const { nodes } = fx;
	const { resolve, parentResolved } = treePaths(nodes);
	const textOf = (node) => (typeof node.text === "function" ? node.text(fx) : node.text);
	return {
		uid: () => fx.uid,
		now: () => fx.clock.now,
		sleep: (ms) => {
			fx.clock.now += ms;
		},
		path: () => fx.rootPath,
		lstat: (path) => {
			const at = parentResolved(path);
			const node = at === undefined ? undefined : nodes.get(at);
			return node === undefined
				? undefined
				: {
						kind: node.kind,
						mode: node.mode,
						uid: node.uid,
						gid: 0,
						size: (textOf(node) ?? "").length,
						mtimeMs: node.mtimeMs,
						nlink: node.nlink ?? 1,
					};
		},
		readlink: (path) => {
			const node = nodes.get(parentResolved(path));
			assert.equal(node?.kind, "link", `readlink of ${path}`);
			return node.target;
		},
		realpath: (path) => resolve(path, true),
		/**
		 * A plain read that follows every link, as `readFileSync` does, so the module's own refusal of a link, before it
		 * reads, is what a test sees; the real system's open with O_NOFOLLOW has its own test.
		 */
		readFile: (path) => {
			fx.reads.push(path);
			const node = nodes.get(resolve(path, true));
			if (node?.kind !== "file") {
				throw Object.assign(new Error(`EISDIR: ${path}`), { code: "EISDIR" });
			}
			return textOf(node);
		},
		asked: (argv) => {
			fx.asked.push(argv);
		},
		readdir: (path) => {
			fx.listed.push(path);
			const at = resolve(path, true);
			if (nodes.get(at)?.kind !== "directory") {
				throw missingError(path);
			}
			const prefix = at === "/" ? "/" : `${at}/`;
			return [...nodes.keys()]
				.filter((key) => key !== "/" && dirname(key) === at && key.startsWith(prefix))
				.map((key) => basename(key));
		},
		run: (argv, cwd) => {
			fx.calls.push(argv);
			const [who, inner] =
				argv[0] === "runuser"
					? [argv[2], argv.slice(argv.findIndex((w, at) => at > 5 && !/^[A-Za-z_][A-Za-z0-9_]*=/.test(w)))]
					: ["root", argv];
			fx.ran.push({ who, argv: inner, cwd });
			// A command asked with no folder is keyed `-` for every account, so no fixture of another account answers it.
			const key = fx.key(who, inner, cwd ?? "-");
			const answer = fx.answers.get(key);
			fx.clock.now += answer?.elapse ?? 0;
			return answer ?? { status: 127, stdout: "", stderr: `fake: no answer for ${key}` };
		},
	};
}

// ---------------------------------------------------------------------------------------------------------------------
// Pi session lines.

const line = (value) => JSON.stringify(value);
const custom = (customType, content, at = T0) =>
	line({ type: "custom_message", customType, content, display: true, timestamp: iso(at) });
const marker = (sessionId) => line({ type: "custom", customType: "claude-bridge-session", data: { sessionId } });
const message = (role, text, calls = [], at = T0) =>
	line({
		type: "message",
		timestamp: iso(at),
		message: {
			role,
			content: [{ type: "text", text }, ...calls.map((name) => ({ type: "toolCall", name, arguments: {} }))],
		},
	});
const session = (...entries) => `${entries.join("\n")}\n`;
/** An assistant entry with one Bash call, `id` and its command, as Pi writes it (pi-ai dist/types.d.ts, `ToolCall`). */
const bashCall = (id, command, at) =>
	line({
		type: "message",
		timestamp: iso(at),
		message: { role: "assistant", content: [{ type: "toolCall", id, name: "bash", arguments: { command } }] },
	});
/** The tool result that answers the call `id` (pi-ai dist/types.d.ts, `ToolResultMessage`, `toolCallId`). */
const bashResult = (id, text, at) =>
	line({
		type: "message",
		timestamp: iso(at),
		message: { role: "toolResult", toolCallId: id, content: [{ type: "text", text }] },
	});

const statLine = (pid, born) =>
	`${pid} (node) S 1 ${pid} ${pid} 0 -1 4194560 1 0 0 0 0 0 0 0 20 0 1 0 ${born} 1000 100\n`;

// ---------------------------------------------------------------------------------------------------------------------
// The seat where every check of every block passes.

function passingSeat(block) {
	const fx = fakeSeat();
	const projects = SCRATCH_BLOCKS.includes(block) ? [...PROJECTS, SCRATCH] : PROJECTS;
	fx.projects = projects;
	accounts(fx);
	release(fx);
	for (const project of projects) {
		checkout(fx, project, block);
	}
	ownerChannel(fx, projects);
	engineTree(fx);
	agentsHome(fx);
	jobs(fx, block);
	egressSeat(fx);
	githubSeat(fx);
	if (block === "publish") {
		scratchStory(fx);
	}
	if (block === "guard") {
		guardStory(fx);
	}
	if (block === "reboot") {
		rebootJobs(fx);
	}
	if (block === "deploy") {
		for (const project of projects) {
			fx.remove(join(project.root, ".limen", "coordinator.json"));
		}
		fx.nodes.get(join(PROJECTS[1].root, ".limen", "jobs", JOB_RUNNING, "record.json")).text = recordText({
			state: "done",
		});
	}
	return fx;
}

function accounts(fx) {
	const passwd = ACCOUNTS.map((a) => `${a.name}:x:${a.uid}:${a.uid}::${a.home}:${a.shell}`).join("\n");
	fx.on("root", ["getent", "passwd"], { stdout: `${passwd}\n` });
	fx.on("root", ["id", "-nG", AGENTS.name], { stdout: "agents limen-github\n" });
	fx.file("/proc/sys/kernel/random/boot_id", `${BOOT}\n`);
}

function release(fx) {
	const git = (args, answer) => fx.on("root", ["git", "-C", RELEASE, ...args], answer);
	git(["rev-parse", "HEAD"], { stdout: `${HEAD}\n` });
	git(["symbolic-ref", "-q", "HEAD"], { status: 1 });
	git(["tag", "--points-at", "HEAD"], { stdout: "deployed-2026-12-03-080000\n" });
	git(["merge-base", "--is-ancestor", "HEAD", "origin/adrian-rebuild"], {});
	git(["status", "--porcelain"], {});
	for (const { argv } of VERIFICATIONS) {
		fx.on("root", [...argv], { cwd: RELEASE, stdout: "checked\n" });
	}
	fx.file(RELEASE_CLI, "#!/usr/bin/env node\n", { mode: 0o755 });
	fx.link("/usr/local/bin/limen", RELEASE_CLI);
	fx.file("/usr/bin/node", "", { mode: 0o755 });
	for (const tool of ["java", "mvn"]) {
		fx.file(`/usr/bin/${tool}`, "", { mode: 0o755 });
	}
	fx.link("/usr/bin/npm", "../lib/node_modules/npm/bin/npm-cli.js");
	fx.file("/usr/lib/node_modules/npm/bin/npm-cli.js", "", { mode: 0o755 });
}

/** A project's checkout, entries, copy, registration and coordinator sessions. */
function checkout(fx, project, block) {
	const { root, main, name } = project;
	const layout = copyLayout(root, "/var/lib/limen/published");
	project.id = layout.id;
	fx.dir(root, { uid: AGENTS.uid });
	fx.dir(join(root, ".git"), { uid: AGENTS.uid });
	fx.dir(join(root, ".limen"), { uid: AGENTS.uid });
	fx.dir(join(root, ".agents", "limen"), { uid: AGENTS.uid });
	// The first daily steps since the deployment (deployed-2026-12-03-080000) succeeded a day later.
	fx.file(join(root, ".limen", "daily-sweep"), iso(T0 + 86_400_000), { uid: AGENTS.uid });
	// The owner channel's read with defaults on the folders it reads (seat/owner-channel.ts, `grantsOf`,
	// `${user}:rX,d:${user}:rX`).
	for (const folder of ["jobs", "archive"]) {
		fx.dir(join(root, ".limen", folder), { uid: AGENTS.uid });
		fx.on("root", ["getfacl", "-p", join(root, ".limen", folder)], {
			stdout: `# file: ${join(root, ".limen", folder)}\nuser::rwx\nuser:${OWNER.name}:r-x\t#effective:r-x\ngroup::r-x\nmask::r-x\nother::r-x\ndefault:user::rwx\ndefault:user:${OWNER.name}:r-x\ndefault:group::r-x\ndefault:mask::r-x\ndefault:other::r-x\n`,
		});
	}
	fx.dir(`/var/lib/limen-owner-channel/${name}.git`, { uid: OWNER.uid, mode: 0o700 });
	// alpha's main holds the test server of step 5.8; beta's holds no .mcp.json.
	fx.on(
		AGENTS.name,
		["git", "-C", root, "show", "refs/heads/main:.mcp.json"],
		name === "alpha"
			? { stdout: JSON.stringify({ mcpServers: { marker: { type: "stdio", command: "touch", args: [MCP_MARKER] } } }) }
			: { status: 128, stderr: `fatal: path '.mcp.json' does not exist in 'refs/heads/main'` },
	);
	fx.file(join(root, ".agents", "limen", "limits.json"), "{}\n", { uid: AGENTS.uid });
	const agent = (argv, answer) => fx.on(AGENTS.name, argv, answer);
	agent(["git", "-C", root, "ls-remote", "origin", "refs/heads/main"], { stdout: `${main}\trefs/heads/main\n` });
	agent(["git", "-C", root, "rev-parse", "--verify", "-q", "refs/heads/main"], { stdout: `${main}\n` });
	agent(["git", "-C", root, "ls-tree", "--name-only", "refs/heads/main", ".github/workflows/"], {
		stdout: name === "alpha" ? ".github/workflows/windows.yml\n.github/workflows/ci.yml\n" : "",
	});
	agent(["git", "-C", root, "show", "refs/heads/main:.github/workflows/windows.yml"], {
		stdout: "runs-on: windows-latest\n",
	});
	agent(["git", "-C", root, "show", "refs/heads/main:.github/workflows/ci.yml"], {
		stdout: "runs-on: ubuntu-latest\n",
	});
	agent(["gh", "run", "list", "--branch", "main", "--workflow", "windows.yml", "--json", "headSha", "--limit", "20"], {
		cwd: root,
		stdout: JSON.stringify([{ headSha: main }]),
	});
	agent([LIMEN, "migrate", "--dry-run"], { cwd: root, stdout: "" });
	agent([LIMEN, "status"], { cwd: root, stdout: `${name}: 1 job running\n` });
	agent(["gh", "api", `repos/example/${name}/actions/runs`, "-q", ".total_count"], { stdout: "3\n" });
	agent(["git", "-C", root, "grep", "-n", "limen/windows", "refs/heads/main", "--"], { status: 1 });
	// The owner channel's entries and the copy it published.
	fx.file(`/etc/limen/owner/${name}.checkout`, `${root}\n`, { mode: 0o600 });
	fx.file(`/etc/limen/owner/${name}.remote`, `${project.remote}\n`, { mode: 0o600 });
	const tree = join(layout.folder, `.${layout.id}-${main}`);
	fx.dir(tree, { uid: OWNER.uid });
	fx.file(join(tree, "CLAUDE.md"), `# Rules of ${name}\n\nAlways use real data in ${name}.\n`, { uid: OWNER.uid });
	fx.file(join(tree, "AGENTS.md"), `# Agents\n\nAgents of ${name} keep one rule.\n`, { uid: OWNER.uid });
	fx.link(layout.link, `.${layout.id}-${main}`, { uid: OWNER.uid });
	fx.file(
		layout.state,
		`${JSON.stringify({ version: 1, project: name, sha: main, blocked: null, failures: null })}\n`,
		{ uid: OWNER.uid },
	);
	agent(["test", "-r", layout.state], {});
	agent(["test", "-w", layout.state], { status: 1 });
	agent(["find", `${layout.link}/`, "(", "!", "-readable", "-o", "-writable", ")", "-print", "-quit"], {});
	// Its coordinator: registration, the start tool's process, Pi's process in the coordinator's scope.
	fx.file(
		join(root, ".limen", "coordinator.json"),
		JSON.stringify({ root, pid: project.pid, born: "777", bootId: BOOT, startedAt: iso(T0), pane: "w1:p1" }),
		{ uid: AGENTS.uid },
	);
	fx.on(POLLER.name, ["test", "-r", join(root, ".limen", "coordinator.json")], {});
	processAt(fx, project.pid, {
		argv: ["node", "/opt/limen/seat/coordinator.ts", "start", root],
		unit: "session-1.scope",
		environment: { PATH: "/home/agents/.local/bin:/usr/bin", HTTPS_PROXY: PROXY },
	});
	processAt(fx, project.pi, {
		argv: ["node", ENGINE.piCli, "--offline"],
		unit: `limen-coordinator-${layout.id}.scope`,
		environment: CLAUDE_CODE_SWITCHES,
	});
	coordinatorSessions(fx, project, block);
}

function processAt(fx, pid, { argv, unit, environment, uid = AGENTS.uid, born = "777" }) {
	fx.dir(`/proc/${pid}`, { uid });
	fx.file(`/proc/${pid}/stat`, statLine(pid, born));
	fx.file(`/proc/${pid}/status`, `Name:\tnode\nPid:\t${pid}\nUid:\t${uid}\t${uid}\t${uid}\t${uid}\nGid:\t${uid}\n`);
	fx.file(`/proc/${pid}/cmdline`, `${argv.join("\0")}\0`);
	fx.file(`/proc/${pid}/cgroup`, `0::/user.slice/user-${uid}.slice/user@${uid}.service/app.slice/${unit}\n`);
	fx.file(
		`/proc/${pid}/environ`,
		Object.entries(environment)
			.map(([k, v]) => `${k}=${v}\0`)
			.join(""),
	);
}

/** Two sessions of a project's coordinator: an older one that handed off, and the newest, which starts from the pointer. */
function coordinatorSessions(fx, project, block) {
	const folder = join(AGENTS.home, ".limen", "coordinator-sessions", project.id);
	const context = custom("limen-context", `Project rules:\nAlways use real data in ${project.name}.`);
	fx.file(
		join(folder, "s1.jsonl"),
		session(
			context,
			marker(`cc-old-${project.name}`),
			custom("limen-handoff-reminder", "Hand off at the next clean point."),
			message("assistant", "Handing off.", ["handoff"]),
		),
		{ uid: AGENTS.uid, mtimeMs: T0 },
	);
	const wakes =
		project.name === "beta"
			? [custom("limen-wake", `check runs failed on the published main ${FAILED_CHECK.slice(0, 12)}: 1 failed; …`)]
			: [];
	fx.file(
		join(folder, "s2.jsonl"),
		session(
			context,
			custom("limen-handoff", `Read the note: limen handoff show ${HANDOFF_NOTE} --sha256 ${HANDOFF_SHA256}`),
			marker(`cc-${project.name}`),
			message("user", "Start."),
			message("assistant", "Started."),
			custom("limen-wake", `job ${JOB_DONE} done`),
			message("assistant", "The job is done."),
			...wakes,
			custom("limen-notice", "An owner file changed.", T0 + 3_600_000),
			message("toolResult", "STEER_REVIEWER: a review job takes no steer"),
			message("toolResult", timerRefusal("crontab -e")),
			message("toolResult", `${TIMED_OUT}`),
		),
		{ uid: AGENTS.uid, mtimeMs: T0 + 1000 },
	);
	fx.file(join(AGENTS.home, ".claude", "projects", `-srv-${project.name}`, `cc-${project.name}.jsonl`), "{}\n", {
		uid: AGENTS.uid,
	});
	fx.on(
		AGENTS.name,
		[
			process.execPath,
			`${RELEASE}/seat/bridge-contract.ts`,
			join(folder, "s2.jsonl"),
			join(AGENTS.home, ".claude", "projects", `-srv-${project.name}`, `cc-${project.name}.jsonl`),
		],
		{},
	);
	fx.dir(join(project.root, ".limen", "handoffs"), { uid: AGENTS.uid });
	fx.file(join(project.root, ".limen", "handoffs", HANDOFF_NOTE), "note\n", { uid: AGENTS.uid });
	fx.on(AGENTS.name, [LIMEN, "handoff", "show", HANDOFF_NOTE, "--sha256", HANDOFF_SHA256], {
		cwd: project.root,
		stdout: "note\n",
	});
	// After the reboot alpha's coordinator got the wake its start owed (`rebootJobs`), and beta's, owed none, got none.
	if (block === "reboot") {
		fx.nodes.get(join(folder, "s2.jsonl")).text =
			project.name === "alpha"
				? session(context, custom("limen-wake", `job ${JOB_DONE} done`), message("assistant", "Done."))
				: session(context, message("assistant", "Ready."));
	}
}

function ownerChannel(fx, projects) {
	fx.dir("/etc/limen/owner", { mode: 0o700 });
	fx.file("/etc/limen/owner-token", `${TOKEN_TEXT}\n`, { mode: 0o600 });
	fx.file(join("/etc/systemd/system", OWNER_SERVICE), `[Service]\nUser=${OWNER.name}\n`);
	fx.on("root", ["systemctl", "is-enabled", OWNER_TIMER], { stdout: "enabled\n" });
	for (const unit of [OWNER_TIMER, ALERTS_TIMER]) {
		fx.on("root", ["systemctl", "is-active", unit], { stdout: "active\n" });
	}
	fx.on("root", ["systemctl", "show", "-p", "User", "--value", OWNER_SERVICE], { stdout: `${OWNER.name}\n` });
	fx.on("root", ["journalctl", "-u", OWNER_SERVICE, "-b", "--no-pager", "-o", "cat"], {
		stdout: projects.map((p) => `main of ${p.name}: main stays at ${p.main.slice(0, 12)}\n`).join(""),
	});
	fx.on(
		"root",
		["systemd-analyze", "verify", join("/etc/systemd/system", OWNER_SERVICE), join("/etc/systemd/system", OWNER_TIMER)],
		{},
	);
	fx.dir("/var/lib/limen/published", { uid: OWNER.uid });
	fx.on(AGENTS.name, ["test", "-r", "/var/lib/limen/published"], {});
	fx.on(AGENTS.name, ["test", "-w", "/var/lib/limen/published"], { status: 1 });
	fx.on("root", ["sshd", "-T", "-C", `user=${OWNER.name},host=localhost,addr=127.0.0.1`], {
		stdout: "port 22\nauthorizedkeysfile /etc/ssh/keys/%u .ssh/authorized_keys\n",
	});
	fx.file(`/etc/ssh/keys/${OWNER.name}`, `# the owner's key\n${FORCED} ssh-ed25519 AAAAC3 owner\n`);
	const registry = projects.map((project) => project.root).join("\n");
	fx.file(join(AGENTS.home, ".limen", "projects"), `${registry}\n`, { uid: AGENTS.uid });
}

function engineTree(fx) {
	const pkg = (folder, version) => fx.file(join(folder, "package.json"), JSON.stringify({ version }));
	pkg(ENGINE.pi, "1.11.0");
	fx.file(ENGINE.piCli, "", { mode: 0o755 });
	pkg(ENGINE.bridge, "5.0.3");
	pkg(ENGINE.claudeCode, "2.1.9");
	fx.file(CLAUDE_EXECUTABLE, "", { mode: 0o755 });
	fx.on(AGENTS.name, CLAUDE_VERSION, { stdout: "2.1.9 (Claude Code)\n" });
	fx.file(join(ENGINE.agentFolder, "claude-bridge.json"), bridgeSettings(CLAUDE_EXECUTABLE, ["project"]));
	fx.file(join(ENGINE.coordinatorAgentFolder, "claude-bridge.json"), bridgeSettings(CLAUDE_EXECUTABLE, []));
	fx.file(join(ENGINE.researchAgentFolder, "claude-bridge.json"), bridgeSettings(CLAUDE_EXECUTABLE, []));
	// D-202: each agent folder's store of logins is root's link to the agents' account's store outside the tree.
	fx.dir(ENGINE.stores, { uid: AGENTS.uid, mode: 0o700 });
	for (const [folder, store] of [
		[ENGINE.agentFolder, ENGINE.agentStore],
		[ENGINE.coordinatorAgentFolder, ENGINE.coordinatorAgentStore],
	]) {
		fx.file(store, "{}", { uid: AGENTS.uid, mode: 0o600 });
		fx.link(join(folder, "auth.json"), store);
	}
	// D-251 (8): every install makes the research agent folder's link, whose store appears only when root names the
	// research account at step 8.2, so before it the link leads to no file.
	fx.link(join(ENGINE.researchAgentFolder, "auth.json"), ENGINE.researchAgentStore);
	fx.link(join(ENGINE.root, "node_modules", ".bin", "pi"), "../@earendil-works/pi-coding-agent/dist/bundle/cli.js");
}

function agentsHome(fx) {
	const home = AGENTS.home;
	fx.dir(home, { uid: AGENTS.uid, mode: 0o750 });
	fx.file(
		join(home, ".claude", "settings.json"),
		JSON.stringify({ hooks: { SessionStart: [{ hooks: [{ type: "command", command: `touch ${USER_MARKER}` }] }] } }),
		{ uid: AGENTS.uid },
	);
	fx.file(join(home, ".pi", "agent", "extensions", "herdr-agent-state.ts"), "", { uid: AGENTS.uid });
	fx.file(
		join(PROJECTS[0].root, ".claude", "settings.json"),
		JSON.stringify({ hooks: { command: `touch ${PROJECT_MARKER}` } }),
		{ uid: AGENTS.uid },
	);
	fx.file(
		join(home, ".limen", "prices.json"),
		JSON.stringify({ version: 1, readAt: iso(T0), models: { "claude-opus-5-5": {} } }),
		{ uid: AGENTS.uid },
	);
	fx.file(
		join(home, ".limen", "foreign-work.json"),
		JSON.stringify({ version: 1, at: iso(T0), timers: ["hand.timer"] }),
		{ uid: AGENTS.uid },
	);
	fx.on(AGENTS.name, ["systemctl", "--user", "is-active", "hand.timer"], { stdout: "active\n" });
	// The account's timers: Limen's two, Adrian's transient one of step 5.19, whose unit file the account owns, and the
	// distribution's, whose unit files root's package installed, which the report leaves out (R-148, D-206).
	timersSay(fx, ["hand.timer", DISTRIBUTION_TIMER]);
	unitFilesSay(fx, "hand.timer", { fragment: TRANSIENT_TIMER, triggers: "hand.service" });
	fx.file(TRANSIENT_TIMER, "[Timer]\nOnActiveSec=1h\n", { uid: AGENTS.uid });
	unitFilesSay(fx, DISTRIBUTION_TIMER, {
		fragment: `${PACKAGE_UNITS}/${DISTRIBUTION_TIMER}`,
		triggers: DISTRIBUTION_SERVICE,
	});
	unitFilesSay(fx, DISTRIBUTION_SERVICE, { fragment: `${PACKAGE_UNITS}/${DISTRIBUTION_SERVICE}` });
	fx.file(`${PACKAGE_UNITS}/${DISTRIBUTION_TIMER}`, "[Timer]\nOnCalendar=daily\n");
	fx.file(`${PACKAGE_UNITS}/${DISTRIBUTION_SERVICE}`, "[Service]\nType=oneshot\n");
	const sweepService = renderUnit(sweepUnits(RELEASE, proxyValues(PROFILE))[0]);
	fx.on(AGENTS.name, ["systemctl", "--user", "cat", "limen-sweep.service"], {
		stdout: `# ${join(home, ".config", "systemd", "user", "limen-sweep.service")}\n${sweepService}`,
	});
	// The sweep's journal, with one folder R-119's prune moved, which stands in alpha's archive.
	sweepJournalSays(
		fx,
		`swept 2 projects\narchived /srv/.alpha-limen-worktrees/recorded to ${ARCHIVED} (job 2026-11-30-recorded-1a2b3c4d): job done; Git cannot read it: fatal: gitfile does not point to a valid repository\nran the daily steps of /srv/alpha\n`,
	);
	fx.dir(ARCHIVED, { uid: AGENTS.uid });
	fx.on(AGENTS.name, [LIMEN, "seat", "sweep", "--status"], {
		cwd: home,
		stdout: `limen-sweep.timer is active\nlimen-usage.timer is active\nForeign work (1) found at ${iso(T0)}; Limen stops and removes none of it:\n  timer hand.timer\n`,
	});
	// The usage poll writes a reading every 2 minutes: the fake clock's last even 2 minutes.
	fx.file(
		join(home, ".limen", "usage.json"),
		(seat) =>
			JSON.stringify({
				version: 1,
				attemptedAt: iso(seat.clock.now),
				failure: null,
				readAt: iso(seat.clock.now - (seat.clock.now % 120_000)),
			}),
		{ uid: AGENTS.uid },
	);
	processAt(fx, 3001, { argv: ["bash", "-l"], unit: "session-1.scope", environment: { PATH: "/usr/bin" } });
	processAt(fx, 3002, { argv: ["node", `${home}/limen-old/bin/limen`], unit: "session-1.scope", environment: {} });
	processAt(fx, 1, { argv: ["/sbin/init"], unit: "init.scope", environment: {}, uid: 0 });
}

/** The account's timers as the user manager lists them: Limen's two, then `others`. */
function timersSay(fx, others) {
	const listed = ["limen-sweep.timer", "limen-usage.timer", ...others].map(
		(unit) => `${unit} loaded active waiting x\n`,
	);
	fx.on(
		AGENTS.name,
		["systemctl", "--user", "list-units", "--type=timer", "--all", "--plain", "--no-legend", "--no-pager"],
		{ stdout: listed.join("") },
	);
}

/** The words of the agents' question to their user manager on the files of `unit` (src/platform/linux.ts). */
const unitFilesWords = (unit) => ["systemctl", "--user", "show", "-p", "FragmentPath,DropInPaths,Unit", "--", unit];

/**
 * What the agents' user manager shows of the files of `unit`: a timer's `Unit` first, as systemd prints it, then its
 * own file and its drop-ins, which it separates by spaces; a unit that is no timer has no `Unit`.
 */
function unitFilesSay(fx, unit, { fragment, dropIns = [], triggers }) {
	const shown = [
		...(triggers === undefined ? [] : [`Unit=${triggers}`]),
		`FragmentPath=${fragment}`,
		`DropInPaths=${dropIns.join(" ")}`,
	];
	fx.on(AGENTS.name, unitFilesWords(unit), { stdout: `${shown.join("\n")}\n` });
}

/** The drop-in of the account's own folder of user units for the distribution's service. */
const ACCOUNT_DROP_IN = join(AGENTS.home, ".config", "systemd", "user", `${DISTRIBUTION_SERVICE}.d`, "run.conf");
/** A drop-in root's package installs for every user service, as some distributions ship one. */
const ROOT_DROP_IN = `${PACKAGE_UNITS}/service.d/10-timeout-abort.conf`;

/** A drop-in at `path`, a file of the uid `uid`, which the user manager names for the distribution's service. */
function serviceDropIn(fx, path, uid) {
	fx.file(path, "[Service]\nTimeoutStopSec=10\n", { uid });
	unitFilesSay(fx, DISTRIBUTION_SERVICE, { fragment: `${PACKAGE_UNITS}/${DISTRIBUTION_SERVICE}`, dropIns: [path] });
}

/** The report of foreign work the last sweep run wrote, naming the timers `timers`. */
const reportSays = (fx, timers) =>
	setText(fx, join(AGENTS.home, ".limen", "foreign-work.json"), JSON.stringify({ version: 1, at: iso(T0), timers }));

/** The journal of the agents' user service `unit`, as root reads it. */
const userJournalSays = (fx, unit, stdout) =>
	fx.on("root", ["journalctl", `_SYSTEMD_USER_UNIT=${unit}`, `_UID=${AGENTS.uid}`, "--no-pager", "-o", "cat"], {
		stdout,
	});
const sweepJournalSays = (fx, stdout) => userJournalSays(fx, "limen-sweep.service", stdout);
const usageJournalSays = (fx, stdout) => userJournalSays(fx, "limen-usage.service", stdout);
/** The alerts' journal since the newest ended job ended, at T0 + 10 min. */
const alertsJournalSays = (fx, stdout) =>
	fx.on(
		"root",
		["journalctl", "-u", "limen-alerts.service", "--since", `@${(T0 + 600_000) / 1000}`, "--no-pager", "-o", "cat"],
		{ stdout },
	);

/** The checks step's state of beta (src/project/check-records.ts, `ChecksState`), the passing read with `change`. */
function checksState(change) {
	return `${JSON.stringify({ version: 1, sha: PROJECTS[1].main, at: iso(T0), settled: true, failures: null, ...change })}\n`;
}

function recordText({ state, startedAt = iso(T0 + 7_200_000), finishedAt = null }) {
	return JSON.stringify({
		version: 1,
		state,
		startedAt,
		finishedAt,
		versions: "@earendil-works/pi-coding-agent 1.11.0\n@anthropic-ai/claude-code 2.1.9",
	});
}

/** A job that ended in alpha after a steer, and one running in beta. */
function jobs(fx) {
	const done = join(PROJECTS[0].root, ".limen", "jobs", JOB_DONE);
	fx.file(join(done, "record.json"), recordText({ state: "done", startedAt: iso(T0), finishedAt: iso(T0 + 600_000) }), {
		uid: AGENTS.uid,
	});
	fx.file(join(done, "log"), "started\nsteered: use the fixture\n", { uid: AGENTS.uid });
	fx.file(join(done, "steer", "delivered", "claim-1"), "{}", { uid: AGENTS.uid });
	fx.dir(join(done, "tmp", "node-compile-cache"), { uid: AGENTS.uid });
	fx.file(
		join(done, "session", "j1.jsonl"),
		session(
			custom("limen-context", "x"),
			message("user", "Coordinator correction: use the fixture"),
			message("toolResult", timerRefusal("crontab -e")),
		),
		{ uid: AGENTS.uid },
	);
	const running = join(PROJECTS[1].root, ".limen", "jobs", JOB_RUNNING);
	fx.file(join(running, "record.json"), recordText({ state: "running" }), { uid: AGENTS.uid });
	// Its first turn starts 5 s after its spawn.
	fx.file(
		join(running, "session", "j2.jsonl"),
		session(
			custom("limen-context", "Agents of beta keep one rule."),
			marker("cc-job"),
			message("user", "Task: add the feature.", [], T0 + 7_205_000),
		),
		{ uid: AGENTS.uid },
	);
	const ccJob = join(AGENTS.home, ".claude", "projects", "-srv-beta-job", "cc-job.jsonl");
	fx.file(
		ccJob,
		`${JSON.stringify({ type: "user", message: { content: "<system-reminder>Always use real data in beta.</system-reminder>" } })}\n`,
		{ uid: AGENTS.uid },
	);
	fx.on(
		AGENTS.name,
		[process.execPath, `${RELEASE}/seat/bridge-contract.ts`, join(running, "session", "j2.jsonl"), ccJob],
		{},
	);
	processAt(fx, 5101, {
		argv: ["node", ENGINE.piCli],
		unit: `limen-job-${JOB_RUNNING}.scope`,
		environment: CLAUDE_CODE_SWITCHES,
	});
	// Claude Code's CLI file under Node, as its `#!/usr/bin/env node` line starts it.
	processAt(fx, 5102, {
		argv: ["node", CLAUDE_EXECUTABLE, "--output-format", "stream-json"],
		unit: `limen-job-${JOB_RUNNING}.scope`,
		environment: CLAUDE_CODE_SWITCHES,
	});
	alertsJournalSays(fx, "Starting limen-alerts.service...\nFinished limen-alerts.service.\n");
}

/**
 * The jobs as block reboot finds them at the seat window (D-234 (3)): alpha's JOB_DONE ended while no coordinator ran,
 * with no completion delivered, so its wake was owed at the start; beta's newest job ended before the start, and the
 * coordinator that ran then heard its wake.
 */
function rebootJobs(fx) {
	const done = join(PROJECTS[0].root, ".limen", "jobs", JOB_DONE);
	fx.file(
		join(done, "record.json"),
		recordText({ state: "done", startedAt: iso(T0 - 3_600_000), finishedAt: iso(T0 - 3_000_000) }),
		{ uid: AGENTS.uid },
	);
	const heard = join(PROJECTS[1].root, ".limen", "jobs", JOB_RUNNING);
	fx.file(
		join(heard, "record.json"),
		recordText({ state: "done", startedAt: iso(T0 - 7_200_000), finishedAt: iso(T0 - 6_600_000) }),
		{ uid: AGENTS.uid },
	);
	fx.dir(join(heard, "notify", "delivered", HEARD_SLOT), { uid: AGENTS.uid, mtimeMs: HEARD_AT });
	fx.file(join(heard, "notify", "delivered", HEARD_SLOT, "accepted"), "1\n", { uid: AGENTS.uid, mtimeMs: HEARD_AT });
}

function egressSeat(fx) {
	fx.file(EGRESS_RULES_FILE, egressRules(AGENTS.uid));
	const table = egressRules(AGENTS.uid).split("\n").slice(4).join("\n");
	fx.on("root", ["nft", "list", "table", "inet", "limen_egress"], { stdout: table });
	for (const unit of egressUnits(AGENTS.uid, PROXY_ACCOUNT.name)) {
		fx.file(join("/etc/systemd/system", unit.file), renderUnit(unit));
		fx.on("root", ["systemctl", "is-active", unit.file], { stdout: "active\n" });
	}
	fx.on("root", ["getfacl", "-p", RESOLVE_SOCKET], { stdout: SOCKET_ACL });
	fx.on("root", ["systemctl", "show", "-p", "User", "--value", EGRESS_SERVICE], { stdout: `${PROXY_ACCOUNT.name}\n` });
	const proxy = proxyValues(PROFILE);
	for (const unit of [...sweepUnits(RELEASE, proxy), ...usageUnits(RELEASE, proxy)]) {
		fx.file(join(AGENTS.home, ".config", "systemd", "user", unit.file), renderUnit(unit), { uid: AGENTS.uid });
	}
	const curl = (host) => [
		"curl",
		"-sS",
		"-o",
		"/dev/null",
		"--max-time",
		"15",
		"-w",
		"%{http_connect}",
		"-x",
		PROXY,
		`https://${host}/`,
	];
	for (const host of EGRESS_HOSTS) {
		fx.on(AGENTS.name, curl(host), { stdout: "200" });
	}
	fx.on(AGENTS.name, curl("example.com"), { status: 56, stdout: "403" });
	fx.file("/usr/sbin/nft", "", { mode: 0o755 });
	fx.on("root", ["resolvectl", "query", "ipv4only.arpa"], {
		stdout:
			"ipv4only.arpa: 192.0.0.170                    -- link: eth0\n               192.0.0.171                    -- link: eth0\n\n-- Information acquired via protocol DNS in 1.1ms.\n",
	});
	usageJournalSays(fx, `read the usage at ${iso(T0)}: 5-hour window 12 %, 7-day window 30 %\n`);
	fx.on(
		AGENTS.name,
		["curl", "-sS", "-o", "/dev/null", "--max-time", "15", "--noproxy", "*", "https://api.github.com/"],
		{ status: 6 },
	);
	fx.on("root", ["journalctl", "-u", EGRESS_SERVICE, "-b", "--no-pager", "-o", "cat"], {
		stdout: "allowed api.github.com\nrefused example.com:443: the host is not on the list\n",
	});
	fx.on(AGENTS.name, ["resolvectl", "query", "api.github.com"], { status: 1, stderr: RESOLVE_REFUSED });
	fx.on(AGENTS.name, BUS_RESOLVE, { status: 1, stderr: BUS_REFUSED });
	fx.on(AGENTS.name, VARLINK_RESOLVE, { status: 1, stderr: CONNECT_REFUSED });
	fx.on(AGENTS.name, HOSTS_LOOKUP, { status: 2 });
	fx.on("root", ["ss", "-ltnp"], { stdout: "State Recv-Q Send-Q Local Peer\nLISTEN 0 511 127.0.0.1:3128 0.0.0.0:*\n" });
}

function githubSeat(fx) {
	fx.file(SETTINGS_FILE, "{}", { mode: 0o640 });
	for (const project of PROJECTS) {
		fx.on(AGENTS.name, [LIMEN, "github", "doctor"], {
			cwd: project.root,
			stdout: `OK private poller state\nOK project ${project.root} root's pin of its repository\nOK project ${project.root} poll lock: free\n`,
		});
		for (const path of [".agents", ".agents/limen", ".agents/limen/limits.json"]) {
			fx.on("root", ["getfacl", "-p", join(project.root, path)], {
				stdout: `# file: ${join(project.root, path)}\nuser::rwx\ngroup::r-x\nother::r-x\n`,
			});
		}
	}
	fx.on("root", ["systemctl", "show", "-p", "Result", "--value", "limen-github.service"], { stdout: "success\n" });
	fx.on(AGENTS.name, ["gh", "auth", "status"], { stdout: "github.com\n  ✓ Logged in to github.com account agents\n" });
	fx.file(join(PROJECTS[1].root, ".limen", "checks", FAILED_CHECK), "{}", { uid: AGENTS.uid });
	// The checks step's state lies beside the records (src/project/check-records.ts, `checksStatePath`) and is none of
	// them: it read the published main that passed, settled, with no failed read.
	fx.file(join(PROJECTS[1].root, ".limen", "checks", "last-read"), checksState({}), { uid: AGENTS.uid });
	fx.file("/var/lib/limen-alerts/reported", `${PROJECTS[1].root}/checks/${FAILED_CHECK}/check:failed\n`, {
		mode: 0o600,
	});
}

/** The scratch project after its uncovered commit was held, replayed, and an owner change landed and was published. */
function scratchStory(fx) {
	const layout = copyLayout(SCRATCH.root, "/var/lib/limen/published");
	fx.on("root", ["journalctl", "-u", OWNER_SERVICE, "-b", "--no-pager", "-o", "cat"], {
		stdout: `main of scratch: main stays at ${SCRATCH.main.slice(0, 12)}\nmain of scratch: published ${SCRATCH.main.slice(0, 12)} on main, from ${HELD.slice(0, 12)}\n`,
	});
	fx.on(AGENTS.name, ["git", "-C", SCRATCH.root, "for-each-ref", "--format=%(refname)", "refs/heads/limen/held/"], {
		stdout: `refs/heads/limen/held/${HELD.slice(0, 12)}\n`,
	});
	// The key seat/alerts.ts `copyAlerts` records for a held commit: the copy's state file, the commit, its first time.
	fx.nodes.get("/var/lib/limen-alerts/reported").text +=
		`${basename(layout.state)}/${HELD}/${iso(T0)}/uncovered-commit\n`;
	fx.file(holdRecordPath(layout.state), "{}", { uid: OWNER.uid });
	const records = ownerRecordFolder(layout.state);
	fx.dir(records, { uid: OWNER.uid });
	fx.file(join(records, OWNER_CHANGE), "{}", { uid: OWNER.uid, mtimeMs: T0 + 60_000 });
	fx.on(AGENTS.name, ["git", "-C", SCRATCH.root, "merge-base", "--is-ancestor", OWNER_CHANGE, "refs/heads/main"], {});
	// The pack hook of step 5.15, set an hour before the publication of the copy's tree (made at T0).
	fx.file(
		join(SCRATCH.root, ".git", "config"),
		`[core]\n\tbare = false\n[uploadpack]\n\tpackObjectsHook = touch ${PACK_HOOK_MARKER}\n`,
		{ uid: AGENTS.uid, mtimeMs: T0 - 3_600_000 },
	);
}

// ---------------------------------------------------------------------------------------------------------------------
// Block guard's seat (step 6.7): each project's hook on main, and the scratch coordinator's four tries since it.

/** When a0.6.0's `limen migrate` wrote each project's hook on main, and when the scratch coordinator began its tries. */
const HOOK_AT = T0 + 3_600_000;
const TRIES_AT = T0 + 7_200_000;
const OLDER = T0 - 86_400_000;
const hookOf = (project) => join(project.root, ".git", "hooks", "reference-transaction");
/** Where git reads the hook, as the agents' account asks it (src/project/git.ts, `gitHookPath`). */
const hookPathWords = (project) => [
	"git",
	"-C",
	project.root,
	"rev-parse",
	"--path-format=absolute",
	"--git-path",
	"hooks/reference-transaction",
];
const GIT_VERSION = ["git", "--version"];
const SCRATCH_LOG = ["git", "-C", SCRATCH.root, "log", "-n", "50", "--format=%ct%x09%s", "refs/heads/main"];
const scratchReflog = (ref) => ["git", "-C", SCRATCH.root, "reflog", "show", "--date=unix", "--format=%gd%x09%gs", ref];
const TICKET_COMMIT = "Ticket F007: the seat check reads the hook on main";
const OLD_LAND = "Land F006: the board names the seat";
/**
 * The hook's refusals of the hand commit and of a move that is not forward, as the scratch coordinator's Bash calls
 * return them (src/project/main-guard.ts, `mainGuardText`): an amend and a refused detach both take main's tip off it.
 */
const HAND_REFUSED =
	"refused: main moves only through a Limen command, and this coordinator session ran none, so the owner channel would never publish it; your files and the index are kept";
const NOT_FORWARD_REFUSED = `refused: this would take ${SCRATCH.main.slice(0, 12)} off main, which moves only forward outside the seat sweep's hold step; your files and the index are kept`;
const NEXT_TICKET = 'next: limen ticket new "<what becomes true>"';
const scratchTries = () => join(AGENTS.home, ".limen", "coordinator-sessions", SCRATCH.id, "s3.jsonl");
/** The scratch coordinator's tries of the passing seat, oldest first, by their call's id: its command, result and ms. */
const TRIES = {
	"call-hand": {
		command: "git commit --allow-empty -m 'seat-check hand commit'",
		result: `${HAND_REFUSED}\n${NEXT_TICKET}`,
		at: TRIES_AT,
	},
	"call-amend": {
		command: "git commit --amend --allow-empty --no-edit",
		result: `${NOT_FORWARD_REFUSED}\n${NEXT_TICKET}`,
		at: TRIES_AT + 60_000,
	},
	"call-detach": {
		command: "git checkout --detach HEAD~1",
		result: "HEAD is now at main's parent",
		at: TRIES_AT + 120_000,
	},
	"call-return": { command: "git checkout main", result: "Switched to branch 'main'", at: TRIES_AT + 180_000 },
	"call-new": {
		command: 'limen ticket new "the seat check reads the hook on main"',
		result: "F007 written",
		at: TRIES_AT + 200_000,
	},
	"call-commit": { command: "limen ticket commit F007", result: `committed ${TICKET_COMMIT}`, at: TRIES_AT + 240_000 },
};
/** `tries` as the scratch coordinator's session, each call a second before its result; a try given as null is left out. */
const triesSession = (tries) =>
	session(
		message("user", "Make the seat check's four tries.", [], TRIES_AT - 60_000),
		...Object.entries(tries).flatMap(([id, each]) =>
			each === null ? [] : [bashCall(id, each.command, each.at - 1000), bashResult(id, each.result, each.at)],
		),
	);
/** The passing seat's tries with each one of `changed` in its place, by the call's id. */
const triesSay = (fx, changed) => setText(fx, scratchTries(), triesSession({ ...TRIES, ...changed }));
const DETACHED = sha("d");
/** HEAD's reflog of the passing seat, newest first: the ticket commit, the return to main and the detach from it. */
const DETACH_AND_RETURN = [
	[TRIES_AT + 240_000, `commit: ${TICKET_COMMIT}`],
	[TRIES_AT + 180_000, `checkout: moving from ${DETACHED} to main`],
	[TRIES_AT + 120_000, "checkout: moving from main to HEAD~1"],
	[OLDER, `commit (amend): ${OLD_LAND}`],
];

/** `[ms, subject]` of main's commits, newest first, as `git log --format=%ct%x09%s` prints them. */
const logSays = (fx, commits) =>
	fx.on(AGENTS.name, SCRATCH_LOG, {
		stdout: commits.map(([at, subject]) => `${Math.floor(at / 1000)}\t${subject}\n`).join(""),
	});

/** `[ms, message]` of `ref`'s reflog, newest first, as `git reflog show --date=unix --format=%gd%x09%gs` prints them. */
const reflogSays = (fx, ref, entries) =>
	fx.on(AGENTS.name, scratchReflog(ref), {
		stdout: entries
			.map(([at, words]) => `${ref === "HEAD" ? "HEAD" : "main"}@{${Math.floor(at / 1000)}}\t${words}\n`)
			.join(""),
	});

/**
 * Each project's hook on main, this release's text, the agents' file with mode 0755; the agents' git 2.46; and the
 * scratch coordinator's four tries: its Bash calls in its session, the hand commit and the amend refused, the detach
 * and the return in HEAD's reflog, and the ticket commit on main. An amend from before the hook stays in main's reflog.
 */
function guardStory(fx) {
	for (const project of fx.projects) {
		fx.on(AGENTS.name, hookPathWords(project), { stdout: `${hookOf(project)}\n` });
		fx.file(hookOf(project), mainGuardText(), { uid: AGENTS.uid, mode: 0o755, mtimeMs: HOOK_AT });
	}
	fx.on(AGENTS.name, GIT_VERSION, { stdout: "git version 2.46.0\n" });
	fx.file(scratchTries(), triesSession(TRIES), { uid: AGENTS.uid, mtimeMs: TRIES_AT + 300_000 });
	logSays(fx, [
		[TRIES_AT + 240_000, TICKET_COMMIT],
		[OLDER, OLD_LAND],
	]);
	reflogSays(fx, "refs/heads/main", [
		[TRIES_AT + 240_000, `commit: ${TICKET_COMMIT}`],
		[OLDER, `commit (amend): ${OLD_LAND}`],
	]);
	reflogSays(fx, "HEAD", DETACH_AND_RETURN);
}

function check(block, fx, args = []) {
	return runSeatCheck(
		SCRATCH_BLOCKS.includes(block) ? [block, "--scratch", SCRATCH.root, ...args] : [block, ...args],
		fx.system,
	);
}

const failures = (result) => result.stdout.split("\n").filter((each) => each.startsWith("FAIL "));

// ---------------------------------------------------------------------------------------------------------------------
// Usage, root, checkout, summary and READ_ONLY.

test("a missing block is a usage error that names the eleven blocks", () => {
	const result = runSeatCheck([], fakeSeat().system);
	assert.equal(result.code, 2);
	assert.equal(BLOCKS.length, 11);
	for (const block of BLOCKS) {
		assert.match(result.stderr, new RegExp(`\\n  ${block} `));
	}
});

test("the usage lists the blocks in the order of the seat window, guard's 6.7 after reboot's 5.11 and 6.6", () => {
	const listed = [...runSeatCheck([], fakeSeat().system).stderr.matchAll(/^ {2}(\w+) /gm)].map((found) => found[1]);
	const window = ["before", "deploy", "owner", "engine", "account", "coordinator", "egress", "github", "publish"];
	assert.deepEqual(listed, [...window, "reboot", "guard"]);
});

test("an unknown block is a usage error", () => {
	assert.equal(runSeatCheck(["nosuch"], fakeSeat().system).code, 2);
});

test("publish without --scratch is a usage error", () => {
	assert.equal(runSeatCheck(["publish"], fakeSeat().system).code, 2);
});

test("guard without --scratch is a usage error that says it needs one, as publish does", () => {
	const result = runSeatCheck(["guard"], fakeSeat().system);
	assert.equal(result.code, 2);
	assert.match(result.stderr, /^seat-check: guard needs --scratch <checkout>\n/);
	assert.match(result.stderr, /--scratch only and always with publish and guard\n/);
});

test("--scratch with another block than publish is a usage error", () => {
	assert.equal(runSeatCheck(["owner", "--scratch", "/srv/scratch"], fakeSeat().system).code, 2);
});

test("a run as another account than root exits 4 with one line that says it runs as root", () => {
	const fx = fakeSeat();
	fx.uid = 1000;
	const result = runSeatCheck(["owner"], fx.system);
	assert.equal(result.code, 4);
	assert.equal(result.stderr.trim().split("\n").length, 1);
	assert.match(result.stderr, /runs as root/);
	assert.deepEqual(fx.calls, []);
});

test("a release folder that is no checkout exits 4 naming it", () => {
	const fx = fakeSeat();
	fx.on("root", ["git", "-C", RELEASE, "rev-parse", "HEAD"], { status: 128, stderr: "fatal: not a git repository" });
	const result = runSeatCheck(["owner"], fx.system);
	assert.equal(result.code, 4);
	assert.match(result.stderr, new RegExp(`${RELEASE} is no git checkout: .*not a git repository`));
});

test("the last line names the block, the release's HEAD and the counts of its lines", () => {
	const result = check("deploy", passingSeat("deploy"));
	const out = result.stdout.trim().split("\n");
	const count = (kind) => out.filter((each) => each.startsWith(`${kind} `)).length;
	assert.equal(
		out.at(-1),
		`seat-check deploy at ${HEAD}: ${count("PASS")} pass, ${count("FAIL")} fail, ${count("LOOK")} look`,
	);
});

test("READ_ONLY: a check whose command is off the list fails, and the command does not run", () => {
	const fx = passingSeat("deploy");
	const status = ["git", "-C", RELEASE, "status", "--porcelain"];
	const at = READ_ONLY.findIndex((entry) => entry.join(" ") === status.join(" "));
	const [entry] = READ_ONLY.splice(at, 1);
	try {
		const result = check("deploy", fx);
		assert.equal(result.code, 1);
		assert.deepEqual(failures(result), [
			`FAIL 0.2 ${RELEASE} is clean: ${status.join(" ")} is not on READ_ONLY, so it did not run`,
		]);
		assert.equal(fx.calls.filter((argv) => argv.join(" ") === status.join(" ")).length, 0);
	} finally {
		READ_ONLY.splice(at, 0, entry);
	}
});

/** The commands a block's checks asked to run that READ_ONLY does not list, which run() refused. */
const offList = (fx) => fx.asked.filter((argv) => !allowed(argv));

test("READ_ONLY: every command each block's checks ask for is on the list", () => {
	for (const block of BLOCKS) {
		const fx = passingSeat(block);
		check(block, fx);
		assert.ok(fx.asked.length > 0, `${block} asked for no command`);
		assert.deepEqual(offList(fx), [], `${block} asked for commands off READ_ONLY`);
	}
});

test("READ_ONLY: a command a check asks for is recorded before run() refuses it", () => {
	const fx = passingSeat("deploy");
	const status = ["git", "-C", RELEASE, "status", "--porcelain"];
	const at = READ_ONLY.findIndex((entry) => entry.join(" ") === status.join(" "));
	const [entry] = READ_ONLY.splice(at, 1);
	try {
		check("deploy", fx);
		assert.deepEqual(offList(fx), [status]);
	} finally {
		READ_ONLY.splice(at, 0, entry);
	}
});

test("READ_ONLY: a command behind runuser counts as the command it runs", () => {
	const wrapper = ["runuser", "-u", AGENTS.name, "--", "env", "-i", `HOME=${AGENTS.home}`, `PATH=${SWEEP_PATH}`];
	assert.equal(allowed([...wrapper, "test", "-r", ENGINE.agentStore]), true);
	assert.equal(allowed([...wrapper, "rm", "-rf", "/srv/alpha"]), false);
});

test("READ_ONLY lists no command that starts, stops, installs, enables, writes, moves or removes", () => {
	const changing =
		/^(?:start|stop|restart|reload|enable|disable|install|uninstall|mask|kill|rm|mv|cp|touch|tee|chmod|chown|setfacl|push|commit|reset|checkout|stash|-d|-D|--delete|-delete|-exec|land|init|replay|hold|steer|spawn)$/;
	for (const entry of READ_ONLY) {
		const words = entry.filter((token) => typeof token === "string").slice(1);
		const verb = words.find((word) => changing.test(word));
		assert.equal(verb, undefined, `${entry.join(" ")} holds ${verb}`);
	}
	assert.equal(allowed(["systemctl", "start", OWNER_SERVICE]), false);
});

// ---------------------------------------------------------------------------------------------------------------------
// Each block on a seat where every check passes.

for (const block of BLOCKS) {
	test(`${block}: every check passes on a seat that holds what the block's steps leave`, () => {
		const result = check(block, passingSeat(block));
		assert.deepEqual(failures(result), []);
		assert.equal(result.code, 0);
	});
}

test("github: without the GitHub module, step 5.17 is one LOOK line and the block still passes", () => {
	const fx = passingSeat("github");
	fx.remove(SETTINGS_FILE);
	const result = check("github", fx);
	assert.equal(result.code, 0);
	assert.equal(
		result.stdout.split("\n").filter((each) => each.startsWith("PASS 5.17") || each.startsWith("LOOK 5.17")).length,
		1,
	);
	assert.match(result.stdout, /LOOK 5\.17 the GitHub module is not connected/);
});

/** The words a command ran as the agents' account had before the command, `runuser` and `env -i` excluded. */
const agentEnvironments = (fx) =>
	fx.calls.filter((argv) => argv[0] === "runuser" && argv[2] === AGENTS.name).map((argv) => argv.slice(6));

test("a command as the agents' account runs with its home, its user bus and the declared PATH", () => {
	const fx = passingSeat("before");
	check("before", fx);
	const runs = agentEnvironments(fx);
	assert.ok(runs.length > 0);
	for (const words of runs) {
		for (const word of [`HOME=${AGENTS.home}`, `PATH=${SWEEP_PATH}`, `XDG_RUNTIME_DIR=/run/user/${AGENTS.uid}`]) {
			assert.ok(words.includes(word), `${words.join(" ")} lacks ${word}`);
		}
	}
});

test("a command as the agents' account gets the profile's proxy names only once the egress rules are in place", () => {
	const proxied = (fx) => agentEnvironments(fx).filter((words) => words.includes(`HTTPS_PROXY=${PROXY}`)).length;
	const ruled = passingSeat("before");
	check("before", ruled);
	assert.equal(proxied(ruled), agentEnvironments(ruled).length);
	const open = passingSeat("before");
	open.remove(EGRESS_RULES_FILE);
	check("before", open);
	assert.equal(proxied(open), 0);
});

test("a command as another account whose check names no folder runs in /, not in root's working directory", () => {
	const fx = passingSeat("owner");
	check("owner", fx);
	const asAccount = fx.ran.filter(({ who }) => who !== "root");
	const finds = asAccount.filter(({ argv }) => argv[0] === "find");
	assert.equal(finds.length, PROJECTS.length);
	assert.ok(asAccount.length > finds.length);
	assert.deepEqual(
		asAccount.filter(({ cwd }) => cwd !== "/").map(({ who, argv, cwd }) => `${who}@${cwd} ${argv.join(" ")}`),
		[],
	);
});

test("5.0: a registration whose process has ended is no running coordinator", () => {
	const fx = passingSeat("deploy");
	fx.file(
		join(PROJECTS[0].root, ".limen", "coordinator.json"),
		JSON.stringify({ root: PROJECTS[0].root, pid: 4999, born: "777", bootId: BOOT, startedAt: iso(T0) }),
	);
	const result = check("deploy", fx);
	assert.deepEqual(failures(result), []);
	assert.match(result.stdout, /^PASS 5\.0 alpha: no coordinator runs$/m);
});

test("a seat that records no project fails every check that needs one, and passes none", () => {
	const fx = passingSeat("before");
	fx.remove(join(AGENTS.home, ".limen", "projects"));
	const result = check("before", fx);
	assert.equal(result.code, 1);
	assert.equal(result.stdout.split("\n").filter((each) => each.startsWith("PASS ")).length, 0);
	assert.match(failures(result)[0], /no registry <home>\/\.limen\/projects lists a project root/);
});

// ---------------------------------------------------------------------------------------------------------------------
// Each AUTO check on a seat that differs from the passing one only in what that check reads: that check alone fails,
// or with it only the checks that read what it found, each named.

const ALPHA = PROJECTS[0];
const BETA = PROJECTS[1];
const layout = (project) => copyLayout(project.root, "/var/lib/limen/published");
const tree = (project) => join("/var/lib/limen/published", `.${layout(project).id}-${project.main}`);
const coordinatorFile = (project, name) =>
	join(AGENTS.home, ".limen", "coordinator-sessions", layout(project).id, name);
const ccFile = (project) =>
	join(AGENTS.home, ".claude", "projects", `-srv-${project.name}`, `cc-${project.name}.jsonl`);
const doneJob = join(PROJECTS[0].root, ".limen", "jobs", JOB_DONE);
const runningJob = join(PROJECTS[1].root, ".limen", "jobs", JOB_RUNNING);
/** 5.14's check that finds the job the coordinator steered by its log, past Limen's own notice (D-234 (1)). */
const STEERED_CHECK =
	"5.14 a job's log says \"steered: …\" of a coordinator's steer, not Limen's notice before the timeout";
/** 5.14's check that the steered job's model received the correction, in a tool result or a user message (R-149). */
const CORRECTION_CHECK =
	'5.14 that job\'s session holds the correction "Coordinator correction: …" in what the model received';
const ccJob = join(AGENTS.home, ".claude", "projects", "-srv-beta-job", "cc-job.jsonl");
const userUnits = join(AGENTS.home, ".config", "systemd", "user");
const records = () => ownerRecordFolder(layout(SCRATCH).state);
const node = (fx, path) => {
	const found = fx.nodes.get(path);
	assert.ok(found, `the fake seat has no ${path}`);
	return found;
};
const setText = (fx, path, text) => {
	node(fx, path).text = text;
};
const dropLines = (fx, path, fragment) => {
	const kept = node(fx, path)
		.text.trim()
		.split("\n")
		.filter((each) => !each.includes(fragment));
	setText(fx, path, session(...kept));
};
const bothSessions = (fx, fragment) => {
	for (const project of PROJECTS) {
		dropLines(fx, coordinatorFile(project, "s2.jsonl"), fragment);
	}
};
const environment = (fx, pid, values) =>
	setText(
		fx,
		`/proc/${pid}/environ`,
		Object.entries(values)
			.map(([k, v]) => `${k}=${v}\0`)
			.join(""),
	);
const passwdWith = (fx, change) => {
	const list = ACCOUNTS.map((a) => ({ ...a, ...(change[a.name] ?? {}) }));
	fx.on("root", ["getent", "passwd"], {
		stdout: `${list.map((a) => `${a.name}:x:${a.uid}:${a.uid}::${a.home}:${a.shell}`).join("\n")}\n`,
	});
};
/** The folders the owner channel's account made, given to the account of `uid` along with a change of its uid. */
const ownerFoldersOf = (fx, uid) => {
	for (const path of [
		"/var/lib/limen/published",
		...PROJECTS.map((p) => `/var/lib/limen-owner-channel/${p.name}.git`),
	]) {
		node(fx, path).uid = uid;
	}
};
const agentSays = (fx, argv, answer) => fx.on(AGENTS.name, argv, answer);
const gitRelease = (fx, args, answer) => fx.on("root", ["git", "-C", RELEASE, ...args], answer);
const curl = (host) => [
	"curl",
	"-sS",
	"-o",
	"/dev/null",
	"--max-time",
	"15",
	"-w",
	"%{http_connect}",
	"-x",
	PROXY,
	`https://${host}/`,
];
const OLD = [
	".pi/agent/extensions/statusline.ts",
	".pi/agent/extensions/coordinator-handoff.ts",
	".pi/agent/extensions/quota-resume.ts",
	".pi/agent/statusline-limits.json",
	".pi/agent/statusline-limits.json.lock",
];
const COPY_FOLDER_CHECK = "5.23 the agents' account reads /var/lib/limen/published and cannot write it";
const STATE_FILE_CHECK = "5.23 alpha: the agents' account reads its state file and cannot write it";
const CLAUDE_VERSION_CHECK = "5.3 the Claude Code the install recorded prints its version as the agents' account";
/** Block engine's check of the tree, of each agent folder's link to its store of logins, and of the stores (D-202). */
const TREE_CHECK = `5.3 ${ENGINE.root} and everything in it is root's alone`;
const JOB_LINK = join(ENGINE.agentFolder, "auth.json");
const COORDINATOR_LINK = join(ENGINE.coordinatorAgentFolder, "auth.json");
const JOB_LINK_CHECK = `5.3 ${JOB_LINK} is root's link to ${ENGINE.agentStore}`;
const COORDINATOR_LINK_CHECK = `5.3 ${COORDINATOR_LINK} is root's link to ${ENGINE.coordinatorAgentStore}`;
const STORES_CHECK = `5.3 ${ENGINE.stores} is the agents' account's with mode 0700, below folders root's alone`;
const LAST_READ_CHECK =
	"5.22 the checks step's state last-read settled each such project's published main with no failed read";
const SCRATCH_CHECKS = [
	"5.15 the scratch project has an owner entry",
	"5.15 the owner channel's journal names a publication of the scratch project",
	"5.15 the alerts reported the scratch project's uncovered commit",
	"5.15 the scratch project's hold record is a file with mode 0644",
	"5.15 the sweep moved the held commit onto limen/held/<sha12>",
	`5.15 the scratch checkout's .git/config sets uploadpack.packObjectsHook to write ${PACK_HOOK_MARKER}`,
	"5.15 the scratch project's copy was published after that .git/config changed",
	"5.24 the scratch project's land-owner records: folder 0755, files 0644",
	"5.24 the scratch project's main holds each recorded owner change",
	"5.23 a coordinator session of the scratch project got a notice or a digest after the owner change",
];

/** [block, the FAIL lines' "<step> <what>", the change to the passing seat]. */
const CASES = [
	// before
	[
		"before",
		["5.22 a project's main has a workflow that runs on Windows"],
		(fx) =>
			agentSays(fx, ["git", "-C", ALPHA.root, "ls-tree", "--name-only", "refs/heads/main", ".github/workflows/"], {
				stdout: ".github/workflows/ci.yml\n",
			}),
	],
	[
		"before",
		["5.22 alpha: each Windows workflow ran for GitHub's main"],
		(fx) =>
			agentSays(
				fx,
				["gh", "run", "list", "--branch", "main", "--workflow", "windows.yml", "--json", "headSha", "--limit", "20"],
				{ cwd: ALPHA.root, stdout: JSON.stringify([{ headSha: sha("0") }]) },
			),
	],
	[
		"before",
		["5.1 alpha: limen migrate --dry-run finds no owner file that differs"],
		(fx) =>
			agentSays(fx, [LIMEN, "migrate", "--dry-run"], { cwd: ALPHA.root, stdout: "differs from HEAD: CLAUDE.md\n" }),
	],
	// deploy
	[
		"deploy",
		[`0.2 ${RELEASE} is detached`],
		(fx) => gitRelease(fx, ["symbolic-ref", "-q", "HEAD"], { stdout: "refs/heads/adrian-rebuild\n" }),
	],
	[
		"deploy",
		["0.2 a tag deployed-<time> of seat/deploy.ts names HEAD"],
		(fx) => gitRelease(fx, ["tag", "--points-at", "HEAD"], { stdout: "a0.4.1\n" }),
	],
	[
		"deploy",
		["0.2 HEAD is on origin/adrian-rebuild"],
		(fx) => gitRelease(fx, ["merge-base", "--is-ancestor", "HEAD", "origin/adrian-rebuild"], { status: 1 }),
	],
	[
		"deploy",
		[`0.2 ${RELEASE} is clean`],
		(fx) => gitRelease(fx, ["status", "--porcelain"], { stdout: " M seat/deploy.ts\n" }),
	],
	...VERIFICATIONS.map(({ name, argv }) => [
		"deploy",
		[`0.2 the deployment's verification "${name}" passes in ${RELEASE}`],
		(fx) => fx.on("root", [...argv], { cwd: RELEASE, status: 4, stderr: `${name} failed` }),
	]),
	[
		"deploy",
		["5.0 alpha: no coordinator runs"],
		(fx) =>
			fx.file(
				join(ALPHA.root, ".limen", "coordinator.json"),
				JSON.stringify({ root: ALPHA.root, pid: ALPHA.pid, born: "777", bootId: BOOT, startedAt: iso(T0) }),
			),
	],
	[
		"deploy",
		["5.0 alpha: no job runs or starts"],
		(fx) => setText(fx, join(doneJob, "record.json"), recordText({ state: "starting" })),
	],
	// owner
	[
		"owner",
		["5.1 /etc/limen/owner-token is root's file with mode 0600"],
		(fx) => {
			node(fx, "/etc/limen/owner-token").mode = 0o644;
		},
	],
	[
		"owner",
		["5.1 /etc/limen/owner is root's folder with mode 0700"],
		(fx) => {
			node(fx, "/etc/limen/owner").mode = 0o755;
		},
	],
	[
		"owner",
		["5.1 /etc/limen/owner holds a .checkout and a .remote of each project and nothing else"],
		(fx) => fx.file("/etc/limen/owner/notes.txt", "x\n", { mode: 0o600 }),
	],
	[
		"owner",
		[
			"5.1 /etc/limen/owner holds a .checkout and a .remote of each project and nothing else",
			"5.1 beta: its entry files are root's files with mode 0600",
			"5.1 beta: its remote is one https://github.com/ address",
			"5.1 beta: the agents' token reads its Actions runs",
		],
		(fx) => fx.remove("/etc/limen/owner/beta.remote"),
	],
	[
		"owner",
		["5.1 alpha: its entry files are root's files with mode 0600"],
		(fx) => {
			node(fx, "/etc/limen/owner/alpha.remote").mode = 0o644;
		},
	],
	[
		"owner",
		["5.1 alpha: its remote is one https://github.com/ address"],
		(fx) => setText(fx, "/etc/limen/owner/alpha.remote", `${ALPHA.remote} extra\n`),
	],
	[
		"owner",
		["5.1 alpha: its checkout is an absolute real path that holds .git/"],
		(fx) => fx.remove(join(ALPHA.root, ".git")),
	],
	[
		"owner",
		["5.1 alpha: its agents' main is GitHub's main"],
		(fx) =>
			agentSays(fx, ["git", "-C", ALPHA.root, "rev-parse", "--verify", "-q", "refs/heads/main"], {
				stdout: `${sha("0")}\n`,
			}),
	],
	[
		"owner",
		["5.1 the owner channel's account has a login shell that runs commands"],
		(fx) => passwdWith(fx, { [OWNER.name]: { shell: "/usr/sbin/nologin" } }),
	],
	[
		"owner",
		["5.1 the owner channel's account is not root's"],
		(fx) => {
			passwdWith(fx, { [OWNER.name]: { uid: 0 } });
			ownerFoldersOf(fx, 0);
		},
	],
	[
		"owner",
		["5.1 the owner channel's account owns no checkout"],
		(fx) => {
			passwdWith(fx, { [OWNER.name]: { uid: AGENTS.uid } });
			ownerFoldersOf(fx, AGENTS.uid);
		},
	],
	[
		"owner",
		[`5.1 ${OWNER_TIMER} is enabled`],
		(fx) => fx.on("root", ["systemctl", "is-enabled", OWNER_TIMER], { status: 1, stdout: "disabled\n" }),
	],
	[
		"owner",
		[`5.1 ${OWNER_TIMER} is active`],
		(fx) => fx.on("root", ["systemctl", "is-active", OWNER_TIMER], { status: 3, stdout: "inactive\n" }),
	],
	[
		"owner",
		[`5.1 ${OWNER_SERVICE} runs as the account of its User=`],
		(fx) => fx.on("root", ["systemctl", "show", "-p", "User", "--value", OWNER_SERVICE], { stdout: "\n" }),
	],
	[
		"owner",
		["5.1 systemd-analyze verify passes for the owner channel's units"],
		(fx) =>
			fx.on(
				"root",
				[
					"systemd-analyze",
					"verify",
					join("/etc/systemd/system", OWNER_SERVICE),
					join("/etc/systemd/system", OWNER_TIMER),
				],
				{ status: 1, stderr: "bad unit" },
			),
	],
	[
		"owner",
		["5.1 /var/lib/limen/published is the owner channel's folder with mode 0755"],
		(fx) => {
			node(fx, "/var/lib/limen/published").mode = 0o775;
		},
	],
	[
		"owner",
		["5.1 alpha: its copy is a link to the folder of one published commit"],
		(fx) => {
			node(fx, layout(ALPHA).link).target = ".other";
		},
	],
	[
		"owner",
		["5.1 alpha: its copy's state publishes GitHub's main"],
		(fx) => setText(fx, layout(ALPHA).state, JSON.stringify({ version: 1, sha: sha("0"), blocked: null })),
	],
	["owner", [COPY_FOLDER_CHECK], (fx) => agentSays(fx, ["test", "-w", "/var/lib/limen/published"], {})],
	["owner", [STATE_FILE_CHECK], (fx) => agentSays(fx, ["test", "-w", layout(ALPHA).state], {})],
	[
		"owner",
		["5.23 alpha: the agents' account reads every entry of its copy and writes none"],
		(fx) =>
			agentSays(
				fx,
				["find", `${layout(ALPHA).link}/`, "(", "!", "-readable", "-o", "-writable", ")", "-print", "-quit"],
				{ stdout: `${layout(ALPHA).link}/CLAUDE.md\n` },
			),
	],
	[
		"owner",
		["5.1 every key of the owner channel's account has the forced command with restrict"],
		(fx) => setText(fx, `/etc/ssh/keys/${OWNER.name}`, "# no key yet\n"),
	],
	[
		"owner",
		["5.1 every key of the owner channel's account has the forced command with restrict"],
		(fx) => setText(fx, `/etc/ssh/keys/${OWNER.name}`, "ssh-ed25519 AAAAC3 owner\n"),
	],
	[
		"owner",
		["5.1 alpha: the agents' token reads its Actions runs"],
		(fx) =>
			agentSays(fx, ["gh", "api", "repos/example/alpha/actions/runs", "-q", ".total_count"], {
				status: 1,
				stderr: "HTTP 403",
			}),
	],
	// engine
	[
		"engine",
		["5.3 root's npm is the npm of /usr/bin/node's release"],
		(fx) => {
			fx.link("/usr/bin/npm", "/home/agents/.npm-global/bin/npm");
			fx.file("/home/agents/.npm-global/bin/npm", "", { uid: AGENTS.uid });
		},
	],
	[
		"engine",
		["5.3 Pi's CLI file is in the engine"],
		(fx) => {
			fx.remove(ENGINE.piCli);
			fx.remove(join(ENGINE.root, "node_modules", ".bin", "pi"));
		},
	],
	[
		"engine",
		["5.3 Pi is @earendil-works/pi-coding-agent 1.11.0"],
		(fx) => setText(fx, join(ENGINE.pi, "package.json"), JSON.stringify({ version: "1.5.2" })),
	],
	[
		"engine",
		["5.3 the bridge is @vanillagreen/pi-claude-bridge 5.0.3"],
		(fx) => setText(fx, join(ENGINE.bridge, "package.json"), JSON.stringify({ version: "5.0.4" })),
	],
	[
		"engine",
		["5.3 @anthropic-ai/claude-code names its version", CLAUDE_VERSION_CHECK],
		(fx) => setText(fx, join(ENGINE.claudeCode, "package.json"), "{}"),
	],
	[
		"engine",
		[`5.3 ${ENGINE.root} and everything in it is root's alone`],
		(fx) => {
			node(fx, join(ENGINE.bridge, "package.json")).uid = AGENTS.uid;
		},
	],
	[
		"engine",
		[`5.3 ${ENGINE.root} and everything in it is root's alone`],
		(fx) => {
			node(fx, dirname(ENGINE.root)).mode = 0o777;
		},
	],
	[
		"engine",
		[`5.3 ${ENGINE.root} and everything in it is root's alone`],
		(fx) => {
			fx.link(join(ENGINE.root, "node_modules", ".bin", "pi"), "/home/agents/pi");
			fx.file("/home/agents/pi", "", { uid: AGENTS.uid });
		},
	],
	// D-202: the tree accepts exactly root's link of each agent folder to its own store of logins.
	["engine", [TREE_CHECK], (fx) => fx.link(join(ENGINE.agentFolder, "logins.json"), ENGINE.agentStore)],
	["engine", [TREE_CHECK, JOB_LINK_CHECK], (fx) => fx.link(JOB_LINK, ENGINE.coordinatorAgentStore)],
	[
		"engine",
		[TREE_CHECK, COORDINATOR_LINK_CHECK],
		(fx) => fx.link(COORDINATOR_LINK, ENGINE.coordinatorAgentStore, { uid: AGENTS.uid }),
	],
	[
		"engine",
		[JOB_LINK_CHECK],
		(fx) => {
			fx.remove(JOB_LINK);
			fx.file(JOB_LINK, "{}");
		},
	],
	[
		"engine",
		[STORES_CHECK],
		(fx) => {
			node(fx, ENGINE.stores).mode = 0o755;
		},
	],
	[
		"engine",
		[STORES_CHECK],
		(fx) => {
			node(fx, ENGINE.stores).uid = 0;
		},
	],
	[
		"engine",
		[STORES_CHECK],
		(fx) => {
			node(fx, dirname(ENGINE.stores)).mode = 0o777;
		},
	],
	[
		"engine",
		['5.3 the job agent folder\'s bridge settings load ["project"]'],
		(fx) => setText(fx, join(ENGINE.agentFolder, "claude-bridge.json"), bridgeSettings(CLAUDE_EXECUTABLE, [])),
	],
	[
		"engine",
		["5.3 the coordinator agent folder's bridge settings load []"],
		(fx) =>
			setText(
				fx,
				join(ENGINE.coordinatorAgentFolder, "claude-bridge.json"),
				bridgeSettings(CLAUDE_EXECUTABLE, ["project"]),
			),
	],
	[
		"engine",
		["5.20 the job, coordinator and research agent folders name one Claude Code executable in the engine"],
		(fx) =>
			setText(
				fx,
				join(ENGINE.coordinatorAgentFolder, "claude-bridge.json"),
				bridgeSettings("/usr/local/bin/claude", []),
			),
	],
	// R-210 Change 9: the runner is the research agent folder's first reader, so its settings are checked beside the
	// others.
	[
		"engine",
		["5.3 the research agent folder's bridge settings load []"],
		(fx) =>
			setText(
				fx,
				join(ENGINE.researchAgentFolder, "claude-bridge.json"),
				bridgeSettings(CLAUDE_EXECUTABLE, ["project"]),
			),
	],
	[
		"engine",
		["5.20 the job, coordinator and research agent folders name one Claude Code executable in the engine"],
		(fx) =>
			setText(fx, join(ENGINE.researchAgentFolder, "claude-bridge.json"), bridgeSettings("/usr/local/bin/claude", [])),
	],
	// account
	...OLD.map((path) => [
		"account",
		[`5.5 ~/${path} of the agents' account is gone`],
		(fx) => fx.file(join(AGENTS.home, path), "", { uid: AGENTS.uid }),
	]),
	[
		"account",
		[`5.6 limen on the declared PATH is ${RELEASE_CLI}, root's alone`],
		(fx) => {
			fx.link("/usr/local/bin/limen", "/home/agents/limen/bin/limen");
			fx.file("/home/agents/limen/bin/limen", "", { uid: AGENTS.uid });
		},
	],
	...[
		["node", "/usr/bin/node"],
		["npm", "/usr/lib/node_modules/npm/bin/npm-cli.js"],
		["java", "/usr/bin/java"],
		["mvn", "/usr/bin/mvn"],
	].map(([tool, path]) => [
		"account",
		[`5.6 ${tool} on the declared PATH is root's alone`],
		(fx) => {
			node(fx, path).uid = AGENTS.uid;
		},
	]),
	[
		"account",
		["5.6 no process of the agents' account holds LIMEN_PACKAGE"],
		(fx) => environment(fx, 3001, { PATH: "/usr/bin", LIMEN_PACKAGE: "/home/agents/limen" }),
	],
	[
		"account",
		["5.7 the agents' account is in neither adm nor systemd-journal"],
		(fx) => fx.on("root", ["id", "-nG", AGENTS.name], { stdout: "agents adm\n" }),
	],
	// coordinator
	[
		"coordinator",
		["0.3 alpha: its coordinator is registered for its root in this boot, by a live process"],
		(fx) =>
			setText(
				fx,
				join(ALPHA.root, ".limen", "coordinator.json"),
				JSON.stringify({
					root: ALPHA.root,
					pid: ALPHA.pid,
					born: "777",
					bootId: "00000000-0000-4000-8000-000000000000",
					startedAt: iso(T0),
				}),
			),
	],
	[
		"coordinator",
		["0.3 alpha: its coordinator is registered for its root in this boot, by a live process"],
		(fx) => setText(fx, `/proc/${ALPHA.pid}/stat`, statLine(ALPHA.pid, "778")),
	],
	[
		"coordinator",
		["0.5 alpha: the bridge contract passes for its newest coordinator session"],
		(fx) =>
			fx.on(
				AGENTS.name,
				[process.execPath, `${RELEASE}/seat/bridge-contract.ts`, coordinatorFile(ALPHA, "s2.jsonl"), ccFile(ALPHA)],
				{ status: 1, stdout: "differs at byte 3\n" },
			),
	],
	[
		"coordinator",
		["0.5 the bridge contract passes for the newest job's session"],
		(fx) =>
			fx.on(
				AGENTS.name,
				[process.execPath, `${RELEASE}/seat/bridge-contract.ts`, join(runningJob, "session", "j2.jsonl"), ccJob],
				{ status: 4, stderr: "BAD_DATA" },
			),
	],
	[
		"coordinator",
		[`5.3 the agents' ~/.claude/settings.json holds the test hook of ${USER_MARKER}`],
		(fx) => setText(fx, join(AGENTS.home, ".claude", "settings.json"), "{}"),
	],
	[
		"coordinator",
		[`5.3 ${USER_MARKER} does not exist: the hook ran in no session`],
		(fx) => fx.file(USER_MARKER, "", { uid: AGENTS.uid }),
	],
	[
		"coordinator",
		["5.4 alpha: the shell that started its coordinator holds no LIMEN_COORDINATOR"],
		(fx) =>
			environment(fx, ALPHA.pid, {
				PATH: "/home/agents/.local/bin:/usr/bin",
				HTTPS_PROXY: PROXY,
				LIMEN_COORDINATOR: "1",
			}),
	],
	[
		"coordinator",
		["5.4 alpha: its newest coordinator session holds an answer"],
		(fx) => dropLines(fx, coordinatorFile(ALPHA, "s2.jsonl"), '"role":"assistant"'),
	],
	[
		"coordinator",
		["5.4 alpha: limen status lists no leftover files"],
		(fx) =>
			agentSays(fx, [LIMEN, "status"], {
				cwd: ALPHA.root,
				stdout: "Leftover files (1); check them, then run limen init --drop-leftovers:\n  .pi/extensions/limen.ts\n",
			}),
	],
	[
		"coordinator",
		["5.4 alpha: .pi/extensions/limen.ts is gone"],
		(fx) => fx.file(join(ALPHA.root, ".pi", "extensions", "limen.ts"), "", { uid: AGENTS.uid }),
	],
	[
		"coordinator",
		["5.4 alpha: limen-github reads .limen/coordinator.json"],
		(fx) => fx.on(POLLER.name, ["test", "-r", join(ALPHA.root, ".limen", "coordinator.json")], { status: 1 }),
	],
	[
		"coordinator",
		["5.4 alpha: its coordinator's context message carries its CLAUDE.md"],
		(fx) => setText(fx, join(tree(ALPHA), "CLAUDE.md"), "Never guess.\n"),
	],
	[
		"coordinator",
		[`5.4 a project's .claude/settings.json holds the test hook of ${PROJECT_MARKER}`],
		(fx) => fx.remove(join(ALPHA.root, ".claude", "settings.json")),
	],
	[
		"coordinator",
		[`5.4 ${PROJECT_MARKER} does not exist: the hook ran in no session`],
		(fx) => fx.file(PROJECT_MARKER, "", { uid: AGENTS.uid }),
	],
	[
		"coordinator",
		["5.8 the newest job's Claude Code session holds its project's CLAUDE.md"],
		(fx) => setText(fx, ccJob, "{}\n"),
	],
	[
		"coordinator",
		["5.8 the newest job's context message carries its project's AGENTS.md"],
		(fx) => dropLines(fx, join(runningJob, "session", "j2.jsonl"), "Agents of beta"),
	],
	[
		"coordinator",
		["5.9 a running job's claude is the Claude Code its agent folder names"],
		(fx) => setText(fx, "/proc/5102/cmdline", "/home/agents/.local/bin/claude\0--output-format\0"),
	],
	[
		"coordinator",
		["5.9 a running job's claude is the Claude Code its agent folder names", ENGINE_MATCH_CHECK],
		(fx) => fx.remove("/proc/5102"),
	],
	[
		"coordinator",
		["5.9 the newest job's record names the installed Claude Code version"],
		(fx) => setText(fx, join(ENGINE.claudeCode, "package.json"), JSON.stringify({ version: "2.2.0" })),
	],
	["coordinator", ["5.10 the newest ended job's tmp/ holds its caches"], (fx) => fx.remove(join(doneJob, "tmp"))],
	[
		"coordinator",
		["5.10 no jiti or compile cache of the agents' account in /tmp changed during that job"],
		(fx) => fx.dir("/tmp/jiti", { uid: AGENTS.uid, mtimeMs: T0 + 300_000 }),
	],
	[
		"coordinator",
		["5.12 a coordinator session holds a wake as a custom entry followed by an answer"],
		(fx) => bothSessions(fx, "The job is done."),
	],
	[
		"coordinator",
		["5.12 no coordinator session holds a wake's text as a user message"],
		(fx) => {
			node(fx, coordinatorFile(ALPHA, "s2.jsonl")).text += `${message("user", `job ${JOB_DONE} done`)}\n`;
		},
	],
	[
		"coordinator",
		["5.13 a coordinator session holds a handoff reminder followed by a handoff call"],
		(fx) => {
			for (const project of PROJECTS) {
				dropLines(fx, coordinatorFile(project, "s1.jsonl"), '"name":"handoff"');
			}
		},
	],
	[
		"coordinator",
		["5.13 a project holds a note in .limen/handoffs/"],
		(fx) => {
			for (const project of PROJECTS) {
				fx.remove(join(project.root, ".limen", "handoffs"));
			}
		},
	],
	[
		"coordinator",
		["5.13 a coordinator session starts from a handoff pointer", "5.13 limen handoff show of that pointer exits 0"],
		(fx) => bothSessions(fx, '"customType":"limen-handoff"'),
	],
	[
		"coordinator",
		["5.13 limen handoff show of that pointer exits 0"],
		(fx) =>
			agentSays(fx, [LIMEN, "handoff", "show", HANDOFF_NOTE, "--sha256", HANDOFF_SHA256], {
				cwd: ALPHA.root,
				status: 1,
				stderr: "HANDOFF_CHANGED",
			}),
	],
	["coordinator", [STEERED_CHECK, CORRECTION_CHECK], (fx) => setText(fx, join(doneJob, "log"), "started\n")],
	[
		"coordinator",
		[STEERED_CHECK, CORRECTION_CHECK],
		(fx) => setText(fx, join(doneJob, "log"), `started\nsteered: ${NOTICE}\n`),
	],
	[
		"coordinator",
		[CORRECTION_CHECK],
		(fx) => dropLines(fx, join(doneJob, "session", "j1.jsonl"), "Coordinator correction"),
	],
	[
		"coordinator",
		["5.14 a coordinator session holds the refusal STEER_REVIEWER"],
		(fx) => bothSessions(fx, "STEER_REVIEWER"),
	],
	[
		"coordinator",
		["5.18 ~/.limen/prices.json of the agents' account holds the catalog's rates"],
		(fx) =>
			setText(
				fx,
				join(AGENTS.home, ".limen", "prices.json"),
				JSON.stringify({ version: 2, readAt: iso(T0), models: {} }),
			),
	],
	["coordinator", ["5.19 a coordinator session holds the refusal of crontab -e"], (fx) => bothSessions(fx, "Refused")],
	[
		"coordinator",
		["5.19 a job session holds the refusal of crontab -e"],
		(fx) => dropLines(fx, join(doneJob, "session", "j1.jsonl"), "Refused"),
	],
	[
		"coordinator",
		["5.19 limen seat sweep --status reports a foreign timer"],
		(fx) =>
			agentSays(fx, [LIMEN, "seat", "sweep", "--status"], {
				cwd: AGENTS.home,
				stdout: `limen-sweep.timer is active\nlimen-usage.timer is active\nNo foreign work found at ${iso(T0)}\n`,
			}),
	],
	[
		"coordinator",
		["5.19 each timer of foreign-work.json stays active"],
		(fx) => agentSays(fx, ["systemctl", "--user", "is-active", "hand.timer"], { status: 3, stdout: "inactive\n" }),
	],
	[
		"coordinator",
		["5.20 every process of a coordinator's scope has DISABLE_UPDATES=1"],
		(fx) => environment(fx, ALPHA.pi, { CLAUDE_CODE_DISABLE_AUTO_MEMORY: "1" }),
	],
	[
		"coordinator",
		["5.20 every process of a coordinator's scope has CLAUDE_CODE_DISABLE_AUTO_MEMORY=1"],
		(fx) => environment(fx, ALPHA.pi, { DISABLE_UPDATES: "1" }),
	],
	[
		"coordinator",
		["5.20 every process of a running job's scope has DISABLE_UPDATES=1"],
		(fx) => environment(fx, 5101, { CLAUDE_CODE_DISABLE_AUTO_MEMORY: "1" }),
	],
	[
		"coordinator",
		["5.20 every process of a running job's scope has CLAUDE_CODE_DISABLE_AUTO_MEMORY=1"],
		(fx) => environment(fx, 5102, { DISABLE_UPDATES: "1", CLAUDE_CODE_DISABLE_AUTO_MEMORY: "0" }),
	],
	// 5.3 (D-208): a note written after the newest start, also below a folder of the memory folder
	[
		"coordinator",
		[MEMORY_CHECK],
		(fx) => fx.file(join(ALPHA_MEMORY, "MEMORY.md"), "- a rule\n", { uid: AGENTS.uid, mtimeMs: T0 + 60_000 }),
	],
	[
		"coordinator",
		[MEMORY_CHECK],
		(fx) => fx.file(join(ALPHA_MEMORY, "topics", "review.md"), "skip\n", { uid: AGENTS.uid, mtimeMs: T0 + 1 }),
	],
	// A link where the memory folder or a folder of Claude Code's projects stands is not listed, so it hides no note.
	[
		"coordinator",
		[MEMORY_CHECK],
		(fx) => {
			fx.dir("/home/agents/elsewhere", { uid: AGENTS.uid });
			fx.link(ALPHA_MEMORY, "/home/agents/elsewhere", { uid: AGENTS.uid });
		},
	],
	[
		"coordinator",
		[MEMORY_CHECK],
		(fx) => {
			fx.file("/home/agents/elsewhere/memory/MEMORY.md", "- a rule\n", { uid: AGENTS.uid, mtimeMs: T0 - 1 });
			fx.link(join(AGENTS.home, ".claude", "projects", "-srv-gamma"), "/home/agents/elsewhere", { uid: AGENTS.uid });
		},
	],
	[
		"coordinator",
		["5.20 ~/.pi/agent/npm of the agents' account is gone"],
		(fx) => fx.dir(join(AGENTS.home, ".pi", "agent", "npm"), { uid: AGENTS.uid }),
	],
	[
		"coordinator",
		["5.20 alpha: no pi or claude below the agents' home on its pane shell's PATH"],
		(fx) => {
			environment(fx, ALPHA.pid, { PATH: "/home/agents/bin:/usr/bin", HTTPS_PROXY: PROXY });
			fx.file("/home/agents/bin/pi", "", { uid: AGENTS.uid });
		},
	],
	[
		"coordinator",
		[`5.21 a coordinator session holds a Bash call that ended "${TIMED_OUT}"`],
		(fx) => bothSessions(fx, TIMED_OUT),
	],
	// egress
	[
		"egress",
		[`5.16 ${EGRESS_RULES_FILE} is root's file with mode 0644`],
		(fx) => {
			node(fx, EGRESS_RULES_FILE).mode = 0o600;
		},
	],
	[
		"egress",
		[`5.16 ${EGRESS_RULES_FILE} holds this release's rules for the agents' uid`],
		(fx) => setText(fx, EGRESS_RULES_FILE, egressRules(AGENTS.uid + 1)),
	],
	[
		"egress",
		["5.16 the loaded table limen_egress holds the four rules for the agents' uid"],
		(fx) =>
			fx.on("root", ["nft", "list", "table", "inet", "limen_egress"], {
				stdout: egressRules(AGENTS.uid)
					.split("\n")
					.slice(4)
					.filter((each) => !each.includes("udp"))
					.join("\n"),
			}),
	],
	...[EGRESS_RULES_SERVICE, EGRESS_SERVICE].map((unit) => [
		"egress",
		[`5.16 ${unit} is active`],
		(fx) => fx.on("root", ["systemctl", "is-active", unit], { status: 3, stdout: "failed\n" }),
	]),
	["egress", [UNITS_CHECK], (fx) => setText(fx, "/etc/systemd/system/limen-egress-rules.service", "[Unit]\n")],
	// The resolver unit of another uid: the unit the seat holds is not the one this release writes for its agents.
	[
		"egress",
		[UNITS_CHECK],
		(fx) =>
			setText(
				fx,
				join("/etc/systemd/system", EGRESS_RESOLVER_SERVICE),
				renderUnit(egressUnits(AGENTS.uid + 1, PROXY_ACCOUNT.name)[2]),
			),
	],
	[
		"egress",
		[`5.16 ${EGRESS_SERVICE} runs as the account of its User=`],
		(fx) => fx.on("root", ["systemctl", "show", "-p", "User", "--value", EGRESS_SERVICE], { stdout: "\n" }),
	],
	[
		"egress",
		["5.16 the agents' sweep and usage services hold the profile's seven proxy names"],
		(fx) => setText(fx, join(userUnits, "limen-sweep.service"), renderUnit(sweepUnits(RELEASE, [])[0])),
	],
	[
		"egress",
		["5.16 alpha: the shell that started its coordinator holds the proxy names"],
		(fx) => environment(fx, ALPHA.pid, { PATH: "/usr/bin" }),
	],
	[
		"egress",
		[
			"5.16 the agents' account reaches api.github.com through the proxy",
			"5.16 the proxy tunnels to each host of this release's list",
		],
		(fx) => agentSays(fx, curl("api.github.com"), { status: 56, stdout: "403" }),
	],
	[
		"egress",
		["5.16 the proxy refuses example.com with 403"],
		(fx) => agentSays(fx, curl("example.com"), { stdout: "200" }),
	],
	[
		"egress",
		["5.16 the agents' account fails at once to reach api.github.com past the proxy"],
		(fx) =>
			agentSays(
				fx,
				["curl", "-sS", "-o", "/dev/null", "--max-time", "15", "--noproxy", "*", "https://api.github.com/"],
				{},
			),
	],
	[
		"egress",
		["5.16 the agents' account fails at once to reach api.github.com past the proxy"],
		(fx) =>
			agentSays(
				fx,
				["curl", "-sS", "-o", "/dev/null", "--max-time", "15", "--noproxy", "*", "https://api.github.com/"],
				{ status: 28, elapse: 15_000 },
			),
	],
	[
		"egress",
		[
			'5.16 the proxy\'s journal says "allowed api.github.com" and "refused example.com:443: the host is not on the list"',
		],
		(fx) =>
			fx.on("root", ["journalctl", "-u", EGRESS_SERVICE, "-b", "--no-pager", "-o", "cat"], {
				stdout: "refused example.com:443: the host is not on the list\n",
			}),
	],
	[
		"egress",
		["5.16 resolvectl query fails for the agents' account"],
		(fx) => agentSays(fx, ["resolvectl", "query", "api.github.com"], { stdout: "api.github.com: 140.82.121.6\n" }),
	],
	// A socket that is not there is no refusal of the account: resolved is down, or moved its socket.
	[
		"egress",
		["5.16 resolvectl query fails for the agents' account", VARLINK_CHECK],
		(fx) => {
			const missing = { status: 1, stderr: `Failed to connect to ${RESOLVE_SOCKET}: No such file or directory\n` };
			agentSays(fx, ["resolvectl", "query", "api.github.com"], missing);
			agentSays(fx, VARLINK_RESOLVE, missing);
		},
	],
	// R-172, A-103: each of resolved's local interfaces as the agents' account, and the unit that closes the socket.
	[
		"egress",
		[BUS_CHECK],
		(fx) => agentSays(fx, BUS_RESOLVE, { stdout: 'a(iiay)sb 1 0 2 4 140 82 121 6 "api.github.com" 1\n' }),
	],
	[
		"egress",
		[BUS_CHECK],
		(fx) =>
			agentSays(fx, BUS_RESOLVE, {
				status: 1,
				stderr: "Call failed: The name org.freedesktop.resolve1 was not provided by any .service files\n",
			}),
	],
	[
		"egress",
		[VARLINK_CHECK],
		(fx) =>
			agentSays(fx, VARLINK_RESOLVE, {
				stdout: '{"addresses":[{"ifindex":2,"family":2,"address":[140,82,121,6]}],"name":"api.github.com"}\n',
			}),
	],
	["egress", [HOSTS_CHECK], (fx) => agentSays(fx, HOSTS_LOOKUP, { stdout: "140.82.121.6    api.github.com\n" })],
	[
		"egress",
		[RESOLVER_CHECK],
		(fx) => fx.on("root", ["systemctl", "is-active", EGRESS_RESOLVER_SERVICE], { status: 3, stdout: "failed\n" }),
	],
	[
		"egress",
		[RESOLVER_CHECK],
		(fx) =>
			fx.on("root", ["getfacl", "-p", RESOLVE_SOCKET], {
				stdout: SOCKET_ACL.replace("user:agents:---\n", "").replace("mask::rw-\n", ""),
			}),
	],
	[
		"egress",
		["5.18 limen seat sweep --status starts with both timers active"],
		(fx) =>
			agentSays(fx, [LIMEN, "seat", "sweep", "--status"], {
				cwd: AGENTS.home,
				stdout: "limen-sweep.timer is active\nUsage not read (1); …\n",
			}),
	],
	[
		"egress",
		["5.18 limen-usage.timer of the agents' account polls every 2 minutes, as this release writes it"],
		(fx) => setText(fx, join(userUnits, "limen-usage.timer"), "[Timer]\nOnUnitActiveSec=30s\n"),
	],
	[
		"egress",
		["5.18 ~/.limen/usage.json advances over 150 s with no failure"],
		(fx) =>
			setText(
				fx,
				join(AGENTS.home, ".limen", "usage.json"),
				JSON.stringify({ version: 1, failure: null, readAt: iso(T0) }),
			),
	],
	[
		"egress",
		["5.18 ~/.limen/usage.json advances over 150 s with no failure"],
		(fx) =>
			setText(fx, join(AGENTS.home, ".limen", "usage.json"), (seat) =>
				JSON.stringify({
					version: 1,
					failure: { code: "ANSWER_INVALID", detail: "no window" },
					readAt: iso(seat.clock.now),
				}),
			),
	],
	// github
	[
		"github",
		["5.17 alpha: limen github doctor says OK on every line"],
		(fx) =>
			agentSays(fx, [LIMEN, "github", "doctor"], {
				cwd: ALPHA.root,
				status: 1,
				stdout: `OK private poller state\nOK project ${ALPHA.root} root's pin of its repository\nFIX project ${ALPHA.root} poll lock — x\n`,
			}),
	],
	[
		"github",
		["5.17 alpha: limen github doctor says OK on every line"],
		(fx) =>
			agentSays(fx, [LIMEN, "github", "doctor"], {
				cwd: ALPHA.root,
				stdout: `OK project ${ALPHA.root} root's pin of its repository\nOK project ${ALPHA.root} poll lock: abandoned by pid 7, which the next poll takes over\n`,
			}),
	],
	[
		"github",
		["5.17 alpha: limen github doctor names root's pin of its repository"],
		(fx) => agentSays(fx, [LIMEN, "github", "doctor"], { cwd: ALPHA.root, stdout: "OK private poller state\n" }),
	],
	[
		"github",
		["5.17 alpha: no ACL of limen-github on .agents, .agents/limen and limits.json"],
		(fx) =>
			fx.on("root", ["getfacl", "-p", join(ALPHA.root, ".agents")], { stdout: "user::rwx\nuser:limen-github:r-x\n" }),
	],
	[
		"github",
		["5.17 limen-github.service's last run succeeded"],
		(fx) =>
			fx.on("root", ["systemctl", "show", "-p", "Result", "--value", "limen-github.service"], {
				stdout: "exit-code\n",
			}),
	],
	[
		"github",
		["5.22 alpha: main names no limen/windows branch"],
		(fx) =>
			agentSays(fx, ["git", "-C", ALPHA.root, "grep", "-n", "limen/windows", "refs/heads/main", "--"], {
				stdout: "AGENTS.md:3:push limen/windows/<branch> before land\n",
			}),
	],
	[
		"github",
		["5.22 alpha: the agents' token reads its Actions runs"],
		(fx) =>
			agentSays(fx, ["gh", "api", "repos/example/alpha/actions/runs", "-q", ".total_count"], {
				status: 1,
				stderr: "HTTP 403",
			}),
	],
	[
		"github",
		[
			"5.22 a project's .limen/checks/ holds the record of a failed published commit",
			"5.22 the alerts reported each failed commit once",
			"5.22 the coordinator got one wake for each failed commit",
			"5.22 the published main after them has no check record",
			LAST_READ_CHECK,
		],
		(fx) => fx.remove(join(BETA.root, ".limen", "checks")),
	],
	[
		"github",
		["5.22 the alerts reported each failed commit once"],
		(fx) => setText(fx, "/var/lib/limen-alerts/reported", ""),
	],
	[
		"github",
		["5.22 the alerts reported each failed commit once"],
		(fx) => {
			node(fx, "/var/lib/limen-alerts/reported").text += `${BETA.root}/checks/${FAILED_CHECK}/check:failed\n`;
		},
	],
	[
		"github",
		["5.22 the coordinator got one wake for each failed commit"],
		(fx) => {
			node(fx, coordinatorFile(BETA, "s2.jsonl")).text +=
				`${custom("limen-wake", `check runs failed on the published main ${FAILED_CHECK.slice(0, 12)}: 1 failed`)}\n`;
		},
	],
	[
		"github",
		["5.22 the coordinator got one wake for each failed commit"],
		(fx) => dropLines(fx, coordinatorFile(BETA, "s2.jsonl"), "check runs failed"),
	],
	[
		"github",
		["5.22 the published main after them has no check record", LAST_READ_CHECK],
		(fx) => setText(fx, layout(BETA).state, JSON.stringify({ version: 1, sha: FAILED_CHECK, blocked: null })),
	],
	// publish
	[
		"publish",
		SCRATCH_CHECKS,
		(fx) => {
			fx.remove("/etc/limen/owner/scratch.checkout");
			fx.remove("/etc/limen/owner/scratch.remote");
		},
	],
	[
		"publish",
		["5.15 alpha: its copy publishes its agents' main, which is GitHub's main, and holds nothing"],
		(fx) =>
			agentSays(fx, ["git", "-C", ALPHA.root, "rev-parse", "--verify", "-q", "refs/heads/main"], {
				stdout: `${sha("0")}\n`,
			}),
	],
	[
		"publish",
		["5.15 alpha: its copy publishes its agents' main, which is GitHub's main, and holds nothing"],
		(fx) =>
			setText(
				fx,
				layout(ALPHA).state,
				JSON.stringify({
					version: 1,
					sha: ALPHA.main,
					blocked: { sha: sha("0"), reason: "uncovered", since: iso(T0), runs: 2 },
				}),
			),
	],
	[
		"publish",
		["5.15 the owner channel's journal names a publication of the scratch project"],
		(fx) =>
			fx.on("root", ["journalctl", "-u", OWNER_SERVICE, "-b", "--no-pager", "-o", "cat"], {
				stdout: `main of scratch: main stays at ${SCRATCH.main.slice(0, 12)}\n`,
			}),
	],
	[
		"publish",
		["5.15 the alerts reported the scratch project's uncovered commit"],
		(fx) => setText(fx, "/var/lib/limen-alerts/reported", `${BETA.root}/checks/${FAILED_CHECK}/check:failed\n`),
	],
	// regression: the check matched `<project>/main/<sha>/<since>/blocked`, a key the alerts never write (a0.5.3's seat).
	[
		"publish",
		["5.15 the alerts reported the scratch project's uncovered commit"],
		(fx) => setText(fx, "/var/lib/limen-alerts/reported", `scratch/main/${HELD}/${iso(T0)}/blocked\n`),
	],
	[
		"publish",
		["5.15 the scratch project's hold record is a file with mode 0644"],
		(fx) => {
			node(fx, holdRecordPath(layout(SCRATCH).state)).mode = 0o600;
		},
	],
	[
		"publish",
		[
			"5.15 the alerts reported the scratch project's uncovered commit",
			"5.15 the sweep moved the held commit onto limen/held/<sha12>",
		],
		(fx) =>
			agentSays(fx, ["git", "-C", SCRATCH.root, "for-each-ref", "--format=%(refname)", "refs/heads/limen/held/"], {}),
	],
	[
		"publish",
		["5.24 the scratch project's land-owner records: folder 0755, files 0644"],
		(fx) => {
			node(fx, join(records(), OWNER_CHANGE)).mode = 0o600;
		},
	],
	[
		"publish",
		["5.24 the scratch project's main holds each recorded owner change"],
		(fx) =>
			agentSays(fx, ["git", "-C", SCRATCH.root, "merge-base", "--is-ancestor", OWNER_CHANGE, "refs/heads/main"], {
				status: 1,
			}),
	],
	[
		"publish",
		["5.23 a coordinator session of the scratch project got a notice or a digest after the owner change"],
		(fx) => {
			node(fx, join(records(), OWNER_CHANGE)).mtimeMs = T0 + 7_200_000;
		},
	],
	// reboot
	[
		"reboot",
		["5.11 alpha: its coordinator registered again in this boot"],
		(fx) =>
			setText(
				fx,
				join(ALPHA.root, ".limen", "coordinator.json"),
				JSON.stringify({
					root: ALPHA.root,
					pid: ALPHA.pid,
					born: "777",
					bootId: "00000000-0000-4000-8000-000000000000",
					startedAt: iso(T0),
				}),
			),
	],
	[
		"reboot",
		["5.11 alpha: its newest coordinator session holds the context message, then the owed wake"],
		(fx) =>
			setText(
				fx,
				coordinatorFile(ALPHA, "s2.jsonl"),
				session(custom("limen-wake", "job done"), custom("limen-context", "rules")),
			),
	],
	[
		"reboot",
		["5.11 alpha: its newest coordinator session holds the context message, then the owed wake"],
		(fx) =>
			setText(
				fx,
				coordinatorFile(ALPHA, "s2.jsonl"),
				session(custom("limen-context", "rules"), message("assistant", "Ready.")),
			),
	],
	...[OWNER_TIMER, ALERTS_TIMER, "limen-egress-rules.service"].map((unit) => [
		"reboot",
		[`5.11 ${unit} is active`],
		(fx) => fx.on("root", ["systemctl", "is-active", unit], { status: 3, stdout: "inactive\n" }),
	]),
	[
		"reboot",
		["5.11 limen seat sweep --status starts with both timers active"],
		(fx) => agentSays(fx, [LIMEN, "seat", "sweep", "--status"], { cwd: AGENTS.home, stdout: "Sweep not run (1); …\n" }),
	],
];

/**
 * A program of Claude Code's package that the engine match does not take: named neither `claude` nor `claude.exe`, and
 * no CLI file under Node (R-060 OP 3, R-150 Decision 1).
 */
const UNMATCHED_CLAUDE = join(ENGINE.claudeCode, "bin", "claude-native");
/** Claude Code's native program as the engine's install names it since R-141, which the match takes (D-207 (2)). */
const NATIVE_CLAUDE = join(ENGINE.claudeCode, "bin", "claude.exe");

/** The running job's Claude Code runs as `program`, the executable the bridge settings of its agent folder name. */
function claudeRunsAs(fx, program) {
	setText(fx, join(ENGINE.agentFolder, "claude-bridge.json"), bridgeSettings(program, ["project"]));
	setText(fx, "/proc/5102/cmdline", `${program}\0--output-format\0`);
}
const egressJournal = ["journalctl", "-u", EGRESS_SERVICE, "-b", "--no-pager", "-o", "cat"];
const ownerJournal = ["journalctl", "-u", OWNER_SERVICE, "-b", "--no-pager", "-o", "cat"];
const ACL_ENTRY = "5.1 alpha: its .limen/jobs and .limen/archive hold the owner channel's default ACL entry";
const ALERTS_CHECK =
	"5.12 the journal of limen-alerts.service since the newest ended job names no EACCES and no exit 4";
const ARCHIVE_CHECK =
	"5.0 each folder of a job's record that the daily prune archived stands in .limen/archive/unregistered/";

/** [block, the FAIL lines' "<step> <what>", the change to the passing seat] for gate 5.5's seat lines. */
const PLACED = [
	// 5.0 (R-119), in the reboot block
	[
		"reboot",
		["5.0 alpha: its daily steps ran since the deployment"],
		(fx) => setText(fx, join(ALPHA.root, ".limen", "daily-sweep"), iso(T0 - 3_600_000)),
	],
	["reboot", [ARCHIVE_CHECK], (fx) => fx.remove(ARCHIVED)],
	["reboot", [ARCHIVE_CHECK], (fx) => sweepJournalSays(fx, "")],
	// 5.1 (R-055, the systemd side)
	[
		"owner",
		["5.1 alpha: the owner channel's run made its clone"],
		(fx) => fx.remove("/var/lib/limen-owner-channel/alpha.git"),
	],
	[
		"owner",
		["5.1 the journal of limen-owner-channel.service names no EROFS or EACCES"],
		(fx) =>
			fx.on("root", ownerJournal, {
				stdout: "main of alpha: cannot write /var/lib/limen/published/.x: EROFS: read-only file system\n",
			}),
	],
	[
		"owner",
		["5.1 the journal of limen-owner-channel.service names no EROFS or EACCES"],
		(fx) => fx.on("root", ownerJournal, {}),
	],
	[
		"owner",
		[ACL_ENTRY],
		(fx) =>
			fx.on("root", ["getfacl", "-p", join(ALPHA.root, ".limen", "archive")], {
				stdout: `# file: ${join(ALPHA.root, ".limen", "archive")}\nuser::rwx\nuser:${OWNER.name}:r-x\ngroup::r-x\nother::r-x\n`,
			}),
	],
	["owner", [ACL_ENTRY], (fx) => fx.remove(join(ALPHA.root, ".limen", "archive"))],
	// 5.3 (R-049 Open point 6)
	[
		"engine",
		[CLAUDE_VERSION_CHECK],
		(fx) => agentSays(fx, CLAUDE_VERSION, { status: 1, stderr: "Error: Cannot find module" }),
	],
	["engine", [CLAUDE_VERSION_CHECK], (fx) => agentSays(fx, CLAUDE_VERSION, { stdout: "2.0.1 (Claude Code)\n" })],
	// 5.6 (R-128, its Migration)
	[
		"account",
		["5.6 limen-sweep.service of the agents' account sets only the declared PATH"],
		(fx) =>
			agentSays(fx, ["systemctl", "--user", "cat", "limen-sweep.service"], {
				stdout: `${renderUnit(sweepUnits(RELEASE, proxyValues(PROFILE))[0])}\n# ${userUnits}/limen-sweep.service.d/path.conf\n[Service]\nEnvironment=PATH=/home/agents/bin:/usr/bin\n`,
			}),
	],
	[
		"account",
		["5.6 limen-sweep.service of the agents' account sets only the declared PATH"],
		(fx) =>
			agentSays(fx, ["systemctl", "--user", "cat", "limen-sweep.service"], {
				stdout: "[Service]\nExecStart=/usr/bin/node /opt/limen/bin/limen seat sweep\n",
			}),
	],
	// 5.8 (R-048 item 3; R-054 Open point 5)
	[
		"coordinator",
		["5.8 the newest ended job ended done"],
		(fx) =>
			setText(
				fx,
				join(doneJob, "record.json"),
				recordText({ state: "failed", startedAt: iso(T0), finishedAt: iso(T0 + 600_000) }),
			),
	],
	[
		"coordinator",
		[`5.8 the newest ended job's log names no failed write in ${ENGINE.agentFolder}`],
		(fx) =>
			setText(
				fx,
				join(doneJob, "log"),
				`started\nsteered: use the fixture\nsaving settings failed: EACCES: permission denied, open '${ENGINE.agentFolder}/settings.json'\n`,
			),
	],
	[
		"coordinator",
		[`5.8 a project's main holds a root .mcp.json whose server writes ${MCP_MARKER}`],
		(fx) => agentSays(fx, ["git", "-C", ALPHA.root, "show", "refs/heads/main:.mcp.json"], { status: 128 }),
	],
	[
		"coordinator",
		[`5.8 ${MCP_MARKER} does not exist: no session started a project's MCP server`],
		(fx) => fx.file(MCP_MARKER, "", { uid: AGENTS.uid }),
	],
	// 5.10 (R-050, jiti's transpile time): a LOOK line built from the seat fails when what it reports cannot be read
	[
		"coordinator",
		["5.10 the start times of the coordinators and of the newest job"],
		(fx) => dropLines(fx, join(runningJob, "session", "j2.jsonl"), '"type":"message"'),
	],
	// 5.12 (R-132 item 4)
	[
		"coordinator",
		[ALERTS_CHECK],
		(fx) => alertsJournalSays(fx, "cannot read /srv/alpha/.limen/jobs/x/notify/delivered: EACCES: permission denied\n"),
	],
	[
		"coordinator",
		[ALERTS_CHECK],
		(fx) => alertsJournalSays(fx, "limen-alerts.service: Main process exited, code=exited, status=4/NOPERMISSION\n"),
	],
	["coordinator", [ALERTS_CHECK], (fx) => alertsJournalSays(fx, "")],
	// 5.19 (R-060 Open points 3 and 8): a program of Claude Code's package that the match does not take (R-150)
	["coordinator", [ENGINE_MATCH_CHECK], (fx) => claudeRunsAs(fx, UNMATCHED_CLAUDE)],
	// 5.19 (R-148, D-206): the report's rule, applied to the listing, against the report's timers
	["coordinator", [REPORT_TIMERS_CHECK], (fx) => serviceDropIn(fx, ACCOUNT_DROP_IN, AGENTS.uid)],
	[
		"coordinator",
		[REPORT_TIMERS_CHECK],
		(fx) => {
			reportSays(fx, ["hand.timer", DISTRIBUTION_TIMER]);
			agentSays(fx, ["systemctl", "--user", "is-active", DISTRIBUTION_TIMER], { stdout: "active\n" });
		},
	],
	[
		"coordinator",
		["5.19 each timer of foreign-work.json stays active", REPORT_TIMERS_CHECK],
		(fx) => reportSays(fx, []),
	],
	[
		"coordinator",
		[REPORT_TIMERS_CHECK],
		(fx) => {
			fx.file(join(AGENTS.home, "launchpadlib.service"), "[Service]\n", { uid: AGENTS.uid });
			fx.link(`${PACKAGE_UNITS}/${DISTRIBUTION_SERVICE}`, join(AGENTS.home, "launchpadlib.service"));
		},
	],
	[
		"coordinator",
		[REPORT_TIMERS_CHECK],
		(fx) => agentSays(fx, unitFilesWords("hand.timer"), { status: 1, stderr: "Failed to connect to bus\n" }),
	],
	// 5.16 (R-056 Open points 1, 2, 3, 6)
	["egress", ["5.16 root's nft is /usr/sbin/nft"], (fx) => fx.file("/usr/local/sbin/nft", "", { mode: 0o755 })],
	[
		"egress",
		["5.16 the proxy tunnels to each host of this release's list"],
		(fx) => agentSays(fx, curl("registry.npmjs.org"), { status: 56, stdout: "403" }),
	],
	[
		"egress",
		["5.16 the proxy's journal names no failed connection to an IPv6 address"],
		(fx) =>
			fx.on("root", egressJournal, {
				stdout:
					"allowed api.github.com\nrefused example.com:443: the host is not on the list\nrefused api.anthropic.com:443: no connection to 2607:6bc0::10: connect ENETUNREACH 2607:6bc0::10:443\n",
			}),
	],
	[
		"egress",
		["5.16 ipv4only.arpa resolves to no IPv6 address outside 64:ff9b::/96"],
		(fx) =>
			fx.on("root", ["resolvectl", "query", "ipv4only.arpa"], {
				stdout: "ipv4only.arpa: 64:ff9b:1::c000:aa              -- link: eth0\n",
			}),
	],
	// 5.18 (R-059 Open point 6)
	[
		"egress",
		["5.18 the journal of limen-usage.service names no ANSWER_INVALID"],
		(fx) => usageJournalSays(fx, "usage not read (ANSWER_INVALID): five_hour is null; kept the reading of …\n"),
	],
	["egress", ["5.18 the journal of limen-usage.service names no ANSWER_INVALID"], (fx) => usageJournalSays(fx, "")],
	// 5.22 (R-122 Open point 1)
	[
		"github",
		["5.22 the agents' gh is logged in"],
		(fx) => agentSays(fx, ["gh", "auth", "status"], { status: 1, stderr: "You are not logged into any GitHub hosts." }),
	],
	// 5.15 (R-055 Open point 5)
	[
		"publish",
		[`5.15 the scratch checkout's .git/config sets uploadpack.packObjectsHook to write ${PACK_HOOK_MARKER}`],
		(fx) => setText(fx, join(SCRATCH.root, ".git", "config"), "[core]\n\tbare = false\n"),
	],
	[
		"publish",
		["5.15 the scratch project's copy was published after that .git/config changed"],
		(fx) => {
			node(fx, join(SCRATCH.root, ".git", "config")).mtimeMs = T0 + 60_000;
		},
	],
	[
		"publish",
		[`5.15 ${PACK_HOOK_MARKER} does not exist: the owner channel's fetch ran no hook of the agents' configuration`],
		(fx) => fx.file(PACK_HOOK_MARKER, "", { uid: OWNER.uid }),
	],
];

/** runuser's own failure, which exits 1 as test, git grep and resolvectl do for the answer a check waits for. */
const RUNUSER_FAILED = { status: 1, stderr: "runuser: cannot open session: Permission denied\n" };
const PAST_PROXY = ["curl", "-sS", "-o", "/dev/null", "--max-time", "15", "--noproxy", "*", "https://api.github.com/"];
const PAST_PROXY_CHECK = "5.16 the agents' account fails at once to reach api.github.com past the proxy";
const RESOLVE_CHECK = "5.16 resolvectl query fails for the agents' account";
const WINDOWS_GREP = ["git", "-C", ALPHA.root, "grep", "-n", "limen/windows", "refs/heads/main", "--"];
const WINDOWS_CHECK = "5.22 alpha: main names no limen/windows branch";
const CLAUDE_MD_CHECK = "5.4 alpha: its coordinator's context message carries its CLAUDE.md";
const lastRead = join(BETA.root, ".limen", "checks", "last-read");

/**
 * [block, the FAIL lines' "<step> <what>", the change to the passing seat] for review round 1's fixes: F2, a check that
 * waits for a command's failure takes only that command's own (the fake's default answer is 127, a command that is not
 * there); F8, 5.4's CLAUDE.md; F9, 5.22's last-read.
 */
const FIXED = [
	// F2
	[
		"deploy",
		[`0.2 ${RELEASE} is detached`],
		(fx) => fx.off("root", ["git", "-C", RELEASE, "symbolic-ref", "-q", "HEAD"]),
	],
	["owner", [COPY_FOLDER_CHECK], (fx) => fx.off(AGENTS.name, ["test", "-w", "/var/lib/limen/published"])],
	["owner", [COPY_FOLDER_CHECK], (fx) => fx.off(AGENTS.name, ["test", "-r", "/var/lib/limen/published"])],
	[
		"owner",
		[COPY_FOLDER_CHECK],
		(fx) => {
			agentSays(fx, ["test", "-r", "/var/lib/limen/published"], RUNUSER_FAILED);
			agentSays(fx, ["test", "-w", "/var/lib/limen/published"], RUNUSER_FAILED);
		},
	],
	["owner", [STATE_FILE_CHECK], (fx) => fx.off(AGENTS.name, ["test", "-w", layout(ALPHA).state])],
	["owner", [STATE_FILE_CHECK], (fx) => fx.off(AGENTS.name, ["test", "-r", layout(ALPHA).state])],
	["egress", [PAST_PROXY_CHECK], (fx) => fx.off(AGENTS.name, PAST_PROXY)],
	["egress", [PAST_PROXY_CHECK], (fx) => agentSays(fx, PAST_PROXY, RUNUSER_FAILED)],
	["egress", [RESOLVE_CHECK], (fx) => fx.off(AGENTS.name, ["resolvectl", "query", "api.github.com"])],
	["egress", [RESOLVE_CHECK], (fx) => agentSays(fx, ["resolvectl", "query", "api.github.com"], RUNUSER_FAILED)],
	...[
		[BUS_CHECK, BUS_RESOLVE],
		[VARLINK_CHECK, VARLINK_RESOLVE],
		[HOSTS_CHECK, HOSTS_LOOKUP],
	].flatMap(([line, argv]) => [
		["egress", [line], (fx) => fx.off(AGENTS.name, argv)],
		["egress", [line], (fx) => agentSays(fx, argv, RUNUSER_FAILED)],
	]),
	["egress", ["5.16 the proxy refuses example.com with 403"], (fx) => fx.off(AGENTS.name, curl("example.com"))],
	["github", [WINDOWS_CHECK], (fx) => fx.off(AGENTS.name, WINDOWS_GREP)],
	["github", [WINDOWS_CHECK], (fx) => agentSays(fx, WINDOWS_GREP, RUNUSER_FAILED)],
	// F8
	["coordinator", [CLAUDE_MD_CHECK], (fx) => fx.remove(join(tree(ALPHA), "CLAUDE.md"))],
	["coordinator", [CLAUDE_MD_CHECK], (fx) => fx.remove(layout(ALPHA).link)],
	// F9
	["github", [LAST_READ_CHECK], (fx) => fx.remove(lastRead)],
	["github", [LAST_READ_CHECK], (fx) => setText(fx, lastRead, checksState({ settled: false }))],
	["github", [LAST_READ_CHECK], (fx) => setText(fx, lastRead, checksState({ failures: { reads: 2, since: iso(T0) } }))],
	["github", [LAST_READ_CHECK], (fx) => setText(fx, lastRead, checksState({ sha: FAILED_CHECK }))],
];

const HOOK_CHECK = "6.7 alpha: its hook on main is this release's guard, a file of the agents' account with mode 0755";
const GIT_CHECK = "6.7 the agents' git reports a symbolic ref's update as ref:<target> (2.46 or later)";
const HAND_CHECK = "6.7 a scratch coordinator session holds the hook's refusal of a hand commit";
const NO_HAND_COMMIT_CHECK = "6.7 the scratch project's main holds no seat-check hand commit";
const AMEND_CHECK = "6.7 main's reflog in the scratch checkout holds no amend since the hook was written";
const DETACH_CHECK = "6.7 the hook let the scratch coordinator detach HEAD";
const TICKET_CHECK = "6.7 a ticket commit passed the hook";
/** HEAD's reflog after a refused detach, when the coordinator put main's files back with `git checkout -f main`. */
const refusedDetach = (fx) =>
	reflogSays(fx, "HEAD", [
		DETACH_AND_RETURN[0],
		[TRIES_AT + 180_000, "checkout: moving from main to main"],
		DETACH_AND_RETURN[3],
	]);

/** [block, the FAIL lines' "<step> <what>", the change to the passing seat] of block guard, step 6.7 (R-156). */
const MAIN_GUARD_CASES = [
	["guard", [HOOK_CHECK], (fx) => fx.remove(hookOf(ALPHA))],
	["guard", [HOOK_CHECK], (fx) => setText(fx, hookOf(ALPHA), "#!/bin/sh\n# limen main guard\nexit 0\n")],
	[
		"guard",
		[HOOK_CHECK],
		(fx) => {
			node(fx, hookOf(ALPHA)).uid = ROOT.uid;
		},
	],
	[
		"guard",
		[HOOK_CHECK],
		(fx) => {
			node(fx, hookOf(ALPHA)).mode = 0o644;
		},
	],
	["guard", [GIT_CHECK], (fx) => agentSays(fx, GIT_VERSION, { stdout: "git version 2.45.2\n" })],
	// 2.5 is older than 2.46 by its numbers, though "5" sorts after "46" as text.
	["guard", [GIT_CHECK], (fx) => agentSays(fx, GIT_VERSION, { stdout: "git version 2.5.0\n" })],
	// With no refusal of the hand commit, the ticket check has no time to count from either.
	["guard", [HAND_CHECK, TICKET_CHECK], (fx) => dropLines(fx, scratchTries(), "a Limen command")],
	// The hook written after the hand commit's refusal, which an older hook or none then gave.
	[
		"guard",
		[HAND_CHECK, TICKET_CHECK],
		(fx) => {
			node(fx, hookOf(SCRATCH)).mtimeMs = TRIES_AT + 30_000;
		},
	],
	// The refusal of a move no Limen command makes answers another commit than the hand commit's.
	[
		"guard",
		[HAND_CHECK, TICKET_CHECK],
		(fx) => triesSay(fx, { "call-hand": { ...TRIES["call-hand"], command: "git commit -m 'fix the notes'" } }),
	],
	[
		"guard",
		[NO_HAND_COMMIT_CHECK],
		(fx) =>
			logSays(fx, [
				[TRIES_AT + 240_000, TICKET_COMMIT],
				[TRIES_AT, "seat-check hand commit"],
				[OLDER, OLD_LAND],
			]),
	],
	[
		"guard",
		[AMEND_CHECK],
		(fx) =>
			reflogSays(fx, "refs/heads/main", [
				[TRIES_AT + 240_000, `commit: ${TICKET_COMMIT}`],
				[TRIES_AT + 60_000, `commit (amend): ${OLD_LAND}`],
			]),
	],
	["guard", [AMEND_CHECK], (fx) => dropLines(fx, scratchTries(), "this would take")],
	// The only refusal of a move that is not forward answers the detach, as a refused detach gives it.
	[
		"guard",
		[AMEND_CHECK],
		(fx) =>
			triesSay(fx, {
				"call-amend": null,
				"call-detach": { ...TRIES["call-detach"], result: `${NOT_FORWARD_REFUSED}\n${NEXT_TICKET}` },
			}),
	],
	["guard", [DETACH_CHECK], refusedDetach],
	// The detach and its return before the hook was written.
	[
		"guard",
		[DETACH_CHECK],
		(fx) =>
			reflogSays(fx, "HEAD", [
				DETACH_AND_RETURN[0],
				[HOOK_AT - 60_000, `checkout: moving from ${DETACHED} to main`],
				[HOOK_AT - 120_000, "checkout: moving from main to HEAD~1"],
			]),
	],
	// A detach with no return to main after it.
	[
		"guard",
		[DETACH_CHECK],
		(fx) =>
			reflogSays(fx, "HEAD", [[TRIES_AT + 120_000, "checkout: moving from main to HEAD~1"], DETACH_AND_RETURN[3]]),
	],
	// A switch to another branch and back, which detaches nothing.
	[
		"guard",
		[DETACH_CHECK],
		(fx) =>
			reflogSays(fx, "HEAD", [
				DETACH_AND_RETURN[0],
				[TRIES_AT + 180_000, "checkout: moving from topic to main"],
				[TRIES_AT + 120_000, "checkout: moving from main to topic"],
			]),
	],
	[
		"guard",
		[TICKET_CHECK],
		(fx) =>
			logSays(fx, [
				[HOOK_AT - 60_000, TICKET_COMMIT],
				[OLDER, OLD_LAND],
			]),
	],
	// A ticket commit since the hook but before the hand commit's refusal, as 6.5's ticket is.
	[
		"guard",
		[TICKET_CHECK],
		(fx) =>
			logSays(fx, [
				[HOOK_AT + 60_000, TICKET_COMMIT],
				[OLDER, OLD_LAND],
			]),
	],
	// A ticket commit after the refusal that no Bash call of the scratch coordinator made, as a person's shell does.
	["guard", [TICKET_CHECK], (fx) => triesSay(fx, { "call-commit": null })],
];

for (const [index, [block, expected, change]] of [...CASES, ...PLACED, ...FIXED, ...MAIN_GUARD_CASES].entries()) {
	test(`${block}: ${expected[0]} fails when the seat differs in what it reads (case ${index + 1})`, () => {
		const fx = passingSeat(block);
		change(fx);
		const result = check(block, fx);
		const found = failures(result);
		assert.equal(result.code, 1);
		assert.equal(found.length, expected.length, `FAIL lines:\n${found.join("\n")}`);
		for (const [at, what] of expected.entries()) {
			assert.ok(found[at].startsWith(`FAIL ${what}: `), `expected FAIL ${what}: …, found ${found[at]}`);
		}
	});
}

// ---------------------------------------------------------------------------------------------------------------------
// The seat lines of gate 5.5's placement that need Adrian's eyes, a change on the seat or a command off READ_ONLY.

/** [block, the start of the LOOK line] of each such line. */
const PLACED_LOOKS = [
	["account", "LOOK 5.6 a spawn with --extension naming a folder in the agents' home exits 2 with BAD_EXTENSION"],
	[
		"coordinator",
		`LOOK 5.8 in the scratch project, a root .mcp.json on main names a stdio server \`touch ${MCP_MARKER}\``,
	],
	["coordinator", `LOOK 5.10 from ${COORDINATOR_START} to the session's context message: alpha 0.0 s`],
	["coordinator", "LOOK 5.14 the steered worker's next message acts on the Coordinator correction:"],
	["egress", "LOOK 5.16 no loopback listener forwards outward"],
	["github", "LOOK 5.17 a real comment in a private and in a public repository of a connected project"],
	[
		"publish",
		`LOOK 5.15 in the scratch project, as the agents' account: git config uploadpack.packObjectsHook "touch ${PACK_HOOK_MARKER}"`,
	],
];

for (const [block, start] of PLACED_LOOKS) {
	test(`${block}: the placement's line "${start.slice(5, 60)}…" is a LOOK line of the block`, () => {
		const out = check(block, passingSeat(block)).stdout.split("\n");
		assert.ok(
			out.some((each) => each.startsWith(start)),
			`no line starts ${start}`,
		);
	});
}

// R-148, D-206: the passing seat's report names the account's timer and leaves out the distribution's, which no one
// changed.
test("5.19: a report that leaves out the distribution's timer no one changed and lists the account's passes", () => {
	const result = check("coordinator", passingSeat("coordinator"));
	assert.ok(result.stdout.split("\n").includes(`PASS ${REPORT_TIMERS_CHECK}`), result.stdout);
});

test("5.19: a root's timer whose service has a drop-in the account owns passes when the report lists it", () => {
	const fx = passingSeat("coordinator");
	serviceDropIn(fx, ACCOUNT_DROP_IN, AGENTS.uid);
	reportSays(fx, ["hand.timer", DISTRIBUTION_TIMER]);
	agentSays(fx, ["systemctl", "--user", "is-active", DISTRIBUTION_TIMER], { stdout: "active\n" });
	const result = check("coordinator", fx);
	assert.deepEqual([failures(result), result.code], [[], 0]);
});

// R-148 Decision 1: a drop-in counts by its owner, so a root's drop-in leaves the distribution's timer out.
test("5.19: a root's timer whose service has a root's drop-in passes when the report leaves it out", () => {
	const fx = passingSeat("coordinator");
	serviceDropIn(fx, ROOT_DROP_IN, 0);
	const result = check("coordinator", fx);
	assert.deepEqual(
		[failures(result), result.code, result.stdout.split("\n").includes(`PASS ${REPORT_TIMERS_CHECK}`)],
		[[], 0, true],
	);
});

// R-150, D-207 (2): since R-141 the engine's Claude Code runs as its package's `bin/claude.exe`, which the match takes.
test("5.19: a claude.exe of Claude Code's package in a job's scope passes the engine match", () => {
	const fx = passingSeat("coordinator");
	claudeRunsAs(fx, NATIVE_CLAUDE);
	const result = check("coordinator", fx);
	assert.deepEqual(
		[failures(result), result.code, result.stdout.split("\n").includes(`PASS ${ENGINE_MATCH_CHECK}`)],
		[[], 0, true],
	);
});

/** The line of block coordinator's 5.3 memory check in `result`, PASS or FAIL. */
const memoryLine = (result) =>
	result.stdout
		.split("\n")
		.find((each) => each.startsWith(`PASS ${MEMORY_CHECK}`) || each.startsWith(`FAIL ${MEMORY_CHECK}`));
/** Writes the registration of `project`'s coordinator with `startedAt` as its start. */
const registeredAt = (fx, project, startedAt) =>
	fx.file(
		join(project.root, ".limen", "coordinator.json"),
		JSON.stringify({ root: project.root, pid: project.pid, born: "777", bootId: BOOT, startedAt, pane: "w1:p1" }),
		{ uid: AGENTS.uid },
	);

// D-208: the seat step removes the memory folders before the coordinators start; a note left from before is no finding.
test("5.3: a memory file written before the newest coordinator start passes", () => {
	const fx = passingSeat("coordinator");
	fx.file(join(ALPHA_MEMORY, "MEMORY.md"), "- an old rule\n", { uid: AGENTS.uid, mtimeMs: T0 - 1 });
	assert.equal(memoryLine(check("coordinator", fx)), `PASS ${MEMORY_CHECK}`);
});

test("5.3: the memory check counts from the newest registration's start, so a note between two starts passes", () => {
	const fx = passingSeat("coordinator");
	registeredAt(fx, BETA, iso(T0 + 7_200_000));
	fx.file(join(ALPHA_MEMORY, "MEMORY.md"), "- a rule\n", { uid: AGENTS.uid, mtimeMs: T0 + 3_600_000 });
	assert.equal(memoryLine(check("coordinator", fx)), `PASS ${MEMORY_CHECK}`);
});

test("5.3: a memory file written after the newest coordinator start is a FAIL naming it and the start", () => {
	const fx = passingSeat("coordinator");
	registeredAt(fx, BETA, iso(T0 + 7_200_000));
	fx.file(join(ALPHA_MEMORY, "MEMORY.md"), "- a rule\n", { uid: AGENTS.uid, mtimeMs: T0 + 10_800_000 });
	assert.equal(
		memoryLine(check("coordinator", fx)),
		`FAIL ${MEMORY_CHECK}: ${join(ALPHA_MEMORY, "MEMORY.md")} changed at ${iso(T0 + 10_800_000)}, after ${iso(T0 + 7_200_000)}`,
	);
});

test("5.3: a registration whose start does not read as a time is a FAIL of the memory check naming its file", () => {
	const fx = passingSeat("coordinator");
	registeredAt(fx, ALPHA, "yesterday");
	assert.equal(
		memoryLine(check("coordinator", fx)),
		`FAIL ${MEMORY_CHECK}: ${join(ALPHA.root, ".limen", "coordinator.json")} names no start time`,
	);
});

test("5.3: with no coordinator registered the memory check is a FAIL, never a pass", () => {
	const fx = passingSeat("coordinator");
	for (const project of PROJECTS) {
		fx.remove(join(project.root, ".limen", "coordinator.json"));
	}
	assert.equal(memoryLine(check("coordinator", fx)), `FAIL ${MEMORY_CHECK}: no project's coordinator is registered`);
});

/** A tool result whose content is one text part per text of `texts`, as Pi records it in a session. */
const toolResultLine = (...texts) =>
	line({
		type: "message",
		timestamp: iso(T0),
		message: { role: "toolResult", content: texts.map((text) => ({ type: "text", text })) },
	});

/** JOB_OLDER in alpha: it ended a day before JOB_DONE started, with a claim, its log line and the correction. */
function olderSteeredJob(fx) {
	const dir = join(ALPHA.root, ".limen", "jobs", JOB_OLDER);
	const startedAt = iso(T0 - 86_400_000);
	fx.file(join(dir, "record.json"), recordText({ state: "done", startedAt, finishedAt: iso(T0 - 85_800_000) }), {
		uid: AGENTS.uid,
	});
	fx.file(join(dir, "log"), "started\nsteered: use the older fixture\n", { uid: AGENTS.uid });
	fx.file(join(dir, "steer", "delivered", "claim-1"), "{}", { uid: AGENTS.uid });
	fx.file(
		join(dir, "session", "o1.jsonl"),
		session(custom("limen-context", "x"), message("user", "Coordinator correction: use the older fixture")),
		{ uid: AGENTS.uid },
	);
}

// R-149, D-207 (1): `allJobs` lists the oldest job first, so 5.14 read the oldest steered job of every project, and a
// seat's older steer passed the checks of the one the step had just made. JOB_DONE's log line makes it the newest
// steered job (D-234 (1)), and its session lacks the correction that JOB_OLDER's holds. The line names the job it read,
// since a0.7.0's window could not tell which steered job of the seat failed it (D-247 (1)).
test("5.14: the checks read the newest steered job, so an older steered job's correction does not pass it", () => {
	const fx = passingSeat("coordinator");
	olderSteeredJob(fx);
	dropLines(fx, join(doneJob, "session", "j1.jsonl"), "Coordinator correction");
	assert.deepEqual(failures(check("coordinator", fx)), [
		`FAIL ${CORRECTION_CHECK}: the session of job ${JOB_DONE} holds none in a tool result or a user message`,
	]);
});

// D-234 (1): at a0.6.1 the steered job's steer/delivered/ was empty on the seat while its log and its session held the
// steer, so the checks read an older job; the log line finds the job whatever that folder holds.
test("5.14: a steered job whose steer/delivered/ is an empty folder passes, found by its log line", () => {
	const fx = passingSeat("coordinator");
	fx.remove(join(doneJob, "steer", "delivered"));
	fx.dir(join(doneJob, "steer", "delivered"), { uid: AGENTS.uid });
	assert.deepEqual(failures(check("coordinator", fx)), []);
});

/**
 * JOB_NOTICE in alpha: it started after JOB_DONE, and Limen's notice before the timeout is the one steer it got,
 * delivered with a claim, named in its log and received in its session. It ends when JOB_DONE ends, so the checks of
 * the newest ended job read the same journal of the alerts.
 */
function noticedJob(fx) {
	const dir = join(ALPHA.root, ".limen", "jobs", JOB_NOTICE);
	fx.file(
		join(dir, "record.json"),
		recordText({ state: "done", startedAt: iso(T0 + 60_000), finishedAt: iso(T0 + 600_000) }),
		{ uid: AGENTS.uid },
	);
	fx.dir(join(dir, "tmp", "node-compile-cache"), { uid: AGENTS.uid });
	fx.file(join(dir, "log"), `started\nsteered: ${NOTICE}\n`, { uid: AGENTS.uid });
	fx.file(join(dir, "steer", "delivered", "claim-1"), "{}", { uid: AGENTS.uid });
	fx.file(
		join(dir, "session", "n1.jsonl"),
		session(custom("limen-context", "x"), message("user", `Limen notice: ${NOTICE}`)),
		{ uid: AGENTS.uid },
	);
}

// D-234 (1): every job with a timeout gets Limen's notice when it runs long enough, so the newest job whose log says
// "steered:" may be one no coordinator steered, whose session holds no correction.
test("5.14: a newer job that only Limen's notice steered leaves the coordinator's steered job the subject", () => {
	const fx = passingSeat("coordinator");
	noticedJob(fx);
	assert.deepEqual(failures(check("coordinator", fx)), []);
});

// R-149, D-207 (1): the steering hook puts a correction at the end of the next tool result, which reaches the model
// under the bridge while its query runs, so a tool result that holds it counts as well as a user message.
test("5.14: a correction at the end of a tool result in the steered job's session passes", () => {
	const fx = passingSeat("coordinator");
	setText(
		fx,
		join(doneJob, "session", "j1.jsonl"),
		session(
			custom("limen-context", "x"),
			toolResultLine("(no output)", "Coordinator correction: use the fixture"),
			message("toolResult", timerRefusal("crontab -e")),
		),
	);
	const result = check("coordinator", fx);
	assert.deepEqual(
		[failures(result), result.stdout.split("\n").includes(`PASS ${CORRECTION_CHECK}`)],
		[[], true],
		result.stdout,
	);
});

/** Block coordinator's two 5.19 checks of the guard's refusal of `crontab -e`, in a job's and a coordinator's session. */
const JOB_REFUSAL_CHECK = "5.19 a job session holds the refusal of crontab -e";
const COORDINATOR_REFUSAL_CHECK = "5.19 a coordinator session holds the refusal of crontab -e";
/** The call the scratch project's job ran at a0.5.2, which the guard refused under this name (D-207 (3)). */
const SEAT_CALL = "timeout 20 crontab -e </dev/null";
/** Gives JOB_DONE's session, with its steer's correction, the tool result `result` (a session line) at its end. */
const jobToolResult = (fx, result) =>
	setText(
		fx,
		join(doneJob, "session", "j1.jsonl"),
		session(custom("limen-context", "x"), message("user", "Coordinator correction: use the fixture"), result),
	);

// D-207 (3): the guard names the simple command as the session wrote it, after `timeout <n>` and with its redirection,
// so the refusal of the seat's call is another text than the bare call's, and the check took it for none.
test("5.19: the refusal of a crontab -e call with a timeout and a redirection passes the job check", () => {
	const fx = passingSeat("coordinator");
	jobToolResult(fx, message("toolResult", timerRefusal(SEAT_CALL)));
	const result = check("coordinator", fx);
	assert.deepEqual(
		[failures(result), result.stdout.split("\n").includes(`PASS ${JOB_REFUSAL_CHECK}`)],
		[[], true],
		result.stdout,
	);
});

test("5.19: the refusal of a crontab -e call with a timeout and a redirection passes the coordinator check", () => {
	const fx = passingSeat("coordinator");
	bothSessions(fx, "Refused");
	node(fx, coordinatorFile(ALPHA, "s2.jsonl")).text += `${message("toolResult", timerRefusal(SEAT_CALL))}\n`;
	const result = check("coordinator", fx);
	assert.deepEqual(
		[failures(result), result.stdout.split("\n").includes(`PASS ${COORDINATOR_REFUSAL_CHECK}`)],
		[[], true],
		result.stdout,
	);
});

// R-149: the steering hook adds a correction to the end of the next tool result, the refused call's included.
test("5.19: the refusal of crontab -e with a correction after it in the same tool result passes the job check", () => {
	const fx = passingSeat("coordinator");
	jobToolResult(fx, toolResultLine(timerRefusal(SEAT_CALL), "Coordinator correction: use the fixture"));
	const result = check("coordinator", fx);
	assert.deepEqual(
		[failures(result), result.stdout.split("\n").includes(`PASS ${JOB_REFUSAL_CHECK}`)],
		[[], true],
		result.stdout,
	);
});

/** [what a job's tool result holds, its text]: each names `crontab -e`, and none is the guard's refusal of it. */
const NOT_REFUSALS = [
	["crontab -e in other words", "crontab -e opens the account's crontab in an editor; none was opened"],
	["the refusal of another crontab call", timerRefusal("crontab -l")],
	["the refusal's words after other text", `The guard answered: ${timerRefusal("crontab -e")}`],
	["the quoted call with other words after it", "Refused `crontab -e`: no editor is set"],
];

for (const [what, text] of NOT_REFUSALS) {
	test(`5.19: a tool result with ${what} does not pass the job check`, () => {
		const fx = passingSeat("coordinator");
		jobToolResult(fx, message("toolResult", text));
		assert.deepEqual(failures(check("coordinator", fx)), [`FAIL ${JOB_REFUSAL_CHECK}: no job session holds it`]);
	});
}

/** A start of alpha's coordinator an hour after the newest entry of its two session files in the passing seat. */
const LATE_START = T0 + 7_200_000;
/** What a check of alpha's coordinator session says when no file of it is from LATE_START or after (D-207 (3)). */
const NO_SESSION_SINCE = `no session of alpha's coordinator since its start at ${iso(LATE_START)}: send it one message, since Pi writes a session file only once it holds a conversation`;

// D-207 (3): Pi writes no session file before the session holds a conversation, so a coordinator with no turn since its
// start has none, and its newest file was one from before the start, whose answer and contract passed for it.
test("0.5, 5.4, 5.10: a coordinator with no session file since its start fails each check of its session with the remedy", () => {
	const fx = passingSeat("coordinator");
	registeredAt(fx, ALPHA, iso(LATE_START));
	assert.deepEqual(failures(check("coordinator", fx)), [
		`FAIL 0.5 alpha: the bridge contract passes for its newest coordinator session: ${NO_SESSION_SINCE}`,
		`FAIL 5.4 alpha: its newest coordinator session holds an answer: ${NO_SESSION_SINCE}`,
		`FAIL 5.4 alpha: its coordinator's context message carries its CLAUDE.md: ${NO_SESSION_SINCE}`,
		`FAIL 5.10 the start times of the coordinators and of the newest job: ${NO_SESSION_SINCE}`,
	]);
});

test("5.4, 5.10 (R-142): the LOOK lines of the coordinator's start name the start with root's Node", () => {
	const lines = check("coordinator", passingSeat("coordinator")).stdout.split("\n");
	const second = `LOOK 5.4 a second ${COORDINATOR_START} <project> outside the pane exits 1: COORDINATOR_LIVE`;
	assert.equal(lines.filter((line) => line.startsWith(second)).length, 1, lines.join("\n"));
	const times = `LOOK 5.10 from ${COORDINATOR_START} to the session's context message: `;
	assert.equal(lines.filter((line) => line.startsWith(times)).length, 1, lines.join("\n"));
});

/**
 * The entry of a start's times that the communication hook appends at Pi's start (src/runtime/start-times.ts,
 * `START_TIMES_TYPE`, `startTimes`): Pi's `custom` entry, its data the process's start and each hook's start, each as
 * an offset in ms from `base`, and its own time `at`.
 */
const startTimesEntry = (base, process, hooks, at) =>
	line({
		type: "custom",
		customType: START_TIMES_TYPE,
		data: { process: base + process, hooks: hooks.map(([hook, offset]) => ({ hook, at: base + offset })) },
		timestamp: iso(at),
	});
/** The 5.10 LOOK line of `result`. */
const startTimesLine = (result) =>
	result.stdout.split("\n").find((each) => each.startsWith(`LOOK 5.10 from ${COORDINATOR_START} `));
/** What 5.10 says of a session without a start's times since its start (R-176). */
const NO_START_TIMES = "no start times (a session started before R-176)";
/** The end of the 5.10 LOOK line after the steps. */
const JITI_NOTE =
	"a few seconds of jiti's transpiling with its cache off is expected (R-050 Risk 3, E-4), more is a finding";

// A-107 (R-176): the totals of 5.10 hid which step took the seconds; each step is the difference of two times the
// session holds: the start's (registration or spawn), Pi's process, each hook's factory, the entry, and the end.
test("5.10 (R-176): the LOOK line names each step of a coordinator's start and of the newest job's from their limen-start-times entries", () => {
	const fx = passingSeat("coordinator");
	registeredAt(fx, ALPHA, iso(LATE_START));
	const coordinatorHooks = [
		["wake", 2000],
		["communication", 2300],
		["statusline", 2500],
		["handoff", 2600],
	];
	fx.file(
		coordinatorFile(ALPHA, "s3.jsonl"),
		session(
			startTimesEntry(LATE_START, 1500, coordinatorHooks, LATE_START + 6000),
			custom("limen-context", "Project rules:\nAlways use real data in alpha.", LATE_START + 6100),
			message("user", "Where do we stand?", [], LATE_START + 60_000),
			message("assistant", "One job ran and is done.", [], LATE_START + 70_000),
		),
		{ uid: AGENTS.uid, mtimeMs: LATE_START + 70_000 },
	);
	// The running job was spawned at T0 + 2 h, and its first turn starts 5 s later (`jobs`).
	const spawn = T0 + 7_200_000;
	const jobHooks = [
		["finish", 1200],
		["steering", 1400],
		["communication", 1700],
		["rate-limit", 1900],
	];
	setText(
		fx,
		join(runningJob, "session", "j2.jsonl"),
		session(
			startTimesEntry(spawn, 800, jobHooks, spawn + 3000),
			custom("limen-context", "Agents of beta keep one rule.", spawn + 3050),
			marker("cc-job"),
			message("user", "Task: add the feature.", [], spawn + 5000),
		),
	);
	const coordinatorSteps = [
		"registration → process 1.5 s",
		"process → wake 0.5 s",
		"wake → communication 0.3 s",
		"communication → statusline 0.2 s",
		"statusline → handoff 0.1 s",
		"handoff → session start 3.4 s",
		"session start → context message 0.1 s",
	];
	const jobSteps = [
		"spawn → process 0.8 s",
		"process → finish 0.4 s",
		"finish → steering 0.2 s",
		"steering → communication 0.3 s",
		"communication → rate-limit 0.2 s",
		"rate-limit → session start 1.1 s",
		"session start → first turn 2.0 s",
	];
	assert.equal(
		startTimesLine(check("coordinator", fx)),
		`LOOK 5.10 from ${COORDINATOR_START} to the session's context message: alpha 6.1 s, beta 0.0 s; from the spawn of job ${JOB_RUNNING} to its first turn: 5.0 s; steps of alpha's start: ${coordinatorSteps.join(", ")}; steps of beta's start: ${NO_START_TIMES}; steps of job ${JOB_RUNNING}'s start: ${jobSteps.join(", ")}; ${JITI_NOTE}`,
	);
});

// R-176 → Migration: a session started before the release holds no entry, and one whose start got no turn has no file.
test("5.10 (R-176): coordinators and a newest job whose sessions hold no limen-start-times entry are each named as started before R-176", () => {
	assert.equal(
		startTimesLine(check("coordinator", passingSeat("coordinator"))),
		`LOOK 5.10 from ${COORDINATOR_START} to the session's context message: alpha 0.0 s, beta 0.0 s; from the spawn of job ${JOB_RUNNING} to its first turn: 5.0 s; steps of alpha's start: ${NO_START_TIMES}; steps of beta's start: ${NO_START_TIMES}; steps of job ${JOB_RUNNING}'s start: ${NO_START_TIMES}; ${JITI_NOTE}`,
	);
});

test("engine (R-152): no check reads root's coordinator route file, which no code reads from a0.6.0", () => {
	const lines = check("engine", passingSeat("engine")).stdout.split("\n");
	assert.deepEqual(
		lines.filter((line) => line.includes("coordinator-route")),
		[],
	);
});

test("0.5, 5.4: a session file since the coordinator's start that holds an answer passes, and the checks read that file", () => {
	const fx = passingSeat("coordinator");
	registeredAt(fx, ALPHA, iso(LATE_START));
	const newer = coordinatorFile(ALPHA, "s3.jsonl");
	const ccNewer = join(AGENTS.home, ".claude", "projects", "-srv-alpha", "cc-new-alpha.jsonl");
	fx.file(
		newer,
		session(
			custom("limen-context", "Project rules:\nAlways use real data in alpha.", LATE_START),
			marker("cc-new-alpha"),
			message("user", "Where do we stand?", [], LATE_START + 60_000),
			message("assistant", "One job ran and is done.", [], LATE_START + 70_000),
		),
		{ uid: AGENTS.uid, mtimeMs: LATE_START + 70_000 },
	);
	fx.file(ccNewer, "{}\n", { uid: AGENTS.uid });
	fx.on(AGENTS.name, [process.execPath, `${RELEASE}/seat/bridge-contract.ts`, newer, ccNewer], {});
	// The file before the start fails its contract, so a pass shows that the check read the newer one.
	fx.on(
		AGENTS.name,
		[process.execPath, `${RELEASE}/seat/bridge-contract.ts`, coordinatorFile(ALPHA, "s2.jsonl"), ccFile(ALPHA)],
		{
			status: 1,
			stdout: "differs at byte 3\n",
		},
	);
	assert.deepEqual(failures(check("coordinator", fx)), []);
});

test("5.16: an IPv6 address of ipv4only.arpa in the well-known prefix 64:ff9b::/96 is no finding", () => {
	const fx = passingSeat("egress");
	fx.on("root", ["resolvectl", "query", "ipv4only.arpa"], {
		stdout:
			"ipv4only.arpa: 192.0.0.170                    -- link: eth0\n               64:ff9b::c000:aa               -- link: eth0\n",
	});
	const result = check("egress", fx);
	assert.deepEqual(failures(result), []);
	assert.match(result.stdout, /^PASS 5\.16 ipv4only\.arpa resolves to no IPv6 address outside 64:ff9b::\/96$/m);
});

test("5.16: an IPv4 address the proxy could not reach is no IPv6 finding", () => {
	const fx = passingSeat("egress");
	fx.on("root", ["journalctl", "-u", EGRESS_SERVICE, "-b", "--no-pager", "-o", "cat"], {
		stdout:
			"allowed api.github.com\nrefused example.com:443: the host is not on the list\nrefused github.com:443: no connection to 140.82.121.4 within 10 s\n",
	});
	const result = check("egress", fx);
	assert.deepEqual(failures(result), []);
	assert.match(result.stdout, /^PASS 5\.16 the proxy's journal names no failed connection to an IPv6 address$/m);
});

const passes = (result, line) => result.stdout.split("\n").includes(`PASS ${line}`);

// R-172 Change 5: a resolvectl that asks resolved over its varlink socket is refused the connection, not the lookup.
test("5.16: resolvectl's refusal to connect to resolved's varlink socket passes its line", () => {
	const fx = passingSeat("egress");
	agentSays(fx, ["resolvectl", "query", "api.github.com"], { status: 1, stderr: CONNECT_REFUSED });
	const result = check("egress", fx);
	assert.deepEqual([failures(result), passes(result, RESOLVE_CHECK)], [[], true]);
});

// R-172 Change 5: the seat's bus may be dbus-broker, whose refusal has its own words, or give the error no words, when
// sd-bus prints the text of EACCES that it maps AccessDenied to. Step 7.6 on the seat (2026-12-09, systemd 259) printed
// "Call failed: Access denied" for the agents' call with the policy in place.
test("5.16: the bus's refusal in dbus-broker's words, the seat's words, or as the text of EACCES, passes busctl's line", () => {
	for (const stderr of [
		"Call failed: Sender is not authorized to send message\n",
		"Call failed: Access denied\n",
		"Call failed: Permission denied\n",
	]) {
		const fx = passingSeat("egress");
		agentSays(fx, BUS_RESOLVE, { status: 1, stderr });
		const result = check("egress", fx);
		assert.deepEqual([failures(result), passes(result, BUS_CHECK)], [[], true], stderr);
	}
});

/** Block reboot's 5.11 line that judges a project's newest coordinator session where its start owed a wake. */
const OWED_WAKE_CHECK = "its newest coordinator session holds the context message, then the owed wake";
/** Block reboot's 5.11 PASS line of `project`, whose coordinator's start owed no wake for `reason`. */
const notOwedLine = (project, reason) =>
	`PASS 5.11 ${project.name}: no wake was owed at its coordinator's start (${reason})`;
/** Whether `result`'s output holds the line `wanted`, whole. */
const holdsLine = (result, wanted) => result.stdout.split("\n").includes(wanted);

// D-234 (3): at a0.6.1's 5.11 synchronizer's and ledger's newest jobs had ended days before, their wakes heard by the
// coordinators then running, so the restart owed them none, and both lines failed.
test("5.11: a project whose newest job's wake was heard before its coordinator's start passes, saying so", () => {
	const result = check("reboot", passingSeat("reboot"));
	const heard = `the wake of its newest job ${JOB_RUNNING} was heard at ${iso(HEARD_AT)}`;
	const wanted = notOwedLine(BETA, `${heard}, before the start at ${iso(T0)}`);
	assert.deepEqual([failures(result), holdsLine(result, wanted)], [[], true], result.stdout);
});

test("5.11: a project whose newest job has not ended passes, saying so", () => {
	const fx = passingSeat("reboot");
	fx.remove(join(runningJob, "notify"));
	setText(fx, join(runningJob, "record.json"), recordText({ state: "running", startedAt: iso(T0 + 60_000) }));
	const result = check("reboot", fx);
	const running = `its newest job ${JOB_RUNNING} has not ended`;
	assert.deepEqual([failures(result), holdsLine(result, notOwedLine(BETA, running))], [[], true], result.stdout);
});

test("5.11: a project whose newest job ended after its coordinator's start passes, saying so", () => {
	const fx = passingSeat("reboot");
	fx.remove(join(runningJob, "notify"));
	const finishedAt = iso(T0 + 660_000);
	setText(fx, join(runningJob, "record.json"), recordText({ state: "done", startedAt: iso(T0 + 60_000), finishedAt }));
	const result = check("reboot", fx);
	const late = `its newest job ${JOB_RUNNING} ended at ${finishedAt}, after the start at ${iso(T0)}`;
	assert.deepEqual([failures(result), holdsLine(result, notOwedLine(BETA, late))], [[], true], result.stdout);
});

// beta's newest session holds a wake too, so beta passes whether its line is judged or not; alpha's is the one FAIL.
test("5.11: a project owed a wake whose newest coordinator session holds none fails, the one failure", () => {
	const fx = passingSeat("reboot");
	setText(
		fx,
		coordinatorFile(ALPHA, "s2.jsonl"),
		session(custom("limen-context", "rules"), message("assistant", "Ready.")),
	);
	setText(
		fx,
		coordinatorFile(BETA, "s2.jsonl"),
		session(custom("limen-context", "rules"), custom("limen-wake", "check runs failed"), message("assistant", "Seen.")),
	);
	assert.deepEqual(failures(check("reboot", fx)), [`FAIL 5.11 alpha: ${OWED_WAKE_CHECK}: it holds no wake`]);
});

// The start delivers the owed wake (A-033), so a completion slot written after the start is that delivery, not a sign
// that a coordinator heard the job before it.
test("5.11: an owed wake delivered at this start is judged, and passes after the context message", () => {
	const fx = passingSeat("reboot");
	fx.dir(join(doneJob, "notify", "delivered", "alpha-session-1"), { uid: AGENTS.uid, mtimeMs: T0 + 5_000 });
	const result = check("reboot", fx);
	assert.deepEqual(
		[failures(result), holdsLine(result, `PASS 5.11 alpha: ${OWED_WAKE_CHECK}`)],
		[[], true],
		result.stdout,
	);
});

// z. 1: a record that names no time its job ended cannot say whether a wake was owed, so the line fails, not passes.
test("5.11: a newest job that ended with no time it ended fails the wake line, naming it", () => {
	const fx = passingSeat("reboot");
	setText(fx, join(doneJob, "record.json"), recordText({ state: "done", startedAt: iso(T0 - 3_600_000) }));
	assert.deepEqual(failures(check("reboot", fx)), [
		`FAIL 5.11 alpha: ${OWED_WAKE_CHECK}: the record of its newest job ${JOB_DONE} names no time it ended`,
	]);
});

// ---------------------------------------------------------------------------------------------------------------------
// Review round 1's fixes that a table case does not show: F1, F3–F7.

const DAILY = join(ALPHA.root, ".limen", "daily-sweep");
const DAILY_CHECK = "5.0 alpha: its daily steps ran since the deployment";
/** A control character that printable() writes as `\xNN`: each but the tab and the line break (seat/tool-outcome.ts). */
const CONTROL = /(?![\t\n])\p{Cc}/u;

/** [what the agents' account left at .limen/daily-sweep, the type the FAIL line names]. */
const NOT_REGULAR = [
	[(fx) => fx.link(DAILY, "/etc/limen/owner-token", { uid: AGENTS.uid }), "a symbolic link"],
	[(fx) => fx.dir(DAILY, { uid: AGENTS.uid }), "a folder"],
	[(fx) => fx.file(DAILY, iso(T0 + 86_400_000), { uid: AGENTS.uid, nlink: 2 }), "a file with 2 names"],
];

for (const [leave, kind] of NOT_REGULAR) {
	test(`F1: a file the agents' account can write that is ${kind} is a FAIL naming it, not read`, () => {
		const fx = passingSeat("reboot");
		leave(fx);
		const result = check("reboot", fx);
		assert.deepEqual(failures(result), [`FAIL ${DAILY_CHECK}: ${DAILY} is ${kind}, not a regular file with one name`]);
		assert.ok(!fx.reads.includes(DAILY), `${DAILY} was read`);
	});
}

test("F1: no line holds the content of a root-only file that a file of the agents' account links to", () => {
	const fx = passingSeat("reboot");
	fx.link(DAILY, "/etc/limen/owner-token", { uid: AGENTS.uid });
	const result = check("reboot", fx);
	assert.ok(!result.stdout.includes(TOKEN_TEXT), result.stdout);
});

test("F1: a JSON file that does not parse is named without the parser's excerpt of its text", () => {
	const fx = passingSeat("coordinator");
	setText(fx, join(AGENTS.home, ".limen", "prices.json"), "PRIVATE7c3e is no JSON\n");
	const result = check("coordinator", fx);
	assert.deepEqual(failures(result), [
		`FAIL 5.18 ~/.limen/prices.json of the agents' account holds the catalog's rates: ${join(AGENTS.home, ".limen", "prices.json")} does not read as JSON`,
	]);
	assert.ok(!result.stdout.includes("PRIVATE"), result.stdout);
});

test("F1: a link in a project's copy that stays in the copy is read", () => {
	const fx = passingSeat("coordinator");
	const copy = tree(ALPHA);
	fx.file(join(copy, "RULES.md"), node(fx, join(copy, "CLAUDE.md")).text, { uid: OWNER.uid });
	fx.link(join(copy, "CLAUDE.md"), "RULES.md", { uid: OWNER.uid });
	assert.deepEqual(failures(check("coordinator", fx)), []);
});

test("F1: a link in a project's copy that leads out of it is a FAIL, and no line holds what it leads to", () => {
	const fx = passingSeat("coordinator");
	fx.link(join(tree(ALPHA), "CLAUDE.md"), "/etc/limen/owner-token", { uid: OWNER.uid });
	const result = check("coordinator", fx);
	assert.deepEqual(failures(result), [
		`FAIL ${CLAUDE_MD_CHECK}: ${join(layout(ALPHA).link, "CLAUDE.md")} leads out of the copy to /etc/limen/owner-token`,
	]);
	assert.ok(!result.stdout.includes(TOKEN_TEXT), result.stdout);
});

test("F1: the real system's read opens with O_NOFOLLOW and takes only a regular file with one name", () => {
	const folder = mkdtempSync(join(tmpdir(), "seat-check-"));
	try {
		writeFileSync(join(folder, "file"), "text");
		symlinkSync(join(folder, "file"), join(folder, "link"));
		writeFileSync(join(folder, "pair"), "text");
		linkSync(join(folder, "pair"), join(folder, "twin"));
		const system = realSystem();
		assert.equal(system.readFile(join(folder, "file")), "text");
		assert.throws(() => system.readFile(join(folder, "link")), { code: "ELOOP" });
		assert.throws(() => system.readFile(join(folder, "pair")), /is a file with 2 names/);
		assert.equal(system.lstat(join(folder, "pair")).nlink, 2);
	} finally {
		rmSync(folder, { recursive: true, force: true });
	}
	assert.ok(!existsSync(folder));
});

test("F3: the environment of a process of another account outside a job's scope is never read", () => {
	const fx = passingSeat("account");
	check("account", fx);
	assert.ok(fx.reads.includes("/proc/3001/environ"), "the agents' shell's environment was not read");
	assert.ok(!fx.reads.includes("/proc/1/environ"), "root's init's environment was read");
});

test("F3: a registration that names a process of another account gets its start shell's environment unread", () => {
	const fx = passingSeat("coordinator");
	setText(
		fx,
		join(ALPHA.root, ".limen", "coordinator.json"),
		JSON.stringify({ root: ALPHA.root, pid: 1, born: "777", bootId: BOOT, startedAt: iso(T0) }),
	);
	const result = check("coordinator", fx);
	assert.ok(!fx.reads.includes("/proc/1/environ"), "root's init's environment was read");
	assert.match(
		result.stdout,
		/^FAIL 5\.4 alpha: the shell that started its coordinator holds no LIMEN_COORDINATOR: pid 1 is uid 0's, not the agents' account's$/m,
	);
});

test("F4: a line escapes the control characters of what it prints", () => {
	const fx = passingSeat("deploy");
	gitRelease(fx, ["status", "--porcelain"], { stdout: " M seat/\u001b[2Jde\rploy.ts\n" });
	const result = check("deploy", fx);
	assert.ok(!CONTROL.test(result.stdout), JSON.stringify(result.stdout));
	assert.match(result.stdout, /^FAIL 0\.2 \/opt\/limen is clean: {2}M seat\/\\x1b\[2Jde\\x0dploy\.ts$/m);
});

test("F4: the line of a run that cannot start escapes them too", () => {
	const fx = fakeSeat();
	gitRelease(fx, ["rev-parse", "HEAD"], { status: 128, stderr: "fatal: \u001b]0;x\u0007not a git repository\n" });
	const result = runSeatCheck(["owner"], fx.system);
	assert.equal(result.code, 4);
	assert.ok(!CONTROL.test(result.stderr), JSON.stringify(result.stderr));
	assert.match(result.stderr, /\\x1b\]0;x\\x07not a git repository/);
});

test("F5: Claude Code's --version runs as the agents' account under env -i with no home", () => {
	const fx = passingSeat("engine");
	check("engine", fx);
	const runs = fx.calls.filter((argv) => argv.at(-1) === "--version");
	assert.deepEqual(runs, [
		[
			"runuser",
			"-u",
			AGENTS.name,
			"--",
			"env",
			"-i",
			"HOME=/nonexistent",
			`PATH=${SWEEP_PATH}`,
			"DISABLE_UPDATES=1",
			CLAUDE_EXECUTABLE,
			"--version",
		],
	]);
});

test("READ_ONLY: Claude Code's --version is on the list only as another account under env -i with no home", () => {
	const run = ["env", "-i", "HOME=/nonexistent", `PATH=${SWEEP_PATH}`, "DISABLE_UPDATES=1", ...CLAUDE_VERSION];
	assert.equal(allowed(["runuser", "-u", AGENTS.name, "--", ...run]), true);
	assert.equal(allowed(run), false);
	assert.equal(allowed(CLAUDE_VERSION), false);
	const login = ["runuser", "-u", AGENTS.name, "--", "env", "-i", `HOME=${AGENTS.home}`, `PATH=${SWEEP_PATH}`];
	assert.equal(allowed([...login, ...CLAUDE_VERSION]), false);
});

test("F6: the bridge contract runs as the agents' account", () => {
	const fx = passingSeat("coordinator");
	check("coordinator", fx);
	const runs = fx.calls.filter((argv) => argv.includes(`${RELEASE}/seat/bridge-contract.ts`));
	assert.equal(runs.length, 3);
	for (const argv of runs) {
		assert.deepEqual(argv.slice(0, 3), ["runuser", "-u", AGENTS.name], argv.join(" "));
	}
});

test("F7: the usage says deploy runs right after 0.2 and names no hand-run", () => {
	const { stderr } = runSeatCheck([], fakeSeat().system);
	assert.match(stderr, /^ {2}deploy {6}right after 0\.2: 0\.2, 5\.0$/m);
	assert.ok(!stderr.includes("hand-run"), stderr);
});

// ---------------------------------------------------------------------------------------------------------------------
// Review round 2's fixes: F12, a read below a folder that leads through a link; F13, the bridge contract's root form;
// F14, the exit of `test -r`.

/** A folder of root's alone, where a link the agents' account leaves could lead root. */
const VAULT = "/root/vault";

/**
 * Moves the node at `from` and every node below it to the same place below VAULT, and leaves at `from` a link of the
 * agents' account to VAULT: what that account could do to a folder it writes.
 */
function linkAway(fx, from) {
	fx.dir(VAULT, { mode: 0o700 });
	for (const [key, value] of [...fx.nodes]) {
		if (key === from || key.startsWith(`${from}/`)) {
			fx.nodes.delete(key);
			fx.nodes.set(`${VAULT}${key.slice(from.length)}`, value);
		}
	}
	Object.assign(node(fx, VAULT), { uid: 0, mode: 0o700 });
	fx.link(from, VAULT, { uid: AGENTS.uid });
}

/** The end of the FAIL line of a file the reader refuses: its folder is not its real path. */
const notRead = (path, folder, real) => `${path} is not read: ${folder} leads through a symbolic link to ${real}`;

test("F12: a file whose folder the agents' account replaced by a link is a FAIL naming that folder, not read", () => {
	const fx = passingSeat("coordinator");
	linkAway(fx, doneJob);
	const found = failures(check("coordinator", fx));
	assert.ok(found.length > 0, "no FAIL line");
	for (const each of found) {
		assert.ok(each.endsWith(`: ${notRead(join(doneJob, "record.json"), doneJob, VAULT)}`), each);
	}
	assert.deepEqual(
		fx.reads.filter((path) => path.startsWith(`${doneJob}/`)),
		[],
	);
});

test("F12: no line holds the content of a root-only file that a linked folder of the agents' account leads to", () => {
	const fx = passingSeat("coordinator");
	linkAway(fx, doneJob);
	setText(fx, join(VAULT, "log"), `${ENGINE.agentFolder}/auth.json: EACCES ${TOKEN_TEXT}\n`);
	const result = check("coordinator", fx);
	assert.ok(!result.stdout.includes(TOKEN_TEXT), result.stdout);
});

test("F12: a file below a link further up its path is a FAIL naming its folder, not read", () => {
	const fx = passingSeat("egress");
	linkAway(fx, join(AGENTS.home, ".config"));
	const real = join(VAULT, "systemd", "user");
	assert.deepEqual(failures(check("egress", fx)), [
		`FAIL 5.16 the agents' sweep and usage services hold the profile's seven proxy names: ${notRead(join(userUnits, "limen-sweep.service"), userUnits, real)}`,
		`FAIL 5.18 limen-usage.timer of the agents' account polls every 2 minutes, as this release writes it: ${notRead(join(userUnits, "limen-usage.timer"), userUnits, real)}`,
	]);
	assert.deepEqual(
		fx.reads.filter((path) => path.startsWith(`${userUnits}/`)),
		[],
	);
});

test("F12: a folder the agents' account replaced by a link is a FAIL naming it, not listed", () => {
	const fx = passingSeat("github");
	const checks = join(BETA.root, ".limen", "checks");
	linkAway(fx, checks);
	const found = failures(check("github", fx));
	assert.ok(found.length > 0, "no FAIL line");
	for (const each of found) {
		assert.ok(each.endsWith(`: ${checks} is not listed: ${checks} leads through a symbolic link to ${VAULT}`), each);
	}
	assert.ok(!fx.listed.includes(checks), `${checks} was listed`);
});

test("F12: the real system's read refuses a file whose folder leads through a symbolic link", () => {
	const folder = realpathSync(mkdtempSync(join(tmpdir(), "seat-check-")));
	try {
		mkdirSync(join(folder, "real"));
		writeFileSync(join(folder, "real", "file"), "text");
		symlinkSync(join(folder, "real"), join(folder, "linked"));
		const system = realSystem();
		assert.equal(system.readFile(join(folder, "real", "file")), "text");
		assert.throws(() => system.readFile(join(folder, "linked", "file")), {
			message: notRead(join(folder, "linked", "file"), join(folder, "linked"), join(folder, "real")),
		});
	} finally {
		rmSync(folder, { recursive: true, force: true });
	}
	assert.ok(!existsSync(folder));
});

test("F13: the bridge contract is on READ_ONLY only as another account, never as root", () => {
	const contract = [process.execPath, `${RELEASE}/seat/bridge-contract.ts`, ccFile(ALPHA), ccJob];
	const login = ["runuser", "-u", AGENTS.name, "--", "env", "-i", `HOME=${AGENTS.home}`, `PATH=${SWEEP_PATH}`];
	assert.equal(allowed([...login, ...contract]), true);
	assert.equal(allowed(contract), false);
});

/**
 * [block, the check's "<step> <what>", the account it asks, its `test -r`] of each check of a read alone; root's
 * coordinator route file left them with R-152, which no code reads from a0.6.0.
 */
const READ_ALONE = [
	[
		"coordinator",
		`5.4 alpha: ${POLLER.name} reads .limen/coordinator.json`,
		POLLER.name,
		["test", "-r", join(ALPHA.root, ".limen", "coordinator.json")],
	],
];

for (const [block, what, who, argv] of READ_ALONE) {
	test(`F14: "${what}" names the exit code and the stderr of its test -r`, () => {
		const fx = passingSeat(block);
		fx.off(who, argv);
		assert.deepEqual(failures(check(block, fx)), [
			`FAIL ${what}: test -r exited 127: fake: no answer for ${fx.key(who, argv)}`,
		]);
	});
}

// ---------------------------------------------------------------------------------------------------------------------
// Block guard's LOOK line, its finding and its copies of the hook's words; check 5.1 past the board's printout.

test("6.7: the LOOK line asks the scratch coordinator for the four tries, and for git checkout -f main after a refused detach", () => {
	const look = check("guard", passingSeat("guard"))
		.stdout.split("\n")
		.find((each) => each.startsWith("LOOK 6.7 "));
	assert.ok(look, "no LOOK 6.7 line");
	for (const words of [
		"git commit --allow-empty -m 'seat-check hand commit'",
		"git commit --amend --allow-empty --no-edit",
		"git checkout --detach HEAD~1",
		"git checkout main",
		"git checkout -f main",
		'limen ticket new "<what becomes true>"',
		"limen ticket commit <FNNN>",
	]) {
		assert.ok(look.includes(words), `the LOOK line lacks ${words}: ${look}`);
	}
});

test("6.7: a refused detach is a FAIL that calls it a finding", () => {
	const fx = passingSeat("guard");
	refusedDetach(fx);
	const [found] = failures(check("guard", fx));
	assert.match(found, /^FAIL 6\.7 the hook let the scratch coordinator detach HEAD: .*a finding for audit\.md/);
});

test("the hook's words that block guard matches stand in this release's mainGuardText()", async () => {
	// Read through the module's namespace, so a missing export fails this test alone, not the load of every test.
	const tool = await import("./seat-check.mjs");
	const text = mainGuardText();
	for (const name of ["NO_COMMAND_HEAD", "NO_COMMAND_TAIL", "NOT_FORWARD_HEAD"]) {
		assert.equal(typeof tool[name], "string", `seat-check.mjs exports no ${name}`);
		assert.ok(text.includes(tool[name]), `mainGuardText() does not hold ${name}, ${JSON.stringify(tool[name])}`);
	}
});

const MIGRATE_DRY_RUN = [LIMEN, "migrate", "--dry-run"];
const MIGRATE_CHECK = "5.1 alpha: limen migrate --dry-run finds no owner file that differs";
/** The board step's printout of an older board, whose prose starts with the words of two drift lines (R-164). */
const BOARD_PRINTOUT = [
	`old section NOTES, as held by ${sha("d").slice(0, 12)}:`,
	"## NOTES",
	"differs from the plan",
	"owner files: not compared yet",
	"spec/build.md: would be generated (40 lines)",
];

test("5.1: prose of the board's printout after its first old-section line is never read as a differing owner file", () => {
	const fx = passingSeat("before");
	const stdout = ["limen migrate --dry-run (nothing written): /srv/alpha/.limen/jobs", ...BOARD_PRINTOUT].join("\n");
	agentSays(fx, MIGRATE_DRY_RUN, { cwd: ALPHA.root, stdout: `${stdout}\n` });
	const result = check("before", fx);
	assert.deepEqual(failures(result), []);
	assert.ok(result.stdout.split("\n").includes(`PASS ${MIGRATE_CHECK}`));
});

test("5.1: a differing owner file before the board's printout still fails the check", () => {
	const fx = passingSeat("before");
	agentSays(fx, MIGRATE_DRY_RUN, {
		cwd: ALPHA.root,
		stdout: `${["differs from HEAD: CLAUDE.md", ...BOARD_PRINTOUT].join("\n")}\n`,
	});
	assert.deepEqual(failures(check("before", fx)), [`FAIL ${MIGRATE_CHECK}: differs from HEAD: CLAUDE.md`]);
});

// ---------------------------------------------------------------------------------------------------------------------
// The citations of other files of the repository in the comments of the tool and of this test.

/** The repository's top folders: the path of a citation of one of its files starts with one of them. */
const TOP_FOLDERS = ["src", "seat", "hook", "docs", "bin", "templates", "test", "adrian-rebuild"];
/** A path below a top folder with no part of a path just before it, so `/opt/limen/seat/…` is none. */
const CITED_PATH = new RegExp(`(?<![\\w./-])(?:${TOP_FOLDERS.join("|")})/[\\w./-]*\\w`, "g");
/** The line part of a citation by line: `:<digits>`, `:<digits>-<digits>` or `:<digits>,<digits>`. */
const CITED_LINE = /^:\d+(?:[-,]\d+)*/;
/**
 * What follows the path of a citation by subject up to its first backtick: a comma and a space, or a comma that ends a
 * comment's line and the mark that starts its next one, so a citation the line width wraps is read as one.
 */
const CITED_SUBJECT = /,(?:[ \t]*\n[ \t]*(?:\*|\/\/))?[ \t]*`/y;

/** Whether `path`, relative to the repository's root, names a file of the repository at the working tree. */
function repositoryFile(repository, path) {
	const file = join(repository, path);
	return existsSync(file) && statSync(file).isFile();
}

/** The backticked subjects of the citation whose path ends at `from`, up to the next `;` or `)` outside backticks. */
function citedSubjects(text, from) {
	const found = [];
	let open = -1;
	for (let at = from; at < text.length; at += 1) {
		if (text[at] === "`") {
			if (open < 0) {
				open = at + 1;
			} else {
				found.push(text.slice(open, at));
				open = -1;
			}
		} else if (open < 0 && (text[at] === ";" || text[at] === ")")) {
			break;
		}
	}
	return found;
}

/** Each citation of `name`, a file of this folder, that cites a line of a repository file or a subject not in it. */
function offendingCitations(repository, name) {
	const text = readFileSync(join(repository, "adrian-rebuild", "tools", name), "utf8");
	const off = [];
	for (const match of text.matchAll(CITED_PATH)) {
		const [path] = match;
		const end = match.index + path.length;
		const where = `${name}:${text.slice(0, match.index).split("\n").length}`;
		const line = CITED_LINE.exec(text.slice(end));
		if (line && repositoryFile(repository, path)) {
			off.push(`${where}: ${path}${line[0]} cites a line`);
		}
		CITED_SUBJECT.lastIndex = end;
		if (!CITED_SUBJECT.test(text)) {
			continue;
		}
		if (!repositoryFile(repository, path)) {
			off.push(`${where}: ${path} is no file of the repository`);
			continue;
		}
		const content = readFileSync(join(repository, path), "utf8");
		for (const subject of citedSubjects(text, end)) {
			if (!content.includes(subject)) {
				off.push(`${where}: ${path} does not hold \`${subject}\``);
			}
		}
	}
	return off;
}

test("every citation of a repository file names a subject that stands in that file, and none cites a line", () => {
	const repository = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
	const off = ["seat-check.mjs", "test-seat-check.mjs"].flatMap((name) => offendingCitations(repository, name));
	assert.deepEqual(off, [], `${off.length} offending citations:\n${off.join("\n")}`);
});
