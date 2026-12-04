# Distribution answers (U9)

Draft, Dec 4 2026. The answers for the app's Distribution page in the Atlassian developer console
(Pass Muster, production environment). **Nothing is saved there yet.** The company, the contacts,
the policy and terms links and the personal data answer are the owner's own statements: the owner
confirms them or fills the bracketed parts, then they are entered. Production is at 2.0.0 with
LLM_PROVIDER=claude and the encrypted Claude key set.

## Sharing

| Field | Answer | Why |
| --- | --- | --- |
| Distribution status / sharing | **Sharing with anyone** | Judges are outside our organization. The other choice (our own organization only) would refuse their install. Sharing makes an install link, it does not list the app on the Marketplace. |

## Vendor and contacts

| Field | Answer |
| --- | --- |
| Vendor (company) name | [owner: company or personal name] |
| Vendor website | [owner: URL, optional] |
| Support contact (email or URL) | [owner: support email] |
| Privacy policy URL | [owner: public URL where `docs/privacy.md` is published] |
| Terms of use URL | [owner: public URL where `docs/terms.md` is published] |

The repo remote is private, so a link to these files in it would not open for a judge. They need a
public home (a page on a site the owner controls, or a public gist).

## Personal data

| Question | Answer | Basis |
| --- | --- | --- |
| Does the app store or process End-User Personal Data? | **Yes** | It stores Atlassian account ids (`confirmed_by`, `owner_account_id`, `added_by`, `saved_by` in `src/store/schema.ts`; the seed's `loadedBy` in KVS). It stores no names, emails or photos. |
| Where is it stored? | Atlassian-hosted Forge storage only (Forge SQL and Forge KVS) | No app-owned servers or databases. |
| Is any data sent outside Atlassian? | **Yes, only for AI evidence checks while they are on**: the evidence text and the requirement go to `https://api.anthropic.com` (the only `external.fetch` entry in `manifest.yml`). No account ids are sent. An admin turns AI off in Setup. | `src/ai/checkEvidence.ts` |
| Does the app use the Personal Data Reporting API? | Not needed: account ids are kept only while the data they label exists, and names are fetched, never stored. If the form requires it, say no and point to deletion on uninstall. | [owner: confirm] |
| Data retention and deletion | Kept until uninstall. Uninstall deletes all Forge storage. Remove sample in Setup deletes the sample data and its project and space. | Proven live Dec 4 (uninstall on one-atlas-jjei wiped SQL and KVS). |
| Data residency | Follows Forge hosted storage for the site. | |

## After saving

1. Copy the install link the page shows.
2. Prove it on cg26-build only after the lead's go: open the link signed in as the site admin,
   install to production, open Pass Muster, load the sample, and check that the score is 84.
