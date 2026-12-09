import mongoose from 'mongoose'

const reminderSchema = new mongoose.Schema({
  key: { type: String, required: true },
  kind: { type: String, required: true },
  priority: { type: String, enum: ['high', 'medium', 'low'], required: true },
  actionLink: { type: String, required: true },
  details: { type: mongoose.Schema.Types.Mixed, required: true },
  attention: { type: [String], required: true },
  revision: { type: String, required: true },
  readAt: { type: Date, default: null },
  createdAt: { type: Date, required: true },
}, { _id: false })

// The student ID is the inbox ID. MongoDB's unique _id index protects first creation.
const inboxSchema = new mongoose.Schema({
  _id: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  version: { type: Number, required: true },
  reminders: { type: [reminderSchema], required: true },
}, { versionKey: false })

export default mongoose.model('ReminderInbox', inboxSchema)
