# Syntech: Trades Supply Proposal for Atlantic Projects Company

Live at https://brauner365.github.io/APC-PROPOSAL/

APC reads the 7-page proposal and signs it online by typing or drawing a signature. There's no login. The browser seals the PDF: it stamps the signature on page 7 and initials on every page, and adds an audit certificate. The sealed copy is saved to Supabase (project kdorepgtvgwumdggjzqm). The signer's IP address is recorded there by the database.

- Signature record: table `apc_signatures` (one row = signed or declined; delete the row to reset a test)
- Every step: table `apc_events`
- Sealed PDF: storage bucket `apc-proposal`, folder `signed/`

The key in `sign.js` is Supabase's public anon key. The tables stay locked, and the page can only call the `apc_*` functions.
