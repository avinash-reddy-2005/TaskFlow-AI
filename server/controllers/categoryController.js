const Category = require('../models/Category');
const { Task } = require('../models/Task');
const { seedDefaultCategoriesForUser } = require('../services/categorySeedService');

const createCategory = async (req, res, next) => {
  try {
    const { name, color } = req.body;
    const trimmedName = name.trim();

    const existing = await Category.findOne({
      user: req.user._id,
      nameLower: trimmedName.toLowerCase(),
    });
    if (existing) {
      return res.status(409).json({
        success: false,
        message: 'A category with this name already exists',
      });
    }

    const category = await Category.create({
      name: trimmedName,
      color: color || '#6366f1',
      user: req.user._id,
    });

    return res.status(201).json({
      success: true,
      message: 'Category created successfully',
      data: {
        category: {
          ...category.toJSON(),
          taskCount: 0,
        },
      },
    });
  } catch (error) {
    return next(error);
  }
};

const getCategories = async (req, res, next) => {
  try {
    if (!req.user.defaultCategoriesSeeded) {
      await seedDefaultCategoriesForUser(req.user._id);
      req.user.defaultCategoriesSeeded = true;
    }

    const categories = await Category.find({ user: req.user._id }).sort({ name: 1 });

    const counts = await Task.aggregate([
      { $match: { user: req.user._id, category: { $ne: null } } },
      { $group: { _id: '$category', count: { $sum: 1 } } },
    ]);

    const countMap = new Map(counts.map((c) => [c._id.toString(), c.count]));

    const enriched = categories.map((cat) => ({
      ...cat.toJSON(),
      taskCount: countMap.get(cat._id.toString()) || 0,
    }));

    return res.status(200).json({
      success: true,
      data: { categories: enriched },
    });
  } catch (error) {
    return next(error);
  }
};

const updateCategory = async (req, res, next) => {
  try {
    const category = await Category.findOne({
      _id: req.params.id,
      user: req.user._id,
    });

    if (!category) {
      return res.status(404).json({
        success: false,
        message: 'Category not found',
      });
    }

    if (req.body.name !== undefined) {
      const trimmedName = req.body.name.trim();
      const duplicate = await Category.findOne({
        _id: { $ne: category._id },
        user: req.user._id,
        nameLower: trimmedName.toLowerCase(),
      });
      if (duplicate) {
        return res.status(409).json({
          success: false,
          message: 'A category with this name already exists',
        });
      }
      category.name = trimmedName;
    }

    if (req.body.color !== undefined) {
      category.color = req.body.color;
    }

    await category.save();

    const taskCount = await Task.countDocuments({
      user: req.user._id,
      category: category._id,
    });

    return res.status(200).json({
      success: true,
      message: 'Category updated successfully',
      data: {
        category: {
          ...category.toJSON(),
          taskCount,
        },
      },
    });
  } catch (error) {
    return next(error);
  }
};

const deleteCategory = async (req, res, next) => {
  try {
    const category = await Category.findOne({
      _id: req.params.id,
      user: req.user._id,
    });

    if (!category) {
      return res.status(404).json({
        success: false,
        message: 'Category not found',
      });
    }

    const assignedCount = await Task.countDocuments({
      user: req.user._id,
      category: category._id,
    });

    const { reassignTo } = req.query;

    if (assignedCount > 0) {
      if (!reassignTo) {
        return res.status(409).json({
          success: false,
          message: `Cannot delete category "${category.name}" while ${assignedCount} task(s) are assigned to it. Reassign or unassign those tasks first.`,
          data: { assignedCount },
        });
      }

      if (reassignTo === 'unassign') {
        await Task.updateMany(
          { user: req.user._id, category: category._id },
          { $set: { category: null } }
        );
      } else {
        if (!/^[a-f\d]{24}$/i.test(String(reassignTo)) || String(reassignTo) === category._id.toString()) {
          return res.status(400).json({
            success: false,
            message: 'Invalid target category for reassignment',
          });
        }
        const targetCategory = await Category.findOne({
          _id: reassignTo,
          user: req.user._id,
        });
        if (!targetCategory) {
          return res.status(404).json({
            success: false,
            message: 'Target reassignment category not found',
          });
        }
        await Task.updateMany(
          { user: req.user._id, category: category._id },
          { $set: { category: targetCategory._id } }
        );
      }
    }

    await category.deleteOne();

    return res.status(200).json({
      success: true,
      message: 'Category deleted successfully',
    });
  } catch (error) {
    return next(error);
  }
};

module.exports = {
  createCategory,
  getCategories,
  updateCategory,
  deleteCategory,
};
