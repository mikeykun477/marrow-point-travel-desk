// Marrow Point Travel Desk: plan a weekend in Marrow Point.
// The page's own buttons and forms, and the assistant (site-actions.js and site.js),
// call the same methods on App.page, so both follow one set of rules.
//
// The desk plans trips by asking Marrow Point's three agent sites what they offer:
// Tidewhistle Guesthouse (a place to stay), Marrow Point Harbor Tours (boat trips and
// walks) and Little Oven Pizza (food). The desk itself takes no payment and makes no
// booking: a stay, a tour or an order is made on the partner's own site, in its own
// window, after the visitor agrees. The itinerary here is the visitor's own plan,
// with prices the partner sites gave.

/**
 * Runs the Travel Desk page and keeps its state in page memory.
 *
 * One instance, App.page, exists per page. Its operations check their whole input
 * first, refuse by returning {ok: false, reason, field} and change nothing then. Focus
 * moves and form resets stay in the page's own handlers, so the assistant never moves
 * focus or erases what the visitor typed.
 */
export class App {
  /**
   * The partner sites this desk asks. `base` is the site's home page; `network` is
   * its agent network name. The page links use the base; the agent network uses
   * base + "/" + network.
   */
  static PARTNERS = [
    {
      id: "guesthouse",
      kind: "stay",
      name: "Tidewhistle Guesthouse",
      network: "tidewhistle_guesthouse",
      base: "https://mikeykun477.github.io/marrow-point-travel-desk/peers/guesthouse",
      blurb: "Rooms by the harbor, with breakfast and a step-free room.",
    },
    {
      id: "harbor",
      kind: "tour",
      name: "Marrow Point Harbor Tours",
      network: "marrow_point_harbor_tours",
      base: "https://mikeykun477.github.io/marrow-point-travel-desk/peers/harbor-tours",
      blurb: "Boat trips, seal watching and guided harbor walks.",
    },
    {
      id: "pizza",
      kind: "meal",
      name: "Little Oven Pizza",
      network: "little_oven_pizza",
      base: "https://mikeykun477.github.io/marrow-point-travel-desk/peers/pizza",
      blurb: "Wood-fired pizzas for pickup or delivery, with vegan options.",
    },
  ];

  /** Itinerary line kinds, with the partner each kind comes from. */
  static KINDS = ["stay", "tour", "meal"];

  /** Longest trip the desk plans, in nights. */
  static MAX_NIGHTS = 7;

  /** Most travelers in one trip. */
  static MAX_TRAVELERS = 8;

  /** Farthest ahead a trip may start, in days. */
  static MAX_AHEAD_DAYS = 180;

  /** Highest price one itinerary line may carry, in cents. */
  static MAX_LINE_CENTS = 1000000;

  /**
   * Facts that only the page's HTML holds, by topic, with the id of the element that
   * holds each one.
   */
  static FACTS = {
    town: "town-note",
    gettingThere: "getting-there-note",
    partners: "partners-note",
    desk: "desk-note",
  };

  /** A date as the page's date fields give it: YYYY-MM-DD. */
  static DATE = /^\d{4}-\d{2}-\d{2}$/;

  /** The page object that the page, site-actions.js and site.js share. Set once below. */
  static page = null;

  /**
   * A fixed clock for tests, as a date-time string such as "2026-11-13T18:30:00", or
   * null for the real clock.
   */
  static fixedNow = null;

  /**
   * Find the page's elements and start with no trip and an empty itinerary.
   */
  constructor() {
    this.trip = null;
    // Itinerary lines in the order they were added: lineId -> item.
    this.itinerary = new Map();
    this.lineCounter = 0;
    this.tripCounter = 0;
    // Goes up on every itinerary or trip change, so a confirmation never uses a
    // plan the visitor did not see.
    this.version = 0;
    this.latestTrip = null;
    this.tripForm = document.querySelector("#trip-form");
    this.tripStart = document.querySelector("#trip-start");
    this.tripNights = document.querySelector("#trip-nights");
    this.tripTravelers = document.querySelector("#trip-travelers");
    this.tripBudget = document.querySelector("#trip-budget");
    this.tripMessage = document.querySelector("#trip-message");
    this.tripSummary = document.querySelector("#trip-summary");
    this.addForm = document.querySelector("#add-form");
    this.itemKind = document.querySelector("#item-kind");
    this.itemLabel = document.querySelector("#item-label");
    this.itemPrice = document.querySelector("#item-price");
    this.itemDate = document.querySelector("#item-date");
    this.itemNote = document.querySelector("#item-note");
    this.addMessage = document.querySelector("#add-message");
    this.itineraryList = document.querySelector("#itinerary-list");
    this.itineraryTotal = document.querySelector("#itinerary-total");
    this.confirmForm = document.querySelector("#confirm-form");
    this.tripName = document.querySelector("#trip-name");
    this.confirmMessage = document.querySelector("#confirm-message");
    this.latestTripPanel = document.querySelector("#latest-trip");
  }

  /**
   * Return the current time, or the fixed test clock when one is set.
   *
   * :return: The current date and time.
   */
  static now() {
    return App.fixedNow === null ? new Date() : new Date(App.fixedNow);
  }

  /**
   * Format integer cents as the page shows them, such as "$12.00".
   *
   * :param cents: The amount in cents.
   * :return: The amount in US dollars.
   */
  static money(cents) {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: "USD",
    }).format(cents / 100);
  }

  /**
   * Build a refusal: nothing changed, and the reason says what to fix.
   *
   * :param reason: The message for the visitor.
   * :param field: The input the message is about.
   * :return: The refusal.
   */
  static refusal(reason, field) {
    return {
      ok: false,
      reason: reason,
      field: field,
    };
  }

  /**
   * Collapse the white space in page text, as a reader sees it.
   *
   * :param text: The text.
   * :return: The text on one line, trimmed.
   */
  static plain(text) {
    return String(text).replace(/\s+/g, " ").trim();
  }

  /**
   * Create an element with optional text and class. textContent keeps visitor input as data.
   *
   * :param tag: The tag name.
   * :param text: The text, or undefined for none.
   * :param className: The class, or undefined for none.
   * :return: The new element.
   */
  static element(tag, text, className) {
    const node = document.createElement(tag);
    if (text !== undefined) {
      node.textContent = text;
    }
    if (className) {
      node.className = className;
    }
    return node;
  }

  /**
   * Create a button with an accessible label.
   *
   * :param text: The visible text.
   * :param label: The aria-label.
   * :param handler: The click handler.
   * :return: The new button.
   */
  static button(text, label, handler) {
    const node = App.element("button", text);
    node.type = "button";
    node.setAttribute("aria-label", label);
    node.addEventListener("click", handler);
    return node;
  }

  /**
   * Parse a YYYY-MM-DD date at local midnight, or null when it is not a real date.
   *
   * :param value: The date string.
   * :return: The date, or null.
   */
  static parseDate(value) {
    if (typeof value !== "string" || !App.DATE.test(value)) {
      return null;
    }
    const [year, month, day] = value.split("-").map(Number);
    const date = new Date(year, month - 1, day);
    if (
      date.getFullYear() !== year
      || date.getMonth() !== month - 1
      || date.getDate() !== day
    ) {
      return null;
    }
    return date;
  }

  /**
   * Format a date as YYYY-MM-DD.
   *
   * :param date: The date.
   * :return: The date string.
   */
  static formatDate(date) {
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");
    return `${date.getFullYear()}-${month}-${day}`;
  }

  /**
   * Add days to a date, returning a new date.
   *
   * :param date: The date.
   * :param days: How many days to add.
   * :return: The new date.
   */
  static addDays(date, days) {
    const next = new Date(date);
    next.setDate(next.getDate() + days);
    return next;
  }

  /**
   * Connect the forms and render the empty trip and itinerary.
   */
  start() {
    this.tripForm.addEventListener("input", this.clearMessage.bind(this, this.tripMessage));
    this.tripForm.addEventListener("submit", this.onTripSubmit.bind(this));
    this.addForm.addEventListener("input", this.clearMessage.bind(this, this.addMessage));
    this.addForm.addEventListener("submit", this.onAddSubmit.bind(this));
    this.confirmForm.addEventListener("input", this.clearMessage.bind(this, this.confirmMessage));
    this.confirmForm.addEventListener("submit", this.onConfirmSubmit.bind(this));
    this.renderTrip();
    this.renderItinerary();
    this.renderLatestTrip();
  }

  /**
   * Clear one panel's message. The operation clears it, so a stale refusal never
   * sits next to a new result; handlers clear it while the visitor types.
   *
   * :param element: The message element.
   */
  clearMessage(element) {
    if (element) {
      element.textContent = "";
    }
  }

  /**
   * Show a refusal in one panel's message element.
   *
   * :param element: The message element.
   * :param result: The refusal, or null to clear it.
   */
  showMessage(element, result) {
    if (element) {
      element.textContent = result && result.ok === false ? result.reason : "";
    }
  }

  /**
   * Add up the itinerary.
   *
   * :return: The total in cents.
   */
  itineraryTotalCents() {
    let total = 0;
    for (const item of this.itinerary.values()) {
      total += item.priceCents;
    }
    return total;
  }

  /**
   * Read the page's data and state for the assistant: today's date, the town facts
   * with partner links, the trip, the itinerary with its version and total, and the
   * latest confirmed trip in this tab.
   *
   * :return: The state as plain JSON, with copies rather than live objects.
   */
  getState() {
    return {
      today: App.today(),
      pageFacts: this.pageFacts(),
      partners: App.partnerState(),
      trip: this.trip === null ? null : JSON.parse(JSON.stringify(this.trip)),
      itinerary: this.itineraryState(),
      latestTrip: this.latestTrip === null ? null : JSON.parse(JSON.stringify(this.latestTrip)),
    };
  }

  /**
   * Describe today, worked out from the clock each time, since the page may stay open
   * past midnight.
   *
   * :return: The date as YYYY-MM-DD and the same day with its weekday.
   */
  static today() {
    const now = App.now();
    return {
      date: App.formatDate(now),
      day: new Intl.DateTimeFormat("en-US", {
        weekday: "long",
        month: "short",
        day: "numeric",
        year: "numeric",
      }).format(now),
    };
  }

  /**
   * Describe the partner sites: what each offers and where its page and agent
   * network live.
   *
   * :return: One entry per partner.
   */
  static partnerState() {
    return App.PARTNERS.map((partner) => ({
      id: partner.id,
      kind: partner.kind,
      name: partner.name,
      blurb: partner.blurb,
      page: `${partner.base}/`,
      network: `${partner.base}/${partner.network}`,
    }));
  }

  /**
   * Read the facts that only the page's HTML holds, with each link's address.
   *
   * :return: The facts by topic, each with its text and links.
   */
  pageFacts() {
    return App.factsIn(document);
  }

  /**
   * Read the page's facts from a document of the page: the page itself, or the copy
   * the action bridge fetches (bridge/bridge-actions.js).
   *
   * :param doc: The page's document.
   * :return: The facts by topic, each with its text and links.
   */
  static factsIn(doc) {
    const facts = {};
    for (const [topic, id] of Object.entries(App.FACTS)) {
      facts[topic] = App.fact(doc.querySelector(`#${id}`));
    }
    return facts;
  }

  /**
   * Read one page element's text and the address of each link in it.
   *
   * :param element: The element.
   * :return: The text and the links.
   */
  static fact(element) {
    const links = [];
    // textContent leaves out a link's address, so read each href too.
    for (const link of element.querySelectorAll("a")) {
      links.push({
        text: App.plain(link.textContent),
        href: link.href,
      });
    }
    return {
      text: App.plain(element.textContent),
      links: links,
    };
  }

  /**
   * Describe the itinerary: its version, each line and the total, as the page shows
   * them.
   *
   * :return: The itinerary as plain JSON.
   */
  itineraryState() {
    return {
      version: this.version,
      items: this.itineraryLines(),
      total: App.money(this.itineraryTotalCents()),
      totalCents: this.itineraryTotalCents(),
    };
  }

  /**
   * List the itinerary's lines in the order they were added.
   *
   * :return: One entry per line, with its id, kind, label, price, date and note.
   */
  itineraryLines() {
    const lines = [];
    for (const item of this.itinerary.values()) {
      lines.push({
        lineId: item.lineId,
        kind: item.kind,
        label: item.label,
        price: App.money(item.priceCents),
        priceCents: item.priceCents,
        date: item.date,
        note: item.note,
      });
    }
    return lines;
  }

  /**
   * Check trip details without changing anything.
   *
   * :param args: startDate, nights, travelers and budgetCents (0 means no budget).
   * :return: A refusal, or null when every value is valid.
   */
  checkTripDetails(args) {
    const start = App.parseDate(args.startDate);
    if (start === null) {
      return App.refusal("Give the trip start as a date, such as 2026-12-19.", "startDate");
    }
    const today = App.parseDate(App.today().date);
    const latest = App.addDays(today, App.MAX_AHEAD_DAYS);
    if (start < today) {
      return App.refusal("The trip cannot start in the past. Pick today or a later date.", "startDate");
    }
    if (start > latest) {
      return App.refusal(`The desk plans trips at most ${App.MAX_AHEAD_DAYS} days ahead.`, "startDate");
    }
    if (!Number.isInteger(args.nights) || args.nights < 1 || args.nights > App.MAX_NIGHTS) {
      return App.refusal(`Give the nights as a whole number from 1 to ${App.MAX_NIGHTS}.`, "nights");
    }
    if (!Number.isInteger(args.travelers) || args.travelers < 1 || args.travelers > App.MAX_TRAVELERS) {
      return App.refusal(`Give the travelers as a whole number from 1 to ${App.MAX_TRAVELERS}.`, "travelers");
    }
    if (!Number.isInteger(args.budgetCents) || args.budgetCents < 0 || args.budgetCents > 100000000) {
      return App.refusal("Give the budget in cents as a whole number, 0 for no budget.", "budgetCents");
    }
    // A new date range must still hold every line already in the itinerary.
    if (this.itinerary.size > 0) {
      const end = App.addDays(start, args.nights - 1);
      for (const item of this.itinerary.values()) {
        const date = App.parseDate(item.date);
        if (date < start || date > end) {
          return App.refusal(`The line "${item.label}" is on ${item.date}, outside the new trip dates. Remove it first, or pick dates that hold it.`, "startDate");
        }
      }
      if (args.budgetCents > 0 && this.itineraryTotalCents() > args.budgetCents) {
        return App.refusal(`The itinerary already costs ${App.money(this.itineraryTotalCents())}, over the new budget of ${App.money(args.budgetCents)}.`, "budgetCents");
      }
    }
    return null;
  }

  /**
   * Set the trip's dates, travelers and budget. Replaces any trip set before.
   *
   * :param args: startDate, nights, travelers and budgetCents (0 means no budget).
   * :return: {ok: true, trip} with the new version, or a refusal.
   */
  setTripDetails(args) {
    this.clearMessage(this.tripMessage);
    const refused = this.checkTripDetails(args);
    if (refused !== null) {
      this.showMessage(this.tripMessage, refused);
      return refused;
    }
    const start = App.parseDate(args.startDate);
    const end = App.addDays(start, args.nights - 1);
    this.trip = {
      startDate: App.formatDate(start),
      endDate: App.formatDate(end),
      nights: args.nights,
      travelers: args.travelers,
      budget: args.budgetCents > 0 ? App.money(args.budgetCents) : null,
      budgetCents: args.budgetCents,
    };
    this.version += 1;
    this.renderTrip();
    return { ok: true, trip: JSON.parse(JSON.stringify(this.trip)), version: this.version };
  }

  /**
   * Check one itinerary line without changing anything.
   *
   * :param args: kind, label, priceCents, date and note.
   * :return: A refusal, or null when every value is valid.
   */
  checkItem(args) {
    if (!App.KINDS.includes(args.kind)) {
      return App.refusal("Give the kind as stay, tour or meal.", "kind");
    }
    if (typeof args.label !== "string" || App.plain(args.label).length === 0) {
      return App.refusal("Give the line a short label, such as the room or tour name.", "label");
    }
    if (App.plain(args.label).length > 120) {
      return App.refusal("Keep the label to 120 characters or fewer.", "label");
    }
    if (!Number.isInteger(args.priceCents) || args.priceCents < 0 || args.priceCents > App.MAX_LINE_CENTS) {
      return App.refusal(`Give the price in cents as a whole number from 0 to ${App.MAX_LINE_CENTS}.`, "priceCents");
    }
    const date = App.parseDate(args.date);
    if (date === null) {
      return App.refusal("Give the date as YYYY-MM-DD, such as 2026-12-19.", "date");
    }
    const today = App.parseDate(App.today().date);
    if (date < today) {
      return App.refusal("The line cannot be in the past. Pick today or a later date.", "date");
    }
    if (this.trip !== null) {
      const start = App.parseDate(this.trip.startDate);
      const end = App.parseDate(this.trip.endDate);
      if (date < start || date > end) {
        return App.refusal(`The line's date must be inside the trip, ${this.trip.startDate} to ${this.trip.endDate}.`, "date");
      }
    }
    if (args.note !== undefined && (typeof args.note !== "string" || args.note.length > 300)) {
      return App.refusal("Keep the note to 300 characters or fewer.", "note");
    }
    if (this.trip !== null && this.trip.budgetCents > 0
      && this.itineraryTotalCents() + args.priceCents > this.trip.budgetCents) {
      return App.refusal(`Adding ${App.money(args.priceCents)} would pass the trip budget of ${this.trip.budget}.`, "priceCents");
    }
    return null;
  }

  /**
   * Add one line to the itinerary, with a price a partner site gave.
   *
   * :param args: kind, label, priceCents, date and note.
   * :return: {ok: true, itinerary} with the new version, or a refusal.
   */
  addItem(args) {
    this.clearMessage(this.addMessage);
    const refused = this.checkItem(args);
    if (refused !== null) {
      this.showMessage(this.addMessage, refused);
      return refused;
    }
    this.lineCounter += 1;
    const lineId = `L${this.lineCounter}`;
    this.itinerary.set(lineId, {
      lineId: lineId,
      kind: args.kind,
      label: App.plain(args.label),
      priceCents: args.priceCents,
      date: args.date,
      note: typeof args.note === "string" ? App.plain(args.note) : "",
    });
    this.version += 1;
    this.renderItinerary();
    return { ok: true, itinerary: this.itineraryState() };
  }

  /**
   * Remove one line from the itinerary.
   *
   * :param args: lineId.
   * :return: {ok: true, itinerary} with the new version, or a refusal.
   */
  removeItem(args) {
    this.clearMessage(this.addMessage);
    if (!this.itinerary.has(args.lineId)) {
      const refused = App.refusal(`The itinerary has no line "${args.lineId}".`, "lineId");
      this.showMessage(this.addMessage, refused);
      return refused;
    }
    this.itinerary.delete(args.lineId);
    this.version += 1;
    this.renderItinerary();
    return { ok: true, itinerary: this.itineraryState() };
  }

  /**
   * Check a trip confirmation without changing anything: the plan must hold at
   * least one line, the version must be the one the visitor saw, and the name must
   * be given.
   *
   * :param args: tripName and expectedVersion.
   * :return: A refusal, or the checked plan.
   */
  checkTrip(args) {
    if (typeof args.tripName !== "string" || App.plain(args.tripName).length === 0) {
      return App.refusal("Give the trip a name, such as Weekend in Marrow Point.", "tripName");
    }
    if (App.plain(args.tripName).length > 80) {
      return App.refusal("Keep the trip name to 80 characters or fewer.", "tripName");
    }
    if (this.itinerary.size === 0) {
      return App.refusal("The itinerary is empty. Add at least one stay, tour or meal first.", "expectedVersion");
    }
    if (args.expectedVersion !== this.version) {
      return App.refusal(`The plan changed since version ${args.expectedVersion}. Read the itinerary again and confirm the version you see now, ${this.version}.`, "expectedVersion");
    }
    return {
      ok: true,
      name: App.plain(args.tripName),
      trip: this.trip === null ? null : JSON.parse(JSON.stringify(this.trip)),
      items: this.itineraryLines(),
      total: App.money(this.itineraryTotalCents()),
      totalCents: this.itineraryTotalCents(),
      version: this.version,
    };
  }

  /**
   * Confirm the itinerary as a trip plan. Nothing is booked and no payment is
   * taken here: the visitor books each stay, tour or meal on the partner's own
   * site. Returns the trip with its reference code.
   *
   * :param args: tripName and expectedVersion.
   * :return: {ok: true, trip} with its code, or a refusal.
   */
  confirmTrip(args) {
    this.clearMessage(this.confirmMessage);
    const checked = this.checkTrip(args);
    if (checked.ok === false) {
      this.showMessage(this.confirmMessage, checked);
      return checked;
    }
    this.tripCounter += 1;
    this.latestTrip = {
      code: `MP-${String(this.tripCounter).padStart(4, "0")}`,
      name: checked.name,
      trip: checked.trip,
      items: checked.items,
      total: checked.total,
      totalCents: checked.totalCents,
      confirmedOn: App.today().date,
    };
    this.renderLatestTrip();
    return { ok: true, trip: JSON.parse(JSON.stringify(this.latestTrip)) };
  }

  /**
   * Render the trip panel from the current trip.
   */
  renderTrip() {
    if (this.trip === null) {
      this.tripSummary.textContent = "No trip set yet. Pick dates, travelers and a budget, or ask the assistant to plan one.";
      return;
    }
    const budget = this.trip.budget === null ? "no budget set" : `budget ${this.trip.budget}`;
    this.tripSummary.textContent = `${this.trip.travelers} traveler${this.trip.travelers === 1 ? "" : "s"}, ${this.trip.nights} night${this.trip.nights === 1 ? "" : "s"}, ${this.trip.startDate} to ${this.trip.endDate}, ${budget}.`;
  }

  /**
   * Render the itinerary list and total.
   */
  renderItinerary() {
    while (this.itineraryList.firstChild) {
      this.itineraryList.firstChild.remove();
    }
    if (this.itinerary.size === 0) {
      this.itineraryList.append(App.element("li", "Your itinerary is empty. Add a stay, a tour or a meal — ask the assistant what Marrow Point offers.", "empty"));
    }
    for (const item of this.itinerary.values()) {
      const row = App.element("li", undefined, "itinerary-line");
      const heading = App.element("div", undefined, "item-heading");
      heading.append(
        App.element("strong", `${item.label} `),
        App.element("span", `${item.kind} · ${item.date}`, "kind"),
      );
      const price = App.element("strong", App.money(item.priceCents));
      const actions = App.element("div", undefined, "item-actions");
      actions.append(App.button("Remove", `Remove ${item.label} from the itinerary`, this.removeFromButton.bind(this, item.lineId)));
      row.append(heading, App.element("p", item.note === "" ? "No note." : item.note), price, actions);
      this.itineraryList.append(row);
    }
    this.itineraryTotal.textContent = `Total: ${App.money(this.itineraryTotalCents())} (plan version ${this.version})`;
  }

  /**
   * Render the latest confirmed trip, if any.
   */
  renderLatestTrip() {
    if (this.latestTrip === null) {
      this.latestTripPanel.textContent = "No trip confirmed yet in this tab.";
      return;
    }
    const trip = this.latestTrip;
    const lines = trip.items.map((item) => `${item.label} (${item.kind}, ${item.date}, ${item.price})`).join("; ");
    this.latestTripPanel.textContent = `Trip ${trip.code} "${trip.name}" confirmed on ${trip.confirmedOn}: ${lines}. Total ${trip.total}. Book each item on its own site — nothing is booked here.`;
  }

  /**
   * Remove a line from the page's own button.
   *
   * :param lineId: The line to remove.
   */
  removeFromButton(lineId) {
    this.removeItem({ lineId: lineId });
  }

  /**
   * Handle the trip form: set the trip from the fields the visitor filled in.
   *
   * :param event: The submit event.
   */
  onTripSubmit(event) {
    event.preventDefault();
    const budgetDollars = this.tripBudget.value.trim();
    const result = this.setTripDetails({
      startDate: this.tripStart.value,
      nights: Number.parseInt(this.tripNights.value, 10),
      travelers: Number.parseInt(this.tripTravelers.value, 10),
      budgetCents: budgetDollars === "" ? 0 : Math.round(Number.parseFloat(budgetDollars) * 100),
    });
    this.showMessage(this.tripMessage, result);
    if (result.ok) {
      this.tripForm.reset();
    }
  }

  /**
   * Handle the add form: add one line from the fields the visitor filled in.
   *
   * :param event: The submit event.
   */
  onAddSubmit(event) {
    event.preventDefault();
    const result = this.addItem({
      kind: this.itemKind.value,
      label: this.itemLabel.value,
      priceCents: Math.round(Number.parseFloat(this.itemPrice.value || "0") * 100),
      date: this.itemDate.value,
      note: this.itemNote.value,
    });
    this.showMessage(this.addMessage, result);
    if (result.ok) {
      this.addForm.reset();
    }
  }

  /**
   * Handle the confirm form: confirm the itinerary under the name given.
   *
   * :param event: The submit event.
   */
  onConfirmSubmit(event) {
    event.preventDefault();
    const result = this.confirmTrip({
      tripName: this.tripName.value,
      expectedVersion: this.version,
    });
    this.showMessage(this.confirmMessage, result);
    if (result.ok) {
      this.confirmForm.reset();
    }
  }
}

// One page object, shared by the page, the actions module and the assistant mount.
App.page = new App();
// Start only on the site's page. The action bridge (bridge/bridge-actions.js) imports
// this file in a frame that has none of the page's elements.
if (typeof document !== "undefined" && document.querySelector("#trip-form")) {
  App.page.start();
}
