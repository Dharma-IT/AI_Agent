import { createServer } from 'node:http'
import { createHmac, timingSafeEqual } from 'node:crypto'
import { loadLocalEnv } from './env.js'
import { createHolidayResponder } from './holiday.js'
import { sendRespondTextMessage } from './respondService.js'

loadLocalEnv()
const respond = createHolidayResponder(sendRespondTextMessage)
const port = Number(process.env.PORT || process.env.API_PORT || 8787)

createServer(async (request, response) => {
  const path = request.url.split('?')[0]
  function reply(status) {
    response.writeHead(status)
    response.end()
  }

  if (request.method === 'GET' && path === '/health') return reply(200)
  if (request.method !== 'POST' || path !== '/api/respond/webhook') return reply(404)
  if (!process.env.RESPOND_WEBHOOK_SIGNING_KEY) return reply(503)

  try {
    const chunks = []
    let size = 0
    for await (const chunk of request) {
      size += chunk.length
      if (size > 1024 * 1024) return reply(413)
      chunks.push(chunk)
    }
    const raw = Buffer.concat(chunks)
    if (!isValidRespondWebhookRequest(request, raw)) return reply(401)
    const body = JSON.parse(raw.toString())
    try {
      await respond(body)
    } catch {
      console.error('Holiday reply failed. Check respond.io credentials and channel availability.')
      return reply(502)
    }
    reply(200)
  } catch {
    reply(400)
  }
}).listen(port, () => console.log('Listening on port', port))

function isValidRespondWebhookRequest(request, rawBody) {
  const signingKey = process.env.RESPOND_WEBHOOK_SIGNING_KEY

  if (!signingKey) return false

  const signature =
    request.headers['x-webhook-signature'] ||
    request.headers['x-respond-signature'] ||
    request.headers['respond-signature'] ||
    request.headers['x-signature']

  if (!signature || Array.isArray(signature)) {
    return false
  }

  return verifyWebhookSignature({
    signingKey,
    rawBody,
    signature,
  })
}

function verifyWebhookSignature({ signingKey, rawBody, signature }) {
  const normalizedSignature = normalizeSignature(signature)
  const keyCandidates = [Buffer.from(signingKey, 'utf8')]

  try {
    keyCandidates.push(Buffer.from(signingKey, 'base64'))
  } catch {
    // The signing key may be plain text rather than base64.
  }

  const digestEncodings = ['hex', 'base64']

  for (const key of keyCandidates) {
    for (const encoding of digestEncodings) {
      const expected = createHmac('sha256', key).update(rawBody).digest(encoding)

      if (constantTimeEquals(normalizedSignature, normalizeSignature(expected))) {
        return true
      }
    }
  }

  return false
}

function normalizeSignature(signature) {
  return String(signature || '').trim().replace(/^sha256=/i, '')
}

function constantTimeEquals(left, right) {
  const leftBuffer = Buffer.from(left)
  const rightBuffer = Buffer.from(right)

  return leftBuffer.length === rightBuffer.length && timingSafeEqual(leftBuffer, rightBuffer)
}



