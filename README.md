# CraftMate AI

CraftMate helps a customer turn a handmade-project idea into a materials request. They can browse sample craft ideas or ask the Gemini agent to search the catalogue and suggest a project plan. The selected items go into a shared Jotai cart. The Orders page lets the single demo user view, edit, and delete submitted requests.

## Run in GitHub Codespaces

1. In the project terminal, run `npm install`.
2. Create your local environment file by running `cp .env.example .env`.
3. Open `.env` and replace the placeholder with your Gemini API key. Keep `.env` private; it is ignored by Git.
4. Start the AI server in one terminal: `npm run server`.
5. Open a second terminal and start React: `npm run dev -- --host 0.0.0.0`.
6. Open the forwarded Vite port shown by Codespaces.

The AI agent uses the Gemini Interactions API and a catalogue-search function. The browser calls the local Express endpoint; the Gemini key stays on the server. The default model is `gemini-3.5-flash-lite`; set `GEMINI_MODEL` in `.env` to use another model available to your key.

## Current project behaviour

- Craft ideas and materials are read from JSON files in `public/data` with Axios and `useEffect`.
- Jotai shares cart items, order requests, and flash messages between components.
- Orders are held in React/Jotai state for the current running session. They reset after a page refresh because this assessment version does not use a database.
- The estimated materials total is for display; the app does not process payment, reserve stock, or track on-hand stock.

## Assessment concepts shown

- React components and props
- `useState` and `useEffect`
- Controlled text, textarea, and checkbox inputs
- Axios reading JSON and calling an API
- Wouter routes
- Jotai shared state
- Create, read, update, and delete interactions on cart and order arrays
- Vanilla Bootstrap CSS classes
