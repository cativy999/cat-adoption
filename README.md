# Foster to Forever

Live site: https://cat-adoption-petsmart.vercel.app

Adoptable kittens and puppies from our volunteer foster homes. Mobile-first website built with Next.js and Supabase, hosted on Vercel.

- **Anyone** can browse animals and look one up by pet ID (like `K7Q2`).
- **Logged-in people** can comment and message a foster. The foster gets an email about each comment, and people in a conversation get one about each reply (uses the same Vercel settings as the [waiting list](supabase/WAITLIST-SETUP.md)).
- **Fosters** (anyone who has posted a pet; the first one makes them a foster) can add, edit and delete their own animals and upload photos.
- **Admins** can remove a foster from their profile page, see who applied to foster, and share a private list with the coordinator (needs `SUPABASE_SERVICE_ROLE_KEY` in Vercel).

## One-time setup

### 1. Supabase database
1. Open your Supabase project → **SQL Editor** → **New query**.
2. Paste everything from [`supabase/schema.sql`](supabase/schema.sql) and press **Run**.
3. **Authentication → URL Configuration**: set **Site URL** to your Vercel address (for example `https://cat-adoption.vercel.app`) and add the same address under **Redirect URLs**.

### Google login
1. Google Cloud Console → APIs & Services → Credentials → Create OAuth client ID (Web application).
2. Authorized redirect URI: `https://hrovdsymdsymhjqjwqzg.supabase.co/auth/v1/callback`
3. Supabase → Authentication → Sign In / Providers → Google: turn on, paste the Client ID and Client Secret, Save.

### 2. Make yourself the admin
Log in on the website first (Google or email link), then run this in the SQL Editor (use your own email):

```sql
update public.profiles set is_admin = true, is_foster = true
where id = (select id from auth.users where email = 'you@example.com');
```

### 3. Vercel
1. On vercel.com → **Add New → Project** → import `cat-adoption` from GitHub → **Deploy**.
2. Optional: under **Settings → Environment Variables** add `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` to point at a different Supabase project. Without them the site uses the project's built-in defaults.

## Run on your computer
```bash
npm install
npm run dev
```
Then open http://localhost:3000.

## Pages
| Path | What it is |
| --- | --- |
| `/` | Home: two photo cards (Kittens, Puppies) and pet ID search |
| `/list/kittens` · `/list/puppies` | List with quick chips and filters |
| `/animal/K7Q2` | Animal page: photos, facts, foster, comments, message |
| `/login` | Continue with Google, or get an email login link (no password) |
| `/profile` | Profile, my animals, foster request, admin approvals |
| `/apply` | Apply to foster (after logging in) |
| `/foster-list/…` | Private link for the coordinator: the applicants an admin picked on `/admin` |
| `/kitten-kit` | Kitten starter kit, linked from kitten profiles. The items and links are in `lib/kits.js` |
| `/add` · `/add?edit=K7Q2` | Add or edit an animal (fosters only) |

Every cat is listed under Kittens and every dog under Puppies, with their age on the card. Old links (`/list/cats`, `/list/adult-cats`, `/list/dogs`) open the matching list.
