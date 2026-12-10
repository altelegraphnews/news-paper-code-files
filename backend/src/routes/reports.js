'use strict';

const express = require('express');
const { body, param, query } = require('express-validator');
const router = express.Router();

const Report = require('../models/Report');
require('../models/User');
const { verifyToken, requirePermission } = require('../middleware/auth');
const { validate } = require('../middleware/validate');
const { reportLimiter, adminLimiter } = require('../middleware/rateLimiter');
const { success, created, paginated, errors } = require('../utils/responseHelper');
const logger = require('../utils/logger');

const KINDS = ['problem', 'suggestion', 'correction', 'other'];
const STATUSES = ['new', 'in_progress', 'resolved', 'dismissed'];

// Public: a reader reports a problem or suggests an edit.
router.post(
  '/',
  reportLimiter,
  validate([
    body('kind').optional().isIn(KINDS).withMessage('نوع البلاغ غير صالح'),
    body('message').trim().isLength({ min: 10, max: 4000 }).withMessage('يرجى كتابة التفاصيل (10 أحرف على الأقل)'),
    body('pageUrl').optional({ checkFalsy: true }).trim().isLength({ max: 1000 }),
    body('name').optional({ checkFalsy: true }).trim().isLength({ max: 120 }),
    body('email').optional({ checkFalsy: true }).trim().isEmail().withMessage('البريد الإلكتروني غير صحيح'),
  ]),
  async (req, res) => {
    try {
      // Honeypot: real readers never fill the hidden "website" field. Answer
      // as if it worked so a bot learns nothing.
      if (req.body.website) return created(res, { ok: true }, 'شكراً لك، وصلنا بلاغك');

      // A link in the message is the usual mark of spam; allow at most two.
      const message = String(req.body.message).trim();
      if ((message.match(/https?:\/\//gi) || []).length > 2) {
        return errors.badRequest(res, 'يحتوي البلاغ على روابط كثيرة');
      }

      await Report.create({
        kind: req.body.kind || 'problem',
        message,
        pageUrl: req.body.pageUrl || undefined,
        name: req.body.name || undefined,
        email: req.body.email || undefined,
        userAgent: String(req.get('user-agent') || '').slice(0, 400),
      });
      return created(res, { ok: true }, 'شكراً لك، وصلنا بلاغك');
    } catch (err) {
      logger.error(`Report submit failed: ${err.message}`);
      return errors.serverError(res);
    }
  }
);

// Staff: list reports, newest first, optionally by status.
router.get(
  '/',
  verifyToken,
  requirePermission('comments.moderate'),
  adminLimiter,
  validate([
    query('status').optional().isIn(STATUSES),
    query('page').optional().isInt({ min: 1 }).toInt(),
    query('limit').optional().isInt({ min: 1, max: 100 }).toInt(),
  ]),
  async (req, res) => {
    try {
      const page = req.query.page || 1;
      const limit = req.query.limit || 20;
      const filter = req.query.status ? { status: req.query.status } : {};
      const [items, total, newCount] = await Promise.all([
        Report.find(filter)
          .sort({ createdAt: -1 })
          .skip((page - 1) * limit)
          .limit(limit)
          .populate('handledBy', 'name')
          .lean(),
        Report.countDocuments(filter),
        Report.countDocuments({ status: 'new' }),
      ]);
      res.set('X-New-Count', String(newCount));
      return paginated(res, items, { page, limit, total });
    } catch (err) {
      logger.error(`Report list failed: ${err.message}`);
      return errors.serverError(res);
    }
  }
);

// Staff: how many are waiting, for the sidebar badge.
router.get('/new-count', verifyToken, requirePermission('comments.moderate'), async (req, res) => {
  try {
    return success(res, { count: await Report.countDocuments({ status: 'new' }) });
  } catch (err) {
    return errors.serverError(res);
  }
});

// Staff: change a report's status / leave a note.
router.patch(
  '/:id',
  verifyToken,
  requirePermission('comments.moderate'),
  validate([
    param('id').isMongoId().withMessage('معرف البلاغ غير صالح'),
    body('status').optional().isIn(STATUSES).withMessage('حالة غير صالحة'),
    body('staffNote').optional().trim().isLength({ max: 1000 }),
  ]),
  async (req, res) => {
    try {
      const update = { handledBy: req.user._id };
      if (req.body.status) update.status = req.body.status;
      if (req.body.staffNote !== undefined) update.staffNote = req.body.staffNote;
      const report = await Report.findByIdAndUpdate(req.params.id, { $set: update }, { new: true })
        .populate('handledBy', 'name')
        .lean();
      if (!report) return errors.notFound(res, 'البلاغ');
      return success(res, report, 'تم التحديث');
    } catch (err) {
      logger.error(`Report update failed: ${err.message}`);
      return errors.serverError(res);
    }
  }
);

module.exports = router;
