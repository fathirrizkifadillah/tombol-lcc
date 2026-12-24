const express = require('express');
const http = require('http');
const os = require('os');
const path = require('path');
const { execSync } = require('child_process');
const { Server } = require('socket.io');
const QRCode = require('qrcode');

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
  cors: {
    origin: '*',
  },
  pingInterval: 5000,
  pingTimeout: 10000,
});

const PORT = process.env.PORT || 3000;

// Serve static assets
app.use(express.static(path.join(__dirname, 'public')));

// Routes
app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'host.html'));
});

app.get('/play', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'player.html'));
});

// Helper: detect LAN / Android Hotspot IPv4 addresses safely (Android 13+ Termux friendly)
function getNetworkAddresses() {
  const rawEntries = [];

  try {
    const interfaces = os.networkInterfaces();
    for (const [name, addrs] of Object.entries(interfaces)) {
      if (!addrs) continue;
      for (const addr of addrs) {
        if (addr.family === 'IPv4' && !addr.internal && !addr.address.startsWith('169.254.')) {
          rawEntries.push({ name, address: addr.address });
        }
      }
    }
  } catch {
    // Fallback for Android 13+ Termux where os.networkInterfaces() may throw EACCES
    try {
      const out = execSync('ip -4 addr 2>/dev/null || ifconfig 2>/dev/null', {
        encoding: 'utf8',
        timeout: 1500,
      });
      const matches = out.matchAll(/inet\s+(?:addr:)?(\d+\.\d+\.\d+\.\d+)/g);
      for (const m of matches) {
        const ip = m[1];
        if (!ip.startsWith('127.') && !ip.startsWith('169.254.')) {
          rawEntries.push({ name: 'Network', address: ip });
        }
      }
    } catch {
      // Ignore if restricted by Android SELinux
    }
  }

  const seen = new Set();
  const candidates = [];

  for (const { name, address } of rawEntries) {
    if (seen.has(address)) continue;
    seen.add(address);

    const lowerName = name.toLowerCase();
    let priority = 2;

    // Deprioritize virtual adapters & mobile cellular data (unreachable from LAN/Hotspot)
    if (
      lowerName.includes('virtual') ||
      lowerName.includes('vethernet') ||
      lowerName.includes('wsl') ||
      lowerName.includes('docker') ||
      lowerName.includes('vmware') ||
      lowerName.includes('vbox') ||
      lowerName.includes('rmnet') ||
      lowerName.includes('ccmni') ||
      lowerName.includes('pdp') ||
      lowerName.includes('wwan') ||
      lowerName.includes('dummy') ||
      lowerName.includes('tun')
    ) {
      priority = 0;
    } else if (
      lowerName.startsWith('ap') ||
      lowerName.includes('swlan') ||
      lowerName.includes('softap') ||
      address.startsWith('192.168.43.')
    ) {
      // Android Hotspot interface
      priority = 5;
    } else if (
      lowerName.includes('wi-fi') ||
      lowerName.includes('wifi') ||
      lowerName.includes('wlan') ||
      lowerName.includes('wireless')
    ) {
      priority = 4;
    } else if (
      address.startsWith('192.168.') ||
      address.startsWith('10.')
    ) {
      priority = 3;
    }

    candidates.push({
      name,
      address,
      url: `http://${address}:${PORT}/play`,
      priority,
    });
  }

  candidates.sort((a, b) => b.priority - a.priority);
  return candidates.map(({ name, address, url }) => ({ name, address, url }));
}

// API: Network info for Host QR code
app.get('/api/network-info', (req, res) => {
  const ips = getNetworkAddresses();
  const primaryUrl = ips.length > 0 ? ips[0].url : `http://localhost:${PORT}/play`;
  res.json({
    port: PORT,
    ips,
    primaryUrl,
  });
});

// API: Generate QR Code Data URL locally (works 100% offline)
app.get('/api/qr', async (req, res) => {
  const targetUrl = typeof req.query.url === 'string' && req.query.url.trim()
    ? req.query.url.trim()
    : getNetworkAddresses()[0]?.url || `http://localhost:${PORT}/play`;

  try {
    const dataUrl = await QRCode.toDataURL(targetUrl, {
      width: 360,
      margin: 2,
      errorCorrectionLevel: 'M',
      color: {
        dark: '#0f172a',
        light: '#ffffff',
      },
    });
    res.json({ url: targetUrl, qrDataUrl: dataUrl });
  } catch (err) {
    res.status(500).json({ error: 'Gagal membuat QR Code' });
  }
});

// ==========================================
// Real-time Buzzer State (Atomic in-memory)
// ==========================================
const players = new Map(); // playerId -> { playerId, socketId, name, color, connected, joinedAt }

const round = {
  number: 1,
  status: 'ready', // 'ready' | 'buzzed'
  winner: null, // { playerId, name, color, timestamp }
  winnerHrTimeNs: null, // BigInt monotonic clock (internal)
  runnerUps: [], // [{ playerId, name, color, deltaMs, deltaSec }]
};

function formatDeltaSeconds10(deltaNs) {
  const safeNs = deltaNs > 0n ? deltaNs : 1n;
  const wholeSec = safeNs / 1_000_000_000n;
  const fracNs = (safeNs % 1_000_000_000n).toString().padStart(9, '0');
  return `${wholeSec}.${fracNs}0`;
}

const VALID_HEX = /^#[0-9a-fA-F]{6}$/;
const VALID_SOUNDS = new Set([
  'bell',
  'buzzer',
  'chime',
  'coin',
  'laser',
  'horn',
  'fanfare',
  'whistle',
  'gong',
  'boing',
  'siren',
  'duck',
]);

function getPublicState() {
  const playerList = Array.from(players.values())
    .map((p) => ({
      playerId: p.playerId,
      name: p.name,
      color: p.color,
      sound: p.sound,
      connected: p.connected,
      joinedAt: p.joinedAt,
    }))
    .sort((a, b) => {
      if (a.connected !== b.connected) return a.connected ? -1 : 1;
      return a.joinedAt - b.joinedAt;
    });

  return {
    round: {
      number: round.number,
      status: round.status,
      winner: round.winner,
      runnerUps: round.runnerUps,
    },
    players: playerList,
  };
}

function broadcastState() {
  io.emit('state:update', getPublicState());
}

io.on('connection', (socket) => {
  // Host connects
  socket.on('host:join', () => {
    socket.join('hosts');
    socket.emit('state:update', getPublicState());
  });

  // Player registers / reconnects
  socket.on('player:join', (payload = {}, ack) => {
    const rawName = typeof payload.name === 'string' ? payload.name.trim() : '';
    if (!rawName) {
      if (typeof ack === 'function') ack({ ok: false, error: 'Nama tim wajib diisi.' });
      return;
    }

    const name = rawName.slice(0, 30);
    const color =
      typeof payload.color === 'string' && VALID_HEX.test(payload.color)
        ? payload.color
        : '#ef4444';

    const sound =
      typeof payload.sound === 'string' && VALID_SOUNDS.has(payload.sound)
        ? payload.sound
        : 'bell';

    const playerId =
      typeof payload.playerId === 'string' && payload.playerId.trim()
        ? payload.playerId.trim().slice(0, 64)
        : `p_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;

    const existing = players.get(playerId);
    const playerRecord = {
      playerId,
      socketId: socket.id,
      name,
      color,
      sound,
      connected: true,
      joinedAt: existing ? existing.joinedAt : Date.now(),
    };

    players.set(playerId, playerRecord);
    socket.data.playerId = playerId;
    socket.join('players');

    // Sync winner display info if the current winner updated their name/color/sound
    if (round.winner && round.winner.playerId === playerId) {
      round.winner.name = name;
      round.winner.color = color;
      round.winner.sound = sound;
    }

    broadcastState();

    if (typeof ack === 'function') {
      ack({
        ok: true,
        playerId,
        player: {
          playerId: playerRecord.playerId,
          name: playerRecord.name,
          color: playerRecord.color,
          sound: playerRecord.sound,
        },
        state: getPublicState(),
      });
    }
  });

  // Player intentionally leaves to change team
  socket.on('player:leave', () => {
    const playerId = socket.data.playerId;
    if (playerId && players.has(playerId)) {
      players.delete(playerId);
      socket.data.playerId = null;
      socket.leave('players');
      broadcastState();
    }
  });

  // Player presses the buzzer!
  socket.on('player:buzz', (ack) => {
    const playerId = socket.data.playerId;
    const player = playerId ? players.get(playerId) : null;

    if (!player) {
      if (typeof ack === 'function') ack({ ok: false, reason: 'not_joined' });
      return;
    }

    const now = Date.now();
    const nowHr = process.hrtime.bigint();

    // First one to arrive wins atomically!
    if (round.status === 'ready') {
      round.status = 'buzzed';
      round.winnerHrTimeNs = nowHr;
      round.winner = {
        playerId: player.playerId,
        name: player.name,
        color: player.color,
        sound: player.sound,
        timestamp: now,
      };
      round.runnerUps = [];

      io.emit('buzz:winner', {
        winner: round.winner,
        roundNumber: round.number,
      });
      broadcastState();

      if (typeof ack === 'function') {
        ack({ ok: true, isWinner: true, winner: round.winner });
      }
      return;
    }

    // Already buzzed — record close runner-ups (within 5 seconds) for transparency on host screen
    if (
      round.winner &&
      round.winnerHrTimeNs !== null &&
      player.playerId !== round.winner.playerId &&
      !round.runnerUps.some((r) => r.playerId === player.playerId)
    ) {
      const deltaNs = nowHr > round.winnerHrTimeNs ? nowHr - round.winnerHrTimeNs : 1n;
      if (deltaNs <= 5_000_000_000n && round.runnerUps.length < 5) {
        round.runnerUps.push({
          playerId: player.playerId,
          name: player.name,
          color: player.color,
          deltaMs: Number(deltaNs) / 1e6,
          deltaSec: formatDeltaSeconds10(deltaNs),
        });
        broadcastState();
      }
    }

    if (typeof ack === 'function') {
      ack({
        ok: false,
        isWinner: false,
        winner: round.winner,
      });
    }
  });

  // Host resets buzzer for next question
  socket.on('host:reset', () => {
    round.status = 'ready';
    round.winner = null;
    round.winnerHrTimeNs = null;
    round.runnerUps = [];
    round.number += 1;

    io.emit('round:reset', { roundNumber: round.number });
    broadcastState();
  });

  // Host removes a player
  socket.on('host:kick', (playerId) => {
    const target = players.get(playerId);
    if (!target) return;

    const targetSocket = io.sockets.sockets.get(target.socketId);
    if (targetSocket) {
      targetSocket.emit('player:kicked');
      targetSocket.data.playerId = null;
      targetSocket.leave('players');
    }

    players.delete(playerId);
    broadcastState();
  });

  // Host cleans up offline players
  socket.on('host:clear-offline', () => {
    let changed = false;
    for (const [id, p] of players.entries()) {
      if (!p.connected) {
        players.delete(id);
        changed = true;
      }
    }
    if (changed) broadcastState();
  });

  socket.on('disconnect', () => {
    const playerId = socket.data.playerId;
    if (playerId && players.has(playerId)) {
      const player = players.get(playerId);
      if (player.socketId === socket.id) {
        player.connected = false;
        broadcastState();
      }
    }
  });
});

server.listen(PORT, '0.0.0.0', () => {
  const ips = getNetworkAddresses();
  console.log('\n==================================================');
  console.log('  🔔 TOMBOL LCC (Lomba Cerdas Cermat) SIAP!');
  console.log('==================================================');
  console.log(`  💻 Layar Laptop (Host) : http://localhost:${PORT}`);
  if (ips.length > 0) {
    ips.forEach((ip, idx) => {
      const label = idx === 0 ? '📱 HP Peserta (1 WiFi) ' : '   Alternatif IP       ';
      console.log(`  ${label}: ${ip.url}  (${ip.name})`);
    });
  } else {
    console.log(`  📱 HP Peserta          : http://localhost:${PORT}/play`);
  }
  console.log('--------------------------------------------------');
  console.log('  🌐 Pakai Tunneling (beda jaringan / internet):');
  console.log(`     npx cloudflared tunnel --url http://localhost:${PORT}`);
  console.log(`     atau: ngrok http ${PORT}`);
  console.log('==================================================\n');
});
