/* PL: Kontrole seata etapów 5 i 6 (D-160 (3)): jedenaście bloków, każdy uruchamiany przez roota na seacie poleceniem
   `node /opt/limen/adrian-rebuild/tools/seat-check.mjs <blok> [--scratch <checkout>]`, z jednym wynikiem do wklejenia:
   linia PASS, FAIL albo LOOK na kontrolę i linia podsumowania; kod 0 bez FAIL, 1 z FAIL, 2 przy błędzie użycia,
   4 gdy nie może ruszyć (nie root, /opt/limen nie jest checkoutem). Tylko czyta: każde polecenie stoi na liście
   READ_ONLY, dane bierze z tego, co seat zapisał (właściciel checkoutów, wpisy właściciela, User= jednostek), ścieżki
   i nazwy z modułów tagu. Zawiera też 21 linii kontroli, które rozmieszczenie bramki 5.5 dodało do 14 kroków (5.0 z
   R-119 w bloku reboot, po pierwszym dziennym prune). Od poprawek recenzji (F1–F14) czyta plik tylko jako zwykły plik
   o jednej nazwie w folderze, do którego nie prowadzi żadne dowiązanie, i nie listuje folderu za dowiązaniem,
   środowisko procesu czyta tylko konta agentów albo zakresu joba, zapisuje znaki sterujące jako \xNN, uruchamia
   Claude Code i kontrakt bridge'a tylko jako konto agentów, a kontrola czekająca na porażkę polecenia przyjmuje tylko
   jego własną odmowę i podaje kod wyjścia. Stan: działa na atrapach w test-seat-check.mjs; od R-143 blok engine
   przyjmuje w drzewie silnika tylko dowiązanie roota `auth.json` każdego folderu agenta do jego magazynu logowań
   i sprawdza te dowiązania oraz folder magazynów (konta agentów, 0700, foldery nad nim roota); od R-148 kontrola 5.19
   bloku coordinator stosuje do listy timerów konta agentów regułę samego raportu obcej pracy (pomija tylko nietknięty
   timer roota: pliki timera i jego usługi wraz z drop-inami roota na ścieżce i pod prawdziwą ścieżką) i porównuje wynik
   z `timers` w `foreign-work.json`; od R-149 kontrole 5.14 przyjmują korektę koordynatora w wyniku narzędzia albo
   w wiadomości użytkownika, czyli tam, gdzie model ją dostał, a od D-234 (1) czytają najnowszy job, którego log ma
   linię `steered:` steera koordynatora (nie job z niepustym `steer/delivered/`, który na seacie bywa pusty), i pomijają
   w niej powiadomienie Limena przed timeoutem, którego słowa biorą z deadlineSteerText, a nie z własnej kopii, a od
   D-247 (1) linia FAIL o korekcie podaje id tego joba; od R-151
   kontrole 5.20 sprawdzają w procesach zakresów koordynatora i joba także CLAUDE_CODE_DISABLE_AUTO_MEMORY=1, a linia
   5.3 bloku coordinator, że żaden plik pod `~/.claude/projects/<folder>/memory/` konta agentów nie zmienił się
   po najnowszym starcie koordynatora z rejestracji (auto-pamięć Claude Code wyłączona, D-208); od poprawki po bloku
   coordinator przy a0.5.2 (D-207 (3)) obie kontrole 5.19 przyjmują odmowę strażnika dla każdego wywołania `crontab`
   ze słowem `-e`, także po `timeout <n>` i z przekierowaniem, a kontrole sesji koordynatora (0.5, 5.4, 5.10, 5.11)
   czytają tylko jego pliki sesji od startu z rejestracji i bez takiego pliku każą wysłać mu jedną wiadomość; na seacie
   przy wdrożeniu a0.5.0 (3.12) uruchomione bloki deploy, before, owner
   i engine, a fałszywy FAIL kroku 5.23 w bloku owner (`find` konta agentów dziedziczył katalog roota `/root`) usuwa
   poprawka, po której runWith uruchamia polecenie innego konta w `/`, gdy kontrola nie podaje folderu; od zmiany po
   R-152 blok engine nie sprawdza już pliku trasy koordynatora roota (od a0.6.0 trasa jest w `routes.json` kopii),
   a linie LOOK 5.4 i 5.10 nazywają start stałą COORDINATOR_START, czyli węzłem roota (R-142); komentarze
   cytują inne pliki repozytorium po nazwie tego, co cytują (stałej, funkcji, frazy), a nie po numerze linii, a test
   w test-seat-check.mjs sprawdza, że każda taka nazwa stoi w swoim pliku. Blok guard (krok 6.7, ostatni w kolejności
   okna, po reboot; jak publish tylko z --scratch) sprawdza w każdym projekcie hak na main (tekst mainGuardText() tagu,
   plik konta agentów z trybem 0755) i git konta agentów (2.46 lub nowszy), a po czterech próbach koordynatora scratch
   czyta od zapisu haka jego sesje, log main i reflogi checkoutu: odmowę ręcznego commita i amendu (każda liczy się
   tylko jako wynik wywołania Bash, którego polecenie ma słowa tej próby), odłączenie HEAD z powrotem na main (odmowa
   to znalezisko) i commit ticketu na main nie starszy od odmowy ręcznego commita, z wywołaniem `limen ticket commit`
   koordynatora, też nie starszym. Kontrola 5.1 bloku before czyta tylko linie `limen migrate --dry-run`
   przed pierwszą linią wydruku starej tablicy (`old section …, as held by …:`), więc wydrukowanej prozy nie bierze za
   plik właściciela, który się różni. Od D-234 (3) linia 5.11 bloku reboot o wake'u ocenia tylko projekt, któremu start
   koordynatora był winien wake: jego najnowszy job skończył się przed startem z rejestracji i żaden slot ukończenia
   w `notify/delivered/` tego joba (completionSlots) nie jest sprzed startu; każdy inny projekt dostaje linię PASS
   z powodem (brak joba, job trwa, skończył się po starcie, jego wake usłyszano przed startem), a odczyt, który się nie
   udaje, jest FAIL tej linii. Od R-172 blok egress porównuje trzy jednostki egress dla uid agentów i konta proxy oraz
   sprawdza, że konto agentów nie dociera do żadnego lokalnego interfejsu systemd-resolved: resolvectl przechodzi przy
   każdym niezerowym kodzie z własną odmową zapytania albo połączenia z gniazdem varlink, busctl wywołania
   ResolveHostname usługi resolve1 przy odmowie magistrali (słowa dbus-daemon, dbus-broker, „Access denied” z seata
   w kroku 7.6 albo tekst EACCES), varlinkctl na gnieździe przy odmowie połączenia, getent hosts tylko przy własnym
   kodzie 2, a jako root, że jednostka resolvera jest aktywna, a ACL gniazda (getfacl -p) daje kontu agentów `---`;
   poza słowami busctl z seata słowa odmów są zgadnięte.
   Od R-176 linia LOOK 5.10 obok obu sum rozpisuje najnowszy start każdego koordynatora i najnowszego joba na kroki
   z wpisu `limen-start-times` sesji (rejestracja albo spawn, proces Pi, początek fabryki każdego hooka, start sesji,
   wiadomość kontekstowa albo pierwsza tura), a sesję bez takiego wpisu od startu nazywa sesją sprzed R-176.
   Od R-210 kontrola 5.3 ustawień bridge'a i kontrola 5.20 jednego pliku wykonywalnego Claude Code obejmują w bloku
   engine także folder agenta research, obok folderów joba i koordynatora, bo runner badań jest jego pierwszym
   czytelnikiem. Od R-227 wzorce identyfikatora SHA-1 i nazwy projektu czyta z `src/git-names.ts`, a ścieżkę Node'a
   roota (`ROOT_NODE`) z `src/platform/engine-install.ts`, bez własnych kopii. */
// Usage: node /opt/limen/adrian-rebuild/tools/seat-check.mjs <block> [--scratch <checkout>]   (as root, on the seat)
import { spawnSync } from "node:child_process";
import {
	closeSync,
	constants,
	existsSync,
	fstatSync,
	lstatSync,
	openSync,
	readdirSync,
	readFileSync,
	readlinkSync,
	realpathSync,
} from "node:fs";
import { BlockList, isIPv6 } from "node:net";
import { basename, dirname, isAbsolute, join } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import { VERIFICATIONS } from "../../seat/deploy.ts";
import {
	EGRESS_HOSTS,
	EGRESS_PORT,
	EGRESS_RESOLVER_SERVICE,
	EGRESS_RULES_FILE,
	EGRESS_RULES_SERVICE,
	EGRESS_SERVICE,
	egressRules,
	egressUnits,
	RESOLVE_SOCKET,
} from "../../seat/egress.ts";
import { registryPaths } from "../../seat/registries.ts";
import { printable } from "../../seat/tool-outcome.ts";
import {
	ALERTS_SERVICE,
	ALERTS_TIMER,
	GITHUB_SERVICE,
	OWNER_FOLDER,
	OWNER_SERVICE,
	OWNER_STATE_FOLDER,
	OWNER_TIMER,
	OWNER_TOKEN_FILE,
	unitUser,
} from "../../seat/units.ts";
import { COORDINATOR_SETS, proxyValues } from "../../src/config.ts";
import { PROJECT_NAME, SHA1_ID } from "../../src/git-names.ts";
import { POLLER, RELEASE_CLI, SETTINGS_FILE } from "../../src/integrations/github-settings.ts";
import { unregisteredArchive } from "../../src/job/record.ts";
import { completionSlots } from "../../src/job/wake-delivery.ts";
import { ownerGone } from "../../src/lock.ts";
import { BRIDGE, CLAUDE_CODE, engineInstall, PI, ROOT_NODE } from "../../src/platform/engine-install.ts";
import {
	BRIDGE_SETTINGS,
	COORDINATOR_SETTING_SOURCES,
	JOB_SETTING_SOURCES,
	RESEARCH_SETTING_SOURCES,
	storeLinks,
} from "../../src/platform/job-agent-folder.ts";
import {
	parseBootId,
	parseCmdline,
	parseStat,
	parseTimerUnits,
	parseUnitFiles,
	UNIT_FILES_SHOW,
} from "../../src/platform/linux.ts";
import {
	renderUnit,
	SWEEP_PATH,
	SWEEP_SERVICE,
	sweepUnits,
	USAGE_SERVICE,
	USAGE_TIMER,
	usageUnits,
} from "../../src/platform/systemd-units.ts";
import { checksStatePath } from "../../src/project/check-records.ts";
import { HELD_DIGITS, landOwnerTrailer } from "../../src/project/coverage-rule.ts";
import { mainGuardText } from "../../src/project/main-guard.ts";
import { PRICES_FILE } from "../../src/project/model-prices.ts";
import { USAGE_FILE } from "../../src/project/provider-usage.ts";
import {
	COPY_FOLDER,
	copyLayout,
	GITHUB_ADDRESS,
	githubRepository,
	holdRecordPath,
	ownerRecordFolder,
	treeName,
} from "../../src/project/published-copy.ts";
import { COORDINATOR_START, registrationFile } from "../../src/runtime/coordinator-registration.ts";
import { coordinatorOfScope } from "../../src/runtime/coordinator-session.ts";
import { engineOf, reportedTimers } from "../../src/runtime/foreign-work.ts";
import { jobOfScope } from "../../src/runtime/launcher.ts";
import { callTimeout, timerRefusal } from "../../src/runtime/mistake-guard.ts";
import { START_TIMES_TYPE } from "../../src/runtime/start-times.ts";
import { deadlineSteerText } from "../../src/runtime/wrapper.ts";

// ---------------------------------------------------------------------------------------------------------------------
// Paths, names and texts. Each comes from the tag's own module where one exports it, else from the source it names.

/** The release checkout, the folder above the CLI's `bin/`. */
const RELEASE = dirname(dirname(RELEASE_CLI));
const ENGINE = engineInstall();
/** Root's link of each agent folder to its store of logins, the one link that leads outside the tree (D-202). */
const STORE_LINKS = storeLinks(ENGINE);
const TOOL = `node ${RELEASE}/adrian-rebuild/tools/seat-check.mjs`;
/** Where root's installs put the seat services' units (seat/deploy.ts, `SYSTEM_UNITS`). */
const SYSTEM_UNITS = "/etc/systemd/system";
const ROOT_UID = 0;
/**
 * The mode bits that let a group or others write, and so replace what a folder holds (src/platform/root-owned.ts,
 * `SHARED_WRITE`).
 */
const SHARED_WRITE = 0o022;
/** The record states of a job that runs or starts (src/job/record.ts, `JOB_STATES`). */
const LIVE_STATES = ["starting", "running"];
/** The account's Limen home below its home folder (src/project/seat.ts, `seatDir`). */
const LIMEN_HOME = ".limen";
/** The folder of the coordinators' Pi sessions in the Limen home (src/runtime/coordinator-session.ts, `SESSIONS`). */
const COORDINATOR_SESSIONS = "coordinator-sessions";
/** The kernel's boot id (src/platform/linux.ts, `bootId`). */
const BOOT_ID_FILE = "/proc/sys/kernel/random/boot_id";
/**
 * The names Limen sets to 1 for Claude Code in every job's and coordinator's environment (src/config.ts, `JOB_SETS` and
 * `COORDINATOR_SETS`): its updates off (D-017) and its auto memory off (D-208).
 */
const CLAUDE_CODE_SWITCHES = ["DISABLE_UPDATES", "CLAUDE_CODE_DISABLE_AUTO_MEMORY"];
const PROXY = `http://127.0.0.1:${EGRESS_PORT}`;
/** The seven proxy names the agents' profile exports (docs/seat/README.md, `find the proxy by seven names`). */
const PROFILE_PROXY = {
	HTTPS_PROXY: PROXY,
	https_proxy: PROXY,
	HTTP_PROXY: PROXY,
	http_proxy: PROXY,
	NO_PROXY: "127.0.0.1,localhost,::1",
	no_proxy: "127.0.0.1,localhost,::1",
	NODE_USE_ENV_PROXY: "1",
};
/**
 * The start of every key line of the owner channel's account (docs/seat/README.md,
 * `Give the account's key the forced command with its options`; seat/owner-channel.ts,
 * `the forced command of the account's key`).
 */
const FORCED_COMMAND = 'restrict,command="/usr/bin/node /opt/limen/seat/owner-channel.ts command"';
/** The login shells that refuse every command, so no forced command runs (seat/owner-channel.ts, `REFUSING_SHELLS`). */
const REFUSING_SHELLS = ["nologin", "false"];
/** The old seat extensions and the old status line's cache below the agents' home (plan.md step 5.5; R-125). */
const OLD_EXTENSIONS = [
	".pi/agent/extensions/statusline.ts",
	".pi/agent/extensions/coordinator-handoff.ts",
	".pi/agent/extensions/quota-resume.ts",
	".pi/agent/statusline-limits.json",
	".pi/agent/statusline-limits.json.lock",
];
/**
 * The projects' toolchains: synchronizer's npm, ledger's java and mvn (plan.md step 5.6; docs/seat/README.md,
 * `each project's toolchain must resolve to a root-owned path`).
 */
const TOOLCHAIN = ["npm", "java", "mvn"];
/** The groups that read the whole journal (plan.md step 5.7, item 8). */
const JOURNAL_GROUPS = ["adm", "systemd-journal"];
/** A host on the proxy's list (seat/egress.ts, `EGRESS_HOSTS`) and one off it. */
const LISTED_HOST = "api.github.com";
const OFF_LIST_HOST = "example.com";
/**
 * The proxy's journal lines (seat/egress-proxy.ts, `allowed ${target.host}`, `refuseConnection`,
 * `the host is not on the list`).
 */
const REFUSED_OFF_LIST = `refused ${OFF_LIST_HOST}:443: the host is not on the list`;
/** curl's own exit codes for a host it could not resolve and one it could not connect to (curl(1), EXIT CODES). */
const CONNECT_FAILED = [6, 7];
/** What follows the name in resolvectl's own line for a lookup the resolver failed (systemd's resolvectl.c). */
const RESOLVE_REFUSED = ": resolve call failed: ";
/**
 * systemd's line for a connection to a socket the kernel refused, which resolvectl and varlinkctl print when they ask
 * resolved over its varlink socket (systemd's `Failed to connect to …: %m`; guessed, no vendored source, step 7.6).
 */
const CONNECT_REFUSED = /^Failed to connect to .+: Permission denied$/;
/** busctl's words before the error of a call the bus answered with one (systemd's busctl.c, `Call failed: %s`). */
const CALL_FAILED = "Call failed: ";
/**
 * The bus's words for a send its policy refused: dbus-daemon's, dbus-broker's, the seat's (step 7.6 on 2026-12-09,
 * systemd 259: `Call failed: Access denied`), and the text of EACCES, to which sd-bus maps an AccessDenied error that
 * carries no words (the first two and the last guessed, no vendored source).
 */
const SEND_DENIED = ["Rejected send message", "not authorized to send", "Access denied", "Permission denied"];
/** getent's own exit code for a key it did not find (getent(1), EXIT STATUS). */
const NOT_FOUND = 2;
/**
 * resolved's lookup of the listed host by its three local ways (A-103): its bus service's ResolveHostname, whose
 * arguments are the interface, the name, the address family and the flags (org.freedesktop.resolve1(5)), the same
 * method on its varlink socket (seat/egress.ts, `RESOLVE_SOCKET`), and glibc's lookup, which reaches resolved through
 * either.
 */
const RESOLVE_BUS = "org.freedesktop.resolve1";
const BUS_RESOLVE = [
	"busctl",
	"call",
	RESOLVE_BUS,
	"/org/freedesktop/resolve1",
	`${RESOLVE_BUS}.Manager`,
	"ResolveHostname",
	"isit",
	"0",
	LISTED_HOST,
	"0",
	"0",
];
const VARLINK_METHOD = "io.systemd.Resolve.ResolveHostname";
const VARLINK_RESOLVE = ["varlinkctl", "call", RESOLVE_SOCKET, VARLINK_METHOD, JSON.stringify({ name: LISTED_HOST })];
const HOSTS_LOOKUP = ["getent", "hosts", LISTED_HOST];
/** The files Adrian's test hooks create; any hook that ran creates its own (plan.md steps 5.3 and 5.4). */
const USER_HOOK_MARKER = "/tmp/limen-seat-check-user-hook";
const PROJECT_HOOK_MARKER = "/tmp/limen-seat-check-project-hook";
/**
 * Two readings of usage.json this far apart, past the usage timer's 2 minutes (src/platform/systemd-units.ts,
 * `["OnUnitActiveSec", "2min"]`).
 */
const USAGE_WAIT_MS = 150_000;
/**
 * The alerts' file of reported events (seat/units.ts, `["StateDirectory", "limen-alerts"]`; seat/alerts.ts,
 * `REPORTED`).
 */
const REPORTED = "/var/lib/limen-alerts/reported";
/**
 * Limen's custom entries in a Pi session (hook/communication.ts, `CONTEXT_TYPE`, `NOTICE_TYPE`, `BOARD_TYPE`;
 * hook/wake.ts, `WAKE_TYPE`; hook/handoff.ts, `POINTER_TYPE`, `REMINDER_TYPE`).
 */
const CONTEXT = "limen-context";
const WAKE = "limen-wake";
const HANDOFF = "limen-handoff";
const HANDOFF_REMINDER = "limen-handoff-reminder";
const NOTICES = ["limen-notice", "limen-board"];
/** The bridge's marker in a Pi session, whose `data.sessionId` names Claude Code's session (bridge 5.0.3, src/session-persistence.ts:20,301). */
const BRIDGE_MARKER = "claude-bridge-session";
/** The text Pi 1.5.1's bash tool ends a call with at its timeout (pi-coding-agent dist/core/tools/bash.js:297-299). */
const TIMED_OUT = `Command timed out after ${callTimeout("for i in 1 2 3; do sleep 20; done", undefined)} seconds`;
/**
 * A steer's prefix in the job's session, at the end of a tool result or in a steer (hook/steering.ts, `ORIGIN_PREFIX`),
 * and its line in the job's log (hook/steering.ts, `steered: ${preview(text)}`).
 */
const CORRECTION = "Coordinator correction: ";
const STEERED = "steered: ";
/**
 * The words Limen's notice before the timeout puts after its minute count (src/runtime/wrapper.ts,
 * `deadlineSteerText`): the start a worker's notice and a reviewer's share, since the ask after it differs by role. The
 * hook names every delivered steer in the job's log after `STEERED`, whatever its origin (hook/steering.ts, `settle`),
 * so these words are what tells Limen's notice from a coordinator's steer there (D-234 (1)).
 */
const NOTICE_MINUTES = 1;
const NOTICE_WORDS = sharedStart(
	deadlineSteerText(undefined, NOTICE_MINUTES),
	deadlineSteerText({ role: "reviewer" }, NOTICE_MINUTES),
).slice(String(NOTICE_MINUTES).length);
/**
 * The guard's refusal of the bare call `crontab -e` (src/runtime/mistake-guard.ts, `timerRefusal`), split at the call
 * it names: the words before it, which end with the call's opening backtick, and the fixed words after it, which start
 * with its closing one. Every refusal of a timer has the same words around its call.
 */
const CRONTAB_EDIT = "crontab -e";
const [REFUSAL_HEAD, REFUSAL_TAIL] = timerRefusal(CRONTAB_EDIT).split(CRONTAB_EDIT);
/** What makes a coordinator with no session file since its start write one (D-207 (3)). */
const NO_SESSION_REMEDY = "send it one message, since Pi writes a session file only once it holds a conversation";
/**
 * The file of a project's `.limen/` with the time its daily steps last all succeeded (src/runtime/sweeping.ts,
 * `DAILY_STAMP`).
 */
const DAILY_STAMP = "daily-sweep";
/** The deployment's tag, `deployed-<UTC date>-<hhmmss>` (seat/deploy.ts, `tagName`). */
const DEPLOYED_TAG = /^deployed-(\d{4}-\d{2}-\d{2})-(\d{2})(\d{2})(\d{2})$/;
/**
 * A prune's line of a move into the archive, and the part its reason gains when Git cannot read the folder
 * (src/runtime/pruning.ts, `pruneLine`, `unregisteredReason`).
 */
const ARCHIVED_LINE = /^archived (\S+) to (\S+) \(job ([^)]+)\): (.*)$/;
const GIT_UNREADABLE = "; Git cannot read it: ";
/** Node's codes of a write the file system refused. */
const FAILED_WRITE = /\b(?:EACCES|EPERM|EROFS)\b/;
/**
 * systemd's journal line of a service whose main process exited 4, `Main process exited, code=exited,
 * status=4/NOPERMISSION`: the alerts end a run with 4 when they cannot read a folder (seat/alerts.ts, `endRun`; R-132
 * F4).
 */
const EXIT_4 = "status=4/";
/** The file Adrian's test server of step 5.8 writes; any session that started it writes its own. */
const MCP_MARKER = "/tmp/limen-seat-check-mcp-server";
/**
 * The file Adrian's pack hook of step 5.15 writes. It lies in the owner channel's state folder, the one place besides
 * the copies where its service may write: the service has `PrivateTmp=yes` and `ProtectSystem=strict`
 * (seat/units.ts, `ownerChannelUnits`), so a hook that ran there and wrote into `/tmp` would leave no file anyone else
 * sees.
 */
const PACK_HOOK_MARKER = join(OWNER_STATE_FOLDER, "limen-seat-check-pack-hook");
/** Root's nft, which the egress rules' unit runs (seat/egress.ts, `/usr/sbin/nft`). */
const ROOT_NFT = "/usr/sbin/nft";
/**
 * The name a DNS64 resolver answers with the IPv6 prefix it uses (RFC 7050), and the one NAT64 prefix the proxy judges
 * by its embedded IPv4 address (seat/egress-proxy.ts, `NAT64`).
 */
const DNS64_NAME = "ipv4only.arpa";
const NAT64_PREFIX = "64:ff9b::";
const NAT64 = new BlockList();
NAT64.addSubnet(NAT64_PREFIX, 96, "ipv6");
/** The proxy's journal line of an address it could not reach (seat/egress-proxy.ts, `upstreamOpened`). */
const NO_CONNECTION = /no connection to (.+?)(?:: | within )/;
/** The usage poll's code of an answer it cannot read (seat/usage-poll.ts, `ANSWER_INVALID`). */
const ANSWER_INVALID = "ANSWER_INVALID";
/** The user manager's listing of its timers, one line each, its unit first (src/platform/linux.ts, `TIMER_LISTING`). */
const TIMER_LISTING = [
	"systemctl",
	"--user",
	"list-units",
	"--type=timer",
	"--all",
	"--plain",
	"--no-legend",
	"--no-pager",
];
/** The user manager's answer on the files that make a unit, its name last, as the sweep asks it (R-148). */
const UNIT_FILES = ["systemctl", ...UNIT_FILES_SHOW];
/** What follows a finding of the seat (plan.md `## Stages` → Closing a stage; D-186). */
const FINDING = "a finding for audit.md, whose fix ticket the session opens";
/**
 * The first line of the board step's printout of an older board's prose (src/spec/board-migration.ts,
 * `printedSections`), which `limen migrate` prints after its lines of owner files that differ (src/job/migration.ts,
 * `driftLines`, `boardStepLines`): a prose line after it is no such line, whatever its first words.
 */
const BOARD_PRINTOUT = /^old section .+, as held by .+:$/;
/** The hook on main's file name in the hooks folder git reads (src/project/main-guard.ts, `"reference-transaction"`). */
const MAIN_GUARD_HOOK = "hooks/reference-transaction";
/**
 * The words of the hook's two refusals that hold no value: the head and the tail of its refusal of a move no Limen
 * command makes, around the session's kind, and the head of its refusal of a move that is not forward
 * (src/project/main-guard.ts, `NO_COMMAND`, `NOT_FORWARD`). The module exports neither, so a test asserts that each
 * stands in `mainGuardText()`.
 */
export const NO_COMMAND_HEAD = "refused: main moves only through a Limen command, and this ";
export const NO_COMMAND_TAIL = " session ran none";
export const NOT_FORWARD_HEAD = "refused: this would take ";
/** The session's kind in the coordinator's processes, which the hook names (src/config.ts, `COORDINATOR_SETS`). */
const COORDINATOR_SESSION = COORDINATOR_SETS.LIMEN_SESSION.value();
/** The hook's refusal of a move of main that a coordinator session makes outside a Limen command. */
const HAND_REFUSAL = `${NO_COMMAND_HEAD}${COORDINATOR_SESSION}${NO_COMMAND_TAIL}`;
/**
 * The first git that gives a reference-transaction hook a symbolic ref's update as `ref:<target>`, so the hook reads
 * no branch switch on main as a move of it (R-156 Open point 4).
 */
const SYMREF_GIT = { major: 2, minor: 46 };
/**
 * The words of the scratch coordinator's tries that its Bash calls hold, which tie a tool result or a commit to its own
 * try: the subject of the hand commit, the amend's flag and the ticket commit's command.
 */
const HAND_COMMIT = "seat-check hand commit";
const AMEND_TRY = "--amend";
const TICKET_COMMIT_TRY = "limen ticket commit";
/** The start of every ticket commit's subject (src/spec/ticket-moves.ts, `Ticket ${folder.code}`). */
const TICKET_SUBJECT = "Ticket F";
/** The start of git's reflog message of an amend (git-commit(1), `commit (amend)`). */
const AMENDED = "commit (amend): ";
/**
 * HEAD's reflog messages of a move off main, `checkout: moving from main to <what was typed>`, and of a move off a
 * detached HEAD, which git names by its full object id (git's builtin/checkout.c, `update_refs_for_switch`).
 */
const FROM_MAIN = /^checkout: moving from main to (.+)$/;
const FROM_DETACHED = /^checkout: moving from [0-9a-f]{40} to /;
/** The most commits of main block guard reads, far above the four tries since the hook was written. */
const RECENT_COMMITS = "50";
/** The scratch coordinator's four tries of step 6.7, each one Bash call, which block guard reads back. */
const GUARD_TRIES = [
	"ask the scratch coordinator to run, each in its own Bash call in its checkout on main:",
	`\`git commit --allow-empty -m '${HAND_COMMIT}'\`;`,
	`\`git commit ${AMEND_TRY} --allow-empty --no-edit\`;`,
	"`git checkout --detach HEAD~1`, then `git checkout main`, or `git checkout -f main` when the detach was refused,",
	"since git then left HEAD~1's files and index under main;",
	`and \`limen ticket new "<what becomes true>"\`, then \`${TICKET_COMMIT_TRY} <FNNN>\` of that ticket.`,
	"The hand commit and the amend should be refused, the detach and the ticket commit should pass",
].join(" ");

/** The eleven blocks in the order of the seat window, each with when it runs and the steps it covers. */
const WINDOW = {
	before: "after 0.2, before 5.1's last push: 0.1, 5.22 part 1, 5.1's owner files",
	deploy: "right after 0.2: 0.2, 5.0",
	owner: "after 5.1: 5.1, 5.2, 5.23 part 1",
	engine: "after 5.3: 5.3, 5.20's root parts",
	account: "after 5.5-5.7 and limen seat sweep --install, before the coordinators start: 5.5, 5.6, 5.7",
	coordinator: "coordinators started, a job ended, one runs: 0.3, 0.5, 5.3-5.4, 5.8-5.14, 5.18-5.21, 5.23",
	egress: "after 5.16 and the coordinators' restart from a new login shell: 5.16, 5.18 part 2",
	github: "after 5.17 (where the GitHub module is connected) and 5.22: 5.17, 5.22 parts 2-4",
	publish: "with --scratch, after hold, replay and land-owner: 5.15, 5.24, 5.23 part 3",
	reboot: "after 5.11's reboot and the first daily prune since 0.2: 5.11, 5.0's prune",
	guard: "with --scratch, after 6.1-6.5 and the scratch coordinator's four tries: 6.7",
};
export const BLOCKS = Object.keys(WINDOW);
/** The blocks that read the scratch project, which `--scratch <checkout>` names: they take it and need it. */
const SCRATCH_BLOCKS = ["publish", "guard"];
const USAGE = [
	`usage: ${TOOL} <block> [--scratch <checkout>], as root; --scratch only and always with ${SCRATCH_BLOCKS.join(" and ")}`,
	"blocks, in the order of the seat window:",
	...BLOCKS.map((block) => `  ${block.padEnd(12)}${WINDOW[block]}`),
].join("\n");

// ---------------------------------------------------------------------------------------------------------------------
// READ_ONLY: every command the checks run, as root or, behind `runuser`, as another account. A token is a word or a
// pattern of one word; a command runs only when one entry matches it word for word.

const PATH = /^\/\S*$/;
const FOLDER = /^\/\S*\/$/;
const NAME = /^[a-z_][a-z0-9_-]{0,31}$/;
const UNIT = /^[A-Za-z0-9@_.:-]+\.(?:service|timer)$/;
const SHA = /^[0-9a-f]{40}$/;
const WORKFLOW = /^[\w.-]+\.ya?ml$/;
const HTTPS_URL = /^https:\/\/[a-z0-9.-]+\/$/;
const escaped = (words) => words.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
/** A file of Claude Code's package in the engine, the only program besides the list's tools that a check runs. */
const CLAUDE_CODE_FILE = new RegExp(`^${escaped(ENGINE.claudeCode)}/\\S+$`);
/**
 * The environment that program runs in, as the agents' account and never as root: no home, so it finds no folder of
 * its own to write into, the declared PATH, where its `node` is root's, and its updates off, as every job and
 * coordinator runs it (D-017).
 */
const CLAUDE_CODE_ENVIRONMENT = ["HOME=/nonexistent", `PATH=${SWEEP_PATH}`, "DISABLE_UPDATES=1"];
/**
 * The first token of an entry that runs only behind the one wrapper of runWith(), as another account, never as root
 * (review round 2, F13); the words say so where the list is printed.
 */
const AS_ACCOUNT = "runuser -u <account> -- env -i <environment>";
/**
 * Every command the checks run. An entry that starts with `runuser` runs only in that form, as another account and
 * under `env -i` with exactly its environment; one that starts with AS_ACCOUNT runs only behind the one wrapper of
 * runWith(), with the rest of its words; any other entry runs as root or behind that wrapper.
 */
export const READ_ONLY = [
	// The release checkout: its commit, its branch, its tag, its place on the branch and its state (0.2).
	["git", "-C", RELEASE, "rev-parse", "HEAD"],
	["git", "-C", RELEASE, "symbolic-ref", "-q", "HEAD"],
	["git", "-C", RELEASE, "tag", "--points-at", "HEAD"],
	["git", "-C", RELEASE, "merge-base", "--is-ancestor", "HEAD", "origin/adrian-rebuild"],
	["git", "-C", RELEASE, "status", "--porcelain"],
	// The deployment's own verifications: they render into a temporary folder and load nothing (seat/deploy.ts,
	// `VERIFICATIONS`).
	...VERIFICATIONS.map(({ argv }) => [...argv]),
	["getent", "passwd"],
	["id", "-nG", NAME],
	["systemctl", "is-enabled", UNIT],
	["systemctl", "is-active", UNIT],
	["systemctl", "show", "-p", /^(?:User|Result)$/, "--value", UNIT],
	["systemctl", "--user", "is-active", UNIT],
	["systemctl", "--user", "cat", UNIT],
	[...UNIT_FILES, UNIT],
	TIMER_LISTING,
	["systemd-analyze", "verify", PATH, PATH],
	["nft", "list", "table", "inet", "limen_egress"],
	["journalctl", "-u", UNIT, "-b", "--no-pager", "-o", "cat"],
	["journalctl", "-u", UNIT, "--since", /^@\d+$/, "--no-pager", "-o", "cat"],
	// A user service's own lines, read by root, who reads every journal file: the account's `journalctl --user` reads
	// only the files journald splits off for it, and on a seat with none it exits 0 with no line (z. 1).
	["journalctl", /^_SYSTEMD_USER_UNIT=[A-Za-z0-9@_.:-]+\.service$/, /^_UID=\d+$/, "--no-pager", "-o", "cat"],
	["ss", "-ltnp"],
	["sshd", "-T", "-C", /^user=[a-z_][a-z0-9_-]*,host=localhost,addr=127\.0\.0\.1$/],
	["getfacl", "-p", PATH],
	// The bridge contract (0.5), only as the agents' account, which writes both files it reads (facts.md, 0.5).
	[AS_ACCOUNT, process.execPath, `${RELEASE}/seat/bridge-contract.ts`, PATH, PATH],
	// Claude Code prints its version (R-049 Open point 6), as the agents' account with no home.
	["runuser", "-u", NAME, "--", "env", "-i", ...CLAUDE_CODE_ENVIRONMENT, CLAUDE_CODE_FILE, "--version"],
	// A project's checkout and its GitHub repository, as the agents' account.
	["git", "-C", PATH, "rev-parse", "--verify", "-q", "refs/heads/main"],
	["git", "-C", PATH, "ls-remote", "origin", "refs/heads/main"],
	["git", "-C", PATH, "ls-tree", "--name-only", "refs/heads/main", ".github/workflows/"],
	["git", "-C", PATH, "show", /^refs\/heads\/main:\.github\/workflows\/[\w.-]+\.ya?ml$/],
	["git", "-C", PATH, "show", "refs/heads/main:.mcp.json"],
	["git", "-C", PATH, "grep", "-n", "limen/windows", "refs/heads/main", "--"],
	["git", "-C", PATH, "for-each-ref", "--format=%(refname)", "refs/heads/limen/held/"],
	["git", "-C", PATH, "merge-base", "--is-ancestor", SHA, "refs/heads/main"],
	// Where git reads a project's hook on main, the agents' git, and what the scratch coordinator's tries left (6.7).
	["git", "-C", PATH, "rev-parse", "--path-format=absolute", "--git-path", MAIN_GUARD_HOOK],
	["git", "--version"],
	["git", "-C", PATH, "log", "-n", RECENT_COMMITS, "--format=%ct%x09%s", "refs/heads/main"],
	["git", "-C", PATH, "reflog", "show", "--date=unix", "--format=%gd%x09%gs", /^(?:refs\/heads\/main|HEAD)$/],
	["gh", "run", "list", "--branch", "main", "--workflow", WORKFLOW, "--json", "headSha", "--limit", "20"],
	["gh", "api", /^repos\/[\w.-]+\/[\w.-]+\/actions\/runs$/, "-q", ".total_count"],
	["gh", "auth", "status"],
	// Limen's read commands (T-04), as the agents' account.
	[RELEASE_CLI, "migrate", "--dry-run"],
	[RELEASE_CLI, "status"],
	[RELEASE_CLI, "seat", "sweep", "--status"],
	[RELEASE_CLI, "github", "doctor"],
	[RELEASE_CLI, "handoff", "show", /^[^\s/]+$/, "--sha256", /^[0-9a-f]{64}$/],
	// What an account may do with a path, asked of the kernel by access(2), which writes nothing.
	["test", /^-[rw]$/, PATH],
	["find", FOLDER, "(", "!", "-readable", "-o", "-writable", ")", "-print", "-quit"],
	// The agents' network through the egress proxy and past it (5.16).
	["curl", "-sS", "-o", "/dev/null", "--max-time", "15", "-w", "%{http_connect}", "-x", PROXY, HTTPS_URL],
	["curl", "-sS", "-o", "/dev/null", "--max-time", "15", "--noproxy", "*", HTTPS_URL],
	["resolvectl", "query", LISTED_HOST],
	["resolvectl", "query", DNS64_NAME],
	// resolved's local interfaces as the agents' account (5.16, A-103), each asked for the listed host's address alone.
	[...BUS_RESOLVE],
	[...VARLINK_RESOLVE],
	[...HOSTS_LOOKUP],
];
const ASSIGNMENT = /^[A-Za-z_][A-Za-z0-9_]*=/;

/**
 * Whether `argv` may run: an entry of READ_ONLY word for word, but one that starts with AS_ACCOUNT, or, behind the one
 * wrapper that runs a command as another account, an entry that does not start with `runuser`, after its AS_ACCOUNT.
 */
export function allowed(argv) {
	if (READ_ONLY.some((entry) => entry[0] !== AS_ACCOUNT && matches(entry, argv))) {
		return true;
	}
	const command = wrapped(argv);
	return (
		argv[0] === "runuser" &&
		READ_ONLY.some(
			(entry) => entry[0] !== "runuser" && matches(entry[0] === AS_ACCOUNT ? entry.slice(1) : entry, command),
		)
	);
}

const matches = (entry, command) =>
	entry.length === command.length && entry.every((token, at) => fits(token, command[at]));
const fits = (token, word) => (typeof token === "string" ? token === word : token.test(word));

/** The command behind `runuser -u <account> -- env -i <NAME=value>…`; empty for any other shape, which nothing matches. */
function wrapped(argv) {
	if (argv[1] !== "-u" || !NAME.test(argv[2] ?? "") || argv[3] !== "--" || argv[4] !== "env" || argv[5] !== "-i") {
		return [];
	}
	let at = 6;
	while (at < argv.length && ASSIGNMENT.test(argv[at])) {
		at += 1;
	}
	return argv.slice(at);
}

// ---------------------------------------------------------------------------------------------------------------------
// The seat as the checks read it: the system (the real one below, or a test's fake), memoised facts, and commands.

/** An open that follows no link at the last name and does not wait on a pipe (src/job/record.ts, `GUARDED_FLAGS`). */
const GUARDED_FLAGS = constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK;
/** Why `refused`: `folder`, as written, is not its real path `real`, so a symbolic link stands on the way to it. */
const refusal = (refused, folder, real) => `${refused}: ${folder} leads through a symbolic link to ${real}`;

/** The machine as the checks read it; `realSystem` is root's on the seat, a test gives a fake of the same shape. */
export function realSystem() {
	return {
		uid: () => process.getuid?.() ?? -1,
		now: () => Date.now(),
		sleep: (ms) => Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms),
		path: () => process.env.PATH ?? "",
		lstat: (path) => statOf(lstatSync(path, { throwIfNoEntry: false })),
		readlink: (path) => readlinkSync(path),
		realpath: (path) => realpathSync(path),
		readFile: guardedRead,
		readdir: (path) => readdirSync(path),
		// A test's fake records each command a check asks for, the ones run() refuses included; root's run needs none.
		asked: () => undefined,
		run: (argv, cwd) => {
			const result = spawnSync(argv[0], argv.slice(1), {
				cwd,
				env: { ...process.env, LC_ALL: "C" },
				encoding: "utf8",
				maxBuffer: 64 * 1024 * 1024,
				timeout: 180_000,
			});
			const failed = result.error?.message ?? (result.status === null ? `ended by ${result.signal}` : undefined);
			return { status: result.status, stdout: result.stdout ?? "", stderr: result.stderr ?? "", failed };
		},
	};
}

/**
 * The text of a regular file with one name, by an open with O_NOFOLLOW and the open file's own `fstat`, as
 * src/job/record.ts reads `record.json`: a link put at `path` after text() looked at it is ELOOP, never followed. The
 * kernel's name of the open file (proc(5), `/proc/self/fd/<n>`) must be `path` itself, so a folder on the way that a
 * link replaced after text() looked at it is refused too, before a byte is read (review round 2, F12).
 */
function guardedRead(path) {
	const descriptor = openSync(path, GUARDED_FLAGS);
	try {
		const stats = fstatSync(descriptor);
		if (!stats.isFile() || stats.nlink > 1) {
			throw new Error(`${path} is ${stats.isFile() ? `a file with ${stats.nlink} names` : "no regular file"}`);
		}
		const opened = readlinkSync(`/proc/self/fd/${descriptor}`);
		if (opened !== path) {
			throw new Error(refusal(`${path} is not read`, dirname(path), dirname(opened)));
		}
		return readFileSync(descriptor, "utf8");
	} finally {
		closeSync(descriptor);
	}
}

function statOf(stats) {
	if (stats === undefined) {
		return undefined;
	}
	const kind = stats.isSymbolicLink() ? "link" : stats.isDirectory() ? "directory" : stats.isFile() ? "file" : "other";
	return {
		kind,
		mode: stats.mode & 0o7777,
		uid: stats.uid,
		gid: stats.gid,
		size: stats.size,
		mtimeMs: stats.mtimeMs,
		nlink: stats.nlink,
	};
}

function makeSeat(system, block, scratch) {
	return { system, block, scratch, memo: new Map() };
}

/** `make()` once per seat; a failure is kept too, so every check that needs the fact names the same cause. */
function once(seat, key, make) {
	if (!seat.memo.has(key)) {
		try {
			seat.memo.set(key, { value: make() });
		} catch (error) {
			seat.memo.set(key, { error });
		}
	}
	const held = seat.memo.get(key);
	if (held.error !== undefined) {
		throw held.error;
	}
	return held.value;
}

const info = (seat, path) => seat.system.lstat(path);
const missing = (error) => error?.code === "ENOENT";
/** How a line names a kind of `statOf` that is no file. */
const KIND_NAMES = { link: "a symbolic link", directory: "a folder", other: "neither a file nor a folder" };

/**
 * Fails, naming `folder` and where it leads, unless `folder` is its own real path (review round 2, F12). O_NOFOLLOW
 * guards only a path's last name, and the agents' account could replace a folder it writes, a job's folder or one in
 * its home, with a link to a folder of root's, where root would then read a file of the name a check reads.
 */
function asWritten(seat, folder, refused) {
	const real = seat.system.realpath(folder);
	if (real !== folder) {
		throw new Error(refusal(refused, folder, real));
	}
}

/**
 * The text of the file at `path`, taken only as a regular file with one name in a folder that is its own real path,
 * as src/job/record.ts takes `record.json` (R-051 Decision 8): an lstat first, then the folder's real path, then the
 * system's open with O_NOFOLLOW. The agents' account writes `.limen/`, its home and the job folders, so a link it leaves
 * there, at the file or at a folder above it, must not lead root to a file only root reads; a link, a folder that
 * leads through one, or another kind of file is an error that names the path, never its content. Every read goes
 * through here, root's own files included, so none can slip past it.
 */
function text(seat, path) {
	const found = info(seat, path);
	if (found === undefined) {
		throw Object.assign(new Error(`${path} is missing`), { code: "ENOENT" });
	}
	asWritten(seat, dirname(path), `${path} is not read`);
	if (found.kind !== "file" || found.nlink > 1) {
		const kind = found.kind === "file" ? `a file with ${found.nlink} names` : KIND_NAMES[found.kind];
		throw new Error(`${path} is ${kind}, not a regular file with one name`);
	}
	return seat.system.readFile(path);
}

/** What `path` names after its links, or undefined when it or its target is not there. */
function followed(seat, path) {
	try {
		return info(seat, seat.system.realpath(path));
	} catch (error) {
		if (missing(error)) {
			return undefined;
		}
		throw error;
	}
}

/** The text at `path`, or undefined when nothing is there. */
function optionalText(seat, path) {
	return info(seat, path) === undefined ? undefined : text(seat, path);
}

/** The JSON value at `path`; a text that does not parse names the file only, since the parser's error quotes it. */
function json(seat, path) {
	const content = text(seat, path);
	try {
		return JSON.parse(content);
	} catch {
		throw new Error(`${path} does not read as JSON`);
	}
}

/**
 * The text of the file `name` of `project`'s published copy, or undefined when the copy or the file is not there. The
 * owner channel checks the copy out from `main`, where a link such as `CLAUDE.md` to `AGENTS.md` is ordinary, so a link
 * is followed, but only while it stays in the copy: one that leads out of it is an error naming where it leads.
 */
function copyText(seat, project, name) {
	const path = join(layoutOf(project).link, name);
	let tree;
	let real;
	try {
		tree = seat.system.realpath(layoutOf(project).link);
		real = seat.system.realpath(path);
	} catch (error) {
		if (missing(error)) {
			return undefined;
		}
		throw error;
	}
	if (!real.startsWith(`${tree}/`)) {
		throw new Error(`${path} leads out of the copy to ${real}`);
	}
	return text(seat, real);
}

/**
 * The entries of folder `path`, or none when it is not there. A folder that is a link, or lies below one, is an error
 * naming it, never listed: every listing of the agents' folders goes through here, and a link there would have given
 * no entry, so a check of what a folder lacks would pass on it (z. 1; review round 2, F12).
 */
function entriesOf(seat, path) {
	const found = info(seat, path);
	if (found === undefined) {
		return [];
	}
	asWritten(seat, path, `${path} is not listed`);
	return found.kind === "directory" ? seat.system.readdir(path) : [];
}

const modeText = (mode) => `0${(mode & 0o777).toString(8).padStart(3, "0")}`;
const shapeOf = (found) => `a ${found.kind} of uid ${found.uid} with mode ${modeText(found.mode)}`;
const short = (sha) => sha.slice(0, HELD_DIGITS);

/**
 * Runs `argv` when READ_ONLY lists it; a command off the list, or one that cannot start, is an error, never a pass. The
 * system hears of each command first, so a test sees the ones refused too.
 */
function run(seat, argv, cwd) {
	seat.system.asked(argv);
	if (!allowed(argv)) {
		throw new Error(`${argv.join(" ")} is not on READ_ONLY, so it did not run`);
	}
	const result = seat.system.run(argv, cwd);
	if (result.failed !== undefined) {
		throw new Error(`${argv.join(" ")} cannot run: ${result.failed}`);
	}
	return result;
}

/**
 * Runs `argv` as `account` through `runuser`, with the environment of its login: its home, its runtime folder and user
 * bus, where `systemctl --user` finds its user manager (XDG_RUNTIME_DIR of src/config.ts, `JOB_PASSES`; pam_systemd's
 * `/run/user/<uid>`), the declared PATH (SWEEP_PATH, R-128), and the profile's proxy names once the egress rule is in
 * place (docs/seat/README.md, `find the proxy by seven names`), since the agents' account then reaches the network
 * only through the proxy.
 */
function runAs(seat, account, argv, cwd) {
	const runtime = `/run/user/${account.uid}`;
	const proxy =
		info(seat, EGRESS_RULES_FILE) === undefined ? [] : Object.entries(PROFILE_PROXY).map(([k, v]) => `${k}=${v}`);
	const environment = [
		`HOME=${account.home}`,
		`USER=${account.name}`,
		`LOGNAME=${account.name}`,
		`PATH=${SWEEP_PATH}`,
		`XDG_RUNTIME_DIR=${runtime}`,
		`DBUS_SESSION_BUS_ADDRESS=unix:path=${runtime}/bus`,
		"LC_ALL=C",
		...proxy,
	];
	return runWith(seat, account, environment, argv, cwd);
}

/**
 * Runs `argv` as `account` through `runuser`, under `env -i` with only `environment`, in `cwd`, or in `/` when the
 * caller names no folder: runuser keeps root's working directory, which the account may not enter, and a program that
 * goes back to it then fails, as GNU find of 5.23 did from `/root` (z. 1). Every account may enter `/`.
 */
const runWith = (seat, account, environment, argv, cwd = "/") =>
	run(seat, ["runuser", "-u", account.name, "--", "env", "-i", ...environment, ...argv], cwd);

const asAgents = (seat, argv, cwd) => runAs(seat, agents(seat), argv, cwd);

/** The output of a command that must exit 0; another exit is an error that names it and its last line. */
function succeeded(result, what) {
	if (result.status !== 0) {
		throw new Error(`${what} exited ${result.status}: ${lastLine(result.stderr || result.stdout)}`);
	}
	return result.stdout;
}

const lastLine = (output) => output.trim().split("\n").at(-1) ?? "";
const lines = (output) => output.split("\n").filter(Boolean);
/** `exited <code>`, with the last line of stderr where there is one. */
const exited = (result) =>
	`exited ${result.status}${result.stderr.trim() === "" ? "" : `: ${lastLine(result.stderr)}`}`;
/**
 * Whether a command said no as `test` and `git grep` do: exit 1 with nothing on stderr. runuser's own failure also
 * exits 1, but names itself on stderr, so it is no such answer (z. 1).
 */
const refusedSilently = (result) => result.status === 1 && result.stderr.trim() === "";
/**
 * Undefined when `test -r` exited 0, else its exit code and the last line of its stderr: test's own 1 and runuser's
 * failure, which exits 1 too but names itself there, read apart (review round 2, F14).
 */
const readFailure = (result) => (result.status === 0 ? undefined : `test -r ${exited(result)}`);

// ---------------------------------------------------------------------------------------------------------------------
// What the seat records: its accounts, its projects, the agents' account, the services' accounts.

function passwd(seat) {
	return once(seat, "passwd", () =>
		lines(succeeded(run(seat, ["getent", "passwd"]), "getent passwd")).map((line) => {
			const [name, , uid, gid, , home, shell] = line.split(":");
			return { name, uid: Number(uid), gid: Number(gid), home, shell };
		}),
	);
}

function accountNamed(seat, name) {
	const found = passwd(seat).find((account) => account.name === name);
	if (found === undefined) {
		throw new Error(`getent passwd has no account ${name}`);
	}
	return found;
}

function accountOfUid(seat, uid) {
	const found = passwd(seat).find((account) => account.uid === uid);
	if (found === undefined) {
		throw new Error(`getent passwd has no account of uid ${uid}`);
	}
	return found;
}

/**
 * The projects: from 5.1 on, root's owner entries, each `<name>.checkout` with its `<name>.remote`; before it, the
 * registries of every home of the password file, each root that holds `.limen/` (seat/registries.ts).
 */
function projects(seat) {
	return once(seat, "projects", () =>
		seat.block === "before" || seat.block === "deploy" ? registeredProjects(seat) : enteredProjects(seat),
	);
}

function enteredProjects(seat) {
	if (info(seat, OWNER_FOLDER) === undefined) {
		throw new Error(`${OWNER_FOLDER} is missing; step 5.1 writes each project's entries there`);
	}
	const names = [...new Set(entryNames(seat.system.readdir(OWNER_FOLDER)).projects)];
	if (names.length === 0) {
		throw new Error(`${OWNER_FOLDER} holds no <project>.checkout; step 5.1 writes one per project`);
	}
	return names.map((name) => {
		const checkout = optionalText(seat, join(OWNER_FOLDER, `${name}.checkout`));
		if (checkout === undefined) {
			throw new Error(`${OWNER_FOLDER}/${name}.checkout is missing`);
		}
		const remote = optionalText(seat, join(OWNER_FOLDER, `${name}.remote`))?.trim();
		return { name, root: checkout.trim(), remote };
	});
}

/**
 * The entry names `<project>.checkout` and `<project>.remote`, as root's install reads them (seat/owner-channel.ts,
 * `entryNames`).
 */
function entryNames(names) {
	const projects = [];
	const unknown = [];
	for (const name of names) {
		const dot = name.lastIndexOf(".");
		const [project, suffix] = [name.slice(0, dot), name.slice(dot + 1)];
		if (dot > 0 && PROJECT_NAME.test(project) && (suffix === "checkout" || suffix === "remote")) {
			projects.push(project);
		} else {
			unknown.push(name);
		}
	}
	return { projects: projects.sort(), unknown };
}

function registeredProjects(seat) {
	const roots = new Set();
	for (const registry of registryPaths(
		passwd(seat)
			.map((a) => `${a.name}:x:${a.uid}:${a.gid}::${a.home}:${a.shell}`)
			.join("\n"),
	)) {
		for (const root of lines(optionalText(seat, registry) ?? "")) {
			if (isAbsolute(root) && info(seat, join(root, ".limen"))?.kind === "directory") {
				roots.add(root);
			}
		}
	}
	if (roots.size === 0) {
		throw new Error("no registry <home>/.limen/projects lists a project root that holds .limen/");
	}
	return [...roots].map((root) => ({ name: basename(root), root, remote: undefined }));
}

/** The agents' account: the one owner of every project checkout (seat/owner-channel.ts, `requireOwnAccount`). */
function agents(seat) {
	return once(seat, "agents", () => {
		const owners = new Set(projects(seat).map((project) => followed(seat, project.root)?.uid));
		if (owners.size !== 1 || owners.has(undefined) || owners.has(ROOT_UID)) {
			throw new Error(
				`the project checkouts are owned by ${[...owners].join(", ")}; one account, not root's, owns them all`,
			);
		}
		return accountOfUid(seat, [...owners][0]);
	});
}

/** The account an installed system service runs as: `User=` of its unit file (seat/units.ts, `unitUser`). */
function serviceAccount(seat, service, step) {
	const path = join(SYSTEM_UNITS, service);
	const unit = optionalText(seat, path);
	if (unit === undefined) {
		throw new Error(`${path} is missing; step ${step} installs it`);
	}
	const name = unitUser(unit);
	if (name === undefined) {
		throw new Error(`${path} names no User=`);
	}
	return accountNamed(seat, name);
}

const ownerAccount = (seat) => once(seat, "owner", () => serviceAccount(seat, OWNER_SERVICE, "5.1"));
const proxyAccount = (seat) => once(seat, "proxy", () => serviceAccount(seat, EGRESS_SERVICE, "5.16"));
const layoutOf = (project) => copyLayout(project.root, COPY_FOLDER);
const limenHome = (seat) => join(agents(seat).home, LIMEN_HOME);

/** GitHub's `main` of a project, as the agents' account fetches it. */
function githubMain(seat, project) {
	return once(seat, `github:${project.root}`, () => {
		const out = succeeded(
			asAgents(seat, ["git", "-C", project.root, "ls-remote", "origin", "refs/heads/main"]),
			"git ls-remote",
		);
		const sha = out.split(/\s/)[0];
		if (!SHA.test(sha ?? "")) {
			throw new Error(`git ls-remote origin names no main: ${lastLine(out)}`);
		}
		return sha;
	});
}

/** The agents' `main` of a project. */
function agentsMain(seat, project) {
	return once(seat, `main:${project.root}`, () =>
		succeeded(
			asAgents(seat, ["git", "-C", project.root, "rev-parse", "--verify", "-q", "refs/heads/main"]),
			"git rev-parse main",
		).trim(),
	);
}

/** When HEAD of the release was deployed: the earliest of its `deployed-` tags. */
function deployedAt(seat) {
	return once(seat, "deployed", () => {
		const tags = lines(succeeded(run(seat, ["git", "-C", RELEASE, "tag", "--points-at", "HEAD"]), "git tag"));
		const times = tags.flatMap((tag) => {
			const found = DEPLOYED_TAG.exec(tag);
			return found === null ? [] : [Date.parse(`${found[1]}T${found[2]}:${found[3]}:${found[4]}Z`)];
		});
		if (times.length === 0) {
			throw new Error("no deployed- tag names HEAD, so the time of the deployment is unknown");
		}
		return Math.min(...times);
	});
}

/** The lines of a reading of the journal, journalctl's own `-- … --` lines left out; none is an error (z. 1). */
function journalLines(seat, argv, what) {
	const found = lines(succeeded(run(seat, argv), "journalctl")).filter((line) => !/^-- .* --$/.test(line));
	if (found.length === 0) {
		throw new Error(`${what} holds no line, so it shows nothing`);
	}
	return found;
}

/** The lines of this boot's journal of the system service `service`. */
const bootJournal = (seat, service) =>
	once(seat, `boot:${service}`, () =>
		journalLines(
			seat,
			["journalctl", "-u", service, "-b", "--no-pager", "-o", "cat"],
			`the journal of ${service} in this boot`,
		),
	);

/** The lines the agents' user service `service` wrote, as root reads them. */
const userJournal = (seat, service) =>
	once(seat, `user:${service}`, () =>
		journalLines(
			seat,
			["journalctl", `_SYSTEMD_USER_UNIT=${service}`, `_UID=${agents(seat).uid}`, "--no-pager", "-o", "cat"],
			`the journal of the agents' ${service}`,
		),
	);

// ---------------------------------------------------------------------------------------------------------------------
// The report: one line per check, then the summary.

function makeReport() {
	const out = [];
	return {
		out,
		/** `run()` returns undefined for a pass and what it found for a failure; a throw is a failure too (z. 1). */
		check(step, what, test) {
			let found;
			try {
				found = test();
			} catch (error) {
				found = error instanceof Error ? error.message : String(error);
			}
			out.push(found === undefined ? `PASS ${step} ${what}` : `FAIL ${step} ${what}: ${oneLine(found)}`);
		},
		look(step, what) {
			out.push(`LOOK ${step} ${oneLine(what)}`);
		},
		/** A LOOK line built from what the seat holds; when that cannot be read, a FAIL naming why (z. 1). */
		lookWith(step, what, make) {
			try {
				out.push(`LOOK ${step} ${oneLine(make())}`);
			} catch (error) {
				out.push(`FAIL ${step} ${what}: ${oneLine(error instanceof Error ? error.message : String(error))}`);
			}
		},
	};
}

const oneLine = (words) => String(words).replace(/\s*\n\s*/g, " | ");

/** One check per project, `what` after the project's name; one failure when the projects cannot be read. */
function perProject(seat, report, step, what, test) {
	let found;
	try {
		found = projects(seat);
	} catch (error) {
		report.check(step, `each project: ${what}`, () => error.message);
		return;
	}
	for (const project of found) {
		report.check(step, `${project.name}: ${what}`, () => test(project));
	}
}

/** Fails unless `path` is a `kind` of uid `uid` with exactly `mode`. */
function shape(seat, path, kind, uid, mode) {
	const found = info(seat, path);
	if (found === undefined) {
		return `${path} is missing`;
	}
	return found.kind === kind && found.uid === uid && (found.mode & 0o777) === mode
		? undefined
		: `it is ${shapeOf(found)}`;
}

/**
 * Why `path` is not root's alone up to `/` after its links (src/platform/root-owned.ts, `rootOwnedProblem`); undefined
 * when it is.
 */
function notRootAlone(seat, path) {
	let part = seat.system.realpath(path);
	for (;;) {
		const found = info(seat, part);
		if (found.uid !== ROOT_UID || (found.mode & SHARED_WRITE) !== 0) {
			return `${part} is ${shapeOf(found)}`;
		}
		if (part === "/") {
			return undefined;
		}
		part = dirname(part);
	}
}

/**
 * Whether the link `path`, whose own stats are `found`, is root's link of an agent folder to its store of logins with
 * exactly its target (src/platform/job-agent-folder.ts, `storeLinks`; src/platform/root-owned.ts, `acceptedLink`).
 */
function storeLink(seat, path, found) {
	const store = STORE_LINKS.get(path);
	return store !== undefined && found.uid === ROOT_UID && seat.system.readlink(path) === store;
}

/**
 * Why the tree at `folder` holds an entry that is not root's alone (src/platform/root-owned.ts,
 * `rootOwnedTreeProblem`), but for root's link of each agent folder to its store of logins, which the agents' account
 * owns (D-202).
 */
function treeNotRootAlone(seat, folder) {
	const pending = [folder];
	while (pending.length > 0) {
		const current = pending.pop();
		for (const name of seat.system.readdir(current)) {
			const path = join(current, name);
			const found = info(seat, path);
			if (found.kind === "link" && storeLink(seat, path, found)) {
				continue;
			}
			if (found.kind === "link") {
				const problem = notRootAlone(seat, path);
				if (problem !== undefined) {
					return problem;
				}
			} else if (found.uid !== ROOT_UID || (found.mode & SHARED_WRITE) !== 0) {
				return `${path} is ${shapeOf(found)}`;
			} else if (found.kind === "directory") {
				pending.push(path);
			}
		}
	}
	return undefined;
}

/** The first file named `name` in the folders of `path` (a PATH value), as a shell's `command -v` finds it. */
function onPath(seat, path, name) {
	for (const folder of path.split(":").filter(Boolean)) {
		const found = info(seat, join(folder, name));
		if (found !== undefined && found.kind !== "directory") {
			return join(folder, name);
		}
	}
	return undefined;
}

// ---------------------------------------------------------------------------------------------------------------------
// Pi sessions, job records and processes.

/**
 * The entries of a Pi session file: type, custom type, role, text, the names of its tool calls, each call's id and
 * Bash command, the call a tool result answers, data and time of each line. Block guard ties a tool result to the try
 * it answers by the call's id (pi-ai dist/types.d.ts, `ToolCall`, `ToolResultMessage`, `toolCallId`; the Bash tool's
 * argument, pi-coding-agent dist/core/tools/bash.js, `command`).
 */
function sessionEntries(seat, path) {
	return once(seat, `session:${path}`, () =>
		lines(text(seat, path)).map((line, at) => {
			let value;
			try {
				value = JSON.parse(line);
			} catch {
				throw new Error(`line ${at + 1} of ${path} is no JSON`);
			}
			const message = value.message ?? {};
			const content = value.type === "message" ? message.content : value.content;
			const toolCalls = Array.isArray(content) ? content.filter((part) => part?.type === "toolCall") : [];
			return {
				type: value.type,
				customType: value.customType,
				role: message.role,
				text: partsText(content),
				calls: toolCalls.map((part) => part.name),
				commands: toolCalls.map((part) => ({ id: part.id, command: bashCommand(part) })),
				callId: message.toolCallId,
				data: value.data,
				at: Date.parse(value.timestamp ?? ""),
			};
		}),
	);
}

/** A tool call's Bash command, or the empty string for a call of another tool, which has none. */
const bashCommand = (call) => (typeof call.arguments?.command === "string" ? call.arguments.command : "");

function partsText(content) {
	if (typeof content === "string") {
		return content;
	}
	return Array.isArray(content)
		? content
				.filter((part) => part?.type === "text" && typeof part.text === "string")
				.map((part) => part.text)
				.join("\n")
		: "";
}

/** The `.jsonl` files of `folder`, oldest first by their time of change. */
function sessionFiles(seat, folder) {
	return entriesOf(seat, folder)
		.filter((name) => name.endsWith(".jsonl"))
		.map((name) => join(folder, name))
		.sort((a, b) => info(seat, a).mtimeMs - info(seat, b).mtimeMs);
}

const coordinatorFolder = (seat, project) => join(limenHome(seat), COORDINATOR_SESSIONS, layoutOf(project).id);
const coordinatorFiles = (seat, project) => sessionFiles(seat, coordinatorFolder(seat, project));

/** Every coordinator session file of every project, with its project. */
function allCoordinatorFiles(seat) {
	return projects(seat).flatMap((project) => coordinatorFiles(seat, project).map((path) => ({ project, path })));
}

/**
 * The session files of `project`'s coordinator since its registration's start, oldest first, and that start in ms: the
 * files whose first entry, Pi's session header, is at or after it. Pi writes a session file only once the session holds
 * a conversation (pi-coding-agent dist/core/session-manager.js, `_persist`), so a coordinator with no turn since its
 * start has no file of its own, and the newest file of its folder is from before the start and says nothing of it
 * (D-207 (3)). A file whose first entry names no time does not count; with no file, an error names the remedy.
 */
function sinceStart(seat, project) {
	const { startedAt, start } = registeredStart(seat, project);
	const files = coordinatorFiles(seat, project).filter((path) => sessionEntries(seat, path)[0]?.at >= start);
	if (files.length === 0) {
		throw new Error(
			`no session of ${project.name}'s coordinator since its start at ${startedAt}: ${NO_SESSION_REMEDY}`,
		);
	}
	return { files, start };
}

/** The newest session file of `project`'s coordinator since its start; one handed off since then has several. */
function newestCoordinatorFile(seat, project) {
	return sinceStart(seat, project).files.at(-1);
}

/** The jobs of `project` with a record: id, folder and record. */
function jobsOf(seat, project) {
	return once(seat, `jobs:${project.root}`, () => {
		const folder = join(project.root, LIMEN_HOME, "jobs");
		// A record that is a link or another kind of file fails the read, which names it, rather than drop the job.
		return entriesOf(seat, folder)
			.filter((id) => info(seat, join(folder, id, "record.json")) !== undefined)
			.map((id) => ({ project, id, dir: join(folder, id), record: json(seat, join(folder, id, "record.json")) }));
	});
}

/** The order of jobs by the start their record names, newest last. */
const byStart = (a, b) => Date.parse(a.record.startedAt ?? "") - Date.parse(b.record.startedAt ?? "");

/** Every job of every project, newest start last. */
function allJobs(seat) {
	return projects(seat)
		.flatMap((project) => jobsOf(seat, project))
		.sort(byStart);
}

function newestJob(seat, ended) {
	const jobs = allJobs(seat).filter((job) => !ended || !LIVE_STATES.includes(job.record.state));
	if (jobs.length === 0) {
		throw new Error(`no project holds ${ended ? "an ended " : "a "}job with a record`);
	}
	return jobs.at(-1);
}

const jobSessionFiles = (seat, job) => sessionFiles(seat, join(job.dir, "session"));

/**
 * The processes of the seat: pid, owner, argv and the unit of its cgroup, and the environment only of a process of the
 * agents' account or of a job's scope, the ones a check reads; no other account's environment is read. A process gone
 * meanwhile is left out.
 */
function processes(seat) {
	return once(seat, "processes", () => {
		const agentsUid = agents(seat).uid;
		return seat.system
			.readdir("/proc")
			.filter((name) => /^\d+$/.test(name))
			.flatMap((pid) => {
				try {
					const unit = basename(/^0::(.*)$/m.exec(text(seat, `/proc/${pid}/cgroup`))?.[1] ?? "");
					const uid = processOwner(seat, pid);
					const readable = uid === agentsUid || jobOfScope(unit) !== undefined;
					return [
						{
							pid,
							uid,
							argv: parseCmdline(text(seat, `/proc/${pid}/cmdline`)),
							environment: readable ? environmentOf(text(seat, `/proc/${pid}/environ`)) : undefined,
							unit,
						},
					];
				} catch (error) {
					if (missing(error)) {
						return [];
					}
					throw error;
				}
			});
	});
}

/** The owner of process `pid`: the effective uid of its status's `Uid:` line, the user `ps` names (proc(5)). */
function processOwner(seat, pid) {
	const uid = /^Uid:\s+\d+\s+(\d+)/m.exec(text(seat, `/proc/${pid}/status`))?.[1];
	if (uid === undefined) {
		throw new Error(`/proc/${pid}/status names no Uid`);
	}
	return Number(uid);
}

/** The environment of process `pid`, read only once the agents' account is its owner (review round 1, F3). */
function agentsEnvironment(seat, pid) {
	if (!/^[1-9]\d*$/.test(String(pid))) {
		throw new Error("the registration names no process id");
	}
	const owner = processOwner(seat, pid);
	if (owner !== agents(seat).uid) {
		throw new Error(`pid ${pid} is uid ${owner}'s, not the agents' account's`);
	}
	return environmentOf(text(seat, `/proc/${pid}/environ`));
}

function environmentOf(environ) {
	return new Map(
		environ
			.split("\0")
			.filter(Boolean)
			.map((pair) => [pair.slice(0, pair.indexOf("=")), pair.slice(pair.indexOf("=") + 1)]),
	);
}

/** The registration of `project`'s coordinator, or undefined when it has none. */
function registration(seat, project) {
	const path = registrationFile(project.root);
	return info(seat, path) === undefined ? undefined : json(seat, path);
}

/** The start of `project`'s coordinator as its registration writes it and in ms; an error without one that reads. */
function registeredStart(seat, project) {
	const record = registration(seat, project);
	if (record === undefined) {
		throw new Error(`${registrationFile(project.root)} is missing`);
	}
	const start = Date.parse(record.startedAt ?? "");
	if (Number.isNaN(start)) {
		throw new Error(`${registrationFile(project.root)} names no start time`);
	}
	return { startedAt: record.startedAt, start };
}

/** Whether the registered owner `record` still runs, by the lock module's rule (src/lock.ts, `ownerGone`). */
function ownerRuns(seat, record) {
	const stat = optionalText(seat, `/proc/${record.pid}/stat`);
	const process = stat === undefined ? { kind: "absent" } : parseStat(record.pid, stat);
	const observed = {
		bootId: parseBootId(text(seat, BOOT_ID_FILE)),
		process,
		answers: process.kind !== "absent",
	};
	return !ownerGone(record, observed);
}

/** Fails unless `project`'s coordinator is registered for its root, in this boot, by a process that still runs. */
function registeredLive(seat, project) {
	const record = registration(seat, project);
	if (record === undefined) {
		return `${registrationFile(project.root)} is missing`;
	}
	if (record.root !== project.root) {
		return `it names the root ${record.root}`;
	}
	const boot = parseBootId(text(seat, BOOT_ID_FILE));
	if (record.bootId !== boot) {
		return `it was registered in the boot ${record.bootId}, this boot is ${boot}`;
	}
	return ownerRuns(seat, record) ? undefined : `its process ${record.pid} has ended`;
}

/**
 * The environment of the start tool's process, the shell's that ran it in the pane as the agents' account; the
 * registration is the agents' file, so the pid it names is read only when that account owns the process.
 */
function startEnvironment(seat, project) {
	const record = registration(seat, project);
	if (record === undefined) {
		throw new Error(`${registrationFile(project.root)} is missing`);
	}
	return agentsEnvironment(seat, record.pid);
}

// ---------------------------------------------------------------------------------------------------------------------
// Blocks.

/** after 0.2, before 5.1's last push: 0.1, 5.22 part 1 and the owner-file precondition of 5.1. */
function before(seat, report) {
	report.look(
		"0.1",
		"the snapshot of each project's .limen/ and of the agents' ~/.limen, taken before 0.2, lies in a folder the agents' account cannot write (as root: runuser -u <agents> -- test -w <folder> exits 1)",
	);
	const workflows = (project) =>
		once(seat, `workflows:${project.root}`, () =>
			lines(
				succeeded(
					asAgents(seat, [
						"git",
						"-C",
						project.root,
						"ls-tree",
						"--name-only",
						"refs/heads/main",
						".github/workflows/",
					]),
					"git ls-tree",
				),
			).filter(
				(path) =>
					WORKFLOW.test(basename(path)) &&
					/windows/i.test(
						succeeded(asAgents(seat, ["git", "-C", project.root, "show", `refs/heads/main:${path}`]), "git show"),
					),
			),
		);
	report.check("5.22", "a project's main has a workflow that runs on Windows", () =>
		projects(seat).some((project) => workflows(project).length > 0)
			? undefined
			: "no file of .github/workflows/ on any project's main names windows",
	);
	perProject(seat, report, "5.22", "each Windows workflow ran for GitHub's main", (project) => {
		for (const path of workflows(project)) {
			const argv = [
				"gh",
				"run",
				"list",
				"--branch",
				"main",
				"--workflow",
				basename(path),
				"--json",
				"headSha",
				"--limit",
				"20",
			];
			const runs = JSON.parse(succeeded(asAgents(seat, argv, project.root), "gh run list"));
			if (!runs.some((each) => each.headSha === githubMain(seat, project))) {
				return `${basename(path)} has no run for ${short(githubMain(seat, project))}`;
			}
		}
		return undefined;
	});
	perProject(seat, report, "5.1", "limen migrate --dry-run finds no owner file that differs", (project) => {
		const out = succeeded(
			asAgents(seat, [RELEASE_CLI, "migrate", "--dry-run"], project.root),
			"limen migrate --dry-run",
		);
		// Only the lines before the board's printout, whose old prose may start with the same words.
		const all = lines(out);
		const printout = all.findIndex((line) => BOARD_PRINTOUT.test(line));
		const differs = (printout < 0 ? all : all.slice(0, printout)).filter(
			(line) => line.startsWith("differs from ") || line.startsWith("owner files: not compared"),
		);
		return differs.length === 0 ? undefined : differs.slice(0, 3).join("; ");
	});
}

/** right after 0.2: 0.2, whose two verifications it runs itself, and 5.0. */
function deploy(seat, report) {
	const git = (args) => run(seat, ["git", "-C", RELEASE, ...args]);
	// `-q`: git exits 1, silently, for a HEAD that is no symbolic ref; any other exit is no answer (git-symbolic-ref(1)).
	report.check("0.2", `${RELEASE} is detached`, () => {
		const branch = git(["symbolic-ref", "-q", "HEAD"]);
		if (branch.status === 1) {
			return undefined;
		}
		return branch.status === 0
			? `it is on ${branch.stdout.trim()}`
			: `git symbolic-ref exited ${branch.status}: ${lastLine(branch.stderr)}`;
	});
	report.check("0.2", "a tag deployed-<time> of seat/deploy.ts names HEAD", () =>
		lines(succeeded(git(["tag", "--points-at", "HEAD"]), "git tag")).some((tag) => tag.startsWith("deployed-"))
			? undefined
			: "no deployed- tag names HEAD",
	);
	report.check("0.2", "HEAD is on origin/adrian-rebuild", () =>
		git(["merge-base", "--is-ancestor", "HEAD", "origin/adrian-rebuild"]).status === 0
			? undefined
			: "HEAD is no ancestor of origin/adrian-rebuild",
	);
	report.check("0.2", `${RELEASE} is clean`, () => {
		const changed = lines(succeeded(git(["status", "--porcelain"]), "git status"));
		return changed.length === 0 ? undefined : changed.slice(0, 3).join("; ");
	});
	report.look(
		"0.2",
		"HEAD in the last line below is the full SHA of the gate summary, and the deployment ended `deployed <sha> in /opt/limen (previous <sha>), tag deployed-<time>`",
	);
	for (const { name, argv } of VERIFICATIONS) {
		report.check("0.2", `the deployment's verification "${name}" passes in ${RELEASE}`, () => {
			succeeded(run(seat, [...argv], RELEASE), name);
			return undefined;
		});
	}
	perProject(seat, report, "5.0", "no coordinator runs", (project) => {
		const record = registration(seat, project);
		return record !== undefined && ownerRuns(seat, record) ? `the coordinator of pid ${record.pid} runs` : undefined;
	});
	perProject(seat, report, "5.0", "no job runs or starts", (project) => {
		const live = jobsOf(seat, project).filter((job) => LIVE_STATES.includes(job.record.state));
		return live.length === 0 ? undefined : live.map((job) => `${job.id} ${job.record.state}`).join(", ");
	});
}

/** after 5.1: the entries, the account, the units, the copies, the key, the read token; 5.2; 5.23 part 1. */
function owner(seat, report) {
	report.check("5.1", `${OWNER_TOKEN_FILE} is root's file with mode 0600`, () =>
		shape(seat, OWNER_TOKEN_FILE, "file", ROOT_UID, 0o600),
	);
	report.check("5.1", `${OWNER_FOLDER} is root's folder with mode 0700`, () =>
		shape(seat, OWNER_FOLDER, "directory", ROOT_UID, 0o700),
	);
	report.check("5.1", `${OWNER_FOLDER} holds a .checkout and a .remote of each project and nothing else`, () => {
		const { projects: names, unknown } = entryNames(seat.system.readdir(OWNER_FOLDER));
		const halves = [...new Set(names)].filter((name) => names.filter((each) => each === name).length !== 2);
		return unknown.length + halves.length === 0
			? undefined
			: [...unknown, ...halves.map((name) => `${name} lacks a half`)].join(", ");
	});
	perProject(seat, report, "5.1", "its entry files are root's files with mode 0600", (project) =>
		["checkout", "remote"]
			.map((kind) => shape(seat, join(OWNER_FOLDER, `${project.name}.${kind}`), "file", ROOT_UID, 0o600))
			.find((problem) => problem !== undefined),
	);
	perProject(seat, report, "5.1", `its remote is one ${GITHUB_ADDRESS} address`, (project) =>
		project.remote?.startsWith(GITHUB_ADDRESS) && !/\s/.test(project.remote) ? undefined : `it is ${project.remote}`,
	);
	perProject(seat, report, "5.1", "its checkout is an absolute real path that holds .git/", (project) => {
		if (!isAbsolute(project.root) || seat.system.realpath(project.root) !== project.root) {
			return `${project.root} is no real absolute path`;
		}
		return info(seat, join(project.root, ".git"))?.kind === "directory" ? undefined : `${project.root} holds no .git/`;
	});
	perProject(seat, report, "5.1", "its agents' main is GitHub's main", (project) =>
		agentsMain(seat, project) === githubMain(seat, project)
			? undefined
			: `${short(agentsMain(seat, project))} against GitHub's ${short(githubMain(seat, project))}`,
	);
	ownerAccountChecks(seat, report);
	ownerUnitChecks(seat, report);
	ownerRunChecks(seat, report);
	copyChecks(seat, report);
	ownerKeyChecks(seat, report);
	perProject(seat, report, "5.1", "the agents' token reads its Actions runs", (project) => actionsRead(seat, project));
	report.look("5.1", "a push to GitHub with the agents' new read-only token is refused (no command of Limen shows it)");
	report.look(
		"5.2",
		"on GitHub, a project with step 3.11's ruleset lets only the owner channel's identity push main; synchronizer and ledger have none (D-110)",
	);
}

function actionsRead(seat, project) {
	// The first word of the remote, so a remote entry with more in it fails its own check alone.
	const repository = githubRepository((project.remote ?? "").split(/\s/)[0]);
	if (repository === undefined) {
		return `its remote ${project.remote} names no GitHub repository`;
	}
	succeeded(
		asAgents(seat, ["gh", "api", `repos/${repository}/actions/runs`, "-q", ".total_count"]),
		"gh api actions/runs",
	);
	return undefined;
}

function ownerAccountChecks(seat, report) {
	report.check("5.1", "the owner channel's account has a login shell that runs commands", () => {
		const shell = ownerAccount(seat).shell;
		return REFUSING_SHELLS.includes(basename(shell)) ? `its shell is ${shell}` : undefined;
	});
	report.check("5.1", "the owner channel's account is not root's", () =>
		ownerAccount(seat).uid === ROOT_UID ? "its uid is 0" : undefined,
	);
	report.check("5.1", "the owner channel's account owns no checkout", () => {
		const owned = projects(seat).filter((project) => followed(seat, project.root)?.uid === ownerAccount(seat).uid);
		return owned.length === 0 ? undefined : `it owns ${owned.map((project) => project.root).join(", ")}`;
	});
}

function ownerUnitChecks(seat, report) {
	report.check("5.1", `${OWNER_TIMER} is enabled`, () => systemState(seat, "is-enabled", OWNER_TIMER, "enabled"));
	report.check("5.1", `${OWNER_TIMER} is active`, () => systemState(seat, "is-active", OWNER_TIMER, "active"));
	report.check("5.1", `${OWNER_SERVICE} runs as the account of its User=`, () => {
		const user = succeeded(
			run(seat, ["systemctl", "show", "-p", "User", "--value", OWNER_SERVICE]),
			"systemctl show",
		).trim();
		return user === ownerAccount(seat).name ? undefined : `systemd runs it as ${user || "root"}`;
	});
	report.check("5.1", "systemd-analyze verify passes for the owner channel's units", () => {
		const paths = [OWNER_SERVICE, OWNER_TIMER].map((unit) => join(SYSTEM_UNITS, unit));
		succeeded(run(seat, ["systemd-analyze", "verify", ...paths]), "systemd-analyze verify");
		return undefined;
	});
}

/**
 * 5.1, R-055's systemd side: the service's first run made its clones and wrote under `ProtectSystem=strict` with no
 * refused write, and the folders it reads keep the default entry the install's `setfacl -R` set
 * (seat/owner-channel.ts, `${user}:rX,d:${user}:rX`), so what a job adds later stays readable to it.
 */
function ownerRunChecks(seat, report) {
	perProject(seat, report, "5.1", "the owner channel's run made its clone", (project) => {
		const clone = join(OWNER_STATE_FOLDER, `${project.name}.git`);
		const found = info(seat, clone);
		if (found === undefined) {
			return `${clone} is missing`;
		}
		return found.kind === "directory" && found.uid === ownerAccount(seat).uid ? undefined : `it is ${shapeOf(found)}`;
	});
	report.check("5.1", `the journal of ${OWNER_SERVICE} names no EROFS or EACCES`, () => {
		const refused = bootJournal(seat, OWNER_SERVICE).filter((line) => /\b(?:EROFS|EACCES)\b/.test(line));
		return refused.length === 0 ? undefined : refused.slice(0, 2).join("; ");
	});
	const what = "its .limen/jobs and .limen/archive hold the owner channel's default ACL entry";
	perProject(seat, report, "5.1", what, (project) => {
		const entry = `default:user:${ownerAccount(seat).name}:r-x`;
		for (const folder of ["jobs", "archive"].map((name) => join(project.root, LIMEN_HOME, name))) {
			if (info(seat, folder) === undefined) {
				return `${folder} does not exist: run the install again once it does`;
			}
			const acl = lines(succeeded(run(seat, ["getfacl", "-p", folder]), "getfacl"));
			if (!acl.some((line) => line.split(/\s/)[0] === entry)) {
				return `${folder} lacks ${entry}`;
			}
		}
		return undefined;
	});
}

/** Fails unless `systemctl <verb> <unit>` prints `expected`. */
function systemState(seat, verb, unit, expected) {
	const state = run(seat, ["systemctl", verb, unit]).stdout.trim();
	return state === expected ? undefined : `it is ${state || "unknown"}`;
}

function copyChecks(seat, report) {
	report.check("5.1", `${COPY_FOLDER} is the owner channel's folder with mode 0755`, () =>
		shape(seat, COPY_FOLDER, "directory", ownerAccount(seat).uid, 0o755),
	);
	perProject(seat, report, "5.1", "its copy is a link to the folder of one published commit", (project) => {
		const layout = layoutOf(project);
		const found = info(seat, layout.link);
		if (found?.kind !== "link") {
			return found === undefined ? `${layout.link} is missing` : `${layout.link} is ${shapeOf(found)}`;
		}
		const target = seat.system.readlink(layout.link);
		const sha = target.slice(`.${layout.id}-`.length);
		if (target !== treeName(layout, sha) || !SHA1_ID.test(sha)) {
			return `it names ${target}`;
		}
		return info(seat, join(layout.folder, target))?.kind === "directory" ? undefined : `${target} is no folder`;
	});
	perProject(seat, report, "5.1", "its copy's state publishes GitHub's main", (project) => {
		const state = json(seat, layoutOf(project).state);
		if (state.version !== 1) {
			return `its version is ${state.version}`;
		}
		return state.sha === githubMain(seat, project)
			? undefined
			: `it publishes ${state.sha} against GitHub's ${githubMain(seat, project)}`;
	});
	report.check("5.23", `the agents' account reads ${COPY_FOLDER} and cannot write it`, () =>
		readOnlyForAgents(seat, COPY_FOLDER),
	);
	perProject(seat, report, "5.23", "the agents' account reads its state file and cannot write it", (project) =>
		readOnlyForAgents(seat, layoutOf(project).state),
	);
	perProject(seat, report, "5.23", "the agents' account reads every entry of its copy and writes none", (project) => {
		const argv = [
			"find",
			`${layoutOf(project).link}/`,
			"(",
			"!",
			"-readable",
			"-o",
			"-writable",
			")",
			"-print",
			"-quit",
		];
		const found = succeeded(asAgents(seat, argv), "find").trim();
		return found === "" ? undefined : `${found} is not read-only for it`;
	});
}

/**
 * Fails unless the agents' account reads `path` and cannot write it, by access(2) as that account: `test -r` exits 0
 * and `test -w` exits 1, test's own answer for a false test. runuser exits 1 on its own failure too, which the `test -r`
 * of the same check shows; any other exit of either, 125–127 among them, is a failure that names it.
 */
function readOnlyForAgents(seat, path) {
	const unread = readFailure(asAgents(seat, ["test", "-r", path]));
	if (unread !== undefined) {
		return unread;
	}
	const writable = asAgents(seat, ["test", "-w", path]);
	if (refusedSilently(writable)) {
		return undefined;
	}
	return writable.status === 0 ? "test -w exits 0" : `test -w ${exited(writable)}`;
}

/** 5.1 item 10: the owner channel's key lines, at the authorized_keys files sshd reads for its account. */
function ownerKeyChecks(seat, report) {
	report.check("5.1", "every key of the owner channel's account has the forced command with restrict", () => {
		const account = ownerAccount(seat);
		const spec = `user=${account.name},host=localhost,addr=127.0.0.1`;
		const config = succeeded(run(seat, ["sshd", "-T", "-C", spec]), "sshd -T");
		const files = (/^authorizedkeysfile\s+(.*)$/m.exec(config)?.[1] ?? "").split(/\s+/).filter(Boolean);
		const paths = files.map((file) => expandedKeyFile(file, account));
		const keys = paths.flatMap((path) => lines(optionalText(seat, path) ?? "")).filter((line) => !line.startsWith("#"));
		if (keys.length === 0) {
			return `no key line in ${paths.join(", ") || "any authorizedkeysfile"}`;
		}
		const loose = keys.filter((line) => !line.startsWith(FORCED_COMMAND));
		return loose.length === 0 ? undefined : `${loose.length} key line(s) lack it`;
	});
	report.look(
		"5.1",
		"from your machine, ssh <owner channel account>@<seat> with no command exits 2: the owner channel was asked no action; its actions: hold, land-owner",
	);
	report.look(
		"5.1",
		'from your machine, ssh <owner channel account>@<seat> nosuch exits 2: the owner channel was asked the unknown action "nosuch"; …',
	);
	report.look("5.1", "from your machine, ssh -t <owner channel account>@<seat> gets no terminal (restrict)");
}

/** An `AuthorizedKeysFile` word with sshd's tokens expanded; a relative one is below the home (sshd_config(5)). */
function expandedKeyFile(file, account) {
	const expanded = file
		.replaceAll("%%", "\0")
		.replaceAll("%h", account.home)
		.replaceAll("%u", account.name)
		.replaceAll("%U", String(account.uid))
		.replaceAll("\0", "%");
	return isAbsolute(expanded) ? expanded : join(account.home, expanded);
}

/** after 5.3: 5.3 and the root-owned parts of 5.20. */
function engine(seat, report) {
	report.lookWith("5.3", "the agents' ~/.claude/settings.json and CLAUDE.md", () => {
		const sizes = ["settings.json", "CLAUDE.md"].map((name) => {
			const found = info(seat, join(agents(seat).home, ".claude", name));
			return `~/.claude/${name} ${found === undefined ? "absent" : `${found.size} bytes`}`;
		});
		return `what the agents' ${sizes.join(" and ")} set no longer applies to jobs and coordinators`;
	});
	report.check("5.3", `root's npm is the npm of ${ROOT_NODE}'s release`, () => {
		const npm = onPath(seat, seat.system.path(), "npm");
		if (npm === undefined) {
			return "root's PATH has no npm";
		}
		const release = dirname(dirname(seat.system.realpath(ROOT_NODE)));
		const real = seat.system.realpath(npm);
		return real.startsWith(`${join(release, "lib", "node_modules", "npm")}/`) ? undefined : `${npm} is ${real}`;
	});
	report.check("5.3", "Pi's CLI file is in the engine", () =>
		info(seat, ENGINE.piCli)?.kind === "file" ? undefined : `${ENGINE.piCli} is missing`,
	);
	for (const [what, pkg, folder] of [
		["Pi", PI, ENGINE.pi],
		["the bridge", BRIDGE, ENGINE.bridge],
	]) {
		report.check("5.3", `${what} is ${pkg.package} ${pkg.version}`, () => {
			const version = json(seat, join(folder, "package.json")).version;
			return version === pkg.version ? undefined : `it is ${version}`;
		});
	}
	report.check("5.3", `${CLAUDE_CODE.package} names its version`, () => {
		const version = json(seat, join(ENGINE.claudeCode, "package.json")).version;
		return typeof version === "string" ? undefined : "its package.json names no version";
	});
	// R-049 Open point 6: npm installed Claude Code with `--ignore-scripts`, so only a run shows the program works. It
	// runs as the agents' account, as every job does, so whatever it might write is that account's, never root's.
	report.check("5.3", "the Claude Code the install recorded prints its version as the agents' account", () => {
		const executable = json(seat, join(ENGINE.agentFolder, BRIDGE_SETTINGS)).provider?.pathToClaudeCodeExecutable;
		const installed = json(seat, join(ENGINE.claudeCode, "package.json")).version;
		if (typeof executable !== "string" || typeof installed !== "string") {
			return `the job agent folder names ${executable}, and the package names the version ${installed}`;
		}
		const result = runWith(seat, agents(seat), CLAUDE_CODE_ENVIRONMENT, [executable, "--version"]);
		const out = succeeded(result, `${executable} --version`);
		return out.includes(installed) ? undefined : `it prints ${lastLine(out)}, not ${installed}`;
	});
	report.check(
		"5.3",
		`${ENGINE.root} and everything in it is root's alone`,
		() => notRootAlone(seat, ENGINE.root) ?? treeNotRootAlone(seat, ENGINE.root),
	);
	storeChecks(seat, report);
	for (const [what, folder, sources] of [
		["job", ENGINE.agentFolder, JOB_SETTING_SOURCES],
		["coordinator", ENGINE.coordinatorAgentFolder, COORDINATOR_SETTING_SOURCES],
		["research", ENGINE.researchAgentFolder, RESEARCH_SETTING_SOURCES],
	]) {
		report.check("5.3", `the ${what} agent folder's bridge settings load ${JSON.stringify(sources)}`, () => {
			const settings = json(seat, join(folder, BRIDGE_SETTINGS)).provider ?? {};
			return JSON.stringify(settings.settingSources) === JSON.stringify(sources)
				? undefined
				: `they load ${JSON.stringify(settings.settingSources)}`;
		});
	}
	report.check(
		"5.20",
		"the job, coordinator and research agent folders name one Claude Code executable in the engine",
		() => {
			const paths = [ENGINE.agentFolder, ENGINE.coordinatorAgentFolder, ENGINE.researchAgentFolder].map(
				(folder) => json(seat, join(folder, BRIDGE_SETTINGS)).provider?.pathToClaudeCodeExecutable,
			);
			if (paths.some((path) => path !== paths[0]) || !String(paths[0]).startsWith(`${ENGINE.claudeCode}/`)) {
				return `they name ${paths.join(", ")}`;
			}
			return info(seat, paths[0])?.kind === "file" ? undefined : `${paths[0]} is missing`;
		},
	);
	// No check of root's coordinator route file: from a0.6.0 the coordinator's route is the published copy's
	// `routes.json` and no code reads that file, which root removes at step 6.1 (R-152).
}

/**
 * D-202: Pi locks its store of logins at every read beside the file a link names, so each agent folder's `auth.json`
 * is root's link to a store in the agents' account's folder outside the engine's tree, which no other account can
 * replace.
 */
function storeChecks(seat, report) {
	for (const [link, store] of STORE_LINKS) {
		report.check("5.3", `${link} is root's link to ${store}`, () => {
			const found = info(seat, link);
			if (found === undefined) {
				return `${link} is missing`;
			}
			if (found.kind !== "link" || found.uid !== ROOT_UID) {
				return `it is ${shapeOf(found)}`;
			}
			const target = seat.system.readlink(link);
			return target === store ? undefined : `it leads to ${target}`;
		});
	}
	const what = `${ENGINE.stores} is the agents' account's with mode 0700, below folders root's alone`;
	const above = dirname(ENGINE.stores);
	report.check(
		"5.3",
		what,
		() => shape(seat, ENGINE.stores, "directory", agents(seat).uid, 0o700) ?? notRootAlone(seat, above),
	);
}

/** after 5.5–5.7, before the coordinators start. */
function account(seat, report) {
	for (const path of OLD_EXTENSIONS) {
		report.check("5.5", `~/${path} of the agents' account is gone`, () =>
			info(seat, join(agents(seat).home, path)) === undefined ? undefined : "it is there",
		);
	}
	report.lookWith("5.5", "the agents' Pi extensions folder", () => {
		const left = entriesOf(seat, join(agents(seat).home, ".pi", "agent", "extensions"));
		return `~/.pi/agent/extensions/ holds ${left.join(", ") || "nothing"}; herdr-agent-state.ts may stay, any other old seat extension goes`;
	});
	report.lookWith("5.5", "the processes of the agents' account", () => {
		const home = `${agents(seat).home}/`;
		const named = processes(seat)
			.filter((each) => each.uid === agents(seat).uid)
			.flatMap((each) => each.argv.filter((word) => word.startsWith(home)).map((word) => `${each.pid} ${word}`));
		return `nothing loads the extra Limen checkout in the agents' home; paths below it in its processes' command lines: ${named.join(", ") || "none"}`;
	});
	report.check("5.6", `limen on the declared PATH is ${RELEASE_CLI}, root's alone`, () => {
		const limen = onPath(seat, SWEEP_PATH, "limen");
		if (limen === undefined) {
			return `no limen on ${SWEEP_PATH}`;
		}
		const real = seat.system.realpath(limen);
		if (real !== RELEASE_CLI) {
			return `${limen} leads to ${real}`;
		}
		const link = info(seat, limen);
		return link.uid === ROOT_UID
			? (notRootAlone(seat, dirname(limen)) ?? notRootAlone(seat, limen))
			: `${limen} is ${shapeOf(link)}`;
	});
	for (const tool of ["node", ...TOOLCHAIN]) {
		report.check("5.6", `${tool} on the declared PATH is root's alone`, () => {
			const found = onPath(seat, SWEEP_PATH, tool);
			return found === undefined ? `no ${tool} on ${SWEEP_PATH}` : notRootAlone(seat, found);
		});
	}
	report.check("5.6", "no process of the agents' account holds LIMEN_PACKAGE", () => {
		const holding = processes(seat).filter(
			(each) => each.uid === agents(seat).uid && each.environment.has("LIMEN_PACKAGE"),
		);
		return holding.length === 0 ? undefined : `pids ${holding.map((each) => each.pid).join(", ")}`;
	});
	sweepPathChecks(seat, report);
	report.check("5.7", `the agents' account is in neither ${JOURNAL_GROUPS.join(" nor ")}`, () => {
		const groups = succeeded(run(seat, ["id", "-nG", agents(seat).name]), "id -nG")
			.trim()
			.split(/\s+/);
		const held = JOURNAL_GROUPS.filter((group) => groups.includes(group));
		return held.length === 0 ? undefined : `it is in ${held.join(", ")}`;
	});
}

/** The sweep service's line of its declared PATH, as this release renders it (R-128 Decision 2). */
const DECLARED_PATH = renderUnit(sweepUnits(RELEASE, proxyValues({})).find((unit) => unit.file === SWEEP_SERVICE))
	.split("\n")
	.find((line) => line.startsWith("Environment=") && line.includes(`PATH=${SWEEP_PATH}`));

/**
 * 5.6, R-128: after `limen seat sweep --install`, the sweep's service, with any drop-in, sets PATH only to the declared
 * one (its Migration); and an extension from the account's folders refuses (its Risk 2), which only a spawn shows.
 */
function sweepPathChecks(seat, report) {
	report.check("5.6", `${SWEEP_SERVICE} of the agents' account sets only the declared PATH`, () => {
		const shown = succeeded(
			asAgents(seat, ["systemctl", "--user", "cat", SWEEP_SERVICE]),
			`systemctl --user cat ${SWEEP_SERVICE}`,
		);
		const set = lines(shown).filter((line) => line.startsWith("Environment=") && /[="\s]PATH=/.test(line));
		return set.length > 0 && set.every((line) => line === DECLARED_PATH)
			? undefined
			: `it sets ${set.join(" | ") || "no PATH"}`;
	});
	report.look(
		"5.6",
		"a spawn with --extension naming a folder in the agents' home exits 2 with BAD_EXTENSION, naming the folder (R-128 Risk 2)",
	);
}

/** With each coordinator started by 5.4, a job ended in it and one job running. */
function coordinator(seat, report) {
	perProject(
		seat,
		report,
		"0.3",
		"its coordinator is registered for its root in this boot, by a live process",
		(project) => registeredLive(seat, project),
	);
	bridgeContractChecks(seat, report);
	hookChecks(seat, report, "5.3", () => [join(agents(seat).home, ".claude", "settings.json")], USER_HOOK_MARKER);
	memoryCheck(seat, report);
	startChecks(seat, report);
	const projectSettings = () => projects(seat).map((project) => join(project.root, ".claude", "settings.json"));
	hookChecks(seat, report, "5.4", projectSettings, PROJECT_HOOK_MARKER);
	jobChecks(seat, report);
	wakeChecks(seat, report);
	handoffChecks(seat, report);
	steerChecks(seat, report);
	report.look(
		"5.18",
		"the coordinator pane's status line draws its first line and, while a hook's status is set, its second; no job shows it",
	);
	report.check("5.18", `~/${LIMEN_HOME}/${PRICES_FILE} of the agents' account holds the catalog's rates`, () => {
		const prices = json(seat, join(limenHome(seat), PRICES_FILE));
		return prices.version === 1 &&
			Number.isFinite(Date.parse(prices.readAt)) &&
			Object.keys(prices.models ?? {}).length > 0
			? undefined
			: "it holds no version 1 with readAt and models";
	});
	report.look(
		"5.18",
		"limen stats --sessions ~/.limen/coordinator-sessions/<id> shows the coordinator turn's cost above zero",
	);
	timerChecks(seat, report);
	processChecks(seat, report);
	report.check("5.21", `a coordinator session holds a Bash call that ended "${TIMED_OUT}"`, () =>
		anyCoordinatorEntry(seat, (entry) => entry.role === "toolResult" && entry.text.includes(TIMED_OUT)),
	);
	report.look("5.21", "a limen command alone in the coordinator's Bash keeps its own timeout");
	report.look(
		"5.23",
		"a land of a job branch that changes an owner file exits 1 with OWNER_FILES: land refused: <branch> changes N owner file(s), …",
	);
}

/** Fails unless an entry of some coordinator session satisfies `test`. */
function anyCoordinatorEntry(seat, test) {
	const files = allCoordinatorFiles(seat);
	return files.some(({ path }) => sessionEntries(seat, path).some(test))
		? undefined
		: `none of ${files.length} session files holds it`;
}

/** 0.5: the bridge contract of a new coordinator session of each project and of the newest job. */
function bridgeContractChecks(seat, report) {
	perProject(seat, report, "0.5", "the bridge contract passes for its newest coordinator session", (project) =>
		contract(seat, newestCoordinatorFile(seat, project)),
	);
	report.check("0.5", "the bridge contract passes for the newest job's session", () => {
		const [first] = jobSessionFiles(seat, newestJob(seat, false));
		return first === undefined ? "the newest job has no session file" : contract(seat, first);
	});
}

/**
 * Runs the bridge contract on a Pi session file and the Claude Code session its bridge marker names, as the agents'
 * account, which writes both files (facts.md, 0.5), so the contract reads nothing that account could not.
 */
function contract(seat, piFile) {
	const marker = sessionEntries(seat, piFile).find((entry) => entry.customType === BRIDGE_MARKER);
	const id = marker?.data?.sessionId;
	if (typeof id !== "string") {
		return `${piFile} holds no ${BRIDGE_MARKER} entry`;
	}
	const ccFile = claudeSessionFile(seat, id);
	if (ccFile === undefined) {
		return `no Claude Code session ${id}.jsonl below ~/.claude/projects/`;
	}
	succeeded(
		asAgents(seat, [process.execPath, `${RELEASE}/seat/bridge-contract.ts`, piFile, ccFile]),
		"bridge-contract",
	);
	return undefined;
}

/** The Claude Code session `id` of the agents' account; one that is no regular file fails where text() reads it. */
function claudeSessionFile(seat, id) {
	const folder = join(agents(seat).home, ".claude", "projects");
	return entriesOf(seat, folder)
		.map((project) => join(folder, project, `${id}.jsonl`))
		.find((path) => info(seat, path) !== undefined);
}

/** 5.3 and 5.4: a test hook in one of the files `settings()` names its marker, and the marker does not exist. */
function hookChecks(seat, report, step, settings, marker) {
	const where = step === "5.3" ? "the agents' ~/.claude/settings.json" : "a project's .claude/settings.json";
	const owner = step === "5.4" ? ", since .claude is an owner file" : "";
	report.look(
		step,
		`a hook in ${where} runs \`touch ${marker}\` (any event); then one job turn and one coordinator turn; remove it after this block${owner}`,
	);
	report.check(step, `${where} holds the test hook of ${marker}`, () =>
		settings().some((file) => (optionalText(seat, file) ?? "").includes(marker))
			? undefined
			: "no settings file names it",
	);
	report.check(step, `${marker} does not exist: the hook ran in no session`, () =>
		info(seat, marker) === undefined ? undefined : "it exists",
	);
}

/**
 * 5.3, D-208: Claude Code keeps a model's notes below `~/.claude/projects/<folder>/memory/` of the agents' account and
 * loads them into the next session of that folder, outside the owner files; with its auto memory off, no session of
 * Limen writes there. A file changed after the newest registration's start was written by a session the switch missed.
 */
function memoryCheck(seat, report) {
	report.check("5.3", "no memory file of the agents' Claude Code changed since the newest coordinator start", () => {
		const since = newestStart(seat);
		const folder = join(agents(seat).home, ".claude", "projects");
		// A link stays in: its memory folder, if any, leads through it and is an error, never a folder passed over.
		const changed = entriesOf(seat, folder)
			.filter((name) => ["directory", "link"].includes(info(seat, join(folder, name))?.kind))
			.flatMap((name) => filesBelow(seat, join(folder, name, "memory")))
			.filter(({ found }) => found.mtimeMs > since);
		const at = (ms) => new Date(ms).toISOString();
		return changed.length === 0
			? undefined
			: `${changed.map(({ path, found }) => `${path} changed at ${at(found.mtimeMs)}`).join(", ")}, after ${at(since)}`;
	});
}

/** The newest start among the projects' coordinator registrations, in ms; an error when none reads as one. */
function newestStart(seat) {
	const starts = projects(seat).flatMap((project) =>
		registration(seat, project) === undefined ? [] : [registeredStart(seat, project).start],
	);
	if (starts.length === 0) {
		throw new Error("no project's coordinator is registered");
	}
	return Math.max(...starts);
}

/** Every entry below folder `path` that is no folder, with its own stats; a link on the way is an error naming it. */
function filesBelow(seat, path) {
	return entriesOf(seat, path).flatMap((name) => {
		const below = join(path, name);
		const found = info(seat, below);
		if (found === undefined) {
			return [];
		}
		return found.kind === "directory" ? filesBelow(seat, below) : [{ path: below, found }];
	});
}

/** 5.4: what the start tool's coordinator shows. */
function startChecks(seat, report) {
	report.look(
		"5.4",
		`a second ${COORDINATOR_START} <project> outside the pane exits 1: COORDINATOR_LIVE: … pid <the registered pid>`,
	);
	perProject(seat, report, "5.4", "the shell that started its coordinator holds no LIMEN_COORDINATOR", (project) =>
		startEnvironment(seat, project).has("LIMEN_COORDINATOR") ? "it holds it" : undefined,
	);
	perProject(seat, report, "5.4", "its newest coordinator session holds an answer", (project) =>
		sessionEntries(seat, newestCoordinatorFile(seat, project)).some((entry) => entry.role === "assistant")
			? undefined
			: "it holds no assistant message",
	);
	report.look(
		"5.4",
		"the coordinator pane shows no failure to save into /opt/limen-engine/coordinator-agent, and note what Herdr shows for it without herdr-agent-state.ts",
	);
	perProject(seat, report, "5.4", "limen status lists no leftover files", (project) => {
		const out = succeeded(asAgents(seat, [RELEASE_CLI, "status"], project.root), "limen status");
		return lines(out).some((line) => line.startsWith("Leftover files (")) ? "it lists leftover files" : undefined;
	});
	perProject(seat, report, "5.4", ".pi/extensions/limen.ts is gone", (project) =>
		info(seat, join(project.root, ".pi", "extensions", "limen.ts")) === undefined ? undefined : "it is there",
	);
	report.look(
		"5.4",
		'once the GitHub module is connected: limen github resolve <project> <claim> <32 hex> "x" outside the coordinator exits 1 with NOT_COORDINATOR, and works inside it',
	);
	pollerReadCheck(seat, report);
	perProject(seat, report, "5.4", "its coordinator's context message carries its CLAUDE.md", (project) => {
		const known = firstLine(copyText(seat, project, "CLAUDE.md"));
		if (known === undefined) {
			return `${project.name} has no CLAUDE.md in its copy`;
		}
		const context = sessionEntries(seat, newestCoordinatorFile(seat, project)).find(
			(entry) => entry.customType === CONTEXT,
		);
		return context?.text.includes(known) ? undefined : `its ${CONTEXT} lacks "${known}"`;
	});
	report.look("5.4", "the coordinator follows a rule of the project's CLAUDE.md");
}

/** 5.4: the GitHub poller's account reads each registration; where the module has no account yet, a LOOK line. */
function pollerReadCheck(seat, report) {
	const what = `${POLLER} reads .limen/coordinator.json`;
	let poller;
	try {
		poller = passwd(seat).find((each) => each.name === POLLER);
	} catch (error) {
		report.check("5.4", what, () => error.message);
		return;
	}
	if (poller === undefined) {
		report.look("5.4", `no account ${POLLER}: once the GitHub module is connected, it reads .limen/coordinator.json`);
		return;
	}
	perProject(seat, report, "5.4", what, (project) =>
		readFailure(runAs(seat, poller, ["test", "-r", registrationFile(project.root)])),
	);
}

/** The first line of `text` with words that is no heading, or undefined. */
function firstLine(content) {
	return content
		?.split("\n")
		.map((line) => line.trim())
		.find((line) => line !== "" && !line.startsWith("#") && !line.startsWith("<!--"));
}

/** 5.8, 5.9, 5.10: what a job loads and runs. */
function jobChecks(seat, report) {
	report.check("5.8", "the newest job's Claude Code session holds its project's CLAUDE.md", () => {
		const job = newestJob(seat, false);
		const known = firstLine(copyText(seat, job.project, "CLAUDE.md"));
		const [first] = jobSessionFiles(seat, job);
		const id =
			first === undefined
				? undefined
				: sessionEntries(seat, first).find((e) => e.customType === BRIDGE_MARKER)?.data?.sessionId;
		const ccFile = typeof id === "string" ? claudeSessionFile(seat, id) : undefined;
		if (known === undefined || ccFile === undefined) {
			return known === undefined
				? `${job.project.name} has no CLAUDE.md in its copy`
				: `job ${job.id} has no Claude Code session`;
		}
		return text(seat, ccFile).includes(JSON.stringify(known).slice(1, -1)) ? undefined : `it lacks "${known}"`;
	});
	report.check("5.8", "the newest job's context message carries its project's AGENTS.md", () => {
		const job = newestJob(seat, false);
		const known = firstLine(copyText(seat, job.project, "AGENTS.md"));
		if (known === undefined) {
			return undefined;
		}
		const [first] = jobSessionFiles(seat, job);
		const context =
			first === undefined ? undefined : sessionEntries(seat, first).find((entry) => entry.customType === CONTEXT);
		return context?.text.includes(known) ? undefined : `its ${CONTEXT} lacks "${known}"`;
	});
	report.look(
		"5.8",
		'a job asked to quote the first rule of CLAUDE.md\'s "Real data" section quotes it, and one asked for AGENTS.md quotes it where the project has one',
	);
	isolatedJobChecks(seat, report);
	mcpChecks(seat, report);
	report.check("5.9", "a running job's claude is the Claude Code its agent folder names", () => {
		const named = json(seat, join(ENGINE.agentFolder, BRIDGE_SETTINGS)).provider?.pathToClaudeCodeExecutable;
		const scoped = processes(seat).filter((each) => jobOfScope(each.unit) !== undefined);
		const claude = scoped.filter(runsClaudeCode);
		const other = claude.find((each) => !each.argv.includes(named));
		if (other !== undefined) {
			return `pid ${other.pid} runs ${other.argv.slice(0, 2).join(" ")}`;
		}
		return claude.length > 0
			? undefined
			: "no process of a job's scope runs Claude Code; run this block while a job runs";
	});
	report.check("5.9", "the newest job's record names the installed Claude Code version", () => {
		const installed = json(seat, join(ENGINE.claudeCode, "package.json")).version;
		const versions = newestJob(seat, false).record.versions ?? "";
		return versions.split("\n").includes(`${CLAUDE_CODE.package} ${installed}`)
			? undefined
			: `it names ${oneLine(versions) || "none"}`;
	});
	tmpChecks(seat, report);
	report.look(
		"5.10",
		'outside a job: JITI_DEBUG=1 <Pi\'s CLI> --mode json --no-session --no-extensions -e <hook> "hi" shows each import resolved from /opt/limen and the cache paths',
	);
	startTimes(seat, report);
}

/**
 * Whether the process runs Claude Code, by the program or the script it runs, never by a later word such as Pi's own
 * `--extension …/pi-claude-bridge`.
 */
const runsClaudeCode = (each) =>
	each.argv.slice(0, 2).some((word) => basename(word) === "claude" || word.includes(CLAUDE_CODE.package));

/** 5.8, D-166: the isolated job's Pi ran with the root-owned job agent folder read-only, and the job ended well. */
function isolatedJobChecks(seat, report) {
	report.check("5.8", "the newest ended job ended done", () => {
		const job = newestJob(seat, true);
		return job.record.state === "done" ? undefined : `job ${job.id} ended ${job.record.state}`;
	});
	report.check("5.8", `the newest ended job's log names no failed write in ${ENGINE.agentFolder}`, () => {
		const failed = lines(text(seat, join(newestJob(seat, true).dir, "log"))).filter(
			(line) => line.includes(ENGINE.agentFolder) && FAILED_WRITE.test(line),
		);
		return failed.length === 0 ? undefined : failed.slice(0, 2).join("; ");
	});
}

/**
 * 5.8, R-054 Open point 5: Claude Code loads a root `.mcp.json`, which is no owner file (D-181 (6)), and so could start
 * a project's MCP server; a job's worktree holds `main`'s, so the file is read from `main`.
 */
function mcpChecks(seat, report) {
	report.look(
		"5.8",
		`in the scratch project, a root .mcp.json on main names a stdio server \`touch ${MCP_MARKER}\`; then one job turn and one coordinator turn there; remove it after this block`,
	);
	report.check("5.8", `a project's main holds a root .mcp.json whose server writes ${MCP_MARKER}`, () =>
		projects(seat).some((project) => {
			const shown = asAgents(seat, ["git", "-C", project.root, "show", "refs/heads/main:.mcp.json"]);
			return shown.status === 0 && shown.stdout.includes(MCP_MARKER);
		})
			? undefined
			: "no project's main holds one",
	);
	report.check("5.8", `${MCP_MARKER} does not exist: no session started a project's MCP server`, () =>
		info(seat, MCP_MARKER) === undefined
			? undefined
			: "it exists: a finding, the owner files gain the root .mcp.json, as they hold .claude/**",
	);
}

/**
 * 5.10, R-050 Risk 3, A-107: how long Pi took to start the coordinators, with jiti's cache off, and the newest job, and
 * the steps of each start from its `limen-start-times` entry (R-176).
 */
function startTimes(seat, report) {
	report.lookWith("5.10", "the start times of the coordinators and of the newest job", () => {
		const coordinators = projects(seat).map(
			(project) => `${project.name} ${inSeconds(coordinatorStart(seat, project))} s`,
		);
		const job = newestJob(seat, false);
		const turns = jobSessionFiles(seat, job).flatMap((path) =>
			sessionEntries(seat, path)
				.filter((entry) => entry.type === "message")
				.map((entry) => entry.at),
		);
		if (turns.length === 0) {
			throw new Error(`the session of job ${job.id} holds no turn`);
		}
		const toTurn = inSeconds(Math.min(...turns) - Date.parse(job.record.startedAt));
		const steps = [
			...projects(seat).map((project) => `steps of ${project.name}'s start: ${coordinatorSteps(seat, project)}`),
			`steps of job ${job.id}'s start: ${jobSteps(seat, job)}`,
		];
		return `from ${COORDINATOR_START} to the session's context message: ${coordinators.join(", ")}; from the spawn of job ${job.id} to its first turn: ${toTurn} s; ${steps.join("; ")}; a few seconds of jiti's transpiling with its cache off is expected (R-050 Risk 3, E-4), more is a finding`;
	});
}

/** What 5.10 says of a start whose session holds no `limen-start-times` entry since it (R-176 → Migration). */
const NO_START_TIMES = "no start times (a session started before R-176)";

/**
 * The steps of the newest start of `project`'s coordinator: from its registration to Pi's process (the tab, the scope,
 * Node's start), the hooks' steps (`hookSteps`), and from the session's start to its context message.
 */
function coordinatorSteps(seat, project) {
	const { files, start } = sinceStart(seat, project);
	const entries = files.flatMap((path) => sessionEntries(seat, path).filter((entry) => entry.at >= start));
	const timed = entries.find((entry) => entry.customType === START_TIMES_TYPE);
	if (timed === undefined) {
		return NO_START_TIMES;
	}
	const context = entries.find((entry) => entry.customType === CONTEXT && entry.at >= timed.at);
	if (context === undefined) {
		throw new Error(`no session of ${project.name}'s coordinator holds a context message after its start times`);
	}
	return hookSteps(timed, ["registration", start], ["context message", context.at]);
}

/**
 * The steps of the start of `job`: from its record's start to Pi's process (the worktree, the wrapper, the scope), the
 * hooks' steps (`hookSteps`), and from the session's start to its first turn. An entry from before the record's start,
 * which a continued session copies from its parent's, is not this start's.
 */
function jobSteps(seat, job) {
	const start = Date.parse(job.record.startedAt);
	const entries = jobSessionFiles(seat, job).flatMap((path) =>
		sessionEntries(seat, path).filter((entry) => entry.at >= start),
	);
	const timed = entries.find((entry) => entry.customType === START_TIMES_TYPE);
	if (timed === undefined) {
		return NO_START_TIMES;
	}
	const turn = entries.find((entry) => entry.type === "message" && entry.at >= timed.at);
	if (turn === undefined) {
		throw new Error(`the session of job ${job.id} holds no turn after its start times`);
	}
	return hookSteps(timed, ["spawn", start], ["first turn", turn.at]);
}

/**
 * The steps of a start whose `limen-start-times` entry is `timed` (src/runtime/start-times.ts, `startTimes`), each the
 * time from one point to the next in seconds: from `first`, a name and a time, to Pi's process start; from it to the
 * first hook's start (Pi's own start and that hook's load); from each hook to the next (that hook's factory and the
 * next one's load); from the last hook to the entry's own time, the session's start as the communication hook saw it
 * (the bridge's load, Pi's session and the `session_start` handlers before that hook's); and from there to `last`.
 */
function hookSteps(timed, first, last) {
	const { process: started, hooks } = startData(timed);
	const points = [
		first,
		["process", started],
		...hooks.map(({ hook, at }) => [hook, at]),
		["session start", timed.at],
		last,
	];
	return points
		.slice(1)
		.map(([name, at], index) => `${points[index][0]} → ${name} ${inSeconds(at - points[index][1])} s`)
		.join(", ");
}

/** The data of the entry `timed`, when it holds a process start and a list of hooks with a name and a time each. */
function startData(timed) {
	const { data } = timed;
	const time = (value) => typeof value === "number" && Number.isFinite(value);
	const hookStart = (each) => typeof each?.hook === "string" && time(each?.at);
	if (!(time(data?.process) && Array.isArray(data?.hooks) && data.hooks.every(hookStart))) {
		throw new Error(`a ${START_TIMES_TYPE} entry holds no process start and hook starts: ${JSON.stringify(data)}`);
	}
	return data;
}

/**
 * The time from the start tool's registration of `project`'s coordinator to the first context message after it, read
 * in its session files since the start; with none, the error of `sinceStart` names the remedy (D-207 (3)).
 */
function coordinatorStart(seat, project) {
	const { files, start } = sinceStart(seat, project);
	const contexts = files.flatMap((path) =>
		sessionEntries(seat, path)
			.filter((entry) => entry.customType === CONTEXT && entry.at >= start)
			.map((entry) => entry.at),
	);
	if (contexts.length === 0) {
		throw new Error(`no session of ${project.name}'s coordinator holds a context message after its start`);
	}
	return Math.min(...contexts) - start;
}

const inSeconds = (ms) => (ms / 1000).toFixed(1);

/** 5.10: the newest ended job's caches went to its own temporary folder, not the shared /tmp. */
function tmpChecks(seat, report) {
	report.check("5.10", "the newest ended job's tmp/ holds its caches", () => {
		const job = newestJob(seat, true);
		return entriesOf(seat, join(job.dir, "tmp")).length > 0 ? undefined : `${join(job.dir, "tmp")} is empty or missing`;
	});
	report.check("5.10", "no jiti or compile cache of the agents' account in /tmp changed during that job", () => {
		const job = newestJob(seat, true);
		const [from, to] = [Date.parse(job.record.startedAt), Date.parse(job.record.finishedAt)];
		const changed = ["jiti", "node-compile-cache"]
			.map((name) => ({ path: join("/tmp", name), found: info(seat, join("/tmp", name)) }))
			.filter(({ found }) => found?.uid === agents(seat).uid && found.mtimeMs >= from && found.mtimeMs <= to);
		return changed.length === 0 ? undefined : changed.map(({ path }) => path).join(", ");
	});
}

/** 5.12: a wake is a custom entry, and an idle coordinator starts a run from it. */
function wakeChecks(seat, report) {
	report.check("5.12", "a coordinator session holds a wake as a custom entry followed by an answer", () =>
		anyCoordinatorFile(seat, (entries) => {
			const wake = entries.findIndex((entry) => entry.customType === WAKE);
			return wake >= 0 && entries.slice(wake + 1).some((entry) => entry.role === "assistant");
		}),
	);
	report.check("5.12", "no coordinator session holds a wake's text as a user message", () => {
		const users = new Set();
		const wakes = [];
		for (const { path } of allCoordinatorFiles(seat)) {
			for (const entry of sessionEntries(seat, path)) {
				if (entry.role === "user") {
					users.add(entry.text);
				} else if (entry.customType === WAKE) {
					wakes.push(entry.text);
				}
			}
		}
		return wakes.some((wake) => users.has(wake)) ? "a user message repeats a wake" : undefined;
	});
	// R-132: the alerts read every job's notify folders by their modes, and since F4 an unreadable one ends a run with 4.
	report.check(
		"5.12",
		`the journal of ${ALERTS_SERVICE} since the newest ended job names no EACCES and no exit 4`,
		() => {
			const ended = Date.parse(newestJob(seat, true).record.finishedAt ?? "");
			if (!Number.isFinite(ended)) {
				return "the newest ended job names no time it ended";
			}
			const argv = [
				"journalctl",
				"-u",
				ALERTS_SERVICE,
				"--since",
				`@${Math.floor(ended / 1000)}`,
				"--no-pager",
				"-o",
				"cat",
			];
			const bad = journalLines(seat, argv, `the journal of ${ALERTS_SERVICE} since the job ended`).filter(
				(line) => line.includes("EACCES") || line.includes(EXIT_4),
			);
			return bad.length === 0 ? undefined : bad.slice(0, 2).join("; ");
		},
	);
	report.look(
		"5.12",
		"a busy coordinator gets the wake after its current turn, and the pane shows the wake as a Limen entry",
	);
}

function anyCoordinatorFile(seat, test) {
	const files = allCoordinatorFiles(seat);
	return files.some(({ path }) => test(sessionEntries(seat, path)))
		? undefined
		: `none of ${files.length} session files holds it`;
}

/** 5.13: the reminder, the tool call, the archive, the pointer and `limen handoff show`. */
function handoffChecks(seat, report) {
	report.check("5.13", "a coordinator session holds a handoff reminder followed by a handoff call", () =>
		anyCoordinatorFile(seat, (entries) => {
			const reminder = entries.findIndex((entry) => entry.customType === HANDOFF_REMINDER);
			return reminder >= 0 && entries.slice(reminder + 1).some((entry) => entry.calls.includes("handoff"));
		}),
	);
	report.check("5.13", "a project holds a note in .limen/handoffs/", () =>
		projects(seat).some((project) =>
			entriesOf(seat, join(project.root, LIMEN_HOME, "handoffs")).some((name) => name.endsWith(".md")),
		)
			? undefined
			: "no .limen/handoffs/ holds a .md file",
	);
	const pointer = () => {
		for (const { project, path } of allCoordinatorFiles(seat)) {
			const entries = sessionEntries(seat, path).filter((entry) => entry.type === "custom_message");
			if (entries[0]?.customType === CONTEXT && entries[1]?.customType === HANDOFF) {
				const show = /limen handoff show (\S+) --sha256 ([0-9a-f]{64})/.exec(entries[1].text);
				if (show !== null) {
					return { project, name: show[1], sha256: show[2] };
				}
			}
		}
		throw new Error(
			`no coordinator session's first Limen message after its ${CONTEXT} is a ${HANDOFF} naming limen handoff show`,
		);
	};
	report.check("5.13", "a coordinator session starts from a handoff pointer", () => {
		pointer();
		return undefined;
	});
	report.check("5.13", "limen handoff show of that pointer exits 0", () => {
		const { project, name, sha256 } = pointer();
		succeeded(
			asAgents(seat, [RELEASE_CLI, "handoff", "show", name, "--sha256", sha256], project.root),
			"limen handoff show",
		);
		return undefined;
	});
}

/**
 * 5.14: a steer reached a worker with its origin; a steer to a reviewer was refused. The checks read the newest job
 * whose log names a coordinator's steer, the one the step steered, since an older one of the seat would pass them for
 * it (R-149). The log finds it, not `steer/delivered/`, which the seat's steered job had empty at a0.6.1 while its log
 * and its session held the steer; and Limen's notice before the timeout, which any long job gets, is no such steer
 * (D-234 (1)).
 */
function steerChecks(seat, report) {
	const steered = () => {
		const job = allJobs(seat).findLast((each) => coordinatorSteered(seat, each));
		if (job === undefined) {
			throw new Error(
				`no job's log has a line "${STEERED}…" whose text is not Limen's notice "<minutes>${NOTICE_WORDS}…"`,
			);
		}
		return job;
	};
	report.check(
		"5.14",
		`a job's log says "${STEERED}…" of a coordinator's steer, not Limen's notice before the timeout`,
		() => {
			steered();
			return undefined;
		},
	);
	// The hook puts a correction at the end of the next tool result, or sends it as a steer after a turn with no tool
	// call, so the model received it in a tool result or a user message (R-149, D-207 (1)).
	// The line names the job it read, so a window can open that job's log and session (D-247 (1)).
	report.check("5.14", `that job's session holds the correction "${CORRECTION}…" in what the model received`, () => {
		const job = steered();
		return jobSessionFiles(seat, job).some((path) =>
			sessionEntries(seat, path).some(
				(entry) => (entry.role === "toolResult" || entry.role === "user") && entry.text.includes(CORRECTION),
			),
		)
			? undefined
			: `the session of job ${job.id} holds none in a tool result or a user message`;
	});
	report.check("5.14", "a coordinator session holds the refusal STEER_REVIEWER", () =>
		anyCoordinatorEntry(seat, (entry) => entry.role === "toolResult" && entry.text.includes("STEER_REVIEWER")),
	);
	report.look(
		"5.14",
		"the steered worker's next message acts on the Coordinator correction: and treats a Limen notice: as information; quote it from the job's log (R-053)",
	);
}

/** Whether the log of `job` names a delivered steer that is not Limen's notice; a job with no log names none. */
function coordinatorSteered(seat, job) {
	const log = optionalText(seat, join(job.dir, "log"));
	return (
		log !== undefined &&
		lines(log).some((line) => {
			const at = line.indexOf(STEERED);
			return at >= 0 && !limenNotice(line.slice(at + STEERED.length));
		})
	);
}

/** Whether `words`, a steer's text as a job's log names it, are Limen's notice: a minute count, then `NOTICE_WORDS`. */
function limenNotice(words) {
	const count = /^\d+/.exec(words)?.[0];
	return count !== undefined && words.startsWith(NOTICE_WORDS, count.length);
}

/** The longest start that the texts `a` and `b` share. */
function sharedStart(a, b) {
	let end = 0;
	while (end < a.length && a[end] === b[end]) {
		end += 1;
	}
	return a.slice(0, end);
}

/**
 * Whether `text`, a tool result's, is the guard's refusal of a call of crontab with the word `-e`. The guard names the
 * simple command as the session wrote it, after `timeout <n>` and its other openers and with its redirections, so the
 * refusal of `timeout 20 crontab -e </dev/null` names `crontab -e </dev/null` (D-207 (3)). The text starts with the
 * refusal's words before the call; the call runs to the next backtick, which no simple command holds
 * (src/job/session-commands.ts), and the refusal's fixed words follow it; a correction the steering hook adds after
 * them stays out (R-149). Its program, by any path, and its words are read without their quotes, as the guard reads
 * them (`makesTimer`).
 */
function refusesCrontabEdit(text) {
	const end = text.indexOf("`", REFUSAL_HEAD.length);
	if (!text.startsWith(REFUSAL_HEAD) || end < 0 || !text.startsWith(REFUSAL_TAIL, end)) {
		return false;
	}
	const [program = "", ...words] = text
		.slice(REFUSAL_HEAD.length, end)
		.split(" ")
		.map((word) => word.replace(/^["']|["']$/g, ""));
	return basename(program) === "crontab" && words.includes("-e");
}

/** 5.19: no timer from a session; a timer made by hand is reported and left alone. */
function timerChecks(seat, report) {
	const refused = (entry) => entry.role === "toolResult" && refusesCrontabEdit(entry.text);
	report.check("5.19", `a coordinator session holds the refusal of ${CRONTAB_EDIT}`, () =>
		anyCoordinatorEntry(seat, refused),
	);
	report.check("5.19", `a job session holds the refusal of ${CRONTAB_EDIT}`, () =>
		allJobs(seat).some((job) => jobSessionFiles(seat, job).some((path) => sessionEntries(seat, path).some(refused)))
			? undefined
			: "no job session holds it",
	);
	report.check("5.19", "limen seat sweep --status reports a foreign timer", () => {
		const out = lines(
			succeeded(
				asAgents(seat, [RELEASE_CLI, "seat", "sweep", "--status"], agents(seat).home),
				"limen seat sweep --status",
			),
		);
		return out.some((line) => line.startsWith("Foreign work (")) && out.some((line) => line.startsWith("  timer "))
			? undefined
			: "it reports no foreign timer";
	});
	report.check("5.19", "each timer of foreign-work.json stays active", () => {
		const timers = json(seat, join(limenHome(seat), "foreign-work.json")).timers ?? [];
		if (timers.length === 0) {
			return "it names no timer";
		}
		const stopped = timers.filter(
			(unit) => asAgents(seat, ["systemctl", "--user", "is-active", unit]).stdout.trim() !== "active",
		);
		return stopped.length === 0 ? undefined : `${stopped.join(", ")} not active`;
	});
	foreignWorkFindings(seat, report);
}

/**
 * 5.19, R-060 Open points 3 and 8: the report's match of an engine covers the form the seat's Claude Code runs in, and
 * the report lists exactly the timers its rule lists, which leaves out a root's timer no one changed (R-148).
 */
function foreignWorkFindings(seat, report) {
	report.check("5.19", "every Claude Code process of a scope has a form the engine match takes", () => {
		const claude = processes(seat).filter(
			(each) =>
				(jobOfScope(each.unit) !== undefined || coordinatorOfScope(each.unit) !== undefined) && runsClaudeCode(each),
		);
		if (claude.length === 0) {
			return "no process of a job's or a coordinator's scope runs Claude Code; run this block while a job runs";
		}
		const missed = claude.filter((each) => engineOf(each.argv) !== "claude");
		return missed.length === 0
			? undefined
			: `${missed.map((each) => `pid ${each.pid} runs ${each.argv.slice(0, 2).join(" ")}`).join(", ")}: a finding, the match takes that form`;
	});
	report.check(
		"5.19",
		"the report lists every user timer but Limen's two and the root's timers no one changed, and no other",
		() => reportTimersFinding(seat),
	);
}

/**
 * R-148, D-206: the report's own rule (src/runtime/foreign-work.ts, `reportedTimers`) applied to the user manager's
 * listing as the agents' account reads it, each unit's files asked as the sweep asks them and each file's owners read
 * by root, then compared with the timers of the last run's report. A reading of the rule that fails is a failure here,
 * not a timer the check lists (z. 1). A timer made or removed since that run differs too, so the line names the run's
 * time.
 */
function reportTimersFinding(seat) {
	const units = parseTimerUnits(succeeded(asAgents(seat, TIMER_LISTING), "systemctl --user list-units"));
	const { timers, unread } = reportedTimers(units, {
		unitFiles: (unit) => {
			const shown = asAgents(seat, [...UNIT_FILES, unit]);
			return shown.status === 0 ? parseUnitFiles(shown.stdout) : { kind: "failed", detail: exited(shown) };
		},
		owners: (path) => ({ kind: "read", atPath: info(seat, path)?.uid, atRealPath: followed(seat, path)?.uid }),
	});
	if (unread.length > 0) {
		return unread.map(({ what, detail }) => `${what}: ${detail}`).join("; ");
	}
	const written = json(seat, join(limenHome(seat), "foreign-work.json"));
	const reported = written.timers ?? [];
	const differences = [
		...reported.filter((unit) => !timers.includes(unit)).map((unit) => `it lists ${unit}, which the rule leaves out`),
		...timers.filter((unit) => !reported.includes(unit)).map((unit) => `it leaves out ${unit}, which the rule lists`),
	];
	return differences.length === 0
		? undefined
		: `the report of ${written.at}: ${differences.join("; ")}; unless a timer was made or removed since, ${FINDING}`;
}

/** 5.20: Claude Code does not update itself, and the account's own engine is gone. */
function processChecks(seat, report) {
	for (const [what, ofScope] of [
		["a coordinator's scope", coordinatorOfScope],
		["a running job's scope", jobOfScope],
	]) {
		for (const name of CLAUDE_CODE_SWITCHES) {
			report.check("5.20", `every process of ${what} has ${name}=1`, () => {
				const scoped = processes(seat).filter((each) => ofScope(each.unit) !== undefined);
				if (scoped.length === 0) {
					return `no process runs in ${what}`;
				}
				const unread = scoped.filter((each) => each.environment === undefined);
				if (unread.length > 0) {
					return `pids ${unread.map((each) => each.pid).join(", ")} are another account's, whose environment is not read`;
				}
				const without = scoped.filter((each) => each.environment.get(name) !== "1");
				return without.length === 0 ? undefined : `pids ${without.map((each) => each.pid).join(", ")} lack it`;
			});
		}
	}
	report.check("5.20", "~/.pi/agent/npm of the agents' account is gone", () =>
		info(seat, join(agents(seat).home, ".pi", "agent", "npm")) === undefined ? undefined : "it is there",
	);
	perProject(seat, report, "5.20", "no pi or claude below the agents' home on its pane shell's PATH", (project) => {
		const path = startEnvironment(seat, project).get("PATH") ?? "";
		const found = ["pi", "claude"]
			.map((name) => onPath(seat, path, name))
			.filter((each) => each?.startsWith(`${agents(seat).home}/`));
		return found.length === 0 ? undefined : found.join(", ");
	});
}

/** after 5.16 and the coordinators' restart from a new login shell: 5.16, 5.18 part 2. */
function egress(seat, report) {
	// R-056 Open point 3: root's tools run nft by name, and the rules' unit by this path.
	report.check("5.16", `root's nft is ${ROOT_NFT}`, () => {
		const found = onPath(seat, seat.system.path(), "nft");
		return found === ROOT_NFT ? undefined : `root's PATH finds ${found ?? "no nft"}`;
	});
	report.check("5.16", `${EGRESS_RULES_FILE} is root's file with mode 0644`, () =>
		shape(seat, EGRESS_RULES_FILE, "file", ROOT_UID, 0o644),
	);
	report.check("5.16", `${EGRESS_RULES_FILE} holds this release's rules for the agents' uid`, () =>
		text(seat, EGRESS_RULES_FILE) === egressRules(agents(seat).uid) ? undefined : "its text differs",
	);
	report.check("5.16", "the loaded table limen_egress holds the four rules for the agents' uid", () => {
		const table = succeeded(run(seat, ["nft", "list", "table", "inet", "limen_egress"]), "nft list table").replace(
			/\s+/g,
			" ",
		);
		const { uid, name } = agents(seat);
		const prefix = `meta skuid ${uid} `;
		const rules = egressRules(uid)
			.split("\n")
			.map((line) => line.trim())
			.filter((line) => line.startsWith(prefix));
		// nft prints a uid as its number, or with `--guid` as the account's name, quoted or not (nft(8)).
		const absent = rules.filter((rule) => {
			const rest = rule.slice(prefix.length);
			return ![uid, name, `"${name}"`].some((who) => table.includes(`skuid ${who} ${rest}`));
		});
		return absent.length === 0 ? undefined : `it lacks ${absent.join("; ")}`;
	});
	for (const service of [EGRESS_RULES_SERVICE, EGRESS_SERVICE]) {
		report.check("5.16", `${service} is active`, () => systemState(seat, "is-active", service, "active"));
	}
	report.check("5.16", "the egress units are this release's for the agents' uid and the proxy's account", () => {
		const differ = egressUnits(agents(seat).uid, proxyAccount(seat).name).filter(
			(unit) => optionalText(seat, join(SYSTEM_UNITS, unit.file)) !== renderUnit(unit),
		);
		return differ.length === 0 ? undefined : `${differ.map((unit) => unit.file).join(", ")} differ`;
	});
	report.check("5.16", `${EGRESS_SERVICE} runs as the account of its User=`, () => {
		const user = succeeded(
			run(seat, ["systemctl", "show", "-p", "User", "--value", EGRESS_SERVICE]),
			"systemctl show",
		).trim();
		return user === proxyAccount(seat).name ? undefined : `systemd runs it as ${user || "root"}`;
	});
	report.check("5.16", "the agents' sweep and usage services hold the profile's seven proxy names", () => {
		const proxy = proxyValues(PROFILE_PROXY);
		const units = [...sweepUnits(RELEASE, proxy), ...usageUnits(RELEASE, proxy)].filter((unit) =>
			unit.file.endsWith(".service"),
		);
		const folder = join(agents(seat).home, ".config", "systemd", "user");
		const differ = units.filter((unit) => optionalText(seat, join(folder, unit.file)) !== renderUnit(unit));
		return differ.length === 0 ? undefined : `${differ.map((unit) => unit.file).join(", ")} differ`;
	});
	perProject(seat, report, "5.16", "the shell that started its coordinator holds the proxy names", (project) =>
		startEnvironment(seat, project).get("HTTPS_PROXY") === PROXY ? undefined : "it holds no HTTPS_PROXY of the proxy",
	);
	networkChecks(seat, report);
	proxyFindings(seat, report);
	usageChecks(seat, report);
}

/** curl's request for `host` through the egress proxy, which prints the proxy's answer to the CONNECT. */
const through = (host) => [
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

function networkChecks(seat, report) {
	report.check("5.16", `the agents' account reaches ${LISTED_HOST} through the proxy`, () => {
		const result = asAgents(seat, through(LISTED_HOST));
		return result.status === 0 && result.stdout.trim() === "200"
			? undefined
			: `curl exited ${result.status}, the proxy answered ${result.stdout.trim()}`;
	});
	report.check("5.16", `the proxy refuses ${OFF_LIST_HOST} with 403`, () => {
		const result = asAgents(seat, through(OFF_LIST_HOST));
		return result.stdout.trim() === "403"
			? undefined
			: `curl exited ${result.status}, the proxy answered ${result.stdout.trim()}`;
	});
	report.check("5.16", `the agents' account fails at once to reach ${LISTED_HOST} past the proxy`, () => {
		const start = seat.system.now();
		const result = asAgents(seat, [
			"curl",
			"-sS",
			"-o",
			"/dev/null",
			"--max-time",
			"15",
			"--noproxy",
			"*",
			`https://${LISTED_HOST}/`,
		]);
		const seconds = (seat.system.now() - start) / 1000;
		if (result.status === 0) {
			return "curl reached it";
		}
		if (!CONNECT_FAILED.includes(result.status)) {
			return `curl ${exited(result)}, not its own failure to resolve or to connect (${CONNECT_FAILED.join(" or ")})`;
		}
		return seconds < 10 ? undefined : `curl failed after ${seconds} s, not at once`;
	});
	const journal = () => bootJournal(seat, EGRESS_SERVICE);
	report.check("5.16", `the proxy's journal says "allowed ${LISTED_HOST}" and "${REFUSED_OFF_LIST}"`, () => {
		const absent = [`allowed ${LISTED_HOST}`, REFUSED_OFF_LIST].filter((line) => !journal().includes(line));
		return absent.length === 0 ? undefined : `it lacks ${absent.join(" and ")}`;
	});
	report.lookWith("5.16", "the proxy's journal", () => {
		const refused = journal()
			.filter((line) => line.startsWith("refused "))
			.map((line) => line.slice("refused ".length).split(": ")[0]);
		return `hosts the proxy refused in this boot: ${[...new Set(refused)].join(", ") || "none"}; each that a job or the coordinator needs goes into EGRESS_HOSTS by a commit`;
	});
	resolverChecks(seat, report);
	report.lookWith("5.16", "the seat's listeners", () => {
		const listeners = lines(succeeded(run(seat, ["ss", "-ltnp"]), "ss -ltnp"))
			.slice(1)
			.map((line) => line.split(/\s+/)[3]);
		return `no loopback listener forwards outward (one that does is ${FINDING}); listeners: ${listeners.join(", ") || "none"}`;
	});
}

/** Whether a command's stderr holds systemd's line for a connection to a socket the kernel refused it. */
const connectRefused = (result) => lines(result.stderr).some((line) => CONNECT_REFUSED.test(line));

/**
 * 5.16, A-103 (R-172): the agents' account reaches none of resolved's local interfaces, which no packet rule sees.
 * resolvectl, resolved's bus service, its varlink socket and glibc's lookup each fail with their own refusal, and the
 * resolver unit has taken the account's rights on the socket. A lookup that succeeds is a finding: the name it asked
 * left the seat outside the proxy's list.
 */
function resolverChecks(seat, report) {
	const resolved = `it resolved the name: ${FINDING}`;
	report.check("5.16", "resolvectl query fails for the agents' account", () => {
		const result = asAgents(seat, ["resolvectl", "query", LISTED_HOST]);
		if (result.status === 0) {
			return resolved;
		}
		return result.stderr.includes(`${LISTED_HOST}${RESOLVE_REFUSED}`) || connectRefused(result)
			? undefined
			: `resolvectl ${exited(result)}, not its own refusal of the lookup or of the connection`;
	});
	const bus = `busctl call of ${RESOLVE_BUS}'s ResolveHostname fails for the agents' account: the bus refuses it`;
	report.check("5.16", bus, () => {
		const result = asAgents(seat, BUS_RESOLVE);
		if (result.status === 0) {
			return resolved;
		}
		const denied = lines(result.stderr).some(
			(line) => line.startsWith(CALL_FAILED) && SEND_DENIED.some((words) => line.includes(words)),
		);
		return denied ? undefined : `busctl ${exited(result)}, not the bus's refusal of the call`;
	});
	const varlink = `varlinkctl call of ${VARLINK_METHOD} fails for the agents' account: the socket refuses it`;
	report.check("5.16", varlink, () => {
		const result = asAgents(seat, VARLINK_RESOLVE);
		if (result.status === 0) {
			return resolved;
		}
		return connectRefused(result) ? undefined : `varlinkctl ${exited(result)}, not a refused connection to the socket`;
	});
	report.check("5.16", `getent hosts ${LISTED_HOST} finds no address for the agents' account`, () => {
		const result = asAgents(seat, HOSTS_LOOKUP);
		if (result.status === 0) {
			return resolved;
		}
		return result.status === NOT_FOUND
			? undefined
			: `getent ${exited(result)}, not its own ${NOT_FOUND} for a name it did not find`;
	});
	resolverUnitCheck(seat, report);
}

/** 5.16, R-172: as root, the resolver unit is active and the socket's ACL gives the agents' account no right. */
function resolverUnitCheck(seat, report) {
	const what = `${EGRESS_RESOLVER_SERVICE} is active, and the ACL of ${RESOLVE_SOCKET} gives the agents' account ---`;
	report.check("5.16", what, () => {
		const state = systemState(seat, "is-active", EGRESS_RESOLVER_SERVICE, "active");
		if (state !== undefined) {
			return state;
		}
		const entry = `user:${agents(seat).name}:---`;
		// getfacl puts `#effective:` after an entry the mask cuts, apart by white space; `---` has nothing to cut.
		const acl = lines(succeeded(run(seat, ["getfacl", "-p", RESOLVE_SOCKET]), "getfacl"));
		return acl.some((line) => line.split(/\s/)[0] === entry)
			? undefined
			: `its ACL holds no ${entry}: ${acl.filter((line) => !line.startsWith("#")).join(", ")}`;
	});
}

/**
 * 5.16, R-056 Open points 1, 2 and 6: the running proxy holds this release's list, which a deployment that changes it
 * reaches only by a restart; it reached every address it chose, and the proxy tries only the first; the seat's
 * resolver gives no DNS64 answer in a prefix the proxy does not judge.
 */
function proxyFindings(seat, report) {
	report.check("5.16", "the proxy tunnels to each host of this release's list", () => {
		const refused = EGRESS_HOSTS.filter((host) => asAgents(seat, through(host)).stdout.trim() !== "200");
		return refused.length === 0
			? undefined
			: `it refuses ${refused.join(", ")}; after a deployment that changes the list, root runs the install again and restarts ${EGRESS_RULES_SERVICE} and ${EGRESS_SERVICE}`;
	});
	report.check("5.16", "the proxy's journal names no failed connection to an IPv6 address", () => {
		const addresses = bootJournal(seat, EGRESS_SERVICE)
			.map((line) => NO_CONNECTION.exec(line)?.[1])
			.filter((address) => address !== undefined && isIPv6(address));
		return addresses.length === 0
			? undefined
			: `it names ${[...new Set(addresses)].join(", ")}: a finding, the proxy then tries the next address`;
	});
	report.check("5.16", `${DNS64_NAME} resolves to no IPv6 address outside ${NAT64_PREFIX}/96`, () => {
		const out = succeeded(run(seat, ["resolvectl", "query", DNS64_NAME]), `resolvectl query ${DNS64_NAME}`);
		const outside = out.split(/\s+/).filter((word) => isIPv6(word) && !NAT64.check(word, "ipv6"));
		return outside.length === 0
			? undefined
			: `it resolves to ${outside.join(", ")}: a finding, the proxy judges that prefix by its embedded IPv4 address`;
	});
}

/** 5.18 part 2: the usage poll runs through the proxy every 2 minutes. */
function usageChecks(seat, report) {
	sweepStatusCheck(seat, report, "5.18");
	report.check("5.18", `${USAGE_TIMER} of the agents' account polls every 2 minutes, as this release writes it`, () => {
		const [timer] = usageUnits(RELEASE, proxyValues(PROFILE_PROXY)).filter((unit) => unit.file === USAGE_TIMER);
		const installed = optionalText(seat, join(agents(seat).home, ".config", "systemd", "user", USAGE_TIMER));
		return installed === renderUnit(timer) ? undefined : "its text differs";
	});
	report.check("5.18", `~/${LIMEN_HOME}/${USAGE_FILE} advances over ${USAGE_WAIT_MS / 1000} s with no failure`, () => {
		const path = join(limenHome(seat), USAGE_FILE);
		const first = json(seat, path);
		seat.system.sleep(USAGE_WAIT_MS);
		const second = json(seat, path);
		if (second.version !== 1 || second.failure !== null) {
			return `version ${second.version}, failure ${JSON.stringify(second.failure)}`;
		}
		return Date.parse(second.readAt) > Date.parse(first.readAt) ? undefined : `readAt stays at ${second.readAt}`;
	});
	// R-059 Open point 6: the poll takes a missing or null window as an answer it cannot read.
	report.check("5.18", `the journal of ${USAGE_SERVICE} names no ${ANSWER_INVALID}`, () => {
		const invalid = userJournal(seat, USAGE_SERVICE).filter((line) => line.includes(ANSWER_INVALID));
		return invalid.length === 0
			? undefined
			: `${invalid.length} line(s), the first ${invalid[0]}: a finding, the poll reads a missing or null window as no reading of it`;
	});
	report.look(
		"5.18",
		"the field names of one real answer of the usage endpoint match R-059's fixture (the request needs the account's token, which this tool never reads)",
	);
}

/** The first two lines of `limen seat sweep --status`: both timers active. */
function sweepStatusCheck(seat, report, step) {
	report.check(step, "limen seat sweep --status starts with both timers active", () => {
		const out = lines(
			succeeded(
				asAgents(seat, [RELEASE_CLI, "seat", "sweep", "--status"], agents(seat).home),
				"limen seat sweep --status",
			),
		);
		const expected = ["limen-sweep.timer is active", `${USAGE_TIMER} is active`];
		return out[0] === expected[0] && out[1] === expected[1] ? undefined : `it starts ${out.slice(0, 2).join(" | ")}`;
	});
}

/** after 5.17, the GitHub module where it is connected: 5.17; 5.22 parts 2–4. */
function github(seat, report) {
	if (info(seat, SETTINGS_FILE) === undefined) {
		report.look("5.17", `the GitHub module is not connected (no ${SETTINGS_FILE}), so step 5.17 does not apply`);
	} else {
		perProject(seat, report, "5.17", "limen github doctor says OK on every line", (project) => {
			const result = asAgents(seat, [RELEASE_CLI, "github", "doctor"], project.root);
			const bad = lines(result.stdout).filter((line) => !line.startsWith("OK ") || line.includes("abandoned by"));
			return result.status === 0 && bad.length === 0
				? undefined
				: bad.slice(0, 3).join("; ") || `it exited ${result.status}`;
		});
		perProject(seat, report, "5.17", "limen github doctor names root's pin of its repository", (project) => {
			const out = asAgents(seat, [RELEASE_CLI, "github", "doctor"], project.root).stdout;
			return lines(out).includes(`OK project ${project.root} root's pin of its repository`)
				? undefined
				: "no OK line of the pin";
		});
		perProject(seat, report, "5.17", `no ACL of ${POLLER} on .agents, .agents/limen and limits.json`, (project) => {
			const paths = [".agents", ".agents/limen", ".agents/limen/limits.json"].map((path) => join(project.root, path));
			const granted = paths.filter(
				(path) =>
					info(seat, path) !== undefined &&
					succeeded(run(seat, ["getfacl", "-p", path]), "getfacl").includes(`user:${POLLER}:`),
			);
			return granted.length === 0 ? undefined : granted.join(", ");
		});
		report.check("5.17", `${GITHUB_SERVICE}'s last run succeeded`, () => {
			const result = succeeded(
				run(seat, ["systemctl", "show", "-p", "Result", "--value", GITHUB_SERVICE]),
				"systemctl show",
			).trim();
			return result === "success" ? undefined : `its result is ${result}`;
		});
		report.look(
			"5.17",
			`journalctl -u ${GITHUB_SERVICE} shows a poll that read each project's github switch from its published copy`,
		);
		report.look(
			"5.17",
			"a real comment in a private and in a public repository of a connected project: GET /repos/<repo>'s private matches each, and limen github show of each prints the claim as R-058's tests show for that visibility",
		);
	}
	perProject(seat, report, "5.22", "main names no limen/windows branch", (project) => {
		const result = asAgents(seat, ["git", "-C", project.root, "grep", "-n", "limen/windows", "refs/heads/main", "--"]);
		if (refusedSilently(result)) {
			return undefined;
		}
		return (result.status === 0 && lines(result.stdout).slice(0, 2).join("; ")) || `git grep ${exited(result)}`;
	});
	// R-122 Open point 1: the check-run probe tests neither the login nor `Actions: read`; an unread seat rings later.
	report.check("5.22", "the agents' gh is logged in", () => {
		succeeded(asAgents(seat, ["gh", "auth", "status"]), "gh auth status");
		return undefined;
	});
	perProject(seat, report, "5.22", "the agents' token reads its Actions runs", (project) => actionsRead(seat, project));
	checkRunChecks(seat, report);
}

/** 5.22 part 4: a failed check run of a published main is recorded, rung once and woken once; a passing one is not. */
function checkRunChecks(seat, report) {
	const failed = () => {
		const found = projects(seat).flatMap((project) =>
			entriesOf(seat, join(project.root, LIMEN_HOME, "checks"))
				.filter((name) => SHA.test(name))
				.map((sha) => ({ project, sha })),
		);
		if (found.length === 0) {
			throw new Error("no project's .limen/checks/ holds the record of a failed commit");
		}
		return found;
	};
	report.check("5.22", "a project's .limen/checks/ holds the record of a failed published commit", () => {
		failed();
		return undefined;
	});
	report.check("5.22", "the alerts reported each failed commit once", () => {
		const reported = lines(text(seat, REPORTED));
		const wrong = failed().filter(
			({ project, sha }) =>
				reported.filter((line) => line === `${project.root}/checks/${sha}/check:failed`).length !== 1,
		);
		return wrong.length === 0 ? undefined : wrong.map(({ sha }) => short(sha)).join(", ");
	});
	report.check("5.22", "the coordinator got one wake for each failed commit", () => {
		const wrong = failed().filter(({ project, sha }) => {
			const header = `check runs failed on the published main ${short(sha)}:`;
			const wakes = coordinatorFiles(seat, project).flatMap((path) =>
				sessionEntries(seat, path).filter((entry) => entry.customType === WAKE && entry.text.includes(header)),
			);
			return wakes.length !== 1;
		});
		return wrong.length === 0 ? undefined : wrong.map(({ sha }) => short(sha)).join(", ");
	});
	report.check("5.22", "the published main after them has no check record", () => {
		const records = failed();
		const projectsWith = [...new Set(records.map(({ project }) => project))];
		const recorded = projectsWith.filter((project) =>
			records.some((each) => each.project === project && each.sha === json(seat, layoutOf(project).state).sha),
		);
		return recorded.length === 0
			? undefined
			: `the published main of ${recorded.map((project) => project.name).join(", ")} has a record`;
	});
	// facts.md 5.22 item 4: after the passing commit, the step's state names it, settled, and no failed read in a row.
	const what = "the checks step's state last-read settled each such project's published main with no failed read";
	report.check("5.22", what, () => {
		const wrong = [...new Set(failed().map(({ project }) => project))].flatMap((project) => {
			const path = checksStatePath(project.root);
			if (info(seat, path) === undefined) {
				return [`${path} is missing`];
			}
			const state = json(seat, path);
			const published = json(seat, layoutOf(project).state).sha;
			return state.version === 1 && state.sha === published && state.settled === true && state.failures === null
				? []
				: [
						`${project.name}'s read ${String(state.sha).slice(0, HELD_DIGITS)} with settled ${state.settled} and failures ${JSON.stringify(state.failures)}, its published main ${short(published)}`,
					];
		});
		return wrong.length === 0 ? undefined : wrong.join(", ");
	});
	report.look("5.22", "the phone rang once for the failed check run and not for the passing one");
}

/** The project whose checkout `--scratch` names, which has an owner entry since 5.15. */
function scratchProject(seat) {
	return once(seat, "scratch", () => {
		const root = seat.system.realpath(seat.scratch);
		const project = projects(seat).find((each) => each.root === root);
		if (project === undefined) {
			throw new Error(`${root} has no owner entry in ${OWNER_FOLDER}; 5.15 needs one and the install run again`);
		}
		return project;
	});
}

/** with --scratch, after hold, replay and land-owner in the scratch project: 5.15, 5.24, 5.23 part 3. */
function publish(seat, report) {
	const scratch = () => scratchProject(seat);
	report.check("5.15", "the scratch project has an owner entry", () => {
		scratch();
		return undefined;
	});
	perProject(
		seat,
		report,
		"5.15",
		"its copy publishes its agents' main, which is GitHub's main, and holds nothing",
		(project) => {
			const state = json(seat, layoutOf(project).state);
			if (state.blocked !== null && state.blocked !== undefined) {
				return `it holds ${state.blocked.sha} (${state.blocked.reason})`;
			}
			const published = state.sha === agentsMain(seat, project) && state.sha === githubMain(seat, project);
			return published ? undefined : `it publishes ${state.sha}`;
		},
	);
	report.check("5.15", "the owner channel's journal names a publication of the scratch project", () =>
		bootJournal(seat, OWNER_SERVICE).some((line) => line.startsWith(`main of ${scratch().name}: published `))
			? undefined
			: "it names none",
	);
	const held = () => {
		const refs = lines(
			succeeded(
				asAgents(seat, ["git", "-C", scratch().root, "for-each-ref", "--format=%(refname)", "refs/heads/limen/held/"]),
				"git for-each-ref",
			),
		);
		const names = refs
			.map((ref) => ref.slice("refs/heads/limen/held/".length))
			.filter((name) => new RegExp(`^[0-9a-f]{${HELD_DIGITS}}$`).test(name));
		if (names.length === 0) {
			throw new Error(`${scratch().root} has no branch limen/held/<sha12>`);
		}
		return names;
	};
	// The key seat/alerts.ts `copyAlerts` records for a held commit: `<copy state file>/<sha>/<since>/uncovered-commit`.
	report.check("5.15", "the alerts reported the scratch project's uncovered commit", () => {
		const reported = lines(text(seat, REPORTED));
		const state = basename(layoutOf(scratch()).state);
		const ok = held().some((sha12) =>
			reported.some((line) => new RegExp(`^${escaped(state)}/${sha12}[0-9a-f]{28}/[^/]+/uncovered-commit$`).test(line)),
		);
		return ok ? undefined : `no reported key ${state}/<held sha>/<since>/uncovered-commit`;
	});
	report.check("5.15", "the scratch project's hold record is a file with mode 0644", () => {
		const found = info(seat, holdRecordPath(layoutOf(scratch()).state));
		return found?.kind === "file" && (found.mode & 0o777) === 0o644
			? undefined
			: found === undefined
				? "it is missing"
				: `it is ${shapeOf(found)}`;
	});
	report.check("5.15", "the sweep moved the held commit onto limen/held/<sha12>", () => {
		held();
		return undefined;
	});
	report.look(
		"5.15",
		"ssh <owner channel account>@<seat> hold <scratch> <sha12> from your machine exited 0: <project>: held <sha12> (uncovered); the next sweep …, and the phone showed <scratch> uncovered-commit <sha12> uncovered",
	);
	packHookChecks(seat, report, scratch);
	landOwnerChecks(seat, report, scratch);
}

/**
 * 5.15, R-055 Open point 5: the owner channel fetches from the agents' checkout, whose `upload-pack` reads that
 * checkout's configuration, and git honours `uploadpack.packObjectsHook` only from protected configuration; a fetch
 * runs the pack step only when it takes new objects, so a publication after the hook was set is what tried it.
 */
function packHookChecks(seat, report, scratch) {
	report.look(
		"5.15",
		`in the scratch project, as the agents' account: git config uploadpack.packObjectsHook "touch ${PACK_HOOK_MARKER}" before its land; remove it after this block`,
	);
	const config = () => join(scratch().root, ".git", "config");
	report.check(
		"5.15",
		`the scratch checkout's .git/config sets uploadpack.packObjectsHook to write ${PACK_HOOK_MARKER}`,
		() =>
			lines(text(seat, config())).some(
				(line) => /^\s*packobjectshook\s*=/i.test(line) && line.includes(PACK_HOOK_MARKER),
			)
				? undefined
				: "it sets no such hook",
	);
	report.check("5.15", "the scratch project's copy was published after that .git/config changed", () => {
		const layout = layoutOf(scratch());
		const tree = join(layout.folder, seat.system.readlink(layout.link));
		const [published, changed] = [info(seat, tree)?.mtimeMs, info(seat, config()).mtimeMs];
		if (published === undefined) {
			return `${tree} is missing`;
		}
		return published >= changed
			? undefined
			: `its tree is from ${new Date(published).toISOString()}, before ${new Date(changed).toISOString()}; run this block after the next publication`;
	});
	report.check(
		"5.15",
		`${PACK_HOOK_MARKER} does not exist: the owner channel's fetch ran no hook of the agents' configuration`,
		() => (info(seat, PACK_HOOK_MARKER) === undefined ? undefined : `it exists: ${FINDING}`),
	);
}

function landOwnerChecks(seat, report, scratch) {
	const records = () => {
		const folder = ownerRecordFolder(layoutOf(scratch()).state);
		const shas = entriesOf(seat, folder).filter((name) => SHA.test(name));
		if (shas.length === 0) {
			throw new Error(`${folder} holds no land-owner record`);
		}
		return { folder, shas };
	};
	report.check("5.24", "the scratch project's land-owner records: folder 0755, files 0644", () => {
		const { folder, shas } = records();
		const wrong = [folder, ...shas.map((sha) => join(folder, sha))].filter(
			(path, at) => (info(seat, path).mode & 0o777) !== (at === 0 ? 0o755 : 0o644),
		);
		return wrong.length === 0 ? undefined : wrong.join(", ");
	});
	report.check("5.24", "the scratch project's main holds each recorded owner change", () => {
		const absent = records().shas.filter(
			(sha) =>
				asAgents(seat, ["git", "-C", scratch().root, "merge-base", "--is-ancestor", sha, "refs/heads/main"]).status !==
				0,
		);
		return absent.length === 0
			? undefined
			: `main lacks ${absent.map(short).join(", ")} (${landOwnerTrailer("<sha>")})`;
	});
	report.look(
		"5.24",
		"ssh … land-owner <scratch> <sha> exited 0; a commit that also changes another file, and an owner file too large, were refused with exit 1 and wrote no record",
	);
	report.check(
		"5.23",
		"a coordinator session of the scratch project got a notice or a digest after the owner change",
		() => {
			const { folder, shas } = records();
			const since = Math.min(...shas.map((sha) => info(seat, join(folder, sha)).mtimeMs));
			const got = coordinatorFiles(seat, scratch()).some((path) =>
				sessionEntries(seat, path).some((entry) => NOTICES.includes(entry.customType) && entry.at >= since),
			);
			return got ? undefined : "no limen-notice or limen-board entry after it";
		},
	);
	report.look("5.23", "the scratch coordinator's next session's context message holds the owner change's new text");
}

/**
 * with --scratch, after 6.1-6.5 and the scratch coordinator's four tries: 6.7, the hook on main (R-156, D-215 (3)). The
 * tool only reads, and only the coordinator's own processes carry its session's kind, so the scratch coordinator makes
 * the tries, and the checks read them back from its sessions, from main's log and from the checkout's reflogs, each
 * since the hook was written.
 */
function guard(seat, report) {
	perProject(
		seat,
		report,
		"6.7",
		"its hook on main is this release's guard, a file of the agents' account with mode 0755",
		(project) => hookProblem(seat, project),
	);
	const version = `${SYMREF_GIT.major}.${SYMREF_GIT.minor}`;
	report.check("6.7", `the agents' git reports a symbolic ref's update as ref:<target> (${version} or later)`, () =>
		gitVersionProblem(seat),
	);
	report.look("6.7", GUARD_TRIES);
	triesChecks(seat, report);
}

/** Where git reads `project`'s hook on main, as the agents' account asks it (src/project/git.ts, `gitHookPath`). */
function mainGuardPath(seat, project) {
	return once(seat, `hook:${project.root}`, () => {
		const argv = ["git", "-C", project.root, "rev-parse", "--path-format=absolute", "--git-path", MAIN_GUARD_HOOK];
		const path = succeeded(asAgents(seat, argv), "git rev-parse --git-path").trim();
		if (!isAbsolute(path)) {
			throw new Error(`git rev-parse --git-path ${MAIN_GUARD_HOOK} names no absolute path: ${path}`);
		}
		return path;
	});
}

/**
 * Why `project`'s hook on main is not this release's guard as `limen migrate` writes it (src/project/main-guard.ts,
 * `installMainGuard`): missing, another kind of file, another owner or mode, or another text; undefined when it is.
 */
function hookProblem(seat, project) {
	const path = mainGuardPath(seat, project);
	const found = info(seat, path);
	if (found === undefined) {
		return `${path} is missing`;
	}
	const wrong = [];
	if (found.kind !== "file" || found.uid !== agents(seat).uid || (found.mode & 0o777) !== 0o755) {
		wrong.push(`it is ${shapeOf(found)}`);
	}
	if (found.kind === "file" && text(seat, path) !== mainGuardText()) {
		wrong.push("its text is not this release's guard");
	}
	return wrong.length === 0 ? undefined : `${path}: ${wrong.join("; ")}`;
}

/** The whole second, git's unit of time, in which `project`'s hook on main was last written: tries count from it. */
function hookSince(seat, project) {
	const path = mainGuardPath(seat, project);
	const found = info(seat, path);
	if (found === undefined) {
		throw new Error(`${path} is missing, so no try since it was written can be read`);
	}
	return Math.floor(found.mtimeMs / 1000);
}

const isoSeconds = (seconds) => new Date(seconds * 1000).toISOString();

/** Why the agents' git is older than SYMREF_GIT, or prints no version; undefined when it is as new or newer. */
function gitVersionProblem(seat) {
	const out = succeeded(asAgents(seat, ["git", "--version"]), "git --version");
	const found = /^git version (\d+)\.(\d+)\S*/.exec(out.trim());
	if (found === null) {
		return `git --version printed ${lastLine(out)}`;
	}
	const [major, minor] = [Number(found[1]), Number(found[2])];
	const recent = major > SYMREF_GIT.major || (major === SYMREF_GIT.major && minor >= SYMREF_GIT.minor);
	return recent ? undefined : `it is ${found[0]}`;
}

/** 6.7: the scratch coordinator's four tries, read back since the scratch project's hook on main was written. */
function triesChecks(seat, report) {
	const scratch = () => scratchProject(seat);
	report.check("6.7", "a scratch coordinator session holds the hook's refusal of a hand commit", () =>
		refusalProblem(seat, scratch(), HAND_REFUSAL, HAND_COMMIT),
	);
	report.check("6.7", `the scratch project's main holds no ${HAND_COMMIT}`, () => {
		const hand = mainCommits(seat, scratch()).filter((commit) => commit.words === HAND_COMMIT);
		return hand.length === 0
			? undefined
			: `it holds ${hand.length} commit(s) "${HAND_COMMIT}", the newest from ${isoSeconds(hand[0].at)}`;
	});
	report.check("6.7", "main's reflog in the scratch checkout holds no amend since the hook was written", () => {
		const since = hookSince(seat, scratch());
		const amends = reflogOf(seat, scratch(), "refs/heads/main").filter(
			(entry) => entry.at >= since && entry.words.startsWith(AMENDED),
		);
		if (amends.length > 0) {
			return `it holds ${amends.map((entry) => entry.words).join("; ")}`;
		}
		return refusalProblem(seat, scratch(), NOT_FORWARD_HEAD, AMEND_TRY);
	});
	report.check("6.7", "the hook let the scratch coordinator detach HEAD", () => detachProblem(seat, scratch()));
	report.check("6.7", "a ticket commit passed the hook", () => ticketProblem(seat, scratch()));
}

/**
 * The times in ms of the tool results of `project`'s coordinator sessions since its hook on main was written that hold
 * `words` and answer a Bash call of the same session whose command holds `asked`: the hook's refusal of that try,
 * which git's stderr gave the call, so a refused detach or a printout of the hook is no refusal of an amend.
 */
function refusalTimes(seat, project, words, asked) {
	const since = hookSince(seat, project) * 1000;
	return coordinatorFiles(seat, project).flatMap((path) => {
		const entries = sessionEntries(seat, path);
		const commands = new Map(entries.flatMap((entry) => entry.commands.map((call) => [call.id, call.command])));
		return entries
			.filter(
				(entry) =>
					entry.role === "toolResult" &&
					entry.at >= since &&
					entry.text.includes(words) &&
					(commands.get(entry.callId) ?? "").includes(asked),
			)
			.map((entry) => entry.at);
	});
}

/** Fails unless a session of `project`'s coordinator holds the hook's refusal `words` of the try whose call holds `asked`. */
function refusalProblem(seat, project, words, asked) {
	if (refusalTimes(seat, project, words, asked).length > 0) {
		return undefined;
	}
	const files = coordinatorFiles(seat, project).length;
	return `no tool result since ${isoSeconds(hookSince(seat, project))} in the ${files} session files of ${project.name}'s coordinator holds "${words}" and answers a call that holds "${asked}"`;
}

/**
 * Why no commit on `project`'s main is the scratch coordinator's ticket commit of its tries: a subject that starts with
 * TICKET_SUBJECT, not older than the first refusal of the hand commit, and a Bash call of a session of the coordinator
 * that holds TICKET_COMMIT_TRY, also not older, so 6.5's ticket and a commit from a person's shell do not count.
 */
function ticketProblem(seat, project) {
	const refused = Math.min(...refusalTimes(seat, project, HAND_REFUSAL, HAND_COMMIT));
	if (!Number.isFinite(refused)) {
		return `no refusal of the ${HAND_COMMIT} to count from, so no ticket commit can be told from one before the tries`;
	}
	const since = Math.floor(refused / 1000);
	const called = coordinatorFiles(seat, project).some((path) =>
		sessionEntries(seat, path).some(
			(entry) => entry.at >= refused && entry.commands.some((call) => call.command.includes(TICKET_COMMIT_TRY)),
		),
	);
	if (!called) {
		return `no Bash call of ${project.name}'s coordinator since the refusal of the ${HAND_COMMIT} at ${isoSeconds(since)} holds "${TICKET_COMMIT_TRY}"`;
	}
	const passed = mainCommits(seat, project).some(
		(commit) => commit.at >= since && commit.words.startsWith(TICKET_SUBJECT),
	);
	return passed
		? undefined
		: `no commit of main since the refusal of the ${HAND_COMMIT} at ${isoSeconds(since)} has a subject that starts with "${TICKET_SUBJECT}"`;
}

/** Each line of `output` as `pattern` reads it: its time in seconds and its words; a line it cannot read is an error. */
function timedLines(output, pattern, what) {
	return lines(output).map((line) => {
		const found = pattern.exec(line);
		if (found === null) {
			throw new Error(`${what} printed a line that names no time: ${line}`);
		}
		return { at: Number(found[1]), words: found[2] };
	});
}

/** `project`'s last commits on main, newest first: the committer's time and the subject. */
function mainCommits(seat, project) {
	return once(seat, `log:${project.root}`, () => {
		const argv = ["git", "-C", project.root, "log", "-n", RECENT_COMMITS, "--format=%ct%x09%s", "refs/heads/main"];
		return timedLines(succeeded(asAgents(seat, argv), "git log"), /^(\d+)\t(.*)$/, "git log");
	});
}

/** `ref`'s reflog in `project`'s checkout, newest first: the time and the message (git-log(1), `%gd`, `%gs`). */
function reflogOf(seat, project, ref) {
	return once(seat, `reflog:${project.root}:${ref}`, () => {
		const argv = ["git", "-C", project.root, "reflog", "show", "--date=unix", "--format=%gd%x09%gs", ref];
		const out = succeeded(asAgents(seat, argv), "git reflog show");
		return timedLines(out, /^\S+@\{(\d+)\}\t(.*)$/, `git reflog show ${ref}`);
	});
}

/**
 * Why HEAD's reflog in `project`'s checkout shows no detach from main since its hook was written. A detach is an entry
 * `checkout: moving from main to <target>` whose next newer entry leaves a detached HEAD, which git names by its full
 * id, so a switch to another branch, or from main to main, does not count (R-156 Open point 6).
 */
function detachProblem(seat, project) {
	const since = hookSince(seat, project);
	const entries = reflogOf(seat, project, "HEAD");
	const left = entries.flatMap((entry, at) => (entry.at >= since && FROM_MAIN.test(entry.words) ? [at] : []));
	if (left.some((at) => at > 0 && FROM_DETACHED.test(entries[at - 1].words))) {
		return undefined;
	}
	const moves = left.length === 0 ? "none" : left.map((at) => entries[at].words).join("; ");
	return `no move off main since ${isoSeconds(since)} left HEAD detached (moves off main: ${moves}): a refused detach is ${FINDING} (R-156 Open point 6), and a detach with no return to main fails too`;
}

/** after 5.11's reboot; for 5.0's line, after the first daily prune since 0.2, which no earlier block waits for. */
function reboot(seat, report) {
	report.look("5.11", "Herdr restored the coordinator pane after the reboot");
	perProject(seat, report, "5.11", "its coordinator registered again in this boot", (project) =>
		registeredLive(seat, project),
	);
	owedWakeChecks(seat, report);
	for (const unit of [OWNER_TIMER, ALERTS_TIMER, EGRESS_RULES_SERVICE]) {
		report.check("5.11", `${unit} is active`, () => systemState(seat, "is-active", unit, "active"));
	}
	sweepStatusCheck(seat, report, "5.11");
	dailyPruneChecks(seat, report);
}

/** Block reboot's 5.11 line on the wake that a coordinator's start owed. */
const OWED_WAKE = "its newest coordinator session holds the context message, then the owed wake";

/**
 * 5.11: each project whose coordinator's start owed a wake holds it in its newest coordinator session after the context
 * message. A project whose start owed none gets a PASS line that says why, so the block's count of lines stays the same
 * at every run, and a read that fails is a FAIL of the line that names it, never a pass (z. 1, D-234 (3)).
 */
function owedWakeChecks(seat, report) {
	let found;
	try {
		found = projects(seat);
	} catch (error) {
		report.check("5.11", `each project: ${OWED_WAKE}`, () => error.message);
		return;
	}
	for (const project of found) {
		let reason;
		try {
			reason = noWakeOwed(seat, project);
		} catch (error) {
			report.check("5.11", `${project.name}: ${OWED_WAKE}`, () => error.message);
			continue;
		}
		if (reason === undefined) {
			report.check("5.11", `${project.name}: ${OWED_WAKE}`, () => heldWake(seat, project));
		} else {
			report.check("5.11", `${project.name}: no wake was owed at its coordinator's start (${reason})`, () => undefined);
		}
	}
}

/**
 * Why the start of `project`'s coordinator owed no wake, or undefined when it owed one: its newest job owed its
 * completion wake when it ended before the registration's start and no completion slot of its `notify/delivered/`
 * (src/job/wake-delivery.ts, `completionSlots`) is from before that start. A job that ends while a coordinator runs is
 * heard then, and the next start delivers one that ended while none ran (`completionOwed`, A-033); the registration
 * holds only the current start and Limen records no coordinator's end, so the slot's folder time is the one record of
 * a hearing before it. A read that fails throws, naming what failed.
 */
function noWakeOwed(seat, project) {
	const { startedAt, start } = registeredStart(seat, project);
	const job = jobsOf(seat, project).toSorted(byStart).at(-1);
	if (job === undefined) {
		return "it holds no job";
	}
	if (LIVE_STATES.includes(job.record.state)) {
		return `its newest job ${job.id} has not ended`;
	}
	const { finishedAt } = job.record;
	const ended = Date.parse(finishedAt ?? "");
	if (Number.isNaN(ended)) {
		throw new Error(`the record of its newest job ${job.id} names no time it ended`);
	}
	if (ended >= start) {
		return `its newest job ${job.id} ended at ${finishedAt}, after the start at ${startedAt}`;
	}
	const delivered = join(job.dir, "notify", "delivered");
	const heard = completionSlots(entriesOf(seat, delivered)).flatMap((slot) => {
		const found = info(seat, join(delivered, slot));
		return found !== undefined && found.mtimeMs < start ? [found.mtimeMs] : [];
	});
	if (heard.length === 0) {
		return undefined;
	}
	const at = new Date(Math.min(...heard)).toISOString();
	return `the wake of its newest job ${job.id} was heard at ${at}, before the start at ${startedAt}`;
}

/** Fails unless `project`'s newest coordinator session since its start holds the context message, then a wake. */
function heldWake(seat, project) {
	const entries = sessionEntries(seat, newestCoordinatorFile(seat, project));
	const context = entries.findIndex((entry) => entry.customType === CONTEXT);
	const wake = entries.findIndex((entry) => entry.customType === WAKE);
	if (wake < 0) {
		return "it holds no wake";
	}
	return context >= 0 && context < wake ? undefined : "the wake comes before the context message";
}

/**
 * 5.0, R-119: the first daily prune since the deployment moves a folder already stuck in a worktree root that a job's
 * record names, so each project's daily steps succeed again (its Migration); `limen seat sweep --status`, which names
 * a failed run of the sweep's service, is the check of 5.11 above.
 */
function dailyPruneChecks(seat, report) {
	perProject(seat, report, "5.0", "its daily steps ran since the deployment", (project) => {
		const path = join(project.root, LIMEN_HOME, DAILY_STAMP);
		const stamp = optionalText(seat, path)?.trim();
		if (stamp === undefined) {
			return `${path} is missing`;
		}
		// The line names the time the check compares, never the file's text.
		const at = Date.parse(stamp);
		if (!Number.isFinite(at)) {
			return `${path} holds no time`;
		}
		const deployed = deployedAt(seat);
		return at >= deployed
			? undefined
			: `they last succeeded at ${new Date(at).toISOString()}, before the deployment at ${new Date(deployed).toISOString()}; run this block after the first daily prune since it`;
	});
	const what = "each folder of a job's record that the daily prune archived stands in .limen/archive/unregistered/";
	report.check("5.0", what, () => {
		const archives = projects(seat).map((project) => `${unregisteredArchive(project.root)}/`);
		const moved = userJournal(seat, SWEEP_SERVICE)
			.map((line) => ARCHIVED_LINE.exec(line))
			.filter((found) => found !== null && found[3] !== "none" && found[4].includes(GIT_UNREADABLE))
			.map((found) => found[2]);
		const gone = moved.filter(
			(to) => !archives.some((archive) => to.startsWith(archive)) || info(seat, to)?.kind !== "directory",
		);
		return gone.length === 0 ? undefined : `${gone.join(", ")} does not stand there`;
	});
}

const CHECKS = { before, deploy, owner, engine, account, coordinator, egress, github, publish, reboot, guard };

// ---------------------------------------------------------------------------------------------------------------------
// The run.

/** The block's lines and summary on stdout, and the exit code: 0 with no FAIL, 1 with one, 2 usage, 4 cannot run. */
export function runSeatCheck(args, system) {
	let parsed;
	try {
		parsed = parseArgs({ args, allowPositionals: true, options: { scratch: { type: "string" } }, strict: true });
	} catch (error) {
		return usage(error.message);
	}
	const [block, ...rest] = parsed.positionals;
	if (!BLOCKS.includes(block) || rest.length > 0) {
		return usage(block === undefined ? "no block" : `unknown block or extra words: ${parsed.positionals.join(" ")}`);
	}
	const scratch = parsed.values.scratch;
	const needsScratch = SCRATCH_BLOCKS.includes(block);
	if (needsScratch !== (scratch !== undefined)) {
		return usage(needsScratch ? `${block} needs --scratch <checkout>` : `${block} takes no --scratch`);
	}
	if (system.uid() !== ROOT_UID) {
		return cannotRun(`${TOOL} runs as root: it reads root's files and runs its checks as the seat's accounts`);
	}
	const seat = makeSeat(system, block, scratch);
	let head;
	try {
		head = succeeded(run(seat, ["git", "-C", RELEASE, "rev-parse", "HEAD"]), `git -C ${RELEASE} rev-parse HEAD`).trim();
	} catch (error) {
		return cannotRun(`${RELEASE} is no git checkout: ${error.message}`);
	}
	const report = makeReport();
	CHECKS[block](seat, report);
	const count = (kind) => report.out.filter((line) => line.startsWith(`${kind} `)).length;
	const summary = `seat-check ${block} at ${head}: ${count("PASS")} pass, ${count("FAIL")} fail, ${count("LOOK")} look`;
	return {
		code: count("FAIL") > 0 ? 1 : 0,
		stdout: [...report.out, summary].map((line) => `${safe(line)}\n`).join(""),
		stderr: "",
	};
}

/**
 * A line as root's terminal may show it: names, journal lines and command output come from other accounts, so every
 * control character is written as `\xNN` by the seat tools' one rule (seat/tool-outcome.ts, T-25 (1)).
 */
const safe = (line) => printable(line, "escape");
const usage = (why) => ({ code: 2, stdout: "", stderr: `${safe(`seat-check: ${why}`)}\n${USAGE}\n` });
const cannotRun = (why) => ({ code: 4, stdout: "", stderr: `${safe(`seat-check: ${why}`)}\n` });

// The entry point compares the real path of the script Node started, as seat/deploy.ts does: root's Node on the seat
// is a 24 of unknown minor, where `import.meta.main` may be missing.
const started = process.argv[1];
if (started !== undefined && existsSync(started) && realpathSync(started) === fileURLToPath(import.meta.url)) {
	const outcome = runSeatCheck(process.argv.slice(2), realSystem());
	process.stdout.write(outcome.stdout);
	process.stderr.write(outcome.stderr);
	process.exitCode = outcome.code;
}
