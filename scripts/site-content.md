# Editable page content

The admin page (`/admin/`) edits everything on the page, not only the projects.
The content lives in Supabase next to the `projects` table:

| table | what it holds |
| --- | --- |
| `site_content` | one row per piece of text: `key`, `value_ar`, `value_en` |
| `skills` | one row per skill: `name`, `desc_ar`, `desc_en`, `cert_no`, `sort_order` |
| `certificates` | one row per certificate: `title`, `meta_ar`, `meta_en`, `number`, `pdf_url`, `thumb_url`, `verify_url`, `sort_order` |

Security is the same as `projects`: anyone may read (it is a public page), only
the signed-in owner account may write, enforced by row level security with
`public.is_admin()`.

## How the page uses it

`index.html` carries the text inline and marks each editable element with
`data-c="<key>"`. `assets/site-content.js` reads the three tables and replaces
that text. If the database cannot be reached the script does nothing, so the
page keeps its built-in text. Order of preference:

1. live rows from Supabase
2. this browser's last copy (localStorage)
3. the text written in `index.html`

Skills and certificates are replaced wholesale: `[data-region="skills"]` and
`[data-region="certs"]` are filled from the tables, and the static cards stay
only as the fallback when the tables are empty or unreachable.

An empty `value_ar` / `value_en` in `site_content` means "use the built-in
text", so clearing a field in the admin restores the original wording.

## Schema and seed

- `scripts/site-content-tables.sql` - tables, grants and policies.
- `scripts/site-content-seed.sql` - the current page text as rows. Generated
  from `index.html`, so the database and the fallback start out identical.

Both are meant to be pasted into the Supabase SQL editor. The seed starts with
`truncate`, so re-running it resets the content to the text in the repo.
