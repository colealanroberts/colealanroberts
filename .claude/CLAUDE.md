# Photo galleries

Posts show photos with `PhotoGallery` (`src/components/PhotoGallery.astro`).

## Loading the first photo

Photos in a `list` gallery are lazy-loaded, as are all but the first in a `paging` gallery. That is
wrong for a photo people see without scrolling: it's usually the page's Largest Contentful Paint
(LCP), and lazy loading delays it.

When a gallery is at the top of a page, set `priority`:

```jsx
<PhotoGallery priority images={[{ src: "/photos/example.jpg", alt: "…" }]} />
```

Its first photo then gets `loading="eager"` and `fetchpriority="high"`. The rest stay lazy.

- Use it on one gallery per page at most, and only one visible without scrolling. Elsewhere it
  competes with more important downloads.
- To check, run `npm run build` and `npm run preview`, then Lighthouse's "LCP request discovery".
  The dev server's other performance warnings (minification, compression) don't apply to the built site.
