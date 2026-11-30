# FurnitureOps Lite (Vite + React)

A small, standalone React app set up with **Vite**, for the INT252 practical
"Set up a React application using Vite and explore project structure, JSX
syntax, and functional component rendering". It is separate from the main
Next.js app and has its own dependencies.

## Run it

```bash
cd playground/vite-react
pnpm install
pnpm dev        # http://localhost:5173
pnpm build      # production build into dist/
```

## Project structure

```
playground/vite-react/
├── index.html              # the single HTML page; React mounts into <div id="root">
├── vite.config.js          # Vite + React plugin (JSX transform, Fast Refresh)
└── src/
    ├── main.jsx            # entry: createRoot(...).render(<App />)
    ├── App.jsx             # root component: state, derived list, composition
    ├── components/
    │   ├── FilterBar.jsx   # controlled inputs; state lifted up to App
    │   └── PieceCard.jsx   # props-driven card; conditional rendering
    ├── data/pieces.js      # plain ES module with sample data
    └── styles.css
```

## What it demonstrates

| Concept | Where |
| --- | --- |
| Vite dev server and build | `package.json` scripts, `vite.config.js` |
| Single Page Application, rendering into the DOM | `index.html`, `src/main.jsx` |
| JSX syntax and expressions | every `.jsx` file |
| Functional components and props | `PieceCard`, `FilterBar` |
| Lists with keys, conditional rendering | `App.jsx`, `PieceCard.jsx` |
| `useState`, derived state with `useMemo`, immutable updates | `App.jsx` |
| Lifting state up | `App` owns the filters; `FilterBar` only reports changes |

Compared with the Next.js app, this is client-side rendering only: no server
components, no file-based routing and no API routes.
