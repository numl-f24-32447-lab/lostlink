const pool = require('../../config/db');
const ApiError = require('../../utils/ApiError');
const { logAudit } = require('../../utils/audit');
const { makeReferenceNo } = require('../../utils/refNumber');
const { serializeCase } = require('../../utils/serializeCase');

async function createCase(user, data, ip) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const result = await client.query(
      `INSERT INTO cases (reporter_id, full_name, gender, age, height_cm, hair_color, eye_color,
         marks, clothing, last_seen_at, last_seen_city, last_seen_area, lat, lng,
         description, privacy_level, status)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,'draft')
       RETURNING *`,
      [user.id, data.full_name, data.gender, data.age, data.height_cm, data.hair_color,
       data.eye_color, data.marks, data.clothing, data.last_seen_at, data.last_seen_city,
       data.last_seen_area, data.lat, data.lng, data.description, data.privacy_level]
    );
    const created = result.rows[0];

    const ref = makeReferenceNo(created.id);
    await client.query('UPDATE cases SET reference_no = $1 WHERE id = $2', [ref, created.id]);
    created.reference_no = ref;

    for (const c of data.contacts) {
      await client.query(
        `INSERT INTO case_contacts (case_id, name, relationship, phone, email, is_guardian,
           consent_given, consent_at)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8)`,
        [created.id, c.name, c.relationship, c.phone, c.email, c.is_guardian,
         c.consent_given, c.consent_given ? new Date() : null]
      );
    }

    await client.query(
      `INSERT INTO case_status_history (case_id, from_status, to_status, changed_by, remarks)
       VALUES ($1, NULL, 'draft', $2, 'Case created')`,
      [created.id, user.id]
    );

    await logAudit(client, {
      userId: user.id, action: 'CASE_CREATED', entityType: 'case',
      entityId: created.id, newValue: { reference_no: ref }, ip,
    });

    await client.query('COMMIT');
    return serializeCase(created, user);
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

async function getCase(user, id) {
  const result = await pool.query('SELECT * FROM cases WHERE id = $1 AND deleted_at IS NULL', [id]);
  const c = result.rows[0];
  if (!c) throw new ApiError(404, 'Case not found');

  const isStaff = ['case_officer', 'admin'].includes(user.role);
  if (!isStaff && c.reporter_id !== user.id) {
    throw new ApiError(403, 'You do not have access to this case');
  }
  return serializeCase(c, user);
}

module.exports = { createCase, getCase };