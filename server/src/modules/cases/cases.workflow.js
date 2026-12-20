const STAFF = ['case_officer', 'admin'];
const OWNER = ['family_reporter', 'org_partner'];

// Each status lists the statuses it may move to, and which roles may do it
const TRANSITIONS = {
  draft: [{ to: 'pending_verification', roles: OWNER }],
  rejected: [{ to: 'pending_verification', roles: OWNER }],
  pending_verification: [
    { to: 'verified', roles: STAFF },
    { to: 'rejected', roles: STAFF },
  ],
  verified: [{ to: 'active', roles: STAFF }],
  active: [{ to: 'located', roles: STAFF }],
  located: [
    { to: 'reunification_pending', roles: STAFF },
    { to: 'active', roles: STAFF },
  ],
  reunification_pending: [
    { to: 'closed', roles: STAFF },
    { to: 'located', roles: STAFF },
  ],
  closed: [],
};

function findTransition(from, to, role) {
  return (TRANSITIONS[from] || []).find((t) => t.to === to && t.roles.includes(role));
}

module.exports = { findTransition, STAFF };