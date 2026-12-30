#!/bin/sh
# Copies a folder-to-display or FolderFrame install on Unraid to the alpvio name.
# The old files are not changed, and existing new files are never overwritten.
set -eu
appdata=${1:-/mnt/user/appdata}
templates=${2:-/boot/config/plugins/dockerMan/templates-user}
new_data=$appdata/alpvio
new_template=$templates/my-alpvio.xml

if [ -f "$templates/my-folder-to-display.xml" ]; then
  old_name=folder-to-display old_folder=folder-to-display
else
  old_name=FolderFrame old_folder=folderframe
fi
old_data=$appdata/$old_folder
old_template=$templates/my-$old_name.xml

[ -f "$old_template" ] || { echo "Not found: $old_template"; exit 1; }
[ -d "$old_data" ] || { echo "Not found: $old_data"; exit 1; }
for target in "$new_data" "$new_template"; do
  [ ! -e "$target" ] || { echo "Already exists, so nothing was copied: $target"; exit 1; }
done

# Always :latest, because the new address has no :beta until the next beta is published.
image=ghcr.io/alps2rockies/alpvio
cp -a "$old_data" "$new_data"
sed -e "s|<Name>$old_name</Name>|<Name>alpvio</Name>|" \
    -e "s|<Repository>ghcr.io/alps2rockies/folder-to-display\(:[^<]*\)\{0,1\}</Repository>|<Repository>$image:latest</Repository>|" \
    -e "s|<Repository>folderframe\(:[^<]*\)\{0,1\}</Repository>|<Repository>$image:latest</Repository>|" \
    -e "s|github.com/alps2rockies/folder-to-display/pkgs/container/folder-to-display|github.com/alps2rockies/alpvio/pkgs/container/alpvio|" \
    -e 's|Target="/photos"|Target="/sources/Photos"|' \
    -e "s|appdata/$old_folder\([/\"<]\)|appdata/alpvio\1|g" \
    "$old_template" > "$new_template"
echo "Copied settings to $new_data"
echo "Copied template to $new_template"
