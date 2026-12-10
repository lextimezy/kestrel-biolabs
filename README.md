# Kestrel BioLabs

A static research-grade peptide product showcase — product centre, test reports, about, contact and a front-end admin console.

> Compliance: all products shown are **for laboratory research use only**. No pricing, cart or online payment anywhere on the site.

## What it is

- Pure static site: 7 HTML pages, 10 vanilla JS modules, 1 stylesheet. No build step, no framework, no backend.
- Front-end pages are in **English**; the admin console (`admin.html`) is in **Chinese**.
- Pagination, filtering, search, sorting, an enquiry list and a report modal are implemented in the browser.
- Data lives in the visitor's `localStorage` (key `kestrel_biolabs_v1`). The admin console is a demo-grade front-end with a simple passcode (`KB-ADMIN` by default) — **not a real authentication layer**.

## Run locally

```
python -m http.server 8765 --bind 127.0.0.1
```

Then open http://127.0.0.1:8765/index.html

## Pages

| Page | File |
|---|---|
| Home | `index.html` |
| Product centre | `products.html` |
| Product detail | `product.html?id=<product-id>` |
| Test reports | `reports.html` |
| About | `about.html` |
| Contact | `contact.html` |
| Admin console | `admin.html` |

## Deploy

See [`deploy/部署说明.md`](deploy/部署说明.md) for Nginx, Docker and static-hosting instructions.

Before going live:

```
bash deploy/prepare.sh your-domain.com you@example.com
```

This replaces the placeholder canonical domain and contact email. The admin passcode should be changed in the console or protected at the server layer (see the deploy doc).

## Important limitations

- The site is **display-only**. Admin edits are stored in your own browser and are **not** synced to other visitors.
- Contact form submissions are saved to the visitor's own browser. There is **no** server endpoint or email notification.
- Product images and test-report covers are generated SVG placeholders — replace them with real assets before production.

## Validation

`CHECK_REPORT.md` records the checks performed (static analysis, 91 data-layer assertions, browser functional tests, mobile-viewport walkthrough and device-grade checks) and the known limitations.
