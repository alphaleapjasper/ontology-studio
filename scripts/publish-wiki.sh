#!/usr/bin/env bash
# Publish docs/guide to the GitHub wiki.
#
#   scripts/publish-wiki.sh            # publish to this repository's wiki
#   scripts/publish-wiki.sh --dry-run  # build the wiki pages into ./.wiki-build and stop
#
# The guide is written once, in docs/guide, so it's reviewed like code. This script copies it
# into the wiki repository and adjusts two things GitHub wikis handle differently:
#   - links between pages drop the ".md" suffix:   (Key-Ideas.md#x) -> (Key-Ideas#x)
#   - images point at the files in the main repository, served raw.
#
# GitHub only creates a wiki's git repository after its first page is saved, so the very first
# time: open the repository's Wiki tab, click "Create the first page", and save it. This script
# then replaces that page.
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
SRC="$ROOT/docs/guide"
BRANCH="${WIKI_IMAGE_BRANCH:-master}"

remote="$(git -C "$ROOT" remote get-url origin)"
slug="$(printf '%s' "$remote" | sed -E 's#^(https://github\.com/|git@github\.com:)##; s#\.git$##')"
wiki_remote="https://github.com/${slug}.wiki.git"
raw="https://raw.githubusercontent.com/${slug}/${BRANCH}/docs/guide/images"

build="$ROOT/.wiki-build"
rm -rf "$build"
if [[ "${1:-}" == "--dry-run" ]]; then
	mkdir -p "$build"
else
	git clone --depth 1 "$wiki_remote" "$build"
	# Remove old pages so renamed or deleted pages don't linger.
	find "$build" -maxdepth 1 -name '*.md' -delete
fi

for f in "$SRC"/*.md; do
	name="$(basename "$f")"
	[[ "$name" == "README.md" ]] && continue
	sed -E \
		-e 's#\]\(([A-Za-z0-9_-]+)\.md(\#[^)]*)?\)#](\1\2)#g' \
		-e "s#\]\(images/#](${raw}/#g" \
		"$f" >"$build/$name"
done

if [[ "${1:-}" == "--dry-run" ]]; then
	echo "Wiki pages written to $build"
	exit 0
fi

cd "$build"
git add -A
if git diff --cached --quiet; then
	echo "The wiki is already up to date."
	exit 0
fi
git commit -m "Update the guide from docs/guide ($(git -C "$ROOT" rev-parse --short HEAD))"
git push origin HEAD
echo "Published: https://github.com/${slug}/wiki"
