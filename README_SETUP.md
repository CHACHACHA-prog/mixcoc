# MixLab + Supabase deployment

This build connects the static MixLab site to the Supabase project `mixlab`.

## Included
- Email/password registration, sign-in, sign-out and password-reset email.
- Per-account home bar, shopping list (including checked state), and favorites.
- Catalog loading from the Supabase `recipes`, `ingredients`, and `recipe_ingredients` tables.
- One-time catalog bootstrap function. On first site load, it imports the 62 local recipes from the currently deployed MixLab site into Supabase. It stops seeding after at least 60 recipes exist.
- Existing static catalog remains as a fallback if the database/API is temporarily unavailable.

## Publish to Vercel
1. Copy `index.html` and the `assets/` folder to the root of the GitHub repository connected to Vercel (replace the previous site files).
2. Commit and push. Vercel should deploy automatically.
3. In Supabase Dashboard → Authentication → URL Configuration:
   - Site URL: `https://mixlab-vercel-deploy.vercel.app`
   - Add Redirect URL: `https://mixlab-vercel-deploy.vercel.app/**`
4. In Supabase Dashboard → Authentication → Providers → Email, leave email/password enabled. Email confirmation is enabled by default on hosted projects; users must confirm their email before signing in.

## Security
- The browser uses only the Supabase publishable key. Never put a `service_role` or secret key in `index.html` or Vercel client-side variables.
- Row Level Security is enabled on all public tables. User-owned rows are restricted by `auth.uid()`.
- The catalog bootstrap Edge Function is public only with a fixed token and only upserts the public recipe catalog. It does not expose account data or accept arbitrary user-provided SQL.

## Important current limitation
The catalog bootstrap function reads the 62-recipe local catalog from the existing deployed MixLab URL. Keep that original deployment available until the first load of this updated site completes. After the database reports a catalog count, the site reads recipes from Supabase.
