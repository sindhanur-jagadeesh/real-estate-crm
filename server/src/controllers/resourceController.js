import mongoose from 'mongoose';
import { emitChange } from '../socket.js';

/**
 * createCrudController — factory that builds the standard CRUD handlers
 * for a Mongoose model with consistent list filtering and error handling.
 *
 * Options:
 *   - searchFields: string[] — fields used for the `q` text-ish search
 *   - filterFields: string[] — query params matched exactly (e.g. status)
 *   - defaultSort:  object    — mongoose sort spec
 *   - injectCreate: (req) => object — extra fields merged into the body on create
 *   - eventName: string — resource name used for realtime event broadcasts (e.g. 'property')
 */
export default function createCrudController(Model, options = {}) {
  const {
    searchFields = [],
    filterFields = [],
    defaultSort = { createdAt: -1 },
    injectCreate = null,
    eventName = ''
  } = options;

  const isInvalidId = (id) => !mongoose.Types.ObjectId.isValid(id);

  /** GET / — list with optional filters. */
  async function list(req, res, next) {
    try {
      const query = {};

      // Exact-match filters (?status=Available&type=Apartment)
      for (const key of filterFields) {
        if (req.query[key] !== undefined) {
          query[key] = req.query[key];
        }
      }

      // Free-text search (?q=...)
      if (req.query.q && searchFields.length > 0) {
        const escaped = String(req.query.q).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        const or = searchFields.map((f) => ({
          [f]: { $regex: escaped, $options: 'i' }
        }));
        query.$or = or;
      }

      const rawLimit = Number.parseInt(req.query.limit, 10);
      const limit = Number.isFinite(rawLimit) && rawLimit > 0 ? Math.min(rawLimit, 500) : 200;

      const [docs, total] = await Promise.all([
        Model.find(query).sort(defaultSort).limit(limit),
        Model.countDocuments(query)
      ]);
      res.json({ success: true, count: docs.length, total, data: docs });
    } catch (err) {
      next(err);
    }
  }

  /** GET /:id — one document. */
  async function getById(req, res, next) {
    try {
      if (isInvalidId(req.params.id)) {
        return res.status(400).json({ success: false, message: 'Invalid id' });
      }
      const doc = await Model.findById(req.params.id);
      if (!doc) {
        return res.status(404).json({ success: false, message: 'Not found' });
      }
      res.json({ success: true, data: doc });
    } catch (err) {
      next(err);
    }
  }

  /** POST / — create. */
  async function create(req, res, next) {
    try {
      const body = injectCreate ? { ...req.body, ...injectCreate(req) } : req.body;
      const doc = await Model.create(body);
      emitChange(eventName, 'created', doc);
      res.status(201).json({ success: true, data: doc });
    } catch (err) {
      next(err);
    }
  }

  /** PUT /:id — update. */
  async function update(req, res, next) {
    try {
      if (isInvalidId(req.params.id)) {
        return res.status(400).json({ success: false, message: 'Invalid id' });
      }
      const doc = await Model.findByIdAndUpdate(req.params.id, req.body, {
        new: true,
        runValidators: true
      });
      if (!doc) {
        return res.status(404).json({ success: false, message: 'Not found' });
      }
      emitChange(eventName, 'updated', doc);
      res.json({ success: true, data: doc });
    } catch (err) {
      next(err);
    }
  }

  /** DELETE /:id — remove. */
  async function remove(req, res, next) {
    try {
      if (isInvalidId(req.params.id)) {
        return res.status(400).json({ success: false, message: 'Invalid id' });
      }
      const doc = await Model.findByIdAndDelete(req.params.id);
      if (!doc) {
        return res.status(404).json({ success: false, message: 'Not found' });
      }
      emitChange(eventName, 'deleted', { id: req.params.id });
      res.json({ success: true, message: 'Deleted' });
    } catch (err) {
      next(err);
    }
  }

  return { list, getById, create, update, remove };
}
