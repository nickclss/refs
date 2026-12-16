# refs.

Personal library of design references — icons, mockups, sites, UI galleries, code & motion.

Live: https://nickclss.github.io/refs/

- Data lives in `refs.json`, cover images in `thumbs/`.
- Previews and titles come from Microlink; images are resized through images.weserv.nl and committed here.
- Owner signs in on the site with a fine-grained GitHub token (Contents: read & write on this repo only).
- Guests see the first 12 cards, then the sign-up gate (`gate.js`).
- Personal accounts (Google sign-in, favorites, private refs) run on Supabase: run `supabase/schema.sql` there, turn on the Google provider, then fill in `config.js`. Until then sign-in is off.
