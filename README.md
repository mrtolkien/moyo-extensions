# Moyo's extension library

This repository is Moyo's extension library. Every device of Moyo finds its extensions under "Extension library", adds
them, and gets their new versions by itself. An author adds an extension, or a new version of one, with a pull request
that names a commit of the extension's repository. Machines build that commit twice and check it, then the maintainer
reviews the change and merges it. Only then is the version signed and published to every device, where its page says
"Reviewed by Moyo". A version that turns out to be bad is turned off everywhere through a signed list.

## How a version gets in

1. An author opens a pull request that adds or changes `extensions/<id>.json`: the extension's `id`, `author` (40
   letters at most), `about` (one sentence, 160 letters at most), its `repository` on GitHub, the `folder` inside it
   (`.` by default), `listed` (`false` for one that only its link finds), and its `versions`, each a `name`, the full
   `commit` it is built from, and its `changes`.
2. The check builds each new version twice and reports the built file's hash, what the version may do, and the machine's
   checks in the run's summary. A version that reads chats and reaches a host is flagged first.
3. The maintainer reviews the change, may add notes in `reviews/<id>/<version>.md`, which the page shows as Moyo's
   review, and merges.
4. The publish job waits for the maintainer's approval, then signs the index with the library's key. moyo.tolki.dev mirrors
   it within 10 minutes, and devices update within 6 hours.

A version is never changed once published: a fix is a new version. To turn a version off on every device, add it to
`off.json` (`extension`, `version` or `*`, `why`, and the `back` version) and merge.

## Tests of the extensions in `sources/`

Each extension has a `live.test.tsx`, which opens real links on the real sites and draws the cards that they give: it fails
when a site changes. `live.fixture.ts` is the same file in each one, and every new extension needs both. The other tests run
on saved answers, for what a site cannot be asked to do, such as being out of reach. `nsh test live.test.tsx` runs the live
ones in an extension's folder.
