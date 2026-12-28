# respond.io starter

Use Node.js 24. No packages are required. Run npm start for the HTTP listener or npm test for mocked API tests.

Set RESPOND_API_TOKEN in your environment or .env.local for outbound requests. RESPONDIO_API_KEY is also accepted. Import the helpers from server/respondService.js in server-side code.

```js
import { getRespondContact, sendRespondTextMessage } from './server/respondService.js'

const contact = await getRespondContact(contactId)
await sendRespondTextMessage({ contactId, channelId, text: 'Hello' })
```

The module also supports updating contacts, sending images and videos, assigning and unassigning conversations, and closing conversations.


## Holiday auto-reply

Deploy with npm start. GET /health checks the listener on PORT or API_PORT (default 8787). Configure the respond.io New Incoming Message webhook at https://ai-agent-kc88.onrender.com/api/respond/webhook and set RESPOND_WEBHOOK_SIGNING_KEY in the service environment alongside RESPOND_API_TOKEN. Missing signing keys return 503 and invalid signatures return 401.

From Dec 31, 2026 at 1 PM EST through Jan 2, 2027 at 8:59 AM EST (ending at 9 AM exclusive), the first incoming message per contact triggers the Spanish notice in server/holiday.js on the same channel. The notice states that the office returns Jan 2 at 9 AM. The schedule uses server receipt time. No broadcast or backfill runs. Each instance tracks deliveries in RAM until the cutoff. Restarts or multiple instances can cause repeats. Failed sends return 502 to allow retries.

Contacts qualify through Customer Service (team 21225) or the shared CS and CS CUSTOM assignee list in server/inbox.js. Update that list when the saved filters change. Team lookup checks the first 100 workspace users. Unassigned contacts are skipped.

## Recurring weekend auto-reply

Every Saturday at 3 PM EST through Monday at 6:59 AM EST (ending at 7 AM exclusive), qualifying incoming CS messages receive the weekend notice: "Regresaremos el Lunes a las 8:00 a.m. EST". EST is fixed UTC-5 year-round. The emergency instruction and patient portal text are the same as the temporary notice.

The temporary event above remains configured separately and takes priority whenever active. Each contact receives at most one reply per schedule window per running instance, and can receive a new reply the following weekend. Delivery records are kept in RAM; restarts or multiple instances can cause repeats. Expired records are cleared on the next incoming webhook. Replies only occur in response to incoming messages; no scheduled broadcast is sent.
