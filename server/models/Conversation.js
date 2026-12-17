const mongoose = require('mongoose');
const { PRIORITIES } = require('./Task');

const suggestedTaskSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: true,
      trim: true,
      maxlength: 160,
    },
    description: {
      type: String,
      default: '',
      trim: true,
      maxlength: 1000,
    },
    priority: {
      type: String,
      enum: PRIORITIES,
      default: 'Medium',
    },
    categoryName: {
      type: String,
      default: '',
      trim: true,
      maxlength: 50,
    },
    subtasks: {
      type: [
        {
          title: {
            type: String,
            required: true,
            trim: true,
            maxlength: 200,
          },
        },
      ],
      default: [],
    },
  },
  { _id: false }
);

const messageSchema = new mongoose.Schema(
  {
    role: {
      type: String,
      enum: ['user', 'assistant'],
      required: true,
    },
    content: {
      type: String,
      required: true,
      maxlength: 16000,
    },
    suggestedTasks: {
      type: [suggestedTaskSchema],
      default: [],
    },
    meta: {
      mode: { type: String },
      isMock: { type: Boolean },
      model: { type: String },
    },
    createdAt: {
      type: Date,
      default: Date.now,
    },
  },
  { _id: true }
);

const conversationSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    title: {
      type: String,
      default: 'New Chat',
      trim: true,
      minlength: [1, 'Conversation title cannot be empty'],
      maxlength: [120, 'Conversation title must not exceed 120 characters'],
    },
    messages: {
      type: [messageSchema],
      default: [],
    },
    lastMessageAt: {
      type: Date,
      default: Date.now,
    },
  },
  {
    timestamps: true,
    toJSON: {
      transform(_doc, ret) {
        delete ret.__v;
        return ret;
      },
    },
  }
);

conversationSchema.index({ user: 1, lastMessageAt: -1 });
conversationSchema.index({ user: 1, updatedAt: -1 });

module.exports = mongoose.model('Conversation', conversationSchema);
