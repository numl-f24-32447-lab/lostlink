const pool = require('../../config/db');
const ApiError = require('../../utils/ApiError');
const { logAudit } = require('../../utils/audit');
const { makeReferenceNo } = require('../../utils/refNumber');
const { serializeCase } = require('../../utils/serializeCase');
const { notify } = require('../../utils/notify');
const { findTransition, STAFF } = require('./cases.workflow');

// The organization currently holding a case has the same access as its reporter
const holdsCase = (user, c) => user.role === 'org_partner' && Boolean(user.org_id) && c.org_id === user.org_id;

async function createCase(user, data, ip) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const result = await client.query(
      `INSERT INTO cases (reporter_id, full_name, gender, age, height_cm, hair_color, eye_color,
         marks, clothing, last_seen_at, last_seen_city, last_seen_area, lat, lng,
         description, privacy_level, status, org_id)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,'draft',$17)
       RETURNING *`,
      [user.id, data.full_name, data.gender, data.age, data.height_cm, data.hair_color,
       data.eye_color, data.marks, data.clothing, data.last_seen_at, data.last_seen_city,
       data.last_seen_area, data.lat, data.lng, data.description, data.privacy_level,
       user.role === 'org_partner' ? user.org_id : null]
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
  if (!isStaff && c.reporter_id !== user.id && !holdsCase(user, c)) {
    throw new ApiError(403, 'You do not have access to this case');
  }
  return holdsCase(user, c) ? c : serializeCase(c, user);
}

async function changeStatus(user, id, toStatus, remarks, ip) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const found = await client.query(
      'SELECT * FROM cases WHERE id = $1 AND deleted_at IS NULL FOR UPDATE', [id]);
    const c = found.rows[0];
    if (!c) throw new ApiError(404, 'Case not found');

    const isStaff = STAFF.includes(user.role);
    if (!isStaff && c.reporter_id !== user.id) {
      throw new ApiError(403, 'You do not have access to this case');
    }

    if (user.role === 'case_officer') {
      const v = await client.query('SELECT verification_status FROM users WHERE id = $1', [user.id]);
      if (v.rows[0].verification_status !== 'verified') {
        throw new ApiError(403, 'Your account is not verified yet');
      }
    }

    if (!findTransition(c.status, toStatus, user.role)) {
      throw new ApiError(409, `Cannot change status from ${c.status} to ${toStatus}`);
    }
    if (toStatus === 'rejected' && !remarks) {
      throw new ApiError(400, 'Remarks are required when rejecting a case');
    }

    await client.query('UPDATE cases SET status = $1, updated_at = NOW() WHERE id = $2', [toStatus, id]);

    if (toStatus === 'verified' && user.role === 'case_officer') {
      await client.query('UPDATE cases SET assigned_officer_id = $1 WHERE id = $2', [user.id, id]);
    }
    if (toStatus === 'closed') {
      await client.query(
        'UPDATE cases SET closed_at = NOW(), personal_data_hidden = TRUE WHERE id = $1', [id]);
      await client.query('UPDATE case_contacts SET phone = NULL, email = NULL WHERE case_id = $1', [id]);
    }

    await client.query(
      `INSERT INTO case_status_history (case_id, from_status, to_status, changed_by, remarks)
       VALUES ($1, $2, $3, $4, $5)`,
      [id, c.status, toStatus, user.id, remarks || null]);

    await logAudit(client, {
      userId: user.id, action: 'CASE_STATUS_CHANGED', entityType: 'case', entityId: id,
      oldValue: { status: c.status }, newValue: { status: toStatus, remarks }, ip,
    });

    if (c.reporter_id !== user.id) {
      await notify(client, c.reporter_id, `Case ${c.reference_no} is now ${toStatus}`,
        remarks || null, `/cases/${id}`);
    }

    await client.query('COMMIT');
    return { id, from_status: c.status, to_status: toStatus };
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

async function listCases(user, q) {
  const page = Math.max(parseInt(q.page) || 1, 1);
  const limit = Math.min(parseInt(q.limit) || 10, 50);
  const where = ['deleted_at IS NULL'];
  const params = [];

  if (!STAFF.includes(user.role)) {
    params.push(user.id);
    if (user.role === 'org_partner' && user.org_id) {
      params.push(user.org_id);
      where.push(`(reporter_id = $${params.length - 1} OR org_id = $${params.length})`);
    } else {
      where.push(`reporter_id = $${params.length}`);
    }
  }
  if (q.status) {
    params.push(q.status);
    where.push(`status = $${params.length}`);
  }

    if (q.search) {
    params.push(q.search);
    where.push(`(full_name ILIKE '%' || $${params.length} || '%' OR reference_no ILIKE '%' || $${params.length} || '%')`);
  }
  if (q.city) { params.push(q.city); where.push(`LOWER(last_seen_city) = LOWER($${params.length})`); }
  if (q.age_min && !Number.isNaN(parseInt(q.age_min))) { params.push(parseInt(q.age_min)); where.push(`age >= $${params.length}`); }
  if (q.age_max && !Number.isNaN(parseInt(q.age_max))) { params.push(parseInt(q.age_max)); where.push(`age <= $${params.length}`); }
  if (q.from && !Number.isNaN(Date.parse(q.from))) { params.push(q.from); where.push(`last_seen_at >= $${params.length}`); }
  if (q.to && !Number.isNaN(Date.parse(q.to))) { params.push(q.to); where.push(`last_seen_at <= $${params.length}`); }
  const whereSql = where.join(' AND ');

  const total = await pool.query(`SELECT COUNT(*)::int AS count FROM cases WHERE ${whereSql}`, params);
  
    const SORTS = {
    newest: 'created_at DESC',
    oldest: 'created_at ASC',
    name: 'full_name ASC',
    age: 'age ASC NULLS LAST',
  };
  const orderBy = SORTS[q.sort] || SORTS.newest;

  const rows = await pool.query(
    `SELECT * FROM cases WHERE ${whereSql} ORDER BY ${orderBy}
     LIMIT ${limit} OFFSET ${(page - 1) * limit}`, params);

  return {
    rows: rows.rows.map((r) => (holdsCase(user, r) ? r : serializeCase(r, user))),
    meta: { page, limit, total: total.rows[0].count },
  };
}

async function getTimeline(user, id) {
  await getCase(user, id); // reuses the access check
  const result = await pool.query(
    `SELECT h.from_status, h.to_status, h.remarks, h.changed_at, u.name AS changed_by
     FROM case_status_history h LEFT JOIN users u ON u.id = h.changed_by
     WHERE h.case_id = $1 ORDER BY h.changed_at, h.id`, [id]);
  return result.rows;
}

async function findDuplicates(user, id) {
  const base = await getCase(user, id); // access check, returns the full record for staff
  const result = await pool.query(
    `SELECT id, reference_no, full_name, age, last_seen_city, status,
            ROUND(similarity(full_name, $2)::numeric, 2) AS name_similarity
     FROM cases
     WHERE id <> $1 AND deleted_at IS NULL
       AND similarity(full_name, $2) > 0.5
       AND LOWER(last_seen_city) = LOWER($3)
       AND ($4::int IS NULL OR age IS NULL OR ABS(age - $4::int) <= 2)
     ORDER BY name_similarity DESC`,
    [id, base.full_name, base.last_seen_city, base.age]
  );
  return result.rows;
}

async function watchCase(user, id) {
  const c = await pool.query(
    `SELECT id FROM cases WHERE id = $1 AND deleted_at IS NULL AND status IN ('active','located')`, [id]);
  if (!c.rows.length) throw new ApiError(404, 'Case not found');
  await pool.query(
    'INSERT INTO case_watchers (user_id, case_id) VALUES ($1,$2) ON CONFLICT DO NOTHING', [user.id, id]);
  return { case_id: id, watching: true };
}

async function watchByRef(user, ref) {
  const c = await pool.query(
    `SELECT id FROM cases WHERE reference_no = $1 AND privacy_level IN ('public','limited')`, [ref]);
  if (!c.rows.length) throw new ApiError(404, 'Case not found');
  return watchCase(user, c.rows[0].id);
}

async function unwatchCase(user, id) {
  await pool.query('DELETE FROM case_watchers WHERE user_id = $1 AND case_id = $2', [user.id, id]);
  return { case_id: id, watching: false };
}

async function assertAccess(user, id) {
  const r = await pool.query('SELECT id, reporter_id, org_id, status FROM cases WHERE id = $1 AND deleted_at IS NULL', [id]);
  const c = r.rows[0];
  if (!c) throw new ApiError(404, 'Case not found');
  if (!STAFF.includes(user.role) && c.reporter_id !== user.id && !holdsCase(user, c)) {
    throw new ApiError(403, 'You do not have access to this case');
  }
  return c;
}

async function addPhoto(user, id, file) {
  if (!file) throw new ApiError(400, 'Please attach an image in the "photo" field');
  await assertAccess(user, id);
  const existing = await pool.query('SELECT COUNT(*)::int AS n FROM case_photos WHERE case_id = $1', [id]);
  const r = await pool.query(
    `INSERT INTO case_photos (case_id, url, is_primary, uploaded_by) VALUES ($1,$2,$3,$4) RETURNING *`,
    [id, '/uploads/' + file.filename, existing.rows[0].n === 0, user.id]);
  return r.rows[0];
}

async function listPhotos(user, id) {
  await assertAccess(user, id);
  const r = await pool.query('SELECT * FROM case_photos WHERE case_id = $1 ORDER BY is_primary DESC, id', [id]);
  return r.rows;
}

async function addNote(user, id, note, ip) {
  await assertAccess(user, id);
  const r = await pool.query(
    'INSERT INTO case_notes (case_id, author_id, note) VALUES ($1,$2,$3) RETURNING *', [id, user.id, note]);
  await logAudit(null, { userId: user.id, action: 'CASE_NOTE_ADDED', entityType: 'case', entityId: id, ip });
  return r.rows[0];
}

async function listNotes(user, id) {
  await assertAccess(user, id);
  // Internal notes are restricted data, so every read is logged
  await pool.query(
    `INSERT INTO data_access_logs (user_id, case_id, field_group, access_type) VALUES ($1,$2,'internal_notes','view')`,
    [user.id, id]);
  const r = await pool.query(
    `SELECT n.*, u.name AS author FROM case_notes n JOIN users u ON u.id = n.author_id
     WHERE n.case_id = $1 ORDER BY n.created_at DESC`, [id]);
  return r.rows;
}

async function addUpdate(user, id, message, ip) {
  await assertAccess(user, id);
  const r = await pool.query(
    'INSERT INTO case_updates (case_id, author_id, message) VALUES ($1,$2,$3) RETURNING *', [id, user.id, message]);
  await logAudit(null, { userId: user.id, action: 'CASE_UPDATE_POSTED', entityType: 'case', entityId: id, ip });
  return r.rows[0];
}

async function listUpdates(user, id) {
  await assertAccess(user, id);
  const r = await pool.query(
    'SELECT id, message, created_at FROM case_updates WHERE case_id = $1 ORDER BY created_at DESC', [id]);
  return r.rows;
}

const EDITABLE = ['full_name', 'gender', 'age', 'height_cm', 'hair_color', 'eye_color', 'marks',
  'clothing', 'last_seen_at', 'last_seen_city', 'last_seen_area', 'lat', 'lng', 'description',
  'privacy_level'];

async function updateCase(user, id, data, ip) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const found = await client.query(
      'SELECT * FROM cases WHERE id = $1 AND deleted_at IS NULL FOR UPDATE', [id]);
    const c = found.rows[0];
    if (!c) throw new ApiError(404, 'Case not found');

    const isStaff = STAFF.includes(user.role);
    if (!isStaff && c.reporter_id !== user.id) throw new ApiError(403, 'You do not have access to this case');
    if (c.status === 'closed') throw new ApiError(409, 'A closed case cannot be edited');
    if (!isStaff && !['draft', 'rejected'].includes(c.status)) {
      throw new ApiError(409, 'You can only edit a case while it is a draft or after it was rejected');
    }

    const keys = Object.keys(data).filter((k) => EDITABLE.includes(k)); // column names are whitelisted
    if (!keys.length) throw new ApiError(400, 'No editable fields supplied');
    const values = keys.map((k) => data[k]);
    values.push(id);
    const result = await client.query(
      `UPDATE cases SET ${keys.map((k, i) => `${k} = $${i + 1}`).join(', ')}, updated_at = NOW()
       WHERE id = $${values.length} RETURNING *`, values);

    const before = {}; const after = {};
    keys.forEach((k) => { before[k] = c[k]; after[k] = data[k]; });
    await logAudit(client, {
      userId: user.id, action: 'CASE_UPDATED', entityType: 'case', entityId: id,
      oldValue: before, newValue: after, ip });
    if (isStaff) {
      await client.query(
        `INSERT INTO data_access_logs (user_id, case_id, field_group, access_type)
         VALUES ($1,$2,'case_details','update')`, [user.id, id]);
    }

    await client.query('COMMIT');
    return serializeCase(result.rows[0], user);
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

// Soft delete: the row stays in the database, it just disappears from every query
async function archiveCase(user, id, ip) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const found = await client.query(
      'SELECT id, reporter_id, status FROM cases WHERE id = $1 AND deleted_at IS NULL FOR UPDATE', [id]);
    const c = found.rows[0];
    if (!c) throw new ApiError(404, 'Case not found');

    const isAdmin = user.role === 'admin';
    const isOwnerDraft = c.reporter_id === user.id && c.status === 'draft';
    if (!isAdmin && !isOwnerDraft) {
      throw new ApiError(403, 'Reporters can only delete their own drafts. Ask an admin to archive other cases');
    }

    await client.query('UPDATE cases SET deleted_at = NOW() WHERE id = $1', [id]);
    await logAudit(client, {
      userId: user.id, action: 'CASE_ARCHIVED', entityType: 'case', entityId: id,
      oldValue: { status: c.status }, ip });

    await client.query('COMMIT');
    return { id, archived: true };
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

module.exports = { createCase, getCase, changeStatus, listCases, getTimeline, findDuplicates, watchCase, watchByRef, unwatchCase, addPhoto, listPhotos, addNote, listNotes, addUpdate, listUpdates, updateCase, archiveCase };