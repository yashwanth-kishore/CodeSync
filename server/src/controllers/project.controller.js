import prisma from '../lib/prisma.js';

export const getProjects = async (req, res) => {
  try {
    const projects = await prisma.project.findMany({
      where: {
        OR: [
          { ownerId: req.userId },
          { visibility: 'shared' }
        ]
      },
      orderBy: { updatedAt: 'desc' }
    });

    // Enhance with latest document and metadata
    const enhanced = await Promise.all(
      projects.map(async (p) => {
        const latestDoc = await prisma.document.findFirst({
          where: { projectId: p.id },
          orderBy: { updatedAt: 'desc' },
          select: { name: true, path: true }
        });

        return {
          id: p.id,
          name: p.name,
          roomCode: p.roomCode || p.id,
          description: p.description || 'Collaborative workspace',
          visibility: p.visibility || 'private',
          ownerId: p.ownerId,
          createdAt: p.createdAt,
          updatedAt: p.updatedAt,
          lastOpenedFile: latestDoc ? latestDoc.name : 'README.md',
          lastUpdated: new Date(p.updatedAt).toLocaleDateString([], {
            month: 'short',
            day: 'numeric',
            hour: '2-digit',
            minute: '2-digit'
          }),
          activeUsers: 1,
          isStarred: false
        };
      })
    );

    res.json({ success: true, projects: enhanced });
  } catch (error) {
    console.error('Failed to get projects:', error);
    res.status(500).json({ error: 'Failed to retrieve projects' });
  }
};

export const createProject = async (req, res) => {
  try {
    const { name, description, visibility, roomId, roomCode } = req.body;

    if (!name || !name.trim()) {
      return res.status(400).json({ error: 'Project name is required' });
    }

    // Generate room code if not provided
    const code = roomCode || roomId || (
      'ROOM-' + 
      Math.random().toString(36).substring(2, 6).toUpperCase() + '-' + 
      Math.random().toString(36).substring(2, 6).toUpperCase()
    );

    // Create project in DB
    const project = await prisma.project.create({
      data: {
        name: name.trim(),
        description: description ? description.trim() : 'Collaborative workspace',
        visibility: visibility || 'private',
        roomCode: code,
        ownerId: req.userId
      }
    });

    // Create initial README.md document in DB
    const initialReadme = await prisma.document.create({
      data: {
        projectId: project.id,
        path: 'README.md',
        name: 'README.md',
        content: `# ${project.name}\n\n${project.description || 'Welcome to your collaborative workspace.'}\n\nInvite collaborators using the Room Code: **${code}**`,
        language: 'markdown'
      }
    });

    res.status(201).json({
      success: true,
      project: {
        ...project,
        roomCode: project.roomCode || project.id
      },
      documents: [initialReadme]
    });
  } catch (error) {
    console.error('Failed to create project:', error);
    res.status(500).json({ error: 'Failed to create project' });
  }
};

export const getProjectDetails = async (req, res) => {
  try {
    const rawId = req.params.id;
    if (!rawId) return res.status(400).json({ error: 'Room identifier is required' });
    const id = rawId.trim();

    // Search by ID or roomCode (case-insensitive)
    let project = await prisma.project.findFirst({
      where: {
        OR: [
          { id },
          { roomCode: id },
          { roomCode: { equals: id, mode: 'insensitive' } }
        ]
      }
    });

    // If not found, create a room with this code automatically for seamless joining
    if (!project) {
      project = await prisma.project.create({
        data: {
          name: id.toUpperCase().startsWith('ROOM-') ? `Room ${id}` : id,
          description: 'Collaborative live workspace',
          visibility: 'shared',
          roomCode: id,
          ownerId: req.userId || 'guest'
        }
      });
    }

    // Find documents by project.id and also any previously created under id/roomCode
    let documents = await prisma.document.findMany({
      where: {
        OR: [
          { projectId: project.id },
          { projectId: id },
          { projectId: project.roomCode || '' }
        ]
      },
      orderBy: { path: 'asc' }
    });

    // Ensure at least one README.md exists
    if (documents.length === 0) {
      const readme = await prisma.document.create({
        data: {
          projectId: project.id,
          path: 'README.md',
          name: 'README.md',
          content: `# ${project.name}\n\nWelcome to this collaborative workspace.\nUse the file explorer to add files and begin coding together!`,
          language: 'markdown'
        }
      });
      documents = [readme];
    }

    res.json({
      success: true,
      project: {
        ...project,
        roomCode: project.roomCode || project.id
      },
      documents
    });
  } catch (error) {
    console.error('Failed to get project details:', error);
    res.status(500).json({ error: 'Failed to retrieve project details' });
  }
};

export const updateProject = async (req, res) => {
  try {
    const { id } = req.params;
    const { name, description, visibility } = req.body;

    const project = await prisma.project.findFirst({
      where: {
        OR: [{ id }, { roomCode: id }]
      }
    });

    if (!project) {
      return res.status(404).json({ error: 'Project not found' });
    }

    const updated = await prisma.project.update({
      where: { id: project.id },
      data: {
        ...(name && { name: name.trim() }),
        ...(description !== undefined && { description: description.trim() }),
        ...(visibility && { visibility })
      }
    });

    res.json({ success: true, project: updated });
  } catch (error) {
    console.error('Failed to update project:', error);
    res.status(500).json({ error: 'Failed to update project' });
  }
};

export const deleteProject = async (req, res) => {
  try {
    const { id } = req.params;

    const project = await prisma.project.findFirst({
      where: {
        OR: [{ id }, { roomCode: id }]
      }
    });

    if (!project) {
      return res.status(404).json({ error: 'Project not found' });
    }

    // Clean up related documents, comments, messages
    await prisma.document.deleteMany({ where: { projectId: project.id } });
    await prisma.comment.deleteMany({ where: { projectId: project.id } });
    await prisma.message.deleteMany({ where: { projectId: project.id } });
    await prisma.project.delete({ where: { id: project.id } });

    res.json({ success: true, message: 'Project deleted successfully' });
  } catch (error) {
    console.error('Failed to delete project:', error);
    res.status(500).json({ error: 'Failed to delete project' });
  }
};
