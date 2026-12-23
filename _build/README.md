# How to change the website

The 27 pages share one menu, one footer and one set of settings. You change the
files in this folder, and a small program writes the finished pages.

```bash
node _build/build.mjs     # writes the pages
node _build/check.mjs     # looks for mistakes, as Vercel does before publishing
```

Both need [Node](https://nodejs.org) 20 or newer and nothing else.

| To change | Edit | Pages that change |
|---|---|---|
| The menu | `parts/top.html` | all 27 |
| The footer, the cookie notice | `parts/bottom.html` | all 27 |
| The call and WhatsApp bar on phones | `parts/mobile-bar.html` | 25 |
| Legal name, address, grievance officer, policy date | `details.json` | wherever they appear |
| What search engines read about the business | `business.json` | 26 |
| The text of one page | the same name in `pages/` | that page |
| Colours, sizes, movement | `../assets/styles.css` | all |
| The owner's dashboard | `../admin.html` | the dashboard |

**Do not edit the pages outside this folder.** The next build replaces them, and
the check refuses to publish a page that does not match this folder.

## A page

Each file in `pages/` starts with its title and description, then the page itself.
Other settings are optional: `robots`, `type`, `header` (`mist` or `night`),
`mobileBar` (`true` or `false`) and `script`.

Questions and answers on a page, and its path ("Home / Services"), are repeated for
search engines automatically. Data that only one page needs goes at the end, under
`<!-- for search engines -->`.

## A price

Prices are part of the page texts. Search this folder for the old price, with and
without the comma (`44,999` and `44999`), and change every match. `pages/pricing.html`
also holds the package totals, so check the sums there.

## The policy date

When the privacy policy or the terms change, change `policyVersion` and `policyDate`
in `details.json`, and the same version in `consent.js` in the server's repository.
The server stores that version with every consent. The tests fail when they differ.

## What happens when you publish

1. GitHub checks every page, then uses the website in a real browser: sign-up,
   sign-in, enquiry, payment and dashboard (`tests/`).
2. Vercel runs `check.mjs`. If it finds a mistake, the old version stays online.
3. `publish.mjs` copies only what visitors may see into `dist/`, and Vercel serves that.

Every hour GitHub also checks that the website and the server answer, and emails you
if they do not (`.github/workflows/uptime.yml`).
