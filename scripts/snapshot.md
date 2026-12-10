# Projects snapshot

The public work section on https://mohamed-salih-dev.github.io/ reads the
`projects` table from Supabase in the browser. When that database cannot be
reached (network, outage, or the free Supabase project paused after a week of
inactivity), a visitor who has never loaded the site before would see the
"coming soon" placeholder instead of the work.

To prevent that, the repo carries a static copy of the published projects:

- `assets/projects-snapshot.json` - the published rows, same field shape as the API
- `assets/projects/<id>.<ext>` - a local copy of each thumbnail

`assets/projects.js` load order is: live Supabase rows, then the browser's last
localStorage copy, then this snapshot, then the placeholder. Live data always
wins when it loads, so the snapshot only appears when the database is down.

## Refresh it

```
node scripts/snapshot.mjs
git add assets/projects-snapshot.json assets/projects
git commit -m "Refresh projects snapshot"
git push
```

That is the whole job. The script is non-interactive, takes no arguments, and
reads the Supabase URL and anon key from `assets/supabase-config.js` (override
with `SUPABASE_URL` / `SUPABASE_ANON_KEY` if needed). It needs Node 18 or newer
for the global `fetch`.

Behaviour worth knowing:

- Only rows with `published = true` are copied, in the same order the site uses
  (`sort_order` ascending, then `created_at` descending).
- Each thumbnail is downloaded into `assets/projects/` and the snapshot's
  `thumb_url` is rewritten to `/assets/projects/<id>.<ext>`, so the fallback does
  not depend on Supabase storage either.
- Thumbnails no longer referenced by a published project are deleted.
- If the projects table cannot be read, the script exits 1 and writes nothing, so
  a failed run never wipes a good snapshot. An empty but successful response
  (zero published projects) does write an empty snapshot - that is the truth.
- `video_type = "file"` videos stay as their absolute Supabase URL, because
  copying video files into the repo is not worth the size. A YouTube or Vimeo
  link is just a link and works normally.

## Running it on a schedule

Any job that can run `node` and push to this repo can run the four commands
above. For a GitHub Actions job, give it `contents: write` and a token, and it
will produce one commit per run - the script is idempotent, and
`git commit` fails harmlessly ("nothing to commit") when nothing changed. A
scheduled runner should treat exit code 1 from the script as a failed run and
leave the previous snapshot in place.
