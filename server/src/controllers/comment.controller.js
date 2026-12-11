import prisma from '../lib/prisma.js';

// Helper to resolve projectId or roomCode to canonical project id
const resolveProjectId = async (identifier) => {
  if (!identifier) return null;
  try {
    const project = await prisma.project.findFirst({
      where: {
        OR: [
          { id: identifier },
          { roomCode: identifier }
        ]
      },
      select: { id: true }
    });
    return project ? project.id : identifier;
  } catch (err) {
    return identifier;
  }
};

// Get all comments for a project (optionally filtered by filePath)
export const getComments = async (req, res) => {
  try {
    const { projectId } = req.params;
    const { filePath } = req.query;

    const canonicalId = await resolveProjectId(projectId);

    const where = {
      OR: [
        { projectId: canonicalId },
        { projectId }
      ]
    };

    if (filePath) {
      where.filePath = filePath;
    }

    const comments = await prisma.comment.findMany({
      where,
      orderBy: { createdAt: 'asc' }
    });

    res.json({ success: true, comments });
  } catch (error) {
    console.error('Failed to get comments:', error);
    res.status(500).json({ error: 'Failed to retrieve comments' });
  }
};

// Create a new comment
export const createComment = async (req, res) => {
  try {
    const { projectId } = req.params;
    const { filePath, lineNumber, content, authorName } = req.body;

    if (!filePath || lineNumber == null || !content) {
      return res.status(400).json({ error: 'filePath, lineNumber, and content are required' });
    }

    const canonicalId = await resolveProjectId(projectId);

    const comment = await prisma.comment.create({
      data: {
        projectId: canonicalId,
        filePath,
        lineNumber: Number(lineNumber),
        content: content.trim(),
        authorId: req.userId,
        authorName: authorName || 'Anonymous'
      }
    });

    res.status(201).json({ success: true, comment });
  } catch (error) {
    console.error('Failed to create comment:', error);
    res.status(500).json({ error: 'Failed to create comment' });
  }
};

// Delete a comment
export const deleteComment = async (req, res) => {
  try {
    const { commentId } = req.params;

    const comment = await prisma.comment.findUnique({
      where: { id: commentId }
    });

    if (!comment) {
      return res.status(404).json({ error: 'Comment not found' });
    }

    // Only allow author to delete (or owner)
    if (comment.authorId !== req.userId) {
      return res.status(403).json({ error: 'Not authorized to delete this comment' });
    }

    await prisma.comment.delete({
      where: { id: commentId }
    });

    res.json({ success: true, message: 'Comment deleted successfully' });
  } catch (error) {
    console.error('Failed to delete comment:', error);
    res.status(500).json({ error: 'Failed to delete comment' });
  }
};

// Toggle resolved status
export const resolveComment = async (req, res) => {
  try {
    const { commentId } = req.params;

    const comment = await prisma.comment.findUnique({
      where: { id: commentId }
    });

    if (!comment) {
      return res.status(404).json({ error: 'Comment not found' });
    }

    const updated = await prisma.comment.update({
      where: { id: commentId },
      data: { resolved: !comment.resolved }
    });

    res.json({ success: true, comment: updated });
  } catch (error) {
    console.error('Failed to resolve comment:', error);
    res.status(500).json({ error: 'Failed to update comment' });
  }
};
