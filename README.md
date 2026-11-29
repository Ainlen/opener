# Overlevel

A mobile-friendly workout and meal tracker that runs entirely in the browser.

- **Personal plan** – answer a few questions and get a weekly workout split matched to your goal, experience, schedule and equipment. Edit, swap or add exercises.
- **Workout logging** – log sets, reps and weight with a rest timer, "last time" numbers and suggestions for when to add weight.
- **Meals** – calorie and macro targets, daily recommended meals scaled to your target (any / pescatarian / vegetarian / vegan), a food log and a water tracker. Search built-in staples and the [Open Food Facts](https://world.openfoodfacts.org) product database, or type a barcode number.
- **Game layer** – earn XP for workouts, sets, weigh-ins and daily quests; fight a weekly boss whose health drops with every set; get a grade for each workout; level up through ranks E to S, grow five ability stats and unlock achievements. All of it is calculated from your logs.
- **Sound and music** – sound effects and a background music loop, both synthesised in the browser (no audio files); switch either off under Profile.
- **Progress** – body-weight trend, workouts per week, personal bests and full history.

Data is stored in the browser (`localStorage`) on the device. Optional accounts (below) back it up and sync it across devices.

## Turn on accounts (optional, about 5 minutes)

Accounts use [Supabase](https://supabase.com) (free tier) for email sign-in and storage.

1. Create a Supabase project.
2. In the project's SQL editor, run `supabase/schema.sql`.
3. Copy the project URL and the **anon public** key from Project Settings → API into `js/config.js`.
4. In Authentication → URL Configuration, set the Site URL to where the site is hosted (needed for confirmation and password-reset emails).

Until `js/config.js` is filled in, the app runs device-only and the Account card says so.

## Run it

Open `index.html`, or serve the folder: `python3 -m http.server` and visit http://localhost:8000.

To put it online with GitHub Pages: repository Settings → Pages → deploy from a branch, root folder.
