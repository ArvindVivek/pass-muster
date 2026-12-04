# Pass Muster privacy policy

Draft, Dec 4 2026. Not in force until the owner approves it and publishes it at a public URL.

Pass Muster is a Forge app for Jira and Confluence. It helps a team track how ready it is for a
security assessment. This page says what the app keeps, where it keeps it, and when it is deleted.

## What the app keeps

- **Atlassian account ids.** The id of the person who confirmed a status, added evidence, owns a
  fix plan item or saved an assessment. An account id is a code Atlassian gives each person. The
  app does not keep names, email addresses or photos; it asks Atlassian for names when it shows a
  page and does not store them.
- **Assessment data your team enters.** Statuses, notes, fix plan items with their dates, links to
  Jira work items and Confluence pages used as evidence, saved scores, and the result of each
  evidence check (a short quote and a reason).
- **Settings.** Which Jira project and Confluence space the app uses, whether AI checks are on,
  and the state of the sample company if you load it.
- **Usage counts for AI checks.** How many AI calls ran today and how large they were, so the app
  can stay under its daily limit. These counts hold no page text.

## Where it is kept

Everything above is kept in Atlassian's own Forge storage for your site (Forge SQL and the Forge
key-value store). The app has no servers of its own and no database outside Atlassian.

## What leaves Atlassian

Only the AI evidence check, and only while it is on. When someone runs a check, the app sends the
text of the linked evidence (a Jira work item or a Confluence page) and the requirement it should
prove to Anthropic's API, which answers whether the evidence holds up. Anthropic does not use API
requests to train its models. An admin can turn AI checks off in the app's Setup tab; then nothing
leaves Atlassian. No account ids are sent.

## What the app never does

It does not sell or share data, show ads, track people across sites, or send anything to analytics
services.

## Deletion

Uninstalling the app deletes everything it keeps: Atlassian removes the app's Forge storage for
your site. Removing the sample company in Setup deletes the sample data, the sample Jira project
and the sample Confluence space. Jira work items and Confluence pages your team made are never
deleted by the app.

## Contact

Questions about this policy: [owner: support contact].
