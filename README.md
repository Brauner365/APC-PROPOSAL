# Syntech Trades Supply Proposal: sign online (Vercel)

APC opens one private link, enters their work email and the access code you give them, reads the 7-page proposal and signs it online. They can type or draw their signature. The signing flow follows the Syntech Contracts Portal:

1. **Verify:** work email plus the access code. Wrong codes are logged.
2. **Consent:** agree to electronic records and signatures.
3. **Sign:** adopt a typed or drawn signature, scroll to the end, tick the authority and consent box, then press **Finish and sign**. They can decline with a reason instead.
4. **Seal:** the server stamps the signature, name, position and date on page 7 and initials on pages 2–7. It adds an audit certificate page (IP address, device, time zone, consent, every event, and the SHA-256 fingerprint of the proposal as issued), fingerprints the sealed PDF and stores it in Supabase.

The proposal can only be signed once. Afterwards the link shows "Signed" with a download of the sealed copy. **Verify a document** checks any PDF against the issued and signed copies.

If a Resend key is set, you get an email with the signed PDF attached, and the signer gets their own copy.

## Deploy

1. Upload this folder to a new GitHub repo and import it into Vercel. Keep the framework preset as "Other"; no build step is needed.
2. Add these environment variables in Vercel:

| Variable | Value |
|---|---|
| `SUPABASE_URL` | `https://kdorepgtvgwumdggjzqm.supabase.co` |
| `SUPABASE_SERVICE_ROLE_KEY` | Supabase → Project Settings → API → service_role key (server only) |
| `ACCESS_CODE` | the code you'll give APC, e.g. a random 8 characters |
| `SESSION_SECRET` | any long random string |
| `NOTIFY_EMAIL` | where signing and decline alerts go (comma-separated) |
| `RESEND_API_KEY` | optional: turns on the emails |
| `MAIL_FROM` | optional: e.g. `Syntech Recruitment <proposals@syntechrecruitment.co.uk>` (domain verified in Resend) |
| `SIGNOFF` | optional: sign-off line for the signer's email |

3. Deploy, open the link yourself with the access code, and check that it works. Then send APC the link and give them the code separately, by phone or text.

The Supabase tables (`apc_signatures`, `apc_events`) and the private bucket (`apc-proposal`) already exist.

## Changing the proposal

Replace `assets/proposal.pdf` and the page images in `assets/pages/` (p-1.png to p-7.png). The signature box positions are in `api/_seal.js` (`BOX`, `PAGE_INI`). They match the current page 7 layout, so re-measure them if the layout changes. To reset a test signing, delete the row in `apc_signatures` (and the test rows in `apc_events`).
