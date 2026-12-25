# Reply to the website AI: clinic locator

Thanks, the plan for the public pages is right: server-rendered list, detail and city pages, map as an enhancement, geolocation only on click, distances computed server-side, no visitor coordinates kept. Please go ahead on that basis with one change in where the data lives.

## Decision: the clinic data comes from the BrightArk Order Portal

Our partner doctors and their clinics already live in the BrightArk Order Portal (order.thebrightark.com), our own Next.js app. It is also where our sales team, their doctor assignments and our sales CRM are. So:

- **The Order Portal is the system of record** for clinics, their public listing details, consent to be listed, partner level, sales assignment, and locator enquiries. Staff tooling (publish/hide, pin correction, CSV import, assignment, enquiry follow-up and reminders) is built there, by us.
- **The website only displays and collects.** Do not create a Clinic Locator collection in EmDash and do not make Dashboard Forms the record for enquiries. This also removes the open questions about Dashboard support for assignment editing, pin editing, CSV import, reminders and per-clinic analytics.

## Data contract (being built in the Order Portal; build against it)

Base URL `https://order.thebrightark.com`. Every request sends header `X-Locator-Key: <key>`, server-side only; the key will be put in your secure project settings, never in chat or in the browser.

### `GET /api/public/clinics`
Optional query: `country` (ISO 3166-1 alpha-2), `updatedSince` (ISO 8601). Returns only published clinics, and only public fields:

```json
{
  "clinics": [
    {
      "id": "clc_123",
      "slug": "smile-dental-orchard",
      "name": "Smile Dental (Orchard)",
      "address": { "line1": "...", "line2": "...", "city": "Singapore", "state": null, "postcode": "238859", "country": "Singapore", "countryCode": "SG" },
      "lat": 1.3048, "lng": 103.8318,
      "phone": "+65 ...", "whatsapp": "+65 ...", "email": "...", "website": "https://...", "bookingUrl": null,
      "hours": [{ "day": 1, "open": "09:00", "close": "13:00" }, { "day": 1, "open": "14:00", "close": "18:00" }],
      "closures": [{ "date": "2027-01-01", "note": "New Year's Day" }],
      "timezone": "Asia/Singapore",
      "treatments": ["clear_aligners", "occlusal_positioner", "lab_restorations"],
      "hasScanner": true,
      "languages": ["en", "zh"],
      "partnerLevel": "certified",
      "featured": false,
      "description": "...",
      "logoUrl": "https://...", "photos": ["https://..."],
      "doctors": [{ "name": "Dr ...", "title": "...", "photoUrl": null }],
      "updatedAt": "2027-01-05T08:00:00Z"
    }
  ]
}
```

- `day`: 0 = Sunday ... 6 = Saturday; a day with no entries is closed. Any field except `id`, `slug`, `name`, `address`, `lat`, `lng` and `updatedAt` may be null or empty; design for that.
- `id` and `slug` are stable. A clinic missing from the response is no longer published: drop its page and remove it from the sitemap (return 410 or redirect to its city page).
- Partner levels and treatment codes are fixed lists; display labels are yours.

### `POST /api/public/clinic-enquiries`
JSON body: `clinicId` (null for the no-clinic form), `name`, `phone`, `email`, `preferredContact` (`phone` | `whatsapp` | `email`), `treatment`, `message`, `consent` (must be true), `consentText` (the exact wording shown), `pageUrl`, `searchArea` (coarse, e.g. "Jakarta Selatan, ID"; never precise coordinates), `locale`.
Returns `201 { "id": "..." }`, or `400` with field errors. The Order Portal sends the clinic and sales notifications and handles follow-up, retention and deletion requests. On the website: keep the honeypot and rate limit, show the confirmation, and do not store the submission yourself beyond what is needed to retry a failed send.

## What we need from you

- **Sync:** fetch the clinic list on the server, cache it (revalidate about every 15 minutes, and on demand from a revalidate endpoint we can call when staff publish a change), and build pages from the cache, so the site still renders if the Order Portal is briefly unavailable.
- **Maps:** Google Maps Platform is approved. You only need the map display and place autocomplete for visitor searches: clinic coordinates come from the API, so there is no clinic geocoding on your side. Use a domain-restricted browser key. Allowed domains: thebrightark.com, www.thebrightark.com, plus your preview domains (tell us which).
- **Analytics:** record locator events (searches by coarse area, no-result areas, card and detail views, Call/WhatsApp/Directions/Book clicks per clinic `id`) in the site's analytics. A monthly export or an endpoint for us can come later; no per-clinic reporting UI is needed on your side.
- **Until the API is live:** build against a local fixture with the shape above (include a clinic with no photo, no WhatsApp and no hours) and mock the enquiry endpoint. Do not send test submissions to production; we will give you a test key and test recipients when the Order Portal side is ready.

Answers to your other questions: launch markets are Singapore, Indonesia, Thailand and Vietnam; the clinic roster, photos and partner levels will come through the API rather than a CSV; the fallback owner for no-clinic enquiries is set in the Order Portal.

Please confirm this split, then share your page and component plan and your preview domains.
