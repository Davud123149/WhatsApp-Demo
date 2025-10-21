// server.js
const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const cors = require('cors');

const app = express();
app.use(express.json());
app.use(cors());

const server = http.createServer(app);
const io = new Server(server, { cors: { origin: '*' } });

// In-memory demo stores (NOT for production)
const users = []; // { id, name, password, isAdmin }
const socketsByUser = new Map();
const messages = {}; // messages[key] = [{from,to,text,ts}]

function mkId() { return Math.random().toString(36).slice(2,9); }

// Register
app.post('/register', (req, res) => {
  const { name, password, isAdmin } = req.body;
  if (!name || !password) return res.status(400).json({ error: 'Missing name or password' });
  if (users.find(u => u.name === name)) return res.status(400).json({ error: 'Name taken' });
  const user = { id: mkId(), name, password, isAdmin: !!isAdmin };
  users.push(user);
  res.json({ user: { id: user.id, name: user.name, isAdmin: user.isAdmin } });
});

// Login
app.post('/login', (req, res) => {
  const { name, password } = req.body;
  const user = users.find(u => u.name === name && u.password === password);
  if (!user) return res.status(401).json({ error: 'Invalid credentials' });
  res.json({ user: { id: user.id, name: user.name, isAdmin: user.isAdmin } });
});

// List users
app.get('/users', (req, res) => {
  const { userId } = req.query;
  const reqUser = users.find(u => u.id === userId);
  if (!reqUser) return res.status(401).json({ error: 'Unknown userId' });
  if (reqUser.isAdmin) return res.json({ users: users.map(u => ({ id: u.id, name: u.name })) });
  return res.json({ users: users.filter(u => u.id !== reqUser.id).map(u => ({ id: u.id, name: u.name })) });
});

// Get chat history
app.get('/messages', (req, res) => {
  const { a, b } = req.query;
  if (!a || !b) return res.status(400).json({ error: 'Missing a or b' });
  const key = [a,b].sort().join('_');
  res.json({ messages: messages[key] || [] });
});

// Socket.IO
io.on('connection', (socket) => {
  console.log('socket connected', socket.id);
  socket.on('join', ({ userId }) => {
    socketsByUser.set(userId, socket.id);
    socket.userId = userId;
    console.log('user joined', userId);
  });

  socket.on('private_message', ({ to, from, text }) => {
    const ts = Date.now();
    const key = [to, from].sort().join('_');
    messages[key] = messages[key] || [];
    const msg = { from, to, text, ts };
    messages[key].push(msg);

    // deliver to receiver if connected
    const sockId = socketsByUser.get(to);
    if (sockId) io.to(sockId).emit('private_message', msg);
    // echo to sender
    if (socket.id) socket.emit('private_message', msg);
  });

  socket.on('disconnect', () => {
    if (socket.userId) socketsByUser.delete(socket.userId);
    console.log('socket disconnected', socket.id);
  });
});

const PORT = process.env.PORT || 4000;
server.listen(PORT, () => console.log('Server listening on', PORT));
