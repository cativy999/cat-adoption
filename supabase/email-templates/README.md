# Login email templates

Branded versions of the Supabase auth emails, in the site's black-and-white style with the pixel-heart logo.
The logo is served from `public/email/logo.png` (PNG, because most email apps block SVG), so it shows once this branch is deployed.

| Supabase template | File | Subject |
|---|---|---|
| Magic link or OTP | `magic-link.html` | Your Foster to Forever login link |
| Confirm sign up | `confirm-signup.html` | Welcome to Foster to Forever 🐾 Confirm your email |

## Turn them on

Supabase only lets you edit templates after you add your own email sender (custom SMTP).

1. **Get an SMTP sender.** With no custom domain, the easiest is Gmail:
   turn on 2-Step Verification on the Google account, then create an app password at https://myaccount.google.com/apppasswords.
   (If you later buy a domain, Resend is nicer: https://resend.com/docs/send-with-supabase-smtp.)
2. **Supabase → Authentication → Emails → SMTP Settings**, turn on custom SMTP:
   - Sender email: your Gmail address · Sender name: `Foster to Forever`
   - Host `smtp.gmail.com` · Port `465` · Username: your Gmail address · Password: the app password
3. **Authentication → Rate Limits**: raise "emails sent per hour" (custom SMTP starts at 30).
4. **Authentication → Emails → Templates**: open each template above, paste the subject and the whole HTML file, save.
5. Send yourself a login link from the site to check it.
