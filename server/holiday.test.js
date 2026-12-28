import test from 'node:test'
import assert from 'node:assert/strict'
import { createHolidayResponder as createResponder } from './holiday.js'

const createHolidayResponder = send => createResponder(send, async () => true)

test('accept Customer Service members or either custom inbox filter', async t => {
  const previous = process.env.RESPOND_API_TOKEN
  process.env.RESPOND_API_TOKEN = 'test'
  t.after(() => {
    if (previous === undefined) delete process.env.RESPOND_API_TOKEN
    else process.env.RESPOND_API_TOKEN = previous
  })
  let assignee = null
  t.mock.method(globalThis, 'fetch', async url => url.includes('/space/user')
    ? Response.json({ items: [{ id: 1, team: { id: 21225 } }, { id: 2, team: { id: 99 } }] })
    : Response.json({ assignee }))
  const sent = []
  const respond = createResponder(async payload => sent.push(payload))
  for (assignee of [null, { id: 2 }, { id: 3 }, {}]) {
    await respond(incoming, start)
    assert.equal(sent.length, 0)
  }
  assignee = { id: 1 }
  await respond(incoming, start)
  assert.equal(sent.length, 1)
  for (const id of [456207, 811880, 985768]) {
    assignee = { id }
    await respond({ ...incoming, contact: { id: id + 1 } }, start)
  }
  assert.equal(sent.length, 4)
})

const incoming = { event: 'message.received', contact: { id: 42 }, message: { traffic: 'incoming', channelId: 7 } }
const start = Date.parse('2026-12-31T18:00Z')
const end = Date.parse('2027-01-02T14:00Z')

test('Eastern closure starts at 1 PM, includes 8:59 AM, stops at 9 AM, and does not recur', async () => {
  for (const now of [start - 1, start, end - 1, end, Date.parse('2027-12-25T12:00Z')]) {
    const sent = []
    await createHolidayResponder(async payload => sent.push(payload))(incoming, now)
    assert.equal(sent.length, Number(now === start || now === end - 1))
    if (sent.length) {
      assert.equal(sent[0].contactId, '42')
      assert.equal(sent[0].channelId, 7)
      assert.ok(sent[0].text.includes('Regresaremos el 2 de enero a las 9:00 a.m.'))
      assert.ok(sent[0].text.includes('https://telehealth.dharmanutritionclinic.com/dharmanutritionclinic/login'))
    }
  }
})

test('ignore outgoing or unrelated events and deduplicate concurrent deliveries per contact', async () => {
  const ids = []
  const respond = createHolidayResponder(async payload => ids.push(payload.contactId))
  await respond({ ...incoming, event: 'message.sent' }, start)
  await respond({ ...incoming, direction: 'outgoing' }, start)
  await respond({ ...incoming, event: 'contact.updated' }, start)
  assert.deepEqual(ids, [])
  await Promise.all([respond(incoming, start), respond(incoming, start)])
  await respond(incoming, end - 1)
  await respond({ data: { ...incoming, contact: { id: 43 } } }, start)
  assert.deepEqual(ids, ['42', '43'])
})

test('failed sends can retry', async () => {
  let attempts = 0
  const respond = createHolidayResponder(async () => {
    if (++attempts === 1) throw new Error('offline')
  })
  await assert.rejects(respond(incoming, start))
  await respond(incoming, start)
  assert.equal(attempts, 2)
})
