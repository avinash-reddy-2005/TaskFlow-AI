const express = require('express');
const {
  createCategory,
  getCategories,
  updateCategory,
  deleteCategory,
} = require('../controllers/categoryController');
const { protect } = require('../middleware/authMiddleware');
const { verifyCsrf } = require('../middleware/csrfMiddleware');
const validateRequest = require('../middleware/validateMiddleware');
const {
  categoryIdParamRules,
  createCategoryRules,
  updateCategoryRules,
} = require('../validators/categoryValidator');

const router = express.Router();

router.use(protect, verifyCsrf);

router.route('/').get(getCategories).post(createCategoryRules, validateRequest, createCategory);

router
  .route('/:id')
  .put(updateCategoryRules, validateRequest, updateCategory)
  .delete(categoryIdParamRules, validateRequest, deleteCategory);

module.exports = router;
