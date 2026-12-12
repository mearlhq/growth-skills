# Campaign planning and measurement

Start with the product, its audience and one outcome, such as a trial signup. Pick a destination that can measure that outcome. For each channel, explain one specific use case, show evidence and give readers one next step. Respect the community's promotion rules and disclose the author's connection to the product. Keep private account identifiers out of copy and tracking parameters.

All three campaign commands run locally. They do not save data, call an analytics service or send a post.

## Give each distribution channel its own link

```bash
mearl growth campaign-link https://example.org/try juejin spring-launch community tutorial
mearl growth campaign-link https://example.org/try twitter spring-launch social demo
```

Use `<url> <source> <campaign> [medium] [content]`. Keep the campaign name consistent. The medium defaults to `social` and content distinguishes variants. The command preserves existing non-UTM query fields and fragments. Use a clean destination free of private or signed parameters. A tagged link enables attribution only when the destination records the tags.

## Measure changes in discussion

For `mearl growth campaign-delta`, supply two snapshots of the same item ordered by time. Use one post result or a single item from the Juejin article list. Record observation times alongside the snapshots. A post's creation time is not the observation time. For Zhihu, compare upvotes, favorites and comments on the same answer. Comment counts include your own contribution.

```bash
mearl growth --payload '{"command":"campaign-delta","input":{"before":{"url":"https://www.v2ex.com/t/1","id":1,"replies":8},"after":{"url":"https://www.v2ex.com/t/1","id":1,"replies":13}}}'
```

The illustrative snapshots yield five additional replies. Each change is the later count minus the earlier count. Negative changes are retained. Hidden or rounded counters are not exact observations. Report the observation window and avoid attributing the entire change to the campaign.

## Compare visits and conversions

For `mearl growth campaign-report`, supply mutually exclusive attributed visits and converted visits from the user's analytics for one campaign, date range and conversion event. Count a converted visit once. If these data are unavailable, report platform engagement separately and identify the missing evidence.

```bash
mearl growth --payload '{"command":"campaign-report","input":{"campaign":"spring-launch","channels":[{"source":"juejin","visits":250,"conversions":10},{"source":"twitter","visits":100,"conversions":7}]}}'
```

In this example Juejin brings more converted visits (10), while X has the higher observed conversion rate (7% versus 4%). The combined rate is 17 / 350 = 4.86%. Channels are sorted by converted visits. Zero visits yield a null rate.

For each report, distinguish the top source by volume from the top source by rate. Include denominators, missing channels and one action to test next. Do not use platform views or likes as a proxy for visits, conversions or revenue.
