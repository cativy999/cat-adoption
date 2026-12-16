# Waiting list setup (one time)

The weekly "new pets" emails are sent from the site's Gmail through Vercel. Four steps:

1. **Supabase → SQL Editor**: paste and run `supabase/migrations/2026-12-16-waitlist.sql`.
2. **Gmail app password**: sign in to the site's Gmail, turn on 2-Step Verification
   (https://myaccount.google.com/security), then create an app password at
   https://myaccount.google.com/apppasswords (name it "Foster to Forever"). Copy the 16 letters.
3. **Supabase secret key**: Supabase → Project Settings → API Keys → copy the **secret** key
   (`sb_secret_…`, or the older `service_role` key). Never put this one in the code.
4. **Vercel → cat-adoption-petsmart → Settings → Environment Variables**, add for Production and Preview:
   | Name | Value |
   |---|---|
   | `SUPABASE_SERVICE_ROLE_KEY` | the secret key from step 3 |
   | `GMAIL_USER` | the site's Gmail address |
   | `GMAIL_APP_PASSWORD` | the app password from step 2 (spaces are fine) |
   | `CRON_SECRET` | any long random text (Vercel sends it with the weekly job) |

   Then **Deployments → ⋯ → Redeploy** so the new values are picked up.

## How it works
- Listing pages with pets show a small "Get new … by email" bar after a few seconds. Closing it hides it for a week.
- Empty listing pages show the sign-up under the pixel pet.
- Each new email gets a confirm link. Only confirmed emails get the weekly email.
- Every Saturday morning (17:00 UTC, `vercel.json`), each confirmed person gets one email with the pets posted that week
  on their lists (kittens, cats, puppies, dogs). Nobody gets an email in a week with nothing new.
- Every email has an Unsubscribe link (and Gmail's built-in unsubscribe button).

## Test it with your own email
1. Join from any listing page, confirm from the email.
2. Post a test pet (or have one posted in the last 7 days).
3. Open `https://cat-adoption-petsmart.vercel.app/api/waitlist/weekly?dry=1` with the header
   `Authorization: Bearer <CRON_SECRET>` to see who would get what, or `?to=you@example.com` to send only to yourself.
   Easiest: Vercel → Settings → Cron Jobs → **Run** sends the real weekly email to everyone.
