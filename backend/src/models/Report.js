'use strict';

const mongoose = require('mongoose');

/**
 * A reader's note to the newsroom from the public "report a problem /
 * suggest an edit" form (/report on the site). Listed in the admin panel
 * under «البلاغات والاقتراحات».
 */
const reportSchema = new mongoose.Schema(
  {
    kind: {
      type: String,
      enum: ['problem', 'suggestion', 'correction', 'other'],
      default: 'problem',
    },
    message: { type: String, required: true, trim: true, maxlength: 4000 },
    // The page the reader was on, if they gave it or came from one.
    pageUrl: { type: String, trim: true, maxlength: 1000 },
    name: { type: String, trim: true, maxlength: 120 },
    email: { type: String, trim: true, lowercase: true, maxlength: 200 },
    status: {
      type: String,
      enum: ['new', 'in_progress', 'resolved', 'dismissed'],
      default: 'new',
      index: true,
    },
    staffNote: { type: String, trim: true, maxlength: 1000 },
    handledBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    userAgent: { type: String, maxlength: 400 },
  },
  { timestamps: true }
);

reportSchema.index({ createdAt: -1 });

module.exports = mongoose.models.Report || mongoose.model('Report', reportSchema);
