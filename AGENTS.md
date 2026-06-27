# AGENTS.md

This project is intended to be installed for non-programmer teachers. When assisting installation, prioritize CLI automation and keep the teacher-facing workflow simple.

## Primary Goal

Install and deploy the iPad ESP32 BLE Inventory system with:

- Vercel for the Next.js app.
- Supabase for the database.
- Jamf Pro inventory CSV import.
- ESP32 web-based Wi-Fi/scanner setup.

The teacher should not manually create environment variables, search for Supabase Project URL, paste SQL by hand, or run npm/Vercel/Supabase commands themselves.

## Preferred Install Flow

1. Confirm the teacher has GitHub, Vercel, Supabase, and Jamf Pro inventory CSV access.
2. Run `npm install`.
3. Run `npm run setup:teacher`.
4. Guide the teacher through official login/authorization pages only.
5. Use Vercel CLI for project linking, production secret setup, and deployment.
6. Use Supabase CLI for project linking and `supabase db push`.
7. Run `npm run verify`.
8. Ask the teacher to upload the Jamf Pro inventory CSV in the deployed admin page.
9. Register the first scanner and guide ESP32 web setup.

## Teacher Interaction Rules

- Use Traditional Chinese for teacher-facing instructions.
- Give one action at a time.
- Do not ask the teacher to understand or type environment variable names.
- Do not ask the teacher to search for Supabase Project URL manually; use CLI or browser assistance when available.
- Passwords must only be entered by the teacher on official GitHub, Vercel, Supabase, or Jamf pages.
- If a payment, organization, or authorization screen appears, stop and ask the teacher to confirm it directly.

## Secret Handling

Never commit or print full secrets. Do not stage:

- `.env.local`
- `.env*`
- `firmware/esp32-c3-scanner/config.h`
- Vercel/Supabase keys
- Wi-Fi passwords
- scanner tokens

Before any commit or push, run:

```bash
git status --short
git diff --cached --name-only
```

## Verification

Use:

```bash
npm run verify
```

For setup diagnosis:

```bash
npm run doctor
npm run jamf:sample
```

## Product Constraints

- Jamf support means Jamf Pro inventory CSV import, not `.mobileconfig` import.
- BLE-only observations are suspected evidence, not confirmed inventory state.
- Username remains the cart source: `01_學生01` and `教師_01` style values define cart membership.
