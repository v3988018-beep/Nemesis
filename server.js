const http = require('http');
const fs = require('fs');
const path = require('path');
const { WebSocketServer } = require('ws');

const PORT = process.env.PORT || 8080;
const rooms = new Map();
let idCounter = 0;

function genCode() {
  var chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  var code;
  do { code = ''; for (var i = 0; i < 4; i++) code += chars[Math.random() * chars.length | 0]; } while (rooms.has(code));
  return code;
}

// HTTP server — serves game.html and static files
const server = http.createServer(function(req, res) {
  var file = req.url === '/' ? '/game.html' : req.url.split('?')[0];
  var fp = path.join(__dirname, file);
  fs.readFile(fp, function(err, data) {
    if (err) { res.writeHead(404); res.end('Not found'); return; }
    var ext = path.extname(fp);
    var ct = ext === '.html' ? 'text/html' : ext === '.js' ? 'text/javascript' : 'application/octet-stream';
    res.writeHead(200, { 'Content-Type': ct + '; charset=utf-8' });
    res.end(data);
  });
});

// WebSocket server
const wss = new WebSocketServer({ server: server });

wss.on('connection', function(ws) {
  var playerId = 'p' + (++idCounter);
  var roomCode = null;

  ws.on('message', function(raw) {
    var msg;
    try { msg = JSON.parse(raw); } catch (e) { return; }

    if (msg.type === 'create') {
      var code = genCode();
      rooms.set(code, { code: code, level: msg.level || 0, players: new Map(), started: false });
      roomCode = code;
      var room = rooms.get(code);
      room.players.set(playerId, { ws: ws, id: playerId, name: msg.name || 'Игрок', x: 1.5, y: 1.5, angle: 0, hp: 100 });
      ws.send(JSON.stringify({ type: 'created', code: code, playerId: playerId }));

    } else if (msg.type === 'join') {
      var code2 = (msg.code || '').toUpperCase();
      var room = rooms.get(code2);
      if (!room) { ws.send(JSON.stringify({ type: 'error', msg: 'Комната не найдена' })); return; }
      if (room.players.size >= 4) { ws.send(JSON.stringify({ type: 'error', msg: 'Комната полна' })); return; }
      if (room.started) { ws.send(JSON.stringify({ type: 'error', msg: 'Игра уже началась' })); return; }
      roomCode = code2;
      room.players.set(playerId, { ws: ws, id: playerId, name: msg.name || 'Игрок', x: 1.5, y: 1.5, angle: 0, hp: 100 });
      // Send room info to joiner
      var plist = [];
      room.players.forEach(function(p) { if (p.id !== playerId) plist.push({ id: p.id, name: p.name }); });
      ws.send(JSON.stringify({ type: 'joined', playerId: playerId, code: code2, level: room.level, players: plist }));
      // Notify others
      broadcast(room, playerId, { type: 'player_joined', id: playerId, name: msg.name || 'Игрок' });

    } else if (msg.type === 'start') {
      var room = rooms.get(roomCode);
      if (!room) return;
      room.started = true;
      broadcast(room, null, { type: 'start', level: room.level });

    } else if (msg.type === 'state') {
      var room = rooms.get(roomCode);
      if (!room) return;
      var p = room.players.get(playerId);
      if (p) { p.x = msg.x; p.y = msg.y; p.angle = msg.angle; p.hp = msg.hp; }
      broadcast(room, playerId, { type: 'pstate', id: playerId, x: msg.x, y: msg.y, angle: msg.angle, hp: msg.hp, shooting: msg.shooting, weapon: msg.weapon });

    } else if (msg.type === 'hit') {
      var room = rooms.get(roomCode);
      if (!room) return;
      var target = room.players.get(msg.targetId);
      if (target && target.ws.readyState === 1) {
        target.ws.send(JSON.stringify({ type: 'damaged', fromId: playerId, damage: msg.damage }));
      }

    } else if (msg.type === 'enemies') {
      // Host broadcasts enemy state to all others
      var room = rooms.get(roomCode);
      if (!room) return;
      broadcast(room, playerId, { type: 'enemies', data: msg.data });

    } else if (msg.type === 'enemy_kill') {
      // Host notifies that an enemy was killed
      var room = rooms.get(roomCode);
      if (!room) return;
      broadcast(room, playerId, { type: 'enemy_kill', idx: msg.idx });

    } else if (msg.type === 'kill') {
      var room = rooms.get(roomCode);
      if (!room) return;
      broadcast(room, null, { type: 'kill_feed', killer: msg.killerName, victim: msg.victimName });
    }
  });

  ws.on('close', function() {
    if (!roomCode) return;
    var room = rooms.get(roomCode);
    if (!room) return;
    room.players.delete(playerId);
    broadcast(room, playerId, { type: 'player_left', id: playerId });
    if (room.players.size === 0) rooms.delete(roomCode);
  });
});

function broadcast(room, excludeId, msg) {
  var data = JSON.stringify(msg);
  room.players.forEach(function(p) {
    if (p.id !== excludeId && p.ws.readyState === 1) p.ws.send(data);
  });
}

server.listen(PORT, function() {
  console.log('Nemesis server running at http://localhost:' + PORT);
});
