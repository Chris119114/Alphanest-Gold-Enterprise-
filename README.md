# Alpha Nest Gold Enterprise

React + Vite + Supabase starter app. Includes login, branch registration, purchase entry with separate purchase and submission dates, and basic sales ranking.

## Upload
Upload the contents of this folder to the root of your GitHub repository (not the enclosing folder).

## Deploy
Import the repository into Vercel. Framework: Vite. Build command: `npm run build`. Output directory: `dist`.

Add these Vercel environment variables:
- `VITE_SUPABASE_URL` = Supabase Project URL
- `VITE_SUPABASE_ANON_KEY` = Supabase publishable key (or legacy anon key)

Never expose the Supabase service_role/secret key in frontend code.

## Local run
`npm install` then `npm run dev`.

The Supabase schema and RLS policies must already be installed. This is a first working starter, not a fully audited production system; test permissions with sample data before entering live company records. Advanced approval, audit trail, exports, and separate supervisor invitations are not included yet.
