# Growth Skills

[简体中文](README.md) · [English](README.en.md) · [Mearl](https://github.com/mearlhq/mearl)

Track community feedback after a product launch with your AI agent. Growth Skills is a standalone project in the [Mearl ecosystem](https://mearlhq.github.io/mearl/en.html). Install one Skill per platform and use it from an agent or a terminal.

> Look at the latest batch of posts in the V2EX Create node. Rank the top three by reply count, include the publication dates and original links, and tell me how many posts you compared.

## Quick start

Connect a browser using the [Mearl installation guide](https://mearlhq.github.io/mearl/en/installation.html). If Mearl is already connected, install the [V2EX Skill](skills/v2ex/SKILL.md).

```bash
npx @mearl/setup plugin install mearlhq/growth-skills --skill v2ex --yes
mearl v2ex node create
```

Try the prompt above in a compatible agent, or pass a post URL to check its reply count.

```bash
mearl v2ex topic 'https://www.v2ex.com/t/1'
```

## Available Skills

| Platform | Command | Result |
| --- | --- | --- |
| [V2EX](skills/v2ex/SKILL.md) | `mearl v2ex topic <topic>` | Title, node, publication date, reply count and link for a topic ID or URL |
| V2EX | `mearl v2ex node <node>` | One batch of public topics in API order for a node name |

Both commands use Mearl to query the [V2EX public API](https://www.v2ex.com/p/7v9TEc53) without cookies or a V2EX login. They return JSON for filtering or inclusion in your own reports. Results may be cached. Node comparisons cover only the returned sample. All current commands are read-only.

## Add a platform

[Suggest a workflow](https://github.com/mearlhq/growth-skills/issues/new) with the platform, action and expected result. Leave out credentials and private content.

See the [contributing guide](CONTRIBUTING.md) and [V2EX implementation](skills/v2ex/scripts/main.mjs). Licensed under [Apache-2.0](LICENSE).
