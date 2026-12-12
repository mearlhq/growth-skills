# Contributing to Growth Skills

Start with one repeatable user task on one platform. Describe the input, the result a user can verify, and whether the action changes anything on the platform. A public read is a good first integration.

## Build a Skill

Use [V2EX](skills/v2ex/) as a working example. Keep everything needed at runtime inside the platform directory so users can install just that Skill.

| File | Responsibility |
| --- | --- |
| `skills/<platform>/SKILL.md` | Match the directory name in frontmatter. Explain when to use the Skill, inputs, outputs, limits and recovery. |
| `skills/<platform>/scripts/main.mjs` | Register commands with `app.command`. Keep imports and help offline. |
| `skills/<platform>/scripts/*.mjs` | Validate inputs, invoke Mearl and return small JSON results. |
| `test/<platform>.test.mjs` | Test the public commands with a fake Mearl host and fictional data. |

Prefer a verified API through `app.invoke('send_request', ...)`. Use fixed platform endpoints, validate identifiers and disable cookies for public reads. When a login is necessary, let Mearl use the intended browser session. Document any page steps the platform requires. Keep cookies, tokens, session captures and customer data out of issues, fixtures, errors and logs.

For writes, keep drafts and publishing separate. Check the intended account and target. Verify the resulting object before reporting success or retrying after an ambiguous response. Use an authorized test target for live writes.

## Verify locally

Run the offline tests with Node.js 20.18.0 or later. They require no package installation.

```bash
node --test
```

With Mearl connected, register the directory you are developing. For example, from the repository root run

```bash
npx @mearl/setup plugin "$PWD/skills/v2ex"
mearl v2ex --help
mearl v2ex node create
mearl v2ex --payload '{"command":"node","input":{"node":"create"}}'
```

Local registration points the plugin name at your checkout. Reinstall the published Skill to switch back. Check that both invocation styles return the same fields. Test invalid input, empty results, denied access, rate limits and unexpected responses without generating live errors.

Keep [中文](README.md) and [English](README.en.md) usage in sync. In your pull request, include a reproducible command, what you verified against the platform and any untested paths.
