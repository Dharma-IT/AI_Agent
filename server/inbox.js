import { getRespondContact } from './respondService.js'

const customerServiceTeamId = '21225'
// CS and CS CUSTOM use the same explicit Assignee filter.
const customAssignees = new Set(['456207', '811880', '985768'])

export async function inCustomerService(contactId, signal) {
  const contact = await getRespondContact(contactId, signal)
  const assignee = contact?.assignee
  const id = String(assignee?.id ?? assignee ?? '')
  if (!/^[1-9]\d*$/.test(id)) return false
  if (customAssignees.has(id)) return true

  const token = process.env.RESPOND_API_TOKEN || process.env.RESPONDIO_API_KEY
  const response = await fetch('https://api.respond.io/v2/space/user?limit=100', {
    headers: { Authorization: `Bearer ${token}` },
    signal,
  })
  if (!response.ok) throw new Error('Unable to verify team membership')
  const { items } = await response.json()
  return items.some(user => String(user.id) === id && String(user.team?.id) === customerServiceTeamId)
}
