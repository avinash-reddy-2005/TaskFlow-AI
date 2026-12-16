const mongoose = require('mongoose');

const HEX_COLOR_REGEX = /^#[0-9A-Fa-f]{6}$/;

const categorySchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Category name is required'],
      trim: true,
      minlength: [1, 'Category name cannot be empty'],
      maxlength: [50, 'Category name must not exceed 50 characters'],
    },
    nameLower: {
      type: String,
      select: false,
    },
    color: {
      type: String,
      default: '#6366f1',
      match: [HEX_COLOR_REGEX, 'Color must be a valid 6-digit hex code (e.g., #6366f1)'],
    },
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
  },
  {
    timestamps: true,
    toJSON: {
      transform(_doc, ret) {
        delete ret.nameLower;
        delete ret.__v;
        return ret;
      },
    },
  }
);

categorySchema.pre('validate', function syncNameLower(next) {
  if (this.name) {
    this.nameLower = this.name.trim().toLowerCase();
  }
  next();
});

categorySchema.index({ user: 1, nameLower: 1 }, { unique: true });
categorySchema.index({ user: 1, createdAt: -1 });

module.exports = mongoose.model('Category', categorySchema);
