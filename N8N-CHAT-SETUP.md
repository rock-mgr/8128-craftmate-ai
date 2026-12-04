# CraftMate n8n chat setup

This patch adds a floating chat panel to the React app and a same-origin Express endpoint that forwards chat messages to n8n. It keeps the current Gemini craft planner unchanged.

## 1. Import the app patch

From the project root in Codespaces, unpack the ZIP and copy its contents into the project root, replacing the listed files when prompted. Keep your existing `.env`; do not replace it with `.env.example`.

## 2. Build the n8n workflow

Create a workflow with these nodes and connections:

1. **Webhook**
   - HTTP Method: `POST`
   - Path: `craftmate-chat`
   - Respond: `Using 'Respond to Webhook' node`
2. **AI Agent**
   - Prompt source: define below
   - Prompt: `={{ $('CraftMate Chat Webhook').item.json.body.chatInput }}`
   - System message: `You are CraftMate's friendly craft helper. Give concise, practical guidance about handmade projects and materials. The app's live product catalogue is not connected to this chat, so do not claim an item is in stock, quote catalogue prices, or invent product listings. For a project-specific sourced materials list, guide the customer to the AI craft planner. Keep advice beginner friendly and mention basic safety when relevant.`
3. **Google Gemini Chat Model** connected to the AI Agent's Chat Model input. Add your Gemini credential in n8n and choose an available model.
4. **Simple Memory** connected to the AI Agent's Memory input. Set its session key to `={{ $('CraftMate Chat Webhook').item.json.body.sessionId }}`. Use a modest context window (for example, 6 turns).
5. **Calculator** connected to the AI Agent's Tool input. This gives the agent a relevant tool for simple material quantity or cost arithmetic.
6. **Respond to Webhook** connected after the AI Agent
   - Respond With: `JSON`
   - Response Body: `={{ { reply: $json.output } }}`

Name the Webhook node exactly `CraftMate Chat Webhook` so the expressions resolve. If the n8n version presents different labels, keep the same input/output mapping: read `body.chatInput` and `body.sessionId`, then return JSON containing a string field named `reply`.

Use **Listen for Test Event** and the Webhook **Test URL** while checking the workflow. Once it works, publish/activate the workflow and copy its **Production URL**. The production URL is registered when the workflow is published.

## 3. Connect the app to n8n

Add this line to your existing `.env`, replacing the example URL with the n8n Production URL:

```env
N8N_CHAT_WEBHOOK_URL=https://your-n8n-host/webhook/craftmate-chat
```

Keep this URL in the server `.env`; do not put it in React source code. Restart the Express server after editing `.env`.

## 4. Start and check the demo

In separate Codespaces terminals:

```bash
docker start craftmate-db
npm run server
```

```bash
npm run dev -- --host 0.0.0.0
```

Open the forwarded Vite port, click **Ask CraftMate**, and send a simple craft question. The app sends `{ chatInput, sessionId }` to Express; Express calls n8n and returns `{ reply }`. Messages in one browser tab share the same n8n memory session.

## Demo scope

The chatbot is a separate n8n AI feature; the existing planner continues using its existing Gemini backend. The first chat version gives general craft guidance and does not query the live materials catalogue. The planner remains the feature for product-sourced materials and prices. Connecting the chat agent to catalogue data can be a later enhancement.
