# respond.io starter

Use Node.js 24. No packages are required. Run npm start for the HTTP listener or npm test for mocked API tests.

Set RESPOND_API_TOKEN in your environment or .env.local for outbound requests. RESPONDIO_API_KEY is also accepted. Import the helpers from server/respondService.js in server-side code.

```js
import { getRespondContact, sendRespondTextMessage } from './server/respondService.js'

const contact = await getRespondContact(contactId)
await sendRespondTextMessage({ contactId, channelId, text: 'Hello' })
```

The module also supports updating contacts, sending images and videos, assigning and unassigning conversations, and closing conversations.

The listener uses PORT or API_PORT, defaulting to 8787. GET /health checks availability. To receive events, set RESPOND_WEBHOOK_SIGNING_KEY and point respond.io to your public HTTPS URL ending in /api/respond/webhook. POST requests return 503 without a key, 401 for invalid signatures and 200 for verified events. The listener discards the payload and sends no automatic replies.
