# Expo Express Signup Kit (Shopify POS)

**Goal:** Let customers in a queue preload their details (name, email, phone, shipping address) so staff can attach them by email in Shopify POS, cutting checkout time.

---

## What’s inside

- `api/expo-signup.js` — Secure endpoint (Node) for Shopify Admin GraphQL. Deploy via **Vercel**, **Cloudflare Workers (Node compat)**, **Render**, or your own Node host.
- `public/expo-signup.html` — Hosted form page (works anywhere). Recommended path on your storefront: `/pages/expo-signup` (paste HTML into a Page) **or** host externally and set the QR to that URL.
- `public/success.html` — Optional standalone success page template.
- `shopify/snippets/expo-signup-form.liquid` — Theme snippet for Online Store 2.0.
- `shopify/sections/expo-signup-section.liquid` — Drag-and-drop section for a Page template.
- `README.md` — This file, with setup steps and ops notes.

---

## Quick start (most common)

### 1) Create a **Custom App** in Shopify Admin
- Admin → Apps → Develop apps → **Create an app**.
- In **Configuration → Admin API access**, grant:
  - Customers: `read_customers`, `write_customers`
- Install the app, copy the **Admin API access token**.

### 2) Deploy the endpoint (Vercel example)
- Make a new Vercel project, import this folder.
- Set **Environment Variables**:
  - `SHOP` → yourshop.myshopify.com
  - `ADMIN_TOKEN` → Admin API access token from step 1
  - `ADMIN_API_VERSION` → `2024-07` (or current stable; keep code & token in sync)
- Ensure Vercel creates a serverless function at `/api/expo-signup`.

> Alternative: Use Shopify **App Proxy** instead of a public API. If using App Proxy, set the proxy subpath (e.g. `/apps/expo-signup`) and point the QR/form to that. The code here still works; you’ll read HMAC headers to verify requests if needed.

### 3) Publish the form page
**Option A — quickest:** In Shopify Admin → Online Store → Pages → **Add page** → Title: *Expo Signup* → Switch to **HTML** mode and paste the contents of `public/expo-signup.html`.  
Find/replace the `fetch("/api/expo-signup")` URL with your deployed endpoint (or `/apps/expo-signup` for App Proxy).

**Option B — snippet/section:** Upload `shopify/snippets/expo-signup-form.liquid` or `shopify/sections/expo-signup-section.liquid`, then include in a Page template.

### 4) Test end-to-end
1. Submit the form with your own details.
2. In **Shopify Admin → Customers**, confirm:
   - Customer exists or was updated
   - **Default address** set
   - Tags include `expo`
   - Marketing consents set as ticked
3. In **Shopify POS**, search by email and attach to a dummy cart.
4. Clear PII test data after you’re done.

### 5) Print QR signage
- QR target: the page URL from step 3 (e.g. `https://yourstore.com/pages/expo-signup`).
- Sign copy suggestion: “**Skip the faff. Preload your details here**”. Subcopy: “Takes ~60 seconds; speeds up checkout.”
- Place QR at entry, demo areas, queue rails, and near POS.  

---

## Operational controls & tips

- **Duplicate handling:** This script updates by email if the customer exists, and sets the submitted address as **default**.
- **Tags:** Adjust event tags (e.g. `expo`, `PBC-2025-08`) in code for segmentation.
- **Consent:** Separate checkboxes for email/SMS; timestamps stored server-side.
- **Validation:** Minimal client checks; do strong validation serverside.
- **Rate-limit/reCAPTCHA:** For big shows, consider reCAPTCHA v3 and simple rate limiting on IP+email.
- **Latency:** Host in AU (e.g. Vercel SYD) for snappy form submits on show day.
- **Accessibility:** Big fields, numeric keypad for phone/postcode, prevent double submits.
- **Privacy:** TLS only, keep tokens in server env, never expose in client.

---

## Troubleshooting

- **Customer not found in POS search:** Confirm you’re searching by the exact email; allow a few seconds for replication; verify the customer exists in Admin.
- **Address not default:** The endpoint explicitly sets default to the newly submitted address.
- **SMS consent error:** Some stores require SMS app installed/compatible. Remove `smsMarketingConsent` if not used.
- **429 / throttling:** Reduce rapid test submissions; add small server delay/retry on 429.

---

## Security note

Do **not** put any Admin API tokens in the browser. All writes go through the secure endpoint. If using App Proxy, verify HMAC headers and restrict origin to your domain.

---

© 2025-08-22 — Babybee Expo Express Signup starter.
