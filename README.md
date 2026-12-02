# CraftMate AI

CraftMate helps a customer turn a handmade-project idea into a materials request. A customer can browse sample craft ideas or choose a colour, occasion, and theme for the AI planner. The Gemini agent searches the materials catalogue and returns a project plan, suggested materials, and quantities. The customer can review the recommendations, adjust the cart, and submit an order request.

## Run in GitHub Codespaces

1. Start MariaDB using the setup from Paul's lesson. In a Codespace where the MariaDB service is installed, run `sudo service mariadb start`.
2. Create the CraftMate database and sample catalogue by running `mysql -u root -p < database/schema.sql` in the project terminal, or open `database/schema.sql` with the MySQL/MariaDB extension and execute it. The SQL creates the database, tables, relationships, and sample materials.
3. Keep your existing `.env` file and add the database settings shown in `.env.example`; do not overwrite a file that already contains your Gemini API key. If `.env` does not exist yet, copy `.env.example` to `.env`, then set the MariaDB username/password and Gemini API key. Keep `.env` private; it is ignored by Git.
4. Install the project dependencies with `npm install`.
5. Start the Express API in one terminal with `npm run server`.
6. Start React in a second terminal with `npm run dev -- --host 0.0.0.0`.
7. Open the forwarded Vite port shown by Codespaces.

The browser calls the Express API through the Vite proxy. The Gemini key and database connection remain on the server.

## Current behaviour

- Sample craft ideas are read from `public/data/craftIdeas.json`.
- Materials are read from the MariaDB `products` table. The AI agent searches that same catalogue before recommending items.
- The React planner sends three guided selections—colour, occasion, and theme—to the Express AI endpoint.
- Jotai holds cart and order arrays in the React app. Express saves orders and their items in MariaDB, and the Orders page loads them back from the database.
- Order totals are calculated on the server from the catalogue prices. There is no on-hand stock, payment, or login.

## Assessment requirements shown

- **React application:** `src/main.jsx`, `src/App.jsx`, and the page and component files.
- **Form inputs:** the planner selects and the order request/edit forms.
- **CRUD:** submit an order, read saved orders, edit the order and materials, and delete an order.
- **Array state:** Jotai holds the order array; the frontend adds with spread syntax, updates with `map`, and removes with `filter` after the API confirms the database change.
- **Backend:** Express endpoints use a MariaDB connection pool and service functions. The order and order-item tables are related with foreign keys.

Important backend service functions include JSDoc `@param` and `@returns` comments describing their actual data.
