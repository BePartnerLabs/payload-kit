import type { Access } from 'payload'

/**
 * Who may enter the admin panel, by the same rule as Payload: the `access.admin` of the
 * user's collection or, without one, being in the collection of `admin.user`. A session
 * is not enough: in a store the customers have one too.
 */
export const adminOnly: Access = async ({ req }) => {
  const { user, payload } = req
  if (!user) return false
  const admin = payload.collections[user.collection]?.config.access.admin
  // Payload 4 also passes the collection's slug; in 3 it is ignored.
  const args = { req, slug: user.collection }
  return admin ? Boolean(await admin(args)) : user.collection === payload.config.admin.user
}
