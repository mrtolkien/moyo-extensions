# Moyo's checked extensions

This repository is the catalog of extensions that Moyo checks: every device of Moyo finds them under "Checked
extensions", adds them, and gets their new versions by itself. An author adds an extension, or a new version of one,
with a pull request that names a commit of the extension's repository. Machines build that commit twice and check
it, the maintainer reads the change and merges it, and only then is the version signed and published to every device.
A version that turns out to be bad is turned off everywhere through a signed list.
