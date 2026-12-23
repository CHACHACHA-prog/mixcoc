# MixLab — patched static build

A bilingual cocktail discovery prototype with a built-in starter catalogue and an optional live expanded catalogue from TheCocktailDB.

## Expanded catalogue
- On page load the app requests cocktail records by first letter (`search.php?f=`) from TheCocktailDB using its documented development/test key `1`.
- It keeps only entries with at least two ingredients, a non-empty measure for every listed ingredient, and preparation instructions.
- Duplicate names already present in the built-in catalogue are skipped.
- Results are cached in the browser for up to seven days (`localStorage`).
- API requests are processed in batches with a 12-second timeout per request. A failed letter request no longer cancels all successful requests.
- The page reports partial failures and provides a manual retry button. The built-in catalogue remains visible when the API is unavailable.
- Recipe images use TheCocktailDB image URL and fall back to a local SVG if an image fails to load.
- The interface reports the actual number of imported records after loading. If the API is unavailable, the built-in catalogue remains usable.

## Important production note
TheCocktailDB documentation says test key `1` is for development/educational use and recommends a Premium API key for production releases. Before making this a public production site, obtain a production key and review TheCocktailDB attribution and usage terms. This prototype loads the external database at runtime; it does not bundle or claim to own the full third-party dataset.

## Run
Open `index.html` through a local static web server or deploy the `mixlab` folder to a static host. API requests require an internet connection. Some browser privacy settings or `file://` restrictions may block cross-origin requests; use a local server if the catalogue does not load.


## Authentication status
Authentication is not implemented in this static build. The sign-in button clearly reports that Supabase configuration is required; it does not create accounts or persist user favourites. To enable real sign-in, connect a Supabase project, configure its public URL and anon/publishable key, add the required tables and row-level security policies, and then wire the client to Supabase Auth. Never place a Supabase service-role key in browser code.

## Validation
The inline JavaScript was checked with Node.js syntax validation. This does not replace testing on the deployed Vercel domain. The expanded catalogue still depends on TheCocktailDB availability and its development/test key; a production deployment should use a permitted production API plan or bundle a properly licensed, attributed recipe dataset.
