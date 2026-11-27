# Marrow Point Travel Desk

A meta-agent website that plans a weekend in Marrow Point — a fictional harbor town —
by composing three agentified partner sites: Tidewhistle Guesthouse (a stay), Marrow
Point Harbor Tours (boat trips and walks) and Little Oven Pizza (food). The desk itself
takes no payment and makes no booking; each stay, tour or meal is booked on the
partner's own site, in its own window. Built for the [Cognizant Open Agentic Web
Challenge](https://cognizant-agenticweb.devpost.com/) with the [agentic-web MVP
spec 0.3](https://github.com/cognizant-ai-labs/agentic-web).

Live site: **https://mikeykun477.github.io/marrow-point-travel-desk/**

Agent network: **https://mikeykun477.github.io/marrow-point-travel-desk/travel_desk**

## What the assistant does

- Asks the three partner sites what they offer and what it costs, after you agree on a
  card for each partner it contacts.
- Sets your trip (dates, nights, travelers, budget), builds an itinerary of stays,
  tours and meals with the prices the partners gave, and keeps the total inside your
  budget.
- Confirms the plan and gives it a trip reference code (MP-0001, MP-0002, …). Nothing
  is booked and no payment is taken here.
- Says plainly what it cannot do — take payment, book a room, a tour or a table,
  place an order, or arrange transport — and points to the partner's own page instead.

The assistant sends your messages, and the page data it reads, to the LLM provider
you pick in **AI model settings**. Your key stays in your browser (bring your own key);
no data is sent to this site's server, because there is none — this is a static site.
If you try a key here, delete the saved setup afterwards under **Advanced settings**,
then close the tab.

## Run it locally

```shell
node ../cognizant-spec/skills/agentify-website/scripts/serve_site.mjs . --host 127.0.0.2 --port 8082
```

(run from this folder; the script path is relative to the `hackathons` folder that also
holds `cognizant-spec`, the cloned spec repo). Then open http://127.0.0.2:8082/.

The partner sites run on their own loopback hosts, as the spec's examples do:

```shell
node ../cognizant-spec/skills/agentify-website/scripts/serve_site.mjs peers/guesthouse --host 127.0.0.1 --port 8080
node ../cognizant-spec/skills/agentify-website/scripts/serve_site.mjs peers/harbor-tours --host localhost --port 8081
node ../cognizant-spec/skills/agentify-website/scripts/serve_site.mjs peers/pizza --host ::1 --port 8083
```

**Local URLs are not the default in this repo.** The committed files point at the
production GitHub Pages URLs. To run locally, replace the four base URLs in
`travel_desk.hocon`, `agent-manifest.json`, `script.js`, `index.html` and the three
`peers/*/…hocon` + `peers/*/agent-manifest.json` files with the loopback URLs
(`http://127.0.0.1:8080`, `http://localhost:8081`, `http://[::1]:8083`, desk
`http://127.0.0.2:8082`), then rebuild every network (below). The `allowed_peers` and
bridge `CALLERS` lists already keep both the local and the production origins.

## Files

- `index.html`, `styles.css`, `script.js` — the page, its styling and the trip/itinerary
  logic (`App.page`).
- `site-actions.js` — the five page actions: `get_town_state` (read), `set_trip_details`,
  `add_to_itinerary`, `remove_from_itinerary` (writes) and `confirm_itinerary`
  (irreversible, confirmed in the browser before it runs).
- `site.js` — the assistant mount: greeting, confirmation dialog and consent-card focus.
- `assistant-section.html`, `assistant.css` — the assistant section markup and styles.
- `travel_desk.hocon` — the network source of truth; `travel_desk.network.json` is
  generated from it.
- `agent-manifest.json` — networks, LLM router (hosted Otari by default), peer policy
  (closed), theme and actions.
- `links.json` — the peer-link map.
- `bridge/` — `bridge-actions.js` shares one read (`get_town_state`: today, town facts,
  partner sites — never the visitor's trip or itinerary) with any calling site.
- `runtime/` — the agentic-web browser runtime, copied unchanged from the skill.
- `tests/` — 17 Node tests (`node --test "tests/*.test.mjs"`): network validation,
  action/manifest match, read/write/confirm flows, dialog words and answers, consent
  focus, bundled-form rules.
- `peers/` — the three partner sites, copied from the spec's worked examples and
  extended with the travel desk as a caller: `guesthouse/`, `harbor-tours/`, `pizza/`.
- `.nojekyll` — GitHub Pages serves the site as-is, including `.well-known/`.

## Rebuild the networks

```shell
node ../cognizant-spec/skills/agentify-website/scripts/build_network.mjs travel_desk.hocon --manifest agent-manifest.json
node ../cognizant-spec/skills/agentify-website/scripts/build_network.mjs peers/guesthouse/tidewhistle_guesthouse.hocon --manifest peers/guesthouse/agent-manifest.json
node ../cognizant-spec/skills/agentify-website/scripts/build_network.mjs peers/harbor-tours/marrow_point_harbor_tours.hocon --manifest peers/harbor-tours/agent-manifest.json
node ../cognizant-spec/skills/agentify-website/scripts/build_network.mjs peers/pizza/little_oven_pizza.hocon --manifest peers/pizza/agent-manifest.json
```

Add `--check` to verify without writing. Each build writes the `.network.json`,
`agent-mcp.json`, `.well-known/` files and `bridge/` pages.

## Linked sites

| Site | Page | Agent network |
| --- | --- | --- |
| Marrow Point Travel Desk (this site) | https://mikeykun477.github.io/marrow-point-travel-desk/ | https://mikeykun477.github.io/marrow-point-travel-desk/travel_desk |
| Tidewhistle Guesthouse | https://mikeykun477.github.io/marrow-point-travel-desk/peers/guesthouse/ | https://mikeykun477.github.io/marrow-point-travel-desk/peers/guesthouse/tidewhistle_guesthouse |
| Marrow Point Harbor Tours | https://mikeykun477.github.io/marrow-point-travel-desk/peers/harbor-tours/ | https://mikeykun477.github.io/marrow-point-travel-desk/peers/harbor-tours/marrow_point_harbor_tours |
| Little Oven Pizza | https://mikeykun477.github.io/marrow-point-travel-desk/peers/pizza/ | https://mikeykun477.github.io/marrow-point-travel-desk/peers/pizza/little_oven_pizza |

All four sites share one origin on GitHub Pages, so they call each other same-origin;
the local four-host setup proves the same calls work cross-origin. Other agent sites
that call this network get no site tools — their assistant points to this site's page.
A calling site's visitor also gets a consent card for each partner this network asks.

## Partner prices used in the demo

Real prices from the partner sites: Lantern Room $125/night, Harbor View Room
$145/night, Garden Room $135/night, Net Loft Suite $210/night; Seal Rocks Cruise
$38/adult, Harbor and Lighthouse Loop $24/adult, Twilight Sail $55/adult, Sea Wall
History Walk $15/adult; Margherita $12, Pepperoni $14, Garden Veggie $13.50, Roasted
Veg $13. The assistant never invents prices — every figure comes from a partner
tool result.

## Limits

- The desk plans; it does not book, order or pay. Stays, tours and meals are made on
  the partner's own site.
- The demo trips use the fictional town of Marrow Point; nothing here is a real
  business, and no real money moves.
