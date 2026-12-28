import { inCustomerService } from './inbox.js'

const start = Date.parse('2026-12-31T13:00:00-05:00')
const end = Date.parse('2027-01-02T09:00:00-05:00')

const text = `Hola! Nuestra oficina está cerrada por el momento. Regresaremos el 2 de enero a las 9:00 a.m. para atender su solicitud.

🚨 Si se trata de una emergencia, por favor comuníquese con su doctor.

💊 Medicamentos o dosis:
Si su consulta está relacionada con sus medicamentos o dosis, puede comunicarse directamente con el doctor en el portal de pacientes usando su correo y contraseña:
https://telehealth.dharmanutritionclinic.com/dharmanutritionclinic/login

Gracias por su paciencia!`

const weekendText = text.replace(
  'Regresaremos el 2 de enero a las 9:00 a.m.',
  'Regresaremos el Lunes a las 8:00 a.m. EST',
)

function activeSchedule(now) {
  // Temporary events take priority over the recurring weekend schedule.
  if (now >= start && now < end) return { start, end, text }

  // Fixed EST (UTC-5), including during daylight saving time.
  const local = new Date(now - 5 * 60 * 60 * 1000)
  const day = local.getUTCDay()
  const hour = local.getUTCHours()
  if (!(day === 6 && hour >= 15 || day === 0 || day === 1 && hour < 7)) return
  const midnight = Date.UTC(local.getUTCFullYear(), local.getUTCMonth(), local.getUTCDate())
  const daysSinceSaturday = (day + 1) % 7
  const weekendStart = midnight - daysSinceSaturday * 86400000 + 20 * 3600000
  return { start: weekendStart, end: weekendStart + 40 * 3600000, text: weekendText }
}

export function createHolidayResponder(send, eligible = inCustomerService) {
  const windows = new Map()

  return async function respond(body, now = Date.now()) {
    for (const [key, window] of windows) {
      if (now >= window.end) windows.delete(key)
    }
    const schedule = activeSchedule(now)
    if (!body || !schedule) return
    const data = body.data || body
    const message = data.message || data.messages?.[0] || body.message || {}
    const event = String(body.event || body.eventName || body.type || data.event || '')
    const direction = [message.traffic, message.direction, data.traffic, data.direction,
      body.traffic, body.direction].filter(Boolean)
    if (direction.some(value => !/^(incoming|inbound)$/i.test(value))) return
    if (event && !/^(?:new[._ -]?)?(?:message[._ -]?(?:received|incoming)|incoming[._ -]?message)$/i.test(event)) return
    if (!event && !direction.length) return

    const contact = data.contact || body.contact || message.contact || {}
    const contactId = String(contact.id || contact.contactId || data.contactId ||
      body.contactId || message.contactId || '').trim()
    const channelId = message.channelId || message.channel?.id || data.channelId ||
      body.channelId || data.channel?.id || body.channel?.id || contact.channelId || contact.channel?.id
    if (!contactId || !channelId) return

    let deliveries = windows.get(schedule.start)?.deliveries
    if (deliveries?.has(contactId)) return deliveries.get(contactId)
    const signal = AbortSignal.timeout(Math.min(4000, schedule.end - now))
    if (!await eligible(contactId, signal)) return
    deliveries = windows.get(schedule.start)?.deliveries
    if (!deliveries) {
      deliveries = new Map()
      windows.set(schedule.start, { end: schedule.end, deliveries })
    }
    if (deliveries.has(contactId)) return deliveries.get(contactId)
    signal.throwIfAborted()
    const pending = send({ contactId, channelId, text: schedule.text, signal }).then(() => {}, error => {
      deliveries.delete(contactId)
      throw error
    })
    deliveries.set(contactId, pending)
    return pending
  }
}
