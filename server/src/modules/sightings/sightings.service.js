const pool = require('../../config/db');
const ApiError = require('../../utils/ApiError');
const { logAudit } = require('../../utils/audit');
const { notify } = require('../../utils/notify');

async function createSighting(ref, user, data, ip) {
  if (!user && !data.reporter_contact) {
    throw new ApiError(400, 'Contact details are required for anonymous sightings');
  }

  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const found = await client.query(
      `SELECT id, reference_no, assigned_officer_id FROM cases
       WHERE reference_no = $1 AND deleted_at IS NULL
         AND status IN ('active','located') AND privacy_level IN ('public','limited')`,
      [ref]);
    const c = found.rows[0];
    if (!c) throw new ApiError(404, 'Case not found');

    const result = await client.query(
      `INSERT INTO sightings (case_id, reporter_id, reporter_name, reporter_contact,
         seen_at, city, area, lat, lng, notes, status)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,'new') RETURNING id, status, created_at`,
      [c.id, user ? user.id : null, data.reporter_name, data.reporter_contact,
       data.seen_at, data.city, data.area, data.lat, data.lng, data.notes]);
    const s = result.rows[0];

    await client.query(
      `INSERT INTO sighting_status_history (sighting_id, from_status, to_status, changed_by, remarks)
       VALUES ($1, NULL, 'new', $2, 'Sighting submitted')`,
      [s.id, user ? user.id : null]);

    await logAudit(client, {
      userId: user ? user.id : null, action: 'SIGHTING_CREATED', entityType: 'sighting',
      entityId: s.id, newValue: { case_id: c.id }, ip });

    if (c.assigned_officer_id) {
      await notify(client, c.assigned_officer_id, `New sighting on ${c.reference_no}`,
        `A sighting was reported in ${data.city}.`, `/sightings/${s.id}`);
    }

    await client.query('COMMIT');
    return { id: s.id, case_reference: c.reference_no, status: s.status };
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

async function listSightings(user, q) {
  const page = Math.max(parseInt(q.page) || 1, 1);
  const limit = Math.min(parseInt(q.limit) || 10, 50);
  const where = ['s.deleted_at IS NULL'];
  const params = [];

  // Volunteers only see their own sightings; staff see all
  if (user.role === 'volunteer') {
    params.push(user.id);
    where.push(`s.reporter_id = $${params.length}`);
  }
  if (q.status) { params.push(q.status); where.push(`s.status = $${params.length}`); }
  if (q.case_id && !Number.isNaN(parseInt(q.case_id))) {
    params.push(parseInt(q.case_id));
    where.push(`s.case_id = $${params.length}`);
  }
  const whereSql = where.join(' AND ');

  const total = await pool.query(
    `SELECT COUNT(*)::int AS count FROM sightings s WHERE ${whereSql}`, params);
  const rows = await pool.query(
    `SELECT s.*, c.reference_no FROM sightings s JOIN cases c ON c.id = s.case_id
     WHERE ${whereSql} ORDER BY s.created_at DESC
     LIMIT ${limit} OFFSET ${(page - 1) * limit}`, params);

  return { rows: rows.rows, meta: { page, limit, total: total.rows[0].count } };
}

const TRANSITIONS = {
  new: ['under_review'],
  under_review: ['credible', 'rejected', 'escalated'],
  needs_info: ['under_review'],
  escalated: ['credible', 'rejected'],
  credible: [],
  rejected: [],
};

async function assertVerifiedStaff(client, user) {
  if (user.role === 'case_officer') {
    const v = await client.query('SELECT verification_status FROM users WHERE id = $1', [user.id]);
    if (v.rows[0].verification_status !== 'verified') {
      throw new ApiError(403, 'Your account is not verified yet');
    }
  }
}

async function changeStatus(user, id, toStatus, remarks, ip) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await assertVerifiedStaff(client, user);

    const found = await client.query(
      `SELECT s.*, c.reference_no, c.reporter_id AS case_reporter_id
       FROM sightings s JOIN cases c ON c.id = s.case_id
       WHERE s.id = $1 AND s.deleted_at IS NULL FOR UPDATE OF s`, [id]);
    const s = found.rows[0];
    if (!s) throw new ApiError(404, 'Sighting not found');

    if (!(TRANSITIONS[s.status] || []).includes(toStatus)) {
      throw new ApiError(409, `Cannot change status from ${s.status} to ${toStatus}`);
    }
    if (toStatus === 'rejected' && !remarks) {
      throw new ApiError(400, 'Remarks are required when rejecting a sighting');
    }

    await client.query(
      'UPDATE sightings SET status = $1, reviewed_by = $2, updated_at = NOW() WHERE id = $3',
      [toStatus, user.id, id]);
    await client.query(
      `INSERT INTO sighting_status_history (sighting_id, from_status, to_status, changed_by, remarks)
       VALUES ($1,$2,$3,$4,$5)`, [id, s.status, toStatus, user.id, remarks || null]);
    await logAudit(client, {
      userId: user.id, action: 'SIGHTING_STATUS_CHANGED', entityType: 'sighting', entityId: id,
      oldValue: { status: s.status }, newValue: { status: toStatus, remarks }, ip });

    if (toStatus === 'credible') {
      // Add a public update to the case timeline (no reporter details)
      await client.query(
        'INSERT INTO case_updates (case_id, author_id, message) VALUES ($1,$2,$3)',
        [s.case_id, user.id, `A sighting was verified as credible near ${s.area || s.city}.`]);

      // Notify the case reporter and everyone watching the case
      const watchers = await client.query('SELECT user_id FROM case_watchers WHERE case_id = $1', [s.case_id]);
      const recipients = new Set(watchers.rows.map((w) => w.user_id));
      recipients.add(s.case_reporter_id);
      for (const uid of recipients) {
        await notify(client, uid, `Credible sighting on ${s.reference_no}`,
          `A sighting near ${s.area || s.city} has been verified.`, `/cases/${s.case_id}`);
      }
    }

    await client.query('COMMIT');
    return { id, from_status: s.status, to_status: toStatus };
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

async function requestInfo(user, id, message, ip) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await assertVerifiedStaff(client, user);

    const found = await client.query(
      `SELECT s.*, c.reference_no FROM sightings s JOIN cases c ON c.id = s.case_id
       WHERE s.id = $1 AND s.deleted_at IS NULL FOR UPDATE OF s`, [id]);
    const s = found.rows[0];
    if (!s) throw new ApiError(404, 'Sighting not found');
    if (s.status !== 'under_review') {
      throw new ApiError(409, 'Information can only be requested while a sighting is under review');
    }

    const req = await client.query(
      `INSERT INTO info_requests (sighting_id, requested_by, message) VALUES ($1,$2,$3) RETURNING id`,
      [id, user.id, message]);

    await client.query('UPDATE sightings SET status = $1, updated_at = NOW() WHERE id = $2', ['needs_info', id]);
    await client.query(
      `INSERT INTO sighting_status_history (sighting_id, from_status, to_status, changed_by, remarks)
       VALUES ($1,'under_review','needs_info',$2,$3)`, [id, user.id, message]);
    await logAudit(client, {
      userId: user.id, action: 'INFO_REQUESTED', entityType: 'sighting', entityId: id, ip });

    if (s.reporter_id) {
      await notify(client, s.reporter_id, `More information needed on ${s.reference_no}`,
        message, `/sightings/${id}`);
    }

    await client.query('COMMIT');
    return {
      info_request_id: req.rows[0].id,
      reporter_has_account: Boolean(s.reporter_id),
      reporter_contact: s.reporter_id ? null : s.reporter_contact,
    };
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

async function respondToInfoRequest(user, requestId, response, ip) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const found = await client.query(
      `SELECT r.*, s.reporter_id, s.status AS sighting_status, c.reference_no
       FROM info_requests r JOIN sightings s ON s.id = r.sighting_id
       JOIN cases c ON c.id = s.case_id
       WHERE r.id = $1 FOR UPDATE OF r`, [requestId]);
    const r = found.rows[0];
    if (!r) throw new ApiError(404, 'Request not found');
    if (r.reporter_id !== user.id) throw new ApiError(403, 'You cannot answer this request');
    if (r.status !== 'open') throw new ApiError(409, 'This request has already been answered');

    await client.query(
      `UPDATE info_requests SET response = $1, responded_at = NOW(), status = 'answered' WHERE id = $2`,
      [response, requestId]);

    if (r.sighting_status === 'needs_info') {
      await client.query(
        `UPDATE sightings SET status = 'under_review', updated_at = NOW() WHERE id = $1`, [r.sighting_id]);
      await client.query(
        `INSERT INTO sighting_status_history (sighting_id, from_status, to_status, changed_by, remarks)
         VALUES ($1,'needs_info','under_review',$2,'Reporter responded')`, [r.sighting_id, user.id]);
    }

    await logAudit(client, {
      userId: user.id, action: 'INFO_REQUEST_ANSWERED', entityType: 'sighting',
      entityId: r.sighting_id, ip });
    await notify(client, r.requested_by, `Reply received on ${r.reference_no}`,
      response, `/sightings/${r.sighting_id}`);

    await client.query('COMMIT');
    return { id: requestId, status: 'answered' };
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

async function getSighting(user, id) {
  const result = await pool.query(
    `SELECT s.*, c.reference_no FROM sightings s JOIN cases c ON c.id = s.case_id
     WHERE s.id = $1 AND s.deleted_at IS NULL`, [id]);
  const s = result.rows[0];
  if (!s) throw new ApiError(404, 'Sighting not found');

  const isStaff = ['case_officer', 'admin'].includes(user.role);
  if (!isStaff && s.reporter_id !== user.id) throw new ApiError(403, 'You do not have access to this sighting');

  const history = await pool.query(
    `SELECT from_status, to_status, remarks, changed_at FROM sighting_status_history
     WHERE sighting_id = $1 ORDER BY changed_at, id`, [id]);
  const requests = await pool.query(
    `SELECT id, message, response, status, created_at, responded_at FROM info_requests
     WHERE sighting_id = $1 ORDER BY id`, [id]);
  return { ...s, history: history.rows, info_requests: requests.rows };
}

async function removeSighting(user, id, ip) {
  const r = await pool.query(
    'UPDATE sightings SET deleted_at = NOW() WHERE id = $1 AND deleted_at IS NULL RETURNING id', [id]);
  if (!r.rows.length) throw new ApiError(404, 'Sighting not found');
  await logAudit(null, { userId: user.id, action: 'SIGHTING_ARCHIVED', entityType: 'sighting', entityId: id, ip });
  return { id, archived: true };
}


module.exports = { createSighting, listSightings, changeStatus, requestInfo, respondToInfoRequest, getSighting, removeSighting };