const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const cors = require('cors');
const tambola = require('tambola-generator').default;
const path = require('path');

const app = express();
app.use(cors());
app.use(express.static(path.join(__dirname, '../client/dist')));

const server = http.createServer(app);
const io = new Server(server, {
    cors: {
        origin: "*",
        methods: ["GET", "POST"]
    }
});

const rooms = {};

const generateRoomId = () => Math.floor(100000 + Math.random() * 900000).toString();

io.on('connection', (socket) => {
    console.log('User connected:', socket.id);

    socket.on('create_room', (hostName, callback) => {
        const roomId = generateRoomId();
        rooms[roomId] = {
            id: roomId,
            hostId: socket.id,
            hostName,
            players: [],
            numbersDrawn: [],
            currentNumber: null,
            status: 'WAITING',
        };
        socket.join(roomId);
        callback({ roomId });
        console.log(`Room created: ${roomId} by ${hostName}`);
    });

    socket.on('join_room', ({ roomId, playerName }, callback) => {
        const room = rooms[roomId];
        if (room) {
            const player = { id: socket.id, name: playerName, tickets: [] };
            room.players.push(player);
            socket.join(roomId);
            io.to(room.hostId).emit('player_joined', player);
            callback({
                success: true, roomState: {
                    id: room.id,
                    hostName: room.hostName,
                    status: room.status,
                    numbersDrawn: room.numbersDrawn,
                    currentNumber: room.currentNumber
                }
            });
        } else {
            callback({ success: false, message: 'Room not found' });
        }
    });

    socket.on('request_tickets', ({ roomId, count }, callback) => {
        const room = rooms[roomId];
        if (!room) return;

        // Generate tickets
        const generated = tambola.generateTickets(count);
        const tickets = generated.map(t => t._entries);

        const player = room.players.find(p => p.id === socket.id);
        if (player) {
            player.tickets = tickets;
            callback({ tickets });
        }
    });

    socket.on('start_game', ({ roomId }) => {
        const room = rooms[roomId];
        if (room && room.hostId === socket.id) {
            room.status = 'PLAYING';
            io.to(roomId).emit('game_started');
        }
    });

    socket.on('draw_number', ({ roomId }) => {
        const room = rooms[roomId];
        if (room && room.hostId === socket.id) {
            let num;
            // Simple random distinct
            if (room.numbersDrawn.length >= 90) return;

            do {
                num = Math.floor(Math.random() * 90) + 1;
            } while (room.numbersDrawn.includes(num));

            room.numbersDrawn.push(num);
            room.currentNumber = num;
            io.to(roomId).emit('number_drawn', { number: num, history: room.numbersDrawn });
        }
    });

    socket.on('claim_prize', ({ roomId, prizeType, ticketIndex }) => {
        const room = rooms[roomId];
        const player = room.players.find(p => p.id === socket.id);
        if (room && player) {
            io.to(room.hostId).emit('player_claimed', {
                playerId: socket.id,
                playerName: player.name,
                prizeType,
                ticketIndex,
                ticket: player.tickets[ticketIndex]
            });
        }
    });

    socket.on('validate_claim', ({ roomId, playerId, prizeType, valid }) => {
        const room = rooms[roomId];
        if (room && room.hostId === socket.id) {
            const player = room.players.find(p => p.id === playerId);
            io.to(roomId).emit('claim_result', {
                playerName: player ? player.name : 'Unknown',
                prizeType,
                valid
            });
        }
    });

    socket.on('disconnect', () => {
        // Handle disconnect
        // If host, maybe end game?
        // If player, remove?
    });
});

app.get('*', (req, res) => {
    res.sendFile(path.join(__dirname, '../client/dist', 'index.html'));
});

server.listen(3000, () => {
    console.log('Server running on port 3000');
});
