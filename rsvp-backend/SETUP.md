# Zero-Supabase Live RSVP Setup (2 Minutes · €0/month Forever)

Your invitation (`index.html`) and private password-protected RSVP Salon (`replies.html`) connect directly to your own private Google Sheet via Google Apps Script — **zero Supabase, zero database fees, and your password is verified strictly on Google's server** (never visible in your public site code).

## Step-by-Step

1. Create a new blank **Google Sheet** (name it e.g. `Bogdan & Catalina — RSVPs`).
2. In the top menu, click **Extensions → Apps Script**.
3. Delete the placeholder code and paste the entire contents of `rsvp-backend/Code.gs`.
4. Click the **Project Settings** (gear icon) → **Script Properties → Add script property**:
   - Property: `SALON_PASSWORD` · Value: *(your chosen private password for `replies.html`)*
   - *(Optional)* Property: `NOTIFY_EMAIL` · Value: *(your email address for instant RSVP alerts)*
5. Click **Deploy → New deployment**:
   - Type: **Web app**
   - Execute as: **Me**
   - Who has access: **Anyone** *(required so guests can submit RSVPs without signing into Google; reading replies still requires your `SALON_PASSWORD`!)*
6. Click **Deploy**, authorize once, and copy the **Web app URL** (`https://script.google.com/macros/s/.../exec`).
7. Paste that URL into `const RSVP_API_URL = "YOUR_URL_HERE";` at the top of both:
   - `main.js`
   - `replies.js`

Done! Every guest RSVP saves permanently to your Google Sheet and appears instantaneously inside your password-protected `replies.html` Palazzo Veneto Salon.
