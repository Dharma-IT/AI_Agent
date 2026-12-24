import { inCustomerService } from './inbox.js'

const start = Date.parse('2026-12-24T13:00:00-05:00')
const end = Date.parse('2026-12-26T09:00:00-05:00')

const text = `Hola! Nuestra oficina está cerrada por el momento. Regresaremos el 26 de diciembre a las 9:00 a.m. para atender su solicitud.

🚨 Si se trata de una emergencia, por favor comuníquese con su doctor.

💊 Medicamentos o dosis:
Si su consulta está relacionada con sus medicamentos o dosis, puede comunicarse directamente con el doctor en el portal de pacientes usando su correo y contraseña:
https://telehealth.dharmanutritionclinic.com/dharmanutritionclinic/login

Gracias por su paciencia!`

export function createHolidayResponder(send, eligible = inCustomerService) {
  const deliveries = new Map()
  let cleanup

  return async function respond(body, now = Date.now()) {
    if (!body || now < start || now >= end) return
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

    if (deliveries.has(contactId)) return deliveries.get(contactId)
    const signal = AbortSignal.timeout(Math.min(4000, end - now))
    if (!await eligible(contactId, signal)) return
    if (deliveries.has(contactId)) return deliveries.get(contactId)
    signal.throwIfAborted()
    cleanup ??= setTimeout(() => deliveries.clear(), end - now).unref()
    const pending = send({ contactId, channelId, text, signal }).then(() => {}, error => {
      deliveries.delete(contactId)
      throw error
    })
    deliveries.set(contactId, pending)
    return pending
  }
}
