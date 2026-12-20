const STAFF_ROLES = ['case_officer', 'admin'];

function initials(name) {
  return name.split(' ').filter(Boolean).map((p) => p[0].toUpperCase() + '.').join(' ');
}

function ageRange(age) {
  if (age === null || age === undefined) return null;
  const start = Math.floor(age / 5) * 5;
  return `${start}-${start + 4}`;
}

function serializeCase(c, viewer = null) {
  const isStaff = viewer && STAFF_ROLES.includes(viewer.role);
  const isOwner = viewer && viewer.id === c.reporter_id;

  // Public view: privacy-safe fields only
  if (!isStaff && !isOwner) {
    const base = {
      reference_no: c.reference_no,
      status: c.status,
      last_seen_city: c.last_seen_city,
      age_range: ageRange(c.age),
      gender: c.gender,
    };
    if (c.privacy_level === 'public') {
      base.name = c.full_name;
      base.last_seen_area = c.last_seen_area;
    } else {
      base.name = initials(c.full_name);
    }
    return base;
  }

  // Owner or staff: full record
  return c;
}

module.exports = { serializeCase, ageRange };