# Prompt: "Find a BrightArk Clinic" locator page + CRM module

Please build a clinic locator for the BrightArk website (thebrightark.com) so patients can find the nearest BrightArk partner clinic, and manage its data in the website CRM. Everything is organised by **clinic**, not by individual doctor: a clinic is one physical location; a group with several branches has one record per branch.

Before building, look at the current site stack, design system and CRM, reuse them, and tell me briefly what you plan (data model, map provider, pages) and anything you need from me, such as API keys.

## 1. Public page

URL: `/find-a-clinic` (also reachable as "Find a Clinic" in the main navigation and from relevant CTAs such as "Ask your dentist about BrightArk"). Page title: "Find a BrightArk Clinic Near You".

### Search
- One search box: city, district, postcode or address, with place autocomplete.
- A "Use my location" button using browser geolocation, asked only when the visitor clicks it. If they decline or it fails, fall back to the search box without an error wall.
- With no search yet, centre on the visitor's approximate country (from IP or site language) and show that country's clinics.
- Results sorted by distance from the searched point, distance shown in km (e.g. "2.4 km").
- Radius selector: 5 / 10 / 25 / 50 km / any, default 25 km.

### Filters (combinable, shown as chips; drawer on mobile)
- Treatments offered: Clear Aligners, Occlusal Positioner (children's orthodontics), Dental Lab restorations (crowns, bridges, dentures).
- Has a BrightArk intraoral scanner (iScan) on site.
- Partner level badge, e.g. Certified / Premier (the levels come from the CRM, see section 2).
- Languages spoken.
- Open now / open on weekends.

### Results: map + list
- Desktop: list on the left, map on the right. Mobile: list first, with a "Map" toggle.
- Map pins cluster when zoomed out; hovering or tapping a list card highlights its pin and the reverse.
- "Search this area" button appears after the visitor pans the map.
- Each clinic card: clinic name, partner badge, photo or logo, address, distance, today's opening hours with an open/closed label, treatment tags, and actions: Call, WhatsApp (if provided), Get directions (opens Google Maps or Apple Maps on the device), and "Book a consultation" / "Contact clinic".
- Paginate or load more after 20 results.

### No results
- If nothing is within the radius, say so and show the 3 nearest clinics anyway, with their distance.
- If there is no clinic in the country at all, show an enquiry form ("Tell us where you are and we will connect you with a clinic") that creates a lead in the CRM (section 3).

### Clinic detail page
- URL: `/find-a-clinic/{country}/{city}/{clinic-slug}`, one page per clinic, indexable.
- Contents: name, badge, photo gallery, full address with a map, phone, WhatsApp, email, website, opening hours for the week (with public holiday notes if set), treatments, scanner on site, languages, a short description, optionally the treating doctors' names and photos (shown as part of the clinic, not as separate listings), and the contact/booking form.
- "Nearby clinics" section with up to 3 others.

### Enquiry / booking form (on cards and detail pages)
- Fields: name, phone (with country code), email, preferred contact method, treatment of interest, message, and a required consent checkbox with a link to the privacy policy.
- Spam protection (honeypot plus rate limit or a captcha).
- On submit: save to the CRM, email the clinic's contact address and the assigned BrightArk sales person, and show a confirmation. Optionally send the patient a confirmation email.

### SEO, performance, accessibility
- Server-rendered clinic list and detail pages with `Dentist` / `LocalBusiness` structured data (JSON-LD), sitemap entries, and city landing pages (e.g. `/find-a-clinic/singapore`, `/find-a-clinic/indonesia/jakarta`) listing that area's clinics.
- Distance search runs on the server against stored coordinates; geocode addresses when clinics are saved, never on every search.
- Do not store visitors' precise location; keep it in the browser unless they submit a form.
- Keyboard and screen-reader friendly (the list must be fully usable without the map), good contrast, responsive.
- The page should support the site's languages if the site is multilingual (we serve Singapore, Indonesia, Thailand, Vietnam and other markets).

## 2. CRM: Clinics module

A new "Clinic Locator" section in the website CRM, for BrightArk staff only.

### Clinic record fields
- Name, slug (auto from name, editable), status: Draft / Published / Hidden (only Published shows on the site).
- Address lines, city, state/province, postcode, country.
- Latitude and longitude: filled automatically by geocoding the address on save, shown on a small map where staff can drag the pin to correct it.
- Phone, WhatsApp, email for enquiries, website, booking URL (optional; if set, "Book" opens it instead of the form).
- Opening hours per weekday (multiple time ranges per day, closed days), plus special closures.
- Treatments offered (multi-select), scanner on site (yes/no), languages (multi-select).
- Partner level (managed list, e.g. Certified / Premier) and "featured" flag (featured clinics get a small boost when distances are similar, never above a much closer clinic).
- Logo, photos (ordered), short description.
- Doctors at the clinic (optional, for display only): name, title, photo.
- Internal fields not shown publicly: assigned BrightArk sales person, partner since, consent to be listed (date and who confirmed), internal notes, last verified date.
- Created/updated by and when.

### Staff tools
- List view with search, filters (country, status, partner level, sales person) and a map view of all clinics.
- Bulk CSV import and export, with a downloadable template; rows with addresses that fail geocoding are flagged for review rather than published.
- Warning on records not verified for 6 months, so staff re-check hours and phone numbers.
- Preview of how the clinic card and detail page will look before publishing.
- Permissions: admins edit everything; sales people can edit the clinics assigned to them; changes are logged.

## 3. CRM: Locator enquiries

- Each form submission becomes an enquiry record: patient details, treatment of interest, message, the clinic it was sent to (or "no clinic / unassigned" for the no-results form), source page, country and city searched, consent timestamp.
- Status: New, Contacted, Appointment booked, Converted, Lost, Spam; assignable to a sales person; notes.
- Email notification to the clinic and the assigned sales person on each new enquiry; a daily reminder for enquiries still New after 2 working days.
- Personal data handled under PDPA/GDPR-style rules: only what the form collects, deletable on request, retention period configurable (default 24 months).

## 4. Analytics

Track and show in the CRM, per clinic and per country/city over a chosen period:
- Searches, including areas searched that returned no clinic within 25 km (a demand map to guide sales).
- Clinic card views, detail page views, and clicks on Call, WhatsApp, Directions and Book.
- Enquiries submitted and their status outcomes.

## 5. Done means

- The public page, detail pages and city pages work on desktop and mobile, using real CRM data.
- Staff can add, import, edit, publish and hide clinics, and manage enquiries, in the CRM.
- Map/geocoding API keys are restricted to our domains, and no secrets reach the browser beyond restricted public keys.
- Tested with at least: a search with results, an empty area, a denied location permission, a clinic with no photo or WhatsApp, and a form submission reaching the CRM and both email recipients.
