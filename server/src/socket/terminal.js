import pty from 'node-pty';
import Docker from 'dockerode';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '../../../');

const docker = new Docker();

export default function setupTerminalSocket(io) {
  io.of('/terminal').on('connection', async (socket) => {
    console.log('Terminal client connected:', socket.id);

    let ptyProcess = null;
    let container = null;

    try {
      // Step 1: Check if Docker is available and responsive
      let hasDocker = false;
      try {
        await docker.ping();
        hasDocker = true;
      } catch (e) {
        hasDocker = false;
      }

      if (hasDocker) {
        try {
          container = await docker.createContainer({
            Image: 'ubuntu',
            Tty: true,
            Cmd: ['/bin/bash'],
            AttachStdin: true,
            AttachStdout: true,
            AttachStderr: true,
            OpenStdin: true,
            StdinOnce: false
          });
          await container.start();

          ptyProcess = pty.spawn('docker', ['exec', '-it', container.id, 'bash'], {
            name: 'xterm-color',
            cols: 80,
            rows: 30,
            cwd: '/',
            env: process.env
          });
        } catch (dockerErr) {
          console.warn('Failed to start Docker container, falling back to local shell:', dockerErr.message);
          hasDocker = false;
        }
      }

      // Step 2: Fallback to local system shell (PowerShell on Windows, bash on Unix)
      if (!ptyProcess) {
        const shell = process.platform === 'win32' ? 'powershell.exe' : 'bash';
        ptyProcess = pty.spawn(shell, [], {
          name: 'xterm-color',
          cols: 80,
          rows: 30,
          cwd: rootDir,
          env: process.env
        });

        socket.emit('output', `\r\n\x1b[36mConnected to Local Shell (${shell}) at ${rootDir}\x1b[0m\r\n\r\n`);
      }

      // Step 3: Stream output from PTY to frontend
      ptyProcess.on('data', (data) => {
        try {
          socket.emit('output', data);
        } catch (err) {
          console.error('Failed to emit terminal output:', err);
        }
      });

      // Step 4: Receive input from frontend
      socket.on('input', (data) => {
        if (ptyProcess) {
          try {
            ptyProcess.write(data);
          } catch (err) {
            console.error('Failed to write to pty:', err);
          }
        }
      });

      // Step 5: Handle resize
      socket.on('resize', ({ cols, rows }) => {
        if (ptyProcess && cols && rows) {
          try {
            ptyProcess.resize(cols, rows);
          } catch (err) {
            // ignore resize errors if pty is closing
          }
        }
      });

      // Step 6: Cleanup on disconnect
      socket.on('disconnect', async () => {
        console.log('Terminal client disconnected:', socket.id);
        if (ptyProcess) {
          try {
            ptyProcess.kill();
          } catch (err) {
            // ignore kill error
          }
        }
        if (container) {
          try {
            await container.stop();
            await container.remove();
          } catch (err) {
            // ignore container cleanup errors
          }
        }
      });

    } catch (err) {
      console.error('Error initializing terminal session:', err);
      socket.emit('output', `\r\n\x1b[31mTerminal initialization error: ${err.message}\x1b[0m\r\n`);
    }
  });
}
