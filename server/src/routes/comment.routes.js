import express from 'express';
import { getComments, createComment, deleteComment, resolveComment } from '../controllers/comment.controller.js';
import { requireAuth } from '../middleware/auth.middleware.js';

const router = express.Router();

router.use(requireAuth);

// GET /api/projects/:projectId/comments?filePath=xxx
router.get('/:projectId/comments', getComments);

// POST /api/projects/:projectId/comments
router.post('/:projectId/comments', createComment);

// DELETE /api/projects/:projectId/comments/:commentId
router.delete('/:projectId/comments/:commentId', deleteComment);

// PATCH /api/projects/:projectId/comments/:commentId/resolve
router.patch('/:projectId/comments/:commentId/resolve', resolveComment);

export default router;
