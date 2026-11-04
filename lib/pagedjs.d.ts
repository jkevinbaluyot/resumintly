// pagedjs ships no types (and there is no @types/pagedjs), so this declares the parts the
// preview uses. Source: node_modules/pagedjs/src/polyfill/previewer.js, chunker/chunker.js
// and polisher/polisher.js (0.4.3).
declare module "pagedjs" {
  /** Stylesheets passed as text, keyed by the URL their relative links resolve against. */
  export type PagedStylesheet = { [url: string]: string };

  /** One rendered page. Source: chunker/page.js. */
  export type Page = {
    /** The page's `div.pagedjs_page`. */
    element: HTMLElement;
    /** The page's `div.pagedjs_page_content`: its content box, with overflow in columns to its right. */
    area?: HTMLElement;
    /** Holds the page's content; a blank page Paged.js adds has none. */
    wrapper?: HTMLElement;
    /** Stops the page's resize observer and scroll listener. */
    removeListeners(): void;
  };

  /** Splits content into pages inside `renderTo`, in a `div.pagedjs_pages`. */
  export class Chunker {
    /** The pages rendered so far, in order. */
    pages: Page[];
    /** How many pages were rendered. */
    total: number;
    /** The `div.pagedjs_pages`, once a split has got as far as making it. */
    pagesArea?: HTMLElement;
    /** Removes the pages and their resize observers and listeners. */
    removePages(fromIndex?: number): void;
    /** Removes the pages area; call `removePages()` first. Throws if there is no `pagesArea`. */
    destroy(): void;
  }

  /** Parses the stylesheets and inserts the page styles into `document.head`. */
  export class Polisher {
    /** Its first inserted `<style>`, once a split has got as far as inserting them. */
    styleEl?: HTMLStyleElement;
    /** Removes the inserted page styles. Throws if there is no `styleEl`. */
    destroy(): void;
  }

  /** Lays out one page. Source: chunker/layout.js. */
  export type Layout = {
    /**
     * How far past the content box's right edge content counts as overflowing into the
     * next column, in px. Measured in CSS pixels, unlike the page's boxes when zoomed.
     */
    gap: number;
  };

  /** Where a page starts: `offset` characters into `node` if it's a text. Source: chunker/breaktoken.js. */
  export type BreakToken = {
    node: Node;
    /** Absent on a page that starts at the start of the content. */
    offset?: number;
    /** Whether a page breaking here hasn't moved on from `other`. Skips the offsets if either is 0. */
    equals(other: BreakToken | undefined): boolean;
  };

  /**
   * A layout hook set: a subclass's methods named after hooks (e.g. `onOverflow`) run on
   * every split. Source: modules/handler.js, chunker/layout.js.
   */
  export class Handler {
    constructor(chunker: Chunker, polisher: Polisher, caller: unknown);
    /**
     * Runs as a page is laid out: `overflow` runs from where the page breaks to the end of
     * `rendered`, within the page's content box `bounds`, and is undefined when the content
     * fits. Returning a range breaks there instead.
     */
    onOverflow?(overflow: Range | undefined, rendered: Element, bounds: DOMRectReadOnly): Range | undefined;
    /** Runs before a split parses `content`, the element it was given to paginate. */
    beforeParsed?(content: Element): void;
    /** Runs when a split has laid out all its `pages`. Throwing rejects the split's `preview()`. */
    afterRendered?(pages: Page[]): void;
    /**
     * Runs once a page's next start is worked out, before Paged.js uses it, so changing
     * `breakToken` changes where the next page starts. `breakToken` is undefined when it can't
     * tell one, and `overflow` when the page breaks before a node instead of overflowing.
     */
    onBreakToken?(breakToken: BreakToken | undefined, overflow: Range | undefined): void;
    /** Runs once a page's overflow is cut from `rendered`, into `removed`, and a broken word's hyphen is added. */
    afterOverflowRemoved?(removed: DocumentFragment, rendered: Element, layout: Layout): void;
    /** Runs as a page's layout starts, into `wrapper`, from the break `breakToken`. */
    onPageLayout?(wrapper: Element, breakToken: BreakToken, layout: Layout): void;
    /** Runs once a page is laid out and is listening for resizes. */
    afterPageLayout?(pageElement: Element, page: Page, breakToken: unknown): void;
  }

  /** Adds handlers for every later split. Module-wide: register each handler once. */
  export function registerHandlers(...handlers: (typeof Handler)[]): void;

  /** Every handler run on a split: Paged.js's own, then the registered ones. Source: utils/handlers.js. */
  export const registeredHandlers: (typeof Handler)[];

  export class Previewer {
    chunker: Chunker;
    polisher: Polisher;
    /**
     * Paginates `content` into `renderTo`. Without `stylesheets` it removes and parses
     * every stylesheet in the document, so always pass them.
     */
    preview(content: Element, stylesheets: PagedStylesheet[], renderTo: Element): Promise<Chunker>;
  }
}
