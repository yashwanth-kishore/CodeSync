import express from 'express';
import { 
  getProjects, 
  createProject, 
  getProjectDetails,
  updateProject,
  deleteProject
} from '../controllers/project.controller.js';
import { requireAuth } from '../middleware/auth.middleware.js';

const router = express.Router();

router.use(requireAuth);

router.get('/', getProjects);
router.post('/', createProject);
router.get('/:id', getProjectDetails);
router.patch('/:id', updateProject);
router.delete('/:id', deleteProject);

export default router;
