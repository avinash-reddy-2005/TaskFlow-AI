const express = require('express');
const {
  createTask,
  getTasks,
  getTaskById,
  updateTask,
  updateTaskStatus,
  deleteTask,
  addSubtask,
  updateSubtask,
  deleteSubtask,
  getTaskStats,
} = require('../controllers/taskController');
const { protect } = require('../middleware/authMiddleware');
const { verifyCsrf } = require('../middleware/csrfMiddleware');
const validateRequest = require('../middleware/validateMiddleware');
const {
  taskIdParamRules,
  createTaskRules,
  updateTaskRules,
  updateStatusRules,
  subtaskCreateRules,
  subtaskUpdateRules,
  subtaskDeleteRules,
} = require('../validators/taskValidator');

const router = express.Router();

router.use(protect, verifyCsrf);

// Stats route must be declared before /:id
router.get('/stats', getTaskStats);

router.route('/').get(getTasks).post(createTaskRules, validateRequest, createTask);

router
  .route('/:id')
  .get(taskIdParamRules, validateRequest, getTaskById)
  .put(updateTaskRules, validateRequest, updateTask)
  .delete(taskIdParamRules, validateRequest, deleteTask);

router.patch('/:id/status', updateStatusRules, validateRequest, updateTaskStatus);

router.post('/:id/subtasks', subtaskCreateRules, validateRequest, addSubtask);
router.patch('/:id/subtasks/:subtaskId', subtaskUpdateRules, validateRequest, updateSubtask);
router.delete('/:id/subtasks/:subtaskId', subtaskDeleteRules, validateRequest, deleteSubtask);

module.exports = router;
