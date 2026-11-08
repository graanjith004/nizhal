# Launch documents

Each document lives in one place: here, or in the source code. This page only links to them. Progress and open items are tracked in [`STATUS.md`](../../STATUS.md).

| Document | What it's for | Placeholders you still need to fill in |
|---|---|---|
| [privacy-policy.md](privacy-policy.md) | Privacy policy covering the DPDP Act, served as `privacy.html` | Owner name, grievance officer, contact email, address, effective date, Firebase region, backup period, response time, deletion link |
| [account-deletion.md](account-deletion.md) | How to delete a CareConnect account, served as `account-deletion.html` | Contact email, response time |
| [terms.md](terms.md) | Terms of Service, served as `terms.html` | Owner name, contact email, address, effective date, commission, liability cap |
| [store-listing-customer.md](store-listing-customer.md) | Play listing text and captions for the customer app | — |
| [store-listing-provider.md](store-listing-provider.md) | Play listing text and captions for the caregiver app | — |
| [data-safety.md](data-safety.md) | Play Console Data safety answers and the permission audit | Deletion answer (change it once deletion is built) |
| [tester-kit.md](tester-kit.md) | Closed-test invitation, 14-day task plan, reminders, feedback form | Testing links, dates, feedback link |
| [caregiver-recruitment-faq.md](caregiver-recruitment-faq.md) | Caregiver recruitment message and FAQ | Area, contacts, review time, commission |

Related engineering docs: [push notification setup](../push-setup.md). The rules for ratings, requests and open jobs are in [`firestore.rules`](../../firestore.rules), and their tests are in `tests/`.

**Publishing the legal pages:** `npm run build:legal` turns `privacy-policy.md`, `terms.md` and `account-deletion.md` into their matching HTML pages in `hosting/public/`. `firebase deploy --only hosting -P prod` runs that build automatically and publishes them. These pages are generated, so edit the Markdown files, never the HTML.
