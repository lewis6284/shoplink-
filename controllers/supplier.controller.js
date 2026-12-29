const Supplier = require('../models/Supplier');
const ApiResponse = require('../utils/response');
const { parsePagination, parseSort, sendPaginated } = require('../utils/pagination');

const ALLOWED_SORT = {
  name: 'name',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt',
};

exports.getAll = async (req, res, next) => {
  try {
    const { page, limit, sortBy, sortOrder, ...where } = req.query;
    const { page: p, limit: l, offset } = parsePagination(req.query);
    const order = parseSort(req.query, ALLOWED_SORT, [['createdAt', 'DESC']]);

    const total = await Supplier.count({ where });
    const records = await Supplier.findAll({ where, order, limit: l, offset });
    return sendPaginated(res, { rows: records, total, page: p, limit: l, message: 'Suppliers fetched' });
  } catch (error) {
    next(error);
  }
};

exports.getById = async (req, res, next) => {
  try {
    const query = { id: req.params.id };
    const records = await Supplier.findAll({ where: query });
    if (!records || records.length === 0) {
      return ApiResponse.error(res, 'Record not found', 404);
    }
    return ApiResponse.success(res, records[0]);
  } catch (error) {
    next(error);
  }
};

exports.create = async (req, res, next) => {
  try {
    const data = { ...req.body };
    const record = await Supplier.create(data);
    return ApiResponse.success(res, record, 'Created successfully', 201);
  } catch (error) {
    next(error);
  }
};

exports.update = async (req, res, next) => {
  try {
    let existing = await Supplier.findByPk(req.params.id);
    if (!existing) {
      return ApiResponse.error(res, 'Record not found', 404);
    }

    if (
      req.user && req.user.role !== 'owner' &&
      req.user.role !== 'manager' &&
      req.shopId &&
      existing.ShopId &&
      existing.ShopId !== req.shopId
    ) {
      return ApiResponse.error(res, 'Access denied', 403);
    }

    await existing.update(req.body);
    return ApiResponse.success(res, existing, 'Updated successfully');
  } catch (error) {
    next(error);
  }
};

exports.delete = async (req, res, next) => {
  try {
    let existing = await Supplier.findByPk(req.params.id);
    if (!existing) {
      return ApiResponse.error(res, 'Record not found', 404);
    }

    if (
      req.user && req.user.role !== 'owner' &&
      req.user.role !== 'manager' &&
      req.shopId &&
      existing.ShopId &&
      existing.ShopId !== req.shopId
    ) {
      return ApiResponse.error(res, 'Access denied', 403);
    }

    await existing.destroy();
    return ApiResponse.success(res, null, 'Deleted successfully');
  } catch (error) {
    next(error);
  }
};
