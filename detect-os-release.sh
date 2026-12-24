#!/bin/sh
# Print the operating system name from an os-release file.
# Usage: detect-os-release.sh [os-release-path]

os_release=${1:-/etc/os-release}

[ -r "$os_release" ] || exit 1
. "$os_release"

if [ -n "$PRETTY_NAME" ]; then
	printf '%s\n' "$PRETTY_NAME"
elif [ -n "$NAME" ]; then
	if [ -n "$VERSION_ID" ]; then
		printf '%s %s\n' "$NAME" "$VERSION_ID"
	else
		printf '%s\n' "$NAME"
	fi
else
	exit 2
fi
