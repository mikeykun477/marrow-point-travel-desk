// Registers Marrow Point Travel Desk's operations with the agent runtime.
// agent-manifest.json loads this module through "actions.module". Only the names in
// "actions.agentTools" become model tools, called website_<name>.
//
// Each action wraps a method on App.page, the page object script.js exports, so the
// assistant and the page's own buttons share one set of rules. This module imports
// script.js by the same URL index.html loads it from, so both use the same page state.
import { App } from "./script.js";

/**
 * Describes the Travel Desk page's operations as actions the agents can call.
 *
 * The runtime checks arguments against inputSchema before execute runs, and asks the
 * visitor to confirm "irreversible" actions first. Operations refuse bad input by
 * returning {ok: false, reason, field} and change nothing then.
 */
class SiteActions {
  /**
   * Register every site action with the runtime.
   *
   * :param actions: The runtime registry facade with a register(definition) method.
   */
  static registerActions(actions) {
    actions.register(SiteActions.readStateAction());
    actions.register(SiteActions.setTripDetailsAction());
    actions.register(SiteActions.addToItineraryAction());
    actions.register(SiteActions.removeFromItineraryAction());
    actions.register(SiteActions.confirmItineraryAction());
  }

  /**
   * Describe the read action that returns the page's data and current state.
   *
   * :return: The action definition.
   */
  static readStateAction() {
    return {
      name: "get_town_state",
      description: "Read today's date, the town facts with partner links, the partner sites (what each offers and its page and network address), the trip (dates, nights, travelers, budget), the itinerary with its version, lines and total, and the latest confirmed trip in this tab. Call it before answering about any of these, and again in each turn that needs it: the visitor can also use the page.",
      effect: "read",
      inputSchema: {
        type: "object",
        properties: {},
        additionalProperties: false,
      },
      execute: SiteActions.readState,
    };
  }

  /**
   * Return a fresh copy of the page state.
   *
   * :return: The page state as plain JSON data.
   */
  static readState() {
    return App.page.getState();
  }

  /**
   * Describe the write that sets the trip's dates, travelers and budget.
   *
   * :return: The action definition.
   */
  static setTripDetailsAction() {
    return {
      name: "set_trip_details",
      description: "Call it only when the visitor asks to set or change the trip. Sets the start date, nights (1 to 7), travelers (1 to 8) and budget in cents (0 means no budget). Returns the trip with its new version, or ok false with a reason. It refuses dates in the past, dates more than 180 days ahead, and a new range or budget that no longer holds the lines already in the itinerary.",
      effect: "write",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: ["startDate", "nights", "travelers", "budgetCents"],
        properties: {
          startDate: {
            type: "string",
            format: "date",
            description: "The trip start as YYYY-MM-DD, from the visitor or worked out from today.",
          },
          nights: {
            type: "integer",
            minimum: 1,
            maximum: 7,
            description: "How many nights the trip lasts.",
          },
          travelers: {
            type: "integer",
            minimum: 1,
            maximum: 8,
            description: "How many travelers.",
          },
          budgetCents: {
            type: "integer",
            minimum: 0,
            maximum: 100000000,
            description: "The budget in cents: $600 is 60000. Use 0 for no budget.",
          },
        },
      },
      execute: SiteActions.setTripDetails,
    };
  }

  /**
   * Set the trip through the page's own operation.
   *
   * :param args: The validated arguments with startDate, nights, travelers and budgetCents.
   * :return: The updated trip, or a refusal.
   */
  static setTripDetails(args) {
    return App.page.setTripDetails(args);
  }

  /**
   * Describe the write that adds one line to the itinerary.
   *
   * :return: The action definition.
   */
  static addToItineraryAction() {
    return {
      name: "add_to_itinerary",
      description: "Call it only when the visitor asks to add something to the plan. Adds one line: a stay, a tour or a meal, with the label and price a partner site gave and the date it happens. The price is in cents: $145.00 is 14500. The date must be inside the trip when one is set. Returns the itinerary with its new version and total, or ok false with a reason. It refuses a line that would pass the trip budget.",
      effect: "write",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: ["kind", "label", "priceCents", "date"],
        properties: {
          kind: {
            type: "string",
            enum: ["stay", "tour", "meal"],
            description: "What kind of line this is: a stay, a tour or a meal.",
          },
          label: {
            type: "string",
            maxLength: 120,
            description: "The line's label, such as the room, tour or dish name the partner site gave.",
          },
          priceCents: {
            type: "integer",
            minimum: 0,
            maximum: 1000000,
            description: "The price in cents, from the partner site's answer: $145.00 is 14500.",
          },
          date: {
            type: "string",
            format: "date",
            description: "The date the line happens, as YYYY-MM-DD, inside the trip when one is set.",
          },
          note: {
            type: "string",
            maxLength: 300,
            description: "A short note, such as breakfast included. Leave it out when there is none.",
          },
        },
      },
      execute: SiteActions.addToItinerary,
    };
  }

  /**
   * Add a line through the page's own itinerary operation.
   *
   * :param args: The validated arguments with kind, label, priceCents, date and note.
   * :return: The updated itinerary, or a refusal.
   */
  static addToItinerary(args) {
    return App.page.addItem(args);
  }

  /**
   * Describe the write that removes one line from the itinerary.
   *
   * :return: The action definition.
   */
  static removeFromItineraryAction() {
    return {
      name: "remove_from_itinerary",
      description: "Call it only when the visitor asks to remove something from the plan. Removes one line by its lineId from website_get_town_state. Returns the itinerary with its new version and total, or ok false with a reason.",
      effect: "write",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: ["lineId"],
        properties: {
          lineId: {
            type: "string",
            maxLength: 20,
            description: "The line's id from website_get_town_state, such as L1.",
          },
        },
      },
      execute: SiteActions.removeFromItinerary,
    };
  }

  /**
   * Remove a line through the page's own itinerary operation.
   *
   * :param args: The validated arguments with lineId.
   * :return: The updated itinerary, or a refusal.
   */
  static removeFromItinerary(args) {
    return App.page.removeItem(args);
  }

  /**
   * Describe the irreversible confirmation that gives the plan a trip code.
   *
   * :return: The action definition.
   */
  static confirmItineraryAction() {
    return {
      name: "confirm_itinerary",
      description: "Confirm the itinerary as a trip plan and give it a reference code. First ask for the trip name. In the turn you call it, first call website_get_town_state and wait for its result: this needs its current version, and results from earlier turns are not kept. The browser asks the visitor to confirm. The site refuses a stale expectedVersion and an empty itinerary. Returns the trip with its code. Nothing is booked and no payment is taken here: each stay, tour or meal is booked on its own site.",
      effect: "irreversible",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: ["tripName", "expectedVersion"],
        properties: {
          tripName: {
            type: "string",
            maxLength: 80,
            description: "The name the visitor gave the trip.",
          },
          expectedVersion: {
            type: "integer",
            minimum: 0,
            description: "The latest itinerary version in this turn: from website_get_town_state, or from an itinerary change made after that read.",
          },
        },
      },
      execute: SiteActions.confirmItinerary,
    };
  }

  /**
   * Confirm the itinerary through the same operation the page's own form uses.
   *
   * :param args: The validated, visitor-confirmed arguments.
   * :return: The trip receipt, or {ok: false, reason} when the site refuses it.
   * :raises Error: Only on an unexpected failure; the runtime then reports "unknown".
   */
  static confirmItinerary(args) {
    return App.page.confirmTrip(args);
  }
}

// The runtime calls the module's registerActions export.
export const registerActions = SiteActions.registerActions;
