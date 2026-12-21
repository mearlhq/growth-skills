# Contributing to Growth Skills

Start with one repeatable user task on one platform. Describe the input, the result a user can verify, and whether the action changes anything on the platform. A public read is a good first integration.

## Add a platform to Growth Skills

All platforms ship together in [one Skill](skills/growth-skills/SKILL.md). Follow the [V2EX module](skills/growth-skills/scripts/v2ex.mjs) and [its reference](skills/growth-skills/references/v2ex.md). Use the existing plugin and keep every runtime dependency inside `skills/growth-skills/`.

| File | Responsibility |
| --- | --- |
| `skills/growth-skills/SKILL.md` | Add the platform and its commands to the index. Keep platform details in the linked reference. |
| `skills/growth-skills/references/<platform>.md` | Show examples, accepted inputs, result fields, scope and login requirements. |
| `skills/growth-skills/scripts/main.mjs` | Register one `<platform> <operation> [args...]` command per platform with `app.command`. Keep imports and help offline. |
| `skills/growth-skills/scripts/<platform>.mjs` | Validate inputs, invoke Mearl and return small JSON results. |
| `test/<platform>.test.mjs` | Exercise the shared entry with a fake Mearl host and fictional data. |

Prefer a verified API through `app.invoke('send_request', ...)`. Use fixed platform endpoints, validate identifiers and disable cookies for public reads. When a login is necessary, let Mearl use the intended browser session. Document any page steps the platform requires. Keep cookies, tokens, session captures and customer data out of issues, fixtures, errors and logs.

For writes, keep local previews, private drafts and public submissions separate. Check the intended account, target and reviewed content. Simulate rejection, timeouts, stale drafts and failed readback. Never automatically retry an ambiguous write. Use an explicitly authorized target for live writes and label simulation-only commands as experimental.

Keep cross-platform promotion and measurement tools in [campaign.mjs](skills/growth-skills/scripts/campaign.mjs) and explain their inputs in the [campaign guide](skills/growth-skills/references/campaign.md). Preserve the distinction between platform engagement and attributed visits.

## Verify locally

Run the offline tests with Node.js 20.18.0 or later. They require no package installation.

```bash
node --test
```

With Mearl connected, register the shared Skill from the repository root and verify the command you changed. For example, to check V2EX run

```bash
npx @mearl/setup plugin "$PWD/skills/growth-skills"
mearl growth --help
mearl growth v2ex node create
mearl growth --payload '{"command":"v2ex","input":{"operation":"node","node":"create"}}'
```

Local registration points the plugin name at your checkout. Reinstall the published Skill to switch back. Check that both invocation styles return the same fields. Test invalid input, empty results, denied access, rate limits and unexpected responses without generating live errors.

Keep one row per platform in the [Chinese](README.md) and [English](README.en.md) tables. In your pull request, include a reproducible command, what you verified against the platform and any untested paths.
