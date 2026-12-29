#!/bin/sh
# Copies a FolderFrame install on Unraid to the folder-to-display name.
# The old files are not changed, and existing new files are never overwritten.
set -eu
appdata=${1:-/mnt/user/appdata}
templates=${2:-/boot/config/plugins/dockerMan/templates-user}
old_data=$appdata/folderframe
new_data=$appdata/folder-to-display
old_template=$templates/my-FolderFrame.xml
new_template=$templates/my-folder-to-display.xml

[ -d "$old_data" ] || { echo "Not found: $old_data"; exit 1; }
[ -f "$old_template" ] || { echo "Not found: $old_template"; exit 1; }
for target in "$new_data" "$new_template"; do
  [ ! -e "$target" ] || { echo "Already exists, so nothing was copied: $target"; exit 1; }
done

cp -a "$old_data" "$new_data"
sed -e 's|<Name>FolderFrame</Name>|<Name>folder-to-display</Name>|' \
    -e 's|<Repository>folderframe\(:[^<]*\)\{0,1\}</Repository>|<Repository>ghcr.io/alps2rockies/folder-to-display:latest</Repository>|' \
    -e 's|Target="/photos"|Target="/sources/Photos"|' \
    -e 's|appdata/folderframe\([/"<]\)|appdata/folder-to-display\1|g' \
    "$old_template" > "$new_template"
echo "Copied settings to $new_data"
echo "Copied template to $new_template"
