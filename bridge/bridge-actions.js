// The actions this site shares with other agent sites, through its action bridge.
// bridge/agent-manifest.json loads this module in the bridge frame, which has no
// Travel Desk page. So it reads the town facts from the page's HTML and the partner
// list from the page's own data. The read has the name the page's own action has
// (site-actions.js), so the network's instructions fit both.
//
// It shares only public facts: today's date, the town facts and the partner sites.
// The visitor's trip and itinerary stay on their own page and are never shared.
import { App } from "../script.js";
// Parsing a page needs the runtime's Trusted Types policy where the site turns them on.
import { trustedHtml } from "../runtime/trusted-types.js";

/**
 * Shares one read with any agent site that calls this site's network: today, the
 * town facts with partner links, and the partner sites. A partner's agent calls it
 * from the partner's page. The read runs here, in a hidden frame on this site's
 * origin.
 */
class BridgeActions {
  /**
   * The read returns only facts the public page already shows, so any site may call
   * it. It never returns the visitor's trip or itinerary.
   */
  static CALLERS = ["*"];

  /**
   * The site's page, next to this folder.
   */
  static PAGE = new URL("../index.html", import.meta.url).href;

  /**
   * Register the shared read with the bridge's registry.
   *
   * :param actions: The runtime registry facade with a register(definition) method.
   */
  static registerActions(actions) {
    actions.register(BridgeActions.readStateAction());
  }

  /**
   * Describe the shared read of today, the town facts and the partner sites.
   *
   * :return: The action definition.
   */
  static readStateAction() {
    return {
      name: "get_town_state",
      description: "Read today's date, the town facts with links (about Marrow Point, getting there, what this desk does) and the partner sites (what each offers and its page and network address). Changes nothing. Call it before answering about any of these.",
      effect: "read",
      availability: "bridge",
      callerOrigins: BridgeActions.CALLERS,
      inputSchema: {
        type: "object",
        properties: {},
        additionalProperties: false,
      },
      execute: BridgeActions.readState,
    };
  }

  /**
   * Read today, the town facts from the page's HTML and the partner list.
   *
   * :return: A promise of today, the page's facts and the partners.
   */
  static async readState() {
    const page = await BridgeActions.readPage(BridgeActions.PAGE);
    return {
      today: App.today(),
      pageFacts: App.factsIn(page),
      partners: App.partnerState(),
    };
  }

  /**
   * Fetch one of the site's pages and parse it, so its facts can be read as on the page.
   *
   * :param url: The page's address.
   * :return: A promise of the parsed document, with links resolved against the page.
   * :raises Error: When there is no DOMParser, or the page cannot be read.
   */
  static async readPage(url) {
    // Check first: Node has fetch but no DOMParser, so a test never sends a real request.
    if (typeof DOMParser === "undefined") {
      throw new Error("Reading the site's page needs a browser.");
    }
    const response = await fetch(url);
    if (!response.ok) {
      throw new Error(`The site's page answered ${response.status}.`);
    }
    const page = new DOMParser().parseFromString(trustedHtml(await response.text()), "text/html");
    // A parsed page resolves links against this frame's address. A base element makes
    // them resolve against the page's own address, as they do on the page.
    const base = page.createElement("base");
    base.href = url;
    page.head.prepend(base);
    return page;
  }
}

export const registerActions = BridgeActions.registerActions;
