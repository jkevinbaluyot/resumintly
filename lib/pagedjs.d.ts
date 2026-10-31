// pagedjs ships no types (and there is no @types/pagedjs), so this declares the parts the
// preview uses. Source: node_modules/pagedjs/src/polyfill/previewer.js, chunker/chunker.js
// and polisher/polisher.js (0.4.3).
declare module "pagedjs" {
  /** Stylesheets passed as text, keyed by the URL their relative links resolve against. */
  export type PagedStylesheet = { [url: string]: string };

  /** Splits content into pages inside `renderTo`, in a `div.pagedjs_pages`. */
  export class Chunker {
    /** The pages rendered so far. */
    pages: unknown[];
    /** How many pages were rendered. */
    total: number;
    /** Removes the pages and their resize observers and listeners. */
    removePages(fromIndex?: number): void;
    /** Removes the pages area; call `removePages()` first. */
    destroy(): void;
  }

  /** Parses the stylesheets and inserts the page styles into `document.head`. */
  export class Polisher {
    /** Removes the inserted page styles. */
    destroy(): void;
  }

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
