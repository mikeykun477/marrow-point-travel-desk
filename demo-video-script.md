# Demo video — narration script + shot list

**Rules:** under 2 minutes, narrated by a human (Mikey) on camera or voice-over —
the Cognizant challenge requires the entrant explaining the project themselves; no
AI-generated voiceover. Target ~95 seconds of narration (~230 words), leaving room
for pauses and on-screen action. Record the screen at 1080p from the live site
(https://mikeykun477.github.io/marrow-point-travel-desk/) with your own CoArena key
already saved in AI model settings, so the chat answers live. Do not show the key
on screen.

## Narration (read aloud, natural pace)

> **[0:00–0:12]** Planning a weekend usually means three tabs open at once: a place
> to stay, something to do, and somewhere to eat — and none of them talk to each
> other.
>
> **[0:12–0:30]** This is the Marrow Point Travel Desk. It is one assistant that
> plans a weekend in Marrow Point, a small harbor town, by asking the town's own
> businesses — the guesthouse, the harbor tours, and the pizza restaurant.
>
> **[0:30–0:55]** Watch: I ask which rooms the guesthouse has. The desk asks me
> first — that card is my consent — then the guesthouse answers itself, with its
> real prices: the Lantern Room, a hundred and twenty-five dollars a night. Same
> for the seal-watching cruise: thirty-eight dollars an adult.
>
> **[0:55–1:20]** Now I give it my trip: two travelers, two nights, a six-hundred
> dollar budget. It adds the room and the cruise to my itinerary, keeps the total
> inside my budget — three hundred and twenty-six dollars — and when I say yes, it
> confirms the plan and gives it a trip code.
>
> **[1:20–1:40]** Nothing is booked here, and no payment is taken. The desk only
> plans. Each stay, tour or meal is booked on that business's own site. Every
> price you saw came from that site, not from the model's memory.
>
> **[1:40–1:55]** That is the agentic web: small sites, each with its own agent,
> working together — with my permission at every step. The Marrow Point Travel
> Desk, built on the open agentic-web spec.

## Shot list

| Time | Shot |
| --- | --- |
| 0:00–0:12 | Desk homepage: hero + three partner cards. |
| 0:12–0:30 | Scroll to the assistant section; the chat is open with the greeting. |
| 0:30–0:55 | Type "Which rooms does Tidewhistle Guesthouse have, and what does each cost per night?" — consent card appears, click Allow — guesthouse answer with prices. Then ask about the seal-watching trip. |
| 0:55–1:20 | Type the trip ("two travelers, two nights from 27 November, budget $600") — itinerary lines appear, total $326.00 — then "confirm it" — the confirmation dialog — click "Confirm the trip plan" — trip code MP-0001 appears. |
| 1:20–1:40 | The confirmed-trip panel + a partner page (guesthouse) open in a second tab, to show booking happens there. |
| 1:40–1:55 | Back on the desk homepage; the network URL (`…/travel_desk`) visible in the address bar or on screen as text. |

## Before recording

1. Open the live site, open **AI model settings**, pick the CoArena provider
   (https://coarena.ai/api/v1, model gpt-6-luna) and paste your own key, then
   **Save and start**. Check one question answers before recording.
2. Close other tabs; hide bookmarks bar if it shows anything personal.
3. Do a dry run of the two questions + the confirm flow once, so the consent card
   and dialog timings are familiar. The itinerary starts empty on a fresh load.
