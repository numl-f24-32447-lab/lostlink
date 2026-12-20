const pool = require('../../config/db');
const ApiError = require('../../utils/ApiError');
const { serializeCase } = require('../../utils/serializeCase');

// Only whitelisted sort options are ever put into the SQL
const SORTS = {
  newest: 'created_at DESC',
  oldest: 'created_at ASC',
  last_seen: 'last_seen_at DESC',
  age: 'age ASC NULLS LAST',
};

function toInt(value, field) {
  const n = parseInt(value);
  if (Number.isNaN(n)) throw new ApiError(400, `${field} must be a number`);
  return n;
}

function toDate(value, field) {
  if (Number.isNaN(Date.parse(value))) throw new ApiError(400, `${field} must be a valid date`);
  return value;
}

async function attachPhotos(rows) {
  if (!rows.length) return rows;
  const refs = rows.map((r) => r.reference_no);
  const p = await pool.query(
    `SELECT c.reference_no, ph.url FROM case_photos ph JOIN cases c ON c.id = ph.case_id
     WHERE ph.is_primary = TRUE AND c.reference_no = ANY($1)`, [refs]);
  const map = Object.fromEntries(p.rows.map((r) => [r.reference_no, r.url]));
  return rows.map((r) => ({ ...r, photo_url: map[r.reference_no] || null }));
}



async function searchPublic(q) {
  const page = Math.max(parseInt(q.page) || 1, 1);
  const limit = Math.min(parseInt(q.limit) || 10, 50);

  // Public visibility rules: published cases only, never 'restricted' ones
  const where = [
    'deleted_at IS NULL',
    "status IN ('active','located')",
    "privacy_level IN ('public','limited')",
  ];
  const params = [];
  const add = (sql, value) => {
    params.push(value);
    where.push(sql.replace(/\?/g, `$${params.length}`));
  };

  // Name and area are only shown for 'public' cases, so only those are searchable by them.
  // Otherwise a search could reveal a hidden name.
  if (q.name) {
    where.push("privacy_level = 'public'");
    add("(full_name ILIKE '%' || ? || '%' OR similarity(full_name, ?) > 0.3)", q.name);
  }
  if (q.area) {
    where.push("privacy_level = 'public'");
    add("last_seen_area ILIKE '%' || ? || '%'", q.area);
  }
  if (q.city) add('LOWER(last_seen_city) = LOWER(?)', q.city);
  if (q.gender) add('gender = ?', q.gender);
  if (q.age_min) add('age >= ?', toInt(q.age_min, 'age_min'));
  if (q.age_max) add('age <= ?', toInt(q.age_max, 'age_max'));
  if (q.from) add('last_seen_at >= ?', toDate(q.from, 'from'));
  if (q.to) add('last_seen_at <= ?', toDate(q.to, 'to'));
  if (q.hair_color) add('LOWER(hair_color) = LOWER(?)', q.hair_color);
  if (q.eye_color) add('LOWER(eye_color) = LOWER(?)', q.eye_color);

  const whereSql = where.join(' AND ');
  const orderBy = SORTS[q.sort] || SORTS.newest;

  const total = await pool.query(`SELECT COUNT(*)::int AS count FROM cases WHERE ${whereSql}`, params);
  const rows = await pool.query(
    `SELECT * FROM cases WHERE ${whereSql} ORDER BY ${orderBy}
     LIMIT ${limit} OFFSET ${(page - 1) * limit}`, params);

    return {
    rows: await attachPhotos(rows.rows.map((r) => serializeCase(r, null))),
    meta: { page, limit, total: total.rows[0].count },
  };
}

async function getPublicCase(ref) {
  const result = await pool.query(
    `SELECT * FROM cases
     WHERE reference_no = $1 AND deleted_at IS NULL
       AND status IN ('active','located') AND privacy_level IN ('public','limited')`,
    [ref]
  );
  if (!result.rows.length) throw new ApiError(404, 'Case not found');
  const [withPhoto] = await attachPhotos([serializeCase(result.rows[0], null)]);
  return withPhoto;
}

module.exports = { searchPublic, getPublicCase };