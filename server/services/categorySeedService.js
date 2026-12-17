const Category = require('../models/Category');
const User = require('../models/User');
const { DEFAULT_CATEGORIES } = require('../constants/defaultCategories');

const seedDefaultCategoriesForUser = async (userId) => {
  const existing = await Category.find({ user: userId }).select('+nameLower nameLower');
  const existingSet = new Set(existing.map((c) => c.nameLower));

  const toInsert = DEFAULT_CATEGORIES.filter(
    (cat) => !existingSet.has(cat.name.trim().toLowerCase())
  ).map((cat) => ({
    name: cat.name,
    nameLower: cat.name.trim().toLowerCase(),
    color: cat.color,
    user: userId,
  }));

  if (toInsert.length > 0) {
    try {
      await Category.insertMany(toInsert, { ordered: false });
    } catch (error) {
      // Ignore duplicate key errors in case of concurrent requests
      if (error?.code !== 11000) {
        throw error;
      }
    }
  }

  await User.updateOne({ _id: userId }, { $set: { defaultCategoriesSeeded: true } });
};

module.exports = { seedDefaultCategoriesForUser };
