/**
 * Shared pagination + sorting helpers (read-only w.r.t. business logic).
 * Conventions:
 *  - page (1-based), limit (default 25, max 100)
 *  - sortBy must be whitelisted per controller (no raw column injection)
 *  - sortOrder: ASC | DESC (default DESC)
 *  - Response envelope: { success, message, data: <rows>, pagination: {...} }
 *  - Total is computed on the BASE model (no includes) so hasMany joins
 *    cannot inflate the count; page rows use `separate: true` for hasMany
 *    includes so parent rows are not duplicated.
 */
const DEFAULT_LIMIT = 25;
const MAX_LIMIT = 100;

const parseIntOr = (value, fallback) => {
  const n = parseInt(value, 10);
  return Number.isFinite(n) ? n : fallback;
};

/**
 * Parse & validate page/limit from a query object.
 * Always returns safe integers; limit clamped to [1, maxLimit].
 */
function parsePagination(query = {}, { defaultLimit = DEFAULT_LIMIT, maxLimit = MAX_LIMIT } = {}) {
  let page = parseIntOr(query.page, 1);
  if (page < 1) page = 1;
  let limit = parseIntOr(query.limit, defaultLimit);
  if (limit < 1) limit = defaultLimit;
  limit = Math.min(limit, maxLimit);
  const offset = (page - 1) * limit;
  return { page, limit, offset };
}

/** Build the pagination object returned to the client. */
function buildPagination({ page, limit, total }) {
  const totalPages = total === 0 ? 0 : Math.ceil(total / limit);
  return {
    page,
    limit,
    total,
    totalPages,
    hasNextPage: page < totalPages,
    hasPreviousPage: page > 1 && totalPages > 0,
  };
}

/**
 * Resolve ORDER BY from whitelisted sortBy/sortOrder.
 * @param {object} query - req.query
 * @param {object} allowed - map client column -> actual model attribute/expression
 * @param {Array} defaultSort - fallback order array
 */
function parseSort(query = {}, allowed = {}, defaultSort = [['createdAt', 'DESC']]) {
  const sortOrder = String(query.sortOrder || 'DESC').toUpperCase() === 'ASC' ? 'ASC' : 'DESC';
  if (query.sortBy && Object.prototype.hasOwnProperty.call(allowed, query.sortBy)) {
    return [[allowed[query.sortBy], sortOrder]];
  }
  return defaultSort;
}

/** Send the paginated envelope. `data` = rows for the current page. */
function sendPaginated(res, { rows, total, page, limit, message = 'Success' }) {
  return res.status(200).json({
    success: true,
    message,
    data: rows,
    pagination: buildPagination({ page, limit, total }),
  });
}

/**
 * Run a base COUNT (un-joined, so totals are exact) + a paginated findAll,
 * then send the envelope. Pass `separate` includes for hasMany relations so
 * parent rows are not multiplied across pages.
 *
 * Usage:
 *   const { rows, total } = await paginateQuery(Sale, {
 *     where, include, attributes, order, page, limit
 *   });
 *   return sendPaginated(res, { rows, total, page, limit, message: 'Sales fetched' });
 */
async function paginateQuery(Model, { where, include, attributes, order, page, limit, extra = {} }) {
  const total = await Model.count({ where });
  const rows = await Model.findAll({ where, include, attributes, order, limit, offset: (page - 1) * limit, ...extra });
  return { rows, total };
}

module.exports = {
  DEFAULT_LIMIT,
  MAX_LIMIT,
  parsePagination,
  buildPagination,
  parseSort,
  sendPaginated,
  paginateQuery,
};
