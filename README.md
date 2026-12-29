# BMBE & DTI Registration Helper

A free, single-page **guided checklist and document-pack builder** for registering a micro business
in the **Philippines** — your **DTI business name**, your **BIR** setup, and the **BMBE** income-tax
exemption — with the fees, eligibility test and steps laid out plainly. Part of the **Open MSME**
family of free, open-source tools for micro and small businesses in India and the Philippines.

## What it does

Enter a few things about your business and the tool shows you, on one page:

- **The DTI business-name fee** for your territorial scope (barangay / city / region / national),
  always including the ₱30 documentary stamp tax, with the 50% surcharge for a late renewal.
- **BMBE eligibility** against the ₱3,000,000 asset test (land excluded) and the licensed-profession
  exclusion — shown with the rule it comes from, never as a bare yes/no.
- **Your BIR taxpayer size** (micro / small / medium / large) from your expected annual gross sales,
  under the Ease of Paying Taxes Act.
- **Renewal dates** worked out from your registration date (DTI name 5 years, BMBE 2 years).
- **A step-by-step checklist** — DTI → local permits → BIR → BMBE Certificate of Authority — with the
  requirements for each step, tick-boxes you can print as a document pack, and a link to each agency's
  own page.

Everything runs in your browser. Your progress is saved in that browser only; nothing is sent anywhere.

## Who it's for

Micro entrepreneurs in the Philippines — dressmakers, home weavers, OTOP sellers and other small
traders — who find the DTI and BMBE requirements opaque and want a plain checklist and a fee estimate
before they go to a Negosyo Center.

## The named rules it implements

| Rule | Figure used | Source | Checked |
|------|-------------|--------|---------|
| DTI business-name fees | Barangay ₱200 · City ₱500 · Region ₱1,000 · National ₱2,000 | [bnrs.dti.gov.ph/faq](https://bnrs.dti.gov.ph/faq) | 2026-12-22 |
| Documentary stamp tax on DTI registration | ₱30 | [bnrs.dti.gov.ph/faq](https://bnrs.dti.gov.ph/faq) | 2026-12-22 |
| DTI name validity · late-renewal surcharge | 5 years · +50% within 90 days | [bnrs.dti.gov.ph/faq](https://bnrs.dti.gov.ph/faq) | 2026-12-22 |
| BMBE asset limit (excluding land) | ₱3,000,000 | RA 9178 ([lawphil](https://lawphil.net/statutes/repacts/ra2002/ra_9178_2002.html)) | 2026-12-22 |
| BMBE certificate validity · max fee · issuer | 2 years · ₱1,000 max (now free) · DTI Negosyo Center | RA 10644 ([lawphil](https://lawphil.net/statutes/repacts/ra2014/ra_10644_2014.html)) | 2026-12-22 |
| Invoice as the sales document; annual ₱500 BIR fee abolished | — | RA 11976 ([lawphil](https://lawphil.net/statutes/repacts/ra2024/ra_11976_2024.html)) | 2026-12-22 |
| BIR taxpayer size by gross sales | micro <₱3M · small ₱3M–₱20M · medium ₱20M–₱1B · large ≥₱1B | RA 11976 ([lawphil](https://lawphil.net/statutes/repacts/ra2024/ra_11976_2024.html)) | 2026-12-22 |

All of these figures live in a single place — `assets/core.js`, in `RULES` — so they can be corrected
in one edit. Each is shown in the tool as *checked 22 Dec 2026* so the user knows to confirm it.

## Install and run

A static page — no build step, no dependencies, no network calls. Serve the folder and open it:

```sh
python3 -m http.server 20085
```

Then visit <http://localhost:20085/>. You can also open `index.html` directly.

Run the tests (Node 18+):

```sh
node --test
```

## Scope and accuracy — what it does NOT do

- It **does not file anything** for you and **does not register** your business — the DTI, your LGU and
  the BIR do. It does not check whether a business name is still available (only the DTI's BNRS does).
- It **does not decide your BMBE eligibility**. The asset test is a guide; the DTI Negosyo Center makes
  the final decision. The tool never claims to make anyone compliant, certified or exempt.
- The **step requirements are this tool's own compiled working guide**, not an official published
  checklist. Agency requirements change — confirm the current list on each agency's own page (linked in
  the tool) before you file. Form numbers (e.g. BIR Form 1901) are given as a starting point to verify.
- Fees and limits are shown **as checked on 22 December 2026**. Several Philippine rules change often;
  confirm the current figures before paying.
- Money is handled in integer centavos (no binary-float rounding error); amounts round to the nearest
  centavo. It does not compute income tax, minimum wage, SSS or PhilHealth — it only tells you a BMBE is
  exempt from income tax and from the minimum-wage law while workers keep SSS/PhilHealth cover.

## Privacy

All data stays in your own browser (`localStorage`), readable only by someone with access to that
browser profile on that device. No identifiers are logged or placed in any filename, and the tool makes
no outbound network requests.

MIT licensed.
