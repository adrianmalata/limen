#!/bin/sh
# PL: Test hooka pre-push bez sieci: buduje tymczasowe repo z trzema commitami i podaje hookowi na stdin linie
# PL: dla każdego przypadku, sprawdzając kod wyjścia. Obejmuje cztery przypadki z promptu (push main, usunięcie
# PL: gałęzi, push nie fast-forward, poprawny push gałęzi prac, od D-300 limen-a1.1.0) i kilka dodatkowych (tag, nowa gałąź, obcy URL),
# PL: a także jednorazowy wyjątek main dla SHA wydania (D-286 (1), od D-300 a1.1.0): SHA czyta z hooka, a obiekty
# PL: pożycza z repo; sprawdza też, że main przechodzi z poprzedniego wydania a1.0.1 na nowe, a na a1.0.1 już nie.
# PL: Domyślnie testuje źródło tools/pre-push; ścieżka w argumencie pozwala sprawdzić zainstalowaną kopię.
set -eu
GIT_CONFIG_GLOBAL=/dev/null
GIT_CONFIG_NOSYSTEM=1
export GIT_CONFIG_GLOBAL GIT_CONFIG_NOSYSTEM

hook=${1:-$(cd "$(dirname "$0")" && pwd)/pre-push}
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT

g() {
	git -C "$work" -c user.name=test -c user.email=test@example.invalid "$@"
}
g init -q
g commit -q --allow-empty -m base
base=$(g rev-parse HEAD)
g commit -q --allow-empty -m next
next=$(g rev-parse HEAD)
g checkout -q -b side "$base"
g commit -q --allow-empty -m side
side=$(g rev-parse HEAD)
zero=0000000000000000000000000000000000000000
unknown=1111111111111111111111111111111111111111
ok_url=https://github.com/adrianmalata/limen.git
branch=refs/heads/limen-a1.1.0
failed=0

# check <expected exit: 0 | nonzero> <name> <url> <stdin lines>
check() {
	if printf '%s\n' "$4" | (cd "$work" && "$hook" origin "$3") >/dev/null 2>&1; then
		got=0
	else
		got=nonzero
	fi
	if [ "$got" = "$1" ]; then
		echo "ok   $2 (exit $got)"
	else
		echo "FAIL $2: expected exit $1, got $got"
		failed=1
	fi
}

check nonzero "push to main" "$ok_url" "refs/heads/main $next refs/heads/main $base"
check nonzero "delete limen-a1.1.0" "$ok_url" "(delete) $zero $branch $base"
check nonzero "non-fast-forward limen-a1.1.0" "$ok_url" "$branch $side $branch $next"
check 0 "fast-forward limen-a1.1.0" "$ok_url" "$branch $next $branch $base"
check 0 "create limen-a1.1.0" "$ok_url" "$branch $base $branch $zero"
check 0 "HEAD:limen-a1.1.0 over ssh" "git@github.com:adrianmalata/limen.git" "HEAD $next $branch $base"
check nonzero "fast-forward adrian-rebuild, whose work ended" "$ok_url" \
	"refs/heads/adrian-rebuild $next refs/heads/adrian-rebuild $base"
check nonzero "push a tag" "$ok_url" "refs/tags/rebuild-base $base refs/tags/rebuild-base $zero"
check nonzero "upstream URL" "https://github.com/overment/limen.git" "$branch $next $branch $base"
check nonzero "remote tip unknown locally" "$ok_url" "$branch $next $branch $unknown"
check nonzero "valid line plus main" "$ok_url" "$branch $next $branch $base
refs/heads/main $next refs/heads/main $base"
check nonzero "malformed line" "$ok_url" "$branch $next $branch"

# The one-time exception of D-282 (3) and D-286 (1), moved on by D-290 and D-300: main may move only to the hook's release SHA,
# by fast-forward.
# The temporary repository borrows the real one's objects, so the hook's merge-base sees the release and its parent.
release=$(sed -n 's/^release_sha=//p' "$hook")
root=$(git -C "$(dirname "$0")" rev-parse --path-format=absolute --git-common-dir)
echo "$root/objects" >"$work/.git/objects/info/alternates"
if ! is_release=$(g rev-parse --verify --quiet "$release^{commit}") || [ "$is_release" != "$release" ]; then
	echo "FAIL release sha '$release' of the hook is not a commit of this repository"
	exit 1
fi
parent=$(g rev-parse "$release^")
grandparent=$(g rev-parse "$release^^")
main=refs/heads/main
# The previous release, a1.0.1, where GitHub's main stands (D-290); written in full, since a fresh clone has no tags.
previous=658fa45a85fb16a74aa7fad30e74f36bf5b5bae2
if [ "$release" = "$previous" ]; then
	echo "FAIL release sha of the hook is still the previous release a1.0.1"
	failed=1
fi
check 0 "main to the release by fast-forward" "$ok_url" "$main $release $main $parent"
check 0 "release sha to main" "$ok_url" "$release $release $main $parent"
check nonzero "main to the release from an unrelated tip" "$ok_url" "$main $release $main $side"
check nonzero "main to the release's parent by fast-forward" "$ok_url" "$main $parent $main $grandparent"
check nonzero "delete main" "$ok_url" "(delete) $zero $main $parent"
check nonzero "main to the release over the upstream URL" "https://github.com/overment/limen.git" \
	"$main $release $main $parent"
check nonzero "release tag" "$ok_url" "refs/tags/a1.1.0 $release refs/tags/a1.1.0 $zero"
check 0 "main from the previous release to the release by fast-forward" "$ok_url" "$main $release $main $previous"
check nonzero "main to the previous release by fast-forward" "$ok_url" "$main $previous $main $(g rev-parse "$previous^")"

exit "$failed"
