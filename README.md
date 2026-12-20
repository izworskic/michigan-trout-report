# Michigan Trout Report

A Michigan angler’s guide to the water, built on USGS observations, seasonal records and weather forecasts.

[The voice of Michigan Trout Report](docs/river-voice.md) sets the editorial and design standard for every page, tool and report. Start there before writing copy or changing a screen. The publication checks run with `npm test`.

Built by [Chris Izworski](https://chrisizworski.com): Bay City, Michigan.

## Rivers Covered

- **Au Sable River**: main branch, North Branch, South Branch
- **Manistee River**: upper through lower
- **Pere Marquette River**
- **Muskegon River**
- **Boardman River**
- **Jordan River**
- **Pigeon River**
- **Rifle River**
- **Little Manistee River**

## Conditions Scale

| Rating | Meaning |
|--------|---------|
| **Prime** | The readings line up well. Check your stretch. |
| **Fishing Well** | Worth a closer look at your stretch. |
| **Fair** | It pays to pick your stretch carefully. |
| **Tough** | These readings give me pause. I’d check again before a long drive. |
| **Blown Out** | Give the river a little time. |

The rating combines flow as a percentage of the station's daily historical median with water-temperature categories. Gauge height, turbidity, and dissolved oxygen are additional observations where available. Ratings are planning heuristics, not USGS recommendations or predictions of catches. The [report methodology](https://michigantroutreport.com/how-to-read-michigan-trout-water/#report-methodology) explains freshness limits, missing inputs, and the AI-written brief.

## Page metadata

Each indexable static page needs its own title, description, and absolute HTTPS canonical. After adding or editing pages, run `npm run metadata:sync`, review and commit the resulting HTML, then run `npm test`. The sync command fills missing social fields from existing editorial values and copies an existing social image when available. It preserves explicit social values, article/profile types, canonical URLs, and page content; it does not invent images or refresh sitemap dates.

The complete test gate and production build reject missing, blank, duplicated, or inconsistent social metadata. Intentional noindex documents are excluded. Dynamic river pages already supply their social metadata in the server-rendered template.

## Stack

- **Vercel**: hosting + daily cron (8am CT)
- **Upstash Redis**: cache (one AI call per day)
- **USGS Water Services API**: free, live stream data
- **Claude Haiku**: daily conditions brief

## Related

- [Freighter View Farms](https://freighterviewfarms.com): Great Lakes gardening blog
- [Great Lakes Gazette](https://gazette.chrisizworski.com): daily maritime newsletter
- [chrisizworski.com](https://chrisizworski.com)

## USGS data contract (November 2026)

Live readings use the modern USGS v1 latest-continuous endpoint; historical discharge percentiles use observationNormals, approved daily mean, Detroit calendar day. Independent 24-hour observation age, explicit units, source times, seasonal/discontinued states, no fabricated measurements or baseline. Requests are batched and body-deadline bounded; no new dependencies, routes, model calls or schedule. Anonymous rate limits and live production delivery remain verification requirements. The API returns no inferred measurements for unreported parameters. See `docs/usgs-modernization.md`.
