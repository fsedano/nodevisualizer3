// server.js
const express = require('express');
const cors = require('cors');
const app = express();

app.use(cors({
  origin: 'http://localhost:5173',
  methods: ['GET'],
  credentials: true,
}));

app.get('/events', (req, res) => {
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.setHeader('Access-Control-Allow-Origin', 'http://localhost:5173');

  const interval = setInterval(() => {
    const data = {
      nodes: [
        { id: '1', label: 'Node Parent A' },
        { id: '2', label: 'Node Parent B' },
        { id: '3', label: 'Child 1 Parent A', parentID: '1' },
        { id: '4', label: 'Child 2 Parent A', parentID: '1' },
        { id: '5', label: 'Child 1 Parent B', parentID: '2' },
        { id: '6', label: 'Child 2 Parent B', parentID: '2' }
      ],
      edges: [
        { id: 'e1', source: '1', target: '2' },
        { id: 'e2', source: '3', target: '4' },
        { id: 'e3', source: '5', target: '6' },
      ]
    };
    res.write(`data: ${JSON.stringify(data)}\n\n`);
  }, 2000);

  req.on('close', () => {
    clearInterval(interval);
    res.end();
  });
});

app.listen(3000, () => {
  console.log('Server running on port 3000');
});