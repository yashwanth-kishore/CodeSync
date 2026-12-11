import prisma from '../lib/prisma.js';

// Map: roomId -> Map(socketId -> userData)
const roomUsersMap = new Map();

// Helper to resolve roomId or roomCode to canonical project id
const resolveProjectId = async (identifier) => {
  if (!identifier) return null;
  const clean = String(identifier).trim();
  try {
    const proj = await prisma.project.findFirst({
      where: {
        OR: [
          { id: clean },
          { roomCode: clean },
          { roomCode: { equals: clean, mode: 'insensitive' } }
        ]
      },
      select: { id: true, roomCode: true }
    });
    return proj ? proj.id : clean;
  } catch (err) {
    return clean;
  }
};

export default function setupSocket(io) {
  io.on('connection', (socket) => {
    const { userId, userName, userColor, userAvatar } = socket.handshake.query;
    const currentUser = {
      id: userId || socket.id,
      userId: userId || socket.id,
      name: userName || 'Anonymous',
      color: userColor || '#3b82f6',
      avatar: userAvatar || `https://api.dicebear.com/7.x/adventurer/svg?seed=${userName || socket.id}`
    };

    console.log(`User connected: ${currentUser.name} (${currentUser.id})`);

    // --- Room Joining ---
    socket.on('join-room', async (roomId) => {
      if (!roomId) return;
      socket.join(roomId);
      socket.data = socket.data || {};
      socket.data.currentRoom = roomId;

      if (!roomUsersMap.has(roomId)) {
        roomUsersMap.set(roomId, new Map());
      }
      roomUsersMap.get(roomId).set(socket.id, currentUser);

      console.log(`User ${currentUser.name} joined room ${roomId}`);

      // Notify others in the room
      socket.to(roomId).emit('user-joined', currentUser);

      // Send complete active user list to everyone in room
      const activeList = Array.from(roomUsersMap.get(roomId).values());
      io.to(roomId).emit('room-users', activeList);

      // Send recent chat history for this project/room
      try {
        const canonicalId = await resolveProjectId(roomId);
        const history = await prisma.message.findMany({
          where: {
            OR: [
              { projectId: canonicalId },
              { projectId: roomId }
            ]
          },
          orderBy: { createdAt: 'asc' },
          take: 50
        });

        if (history && history.length > 0) {
          socket.emit('chat-history', history);
        }
      } catch (err) {
        console.error('Failed to load chat history:', err);
      }
    });

    // Request active room users
    socket.on('get-room-users', (requestedRoomId) => {
      const room = requestedRoomId || socket.data?.currentRoom;
      if (room && roomUsersMap.has(room)) {
        const activeList = Array.from(roomUsersMap.get(room).values());
        socket.emit('room-users', activeList);
      } else {
        socket.emit('room-users', [currentUser]);
      }
    });

    // --- Chat Messages ---
    socket.on('chat-message', async (data) => {
      const targetRoom = data.projectId || socket.data?.currentRoom;
      if (!targetRoom) return;

      // Broadcast to other users in the room
      socket.to(targetRoom).emit('chat-message', data);

      // Persist to database
      try {
        const canonicalId = await resolveProjectId(targetRoom);
        await prisma.message.create({
          data: {
            projectId: canonicalId,
            userId: data.userId || currentUser.id,
            userName: data.userName || currentUser.name,
            userColor: data.userColor || currentUser.color,
            userAvatar: data.userAvatar || currentUser.avatar,
            text: data.text || '',
            timestamp: data.timestamp || new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
          }
        });
      } catch (err) {
        console.error('Failed to persist chat message:', err);
      }
    });

    // --- Cursor & Presence ---
    socket.on('cursor-move', (data = {}) => {
      const targetRoom = data.projectId || socket.data?.currentRoom;
      if (targetRoom) {
        socket.to(targetRoom).emit('cursor-move', {
          ...data,
          userId: data.userId || currentUser.id,
          userName: data.userName || currentUser.name,
          userColor: data.userColor || currentUser.color
        });
      }
    });

    socket.on('typing-start', (data = {}) => {
      const targetRoom = data.projectId || socket.data?.currentRoom;
      if (targetRoom) {
        socket.to(targetRoom).emit('typing-start', {
          ...data,
          userId: data.userId || currentUser.id,
          userName: data.userName || currentUser.name,
          userColor: data.userColor || currentUser.color
        });
      }
    });

    socket.on('typing-stop', (data = {}) => {
      const targetRoom = data.projectId || socket.data?.currentRoom;
      if (targetRoom) {
        socket.to(targetRoom).emit('typing-stop', {
          ...data,
          userId: data.userId || currentUser.id,
          userName: data.userName || currentUser.name
        });
      }
    });

    // --- File Changes ---
    socket.on('file-change', async (data) => {
      const { path, content, projectId } = data;
      const targetRoom = projectId || socket.data?.currentRoom;
      if (!targetRoom) return;

      socket.to(targetRoom).emit('file-change', data);

      try {
        const canonicalId = await resolveProjectId(targetRoom);
        const docs = await prisma.document.findMany({
          where: { projectId: canonicalId, path }
        });

        if (docs.length > 0) {
          await prisma.document.update({
            where: { id: docs[0].id },
            data: { content }
          });
        } else {
          await prisma.document.create({
            data: {
              projectId: canonicalId,
              path,
              name: path.split('/').pop(),
              content: content || '',
              language: 'plaintext'
            }
          });
        }

        // Touch project updated time
        await prisma.project.update({
          where: { id: canonicalId },
          data: { updatedAt: new Date() }
        }).catch(() => {});
      } catch (err) {
        console.error('Failed to persist file change:', err);
      }
    });

    // --- File Create ---
    socket.on('file-create', async (data) => {
      const { path, language, projectId, content } = data;
      const targetRoom = projectId || socket.data?.currentRoom;
      if (!targetRoom) return;

      socket.to(targetRoom).emit('file-create', data);

      try {
        const canonicalId = await resolveProjectId(targetRoom);
        const name = path.split('/').pop();

        await prisma.document.upsert({
          where: {
            projectId_path: {
              projectId: canonicalId,
              path
            }
          },
          update: {
            language: language || 'plaintext',
            name
          },
          create: {
            projectId: canonicalId,
            path,
            name,
            language: language || 'plaintext',
            content: content || ''
          }
        });
      } catch (err) {
        console.error('Failed to persist file create:', err);
      }
    });

    // --- File Delete ---
    socket.on('file-delete', async (data) => {
      const { path, projectId } = data;
      const targetRoom = projectId || socket.data?.currentRoom;
      if (!targetRoom) return;

      socket.to(targetRoom).emit('file-delete', data);

      try {
        const canonicalId = await resolveProjectId(targetRoom);
        await prisma.document.deleteMany({
          where: { projectId: canonicalId, path }
        });
      } catch (err) {
        console.error('Failed to persist file delete:', err);
      }
    });

    // --- File Rename ---
    socket.on('file-rename', async (data) => {
      const { oldPath, newPath, name, projectId } = data;
      const targetRoom = projectId || socket.data?.currentRoom;
      if (!targetRoom) return;

      socket.to(targetRoom).emit('file-rename', data);

      try {
        const canonicalId = await resolveProjectId(targetRoom);
        const finalName = name || newPath.split('/').pop();
        await prisma.document.updateMany({
          where: { projectId: canonicalId, path: oldPath },
          data: { path: newPath, name: finalName }
        });
      } catch (err) {
        console.error('Failed to persist file rename:', err);
      }
    });

    // --- Folder Events ---
    socket.on('folder-create', (data) => {
      const targetRoom = data.projectId || socket.data?.currentRoom;
      if (targetRoom) {
        socket.to(targetRoom).emit('folder-create', data);
      }
    });

    socket.on('folder-delete', async (data) => {
      const { path, projectId } = data;
      const targetRoom = projectId || socket.data?.currentRoom;
      if (!targetRoom) return;

      socket.to(targetRoom).emit('folder-delete', data);

      try {
        const canonicalId = await resolveProjectId(targetRoom);
        const prefix = path.endsWith('/') ? path : `${path}/`;
        await prisma.document.deleteMany({
          where: {
            projectId: canonicalId,
            OR: [
              { path },
              { path: { startsWith: prefix } }
            ]
          }
        });
      } catch (err) {
        console.error('Failed to persist folder delete:', err);
      }
    });

    socket.on('folder-rename', async (data) => {
      const { oldPath, newPath, projectId } = data;
      const targetRoom = projectId || socket.data?.currentRoom;
      if (!targetRoom) return;

      socket.to(targetRoom).emit('folder-rename', data);

      try {
        const canonicalId = await resolveProjectId(targetRoom);
        const oldPrefix = oldPath.endsWith('/') ? oldPath : `${oldPath}/`;
        const newPrefix = newPath.endsWith('/') ? newPath : `${newPath}/`;

        const docs = await prisma.document.findMany({
          where: {
            projectId: canonicalId,
            path: { startsWith: oldPrefix }
          }
        });

        for (const doc of docs) {
          const updatedPath = newPrefix + doc.path.slice(oldPrefix.length);
          const updatedName = updatedPath.split('/').pop();
          await prisma.document.update({
            where: { id: doc.id },
            data: { path: updatedPath, name: updatedName }
          });
        }
      } catch (err) {
        console.error('Failed to persist folder rename:', err);
      }
    });

    // --- Disconnect Handler ---
    socket.on('disconnect', () => {
      console.log(`User disconnected: ${currentUser.name}`);

      roomUsersMap.forEach((users, roomId) => {
        if (users.has(socket.id)) {
          users.delete(socket.id);

          // Broadcast user left
          socket.to(roomId).emit('user-left', { userId: currentUser.id });
          socket.to(roomId).emit('user-disconnected', { userId: currentUser.id });

          const updatedList = Array.from(users.values());
          socket.to(roomId).emit('room-users', updatedList);

          if (users.size === 0) {
            roomUsersMap.delete(roomId);
          }
        }
      });
    });
  });
}
