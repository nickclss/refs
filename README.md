# refs.

Personal library of design references — icons, mockups, sites, UI galleries, code & motion.

Live: https://nickclss.github.io/refs/

- Data lives in `refs.json`, cover images in `thumbs/`.
- Previews and titles come from Microlink; images are resized through images.weserv.nl and committed here.
- Owner signs in on the site with a fine-grained GitHub token (Contents: read & write on this repo only).
- Guests see about 30 cards, then the sign-up gate (`gate.js`); a free account sees about 60, then a link to the plans (`#pricing`, `pricing.js`). Payments are not connected: the plan buttons collect emails into the `waitlist` table.
- Order: newly added first, then hand-picked niche finds (`rank` in `refs.json`, 1 = top), then the rest by date; household names (`KNOWN` in `app.js`) go last.
- Personal accounts (Google sign-in, favorites, private refs) run on Supabase: run `supabase/schema.sql` there, turn on the Google provider (and Apple, if used), add `{{ .Token }}` to the "Magic Link" and "Confirm signup" email templates, then fill in `config.js`. Until then sign-in is off.
- Site icons are stored in `icons/` (192px). The "Site icons" workflow collects them from each site whenever `refs.json` changes.
