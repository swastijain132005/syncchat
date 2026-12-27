
import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import jwt from 'jsonwebtoken';
import http from 'http';
import { connectDB } from './LIB/db.js';
import morgan from 'morgan';

import userRouter from './routes/user.routes.js';
import messageRouter from './routes/message.routes.js';
import aiRouter from './routes/ai.routes.js';

import { Server } from 'socket.io';

// Load environment variables first
dotenv.config();

const PORT = process.env.PORT || 5000;

// Express app
const app = express();

// HTTP server
const server = http.createServer(app);

// Socket.IO server
export const io = new Server(server, {
    cors: {
        origin: '*',
    },
});

// Store online users
// userId : Set of socketIds
export const usersocketmap = {};

// =====================================
// SOCKET.IO JWT AUTHENTICATION
// =====================================

io.use((socket, next) => {
    try {
        const token = socket.handshake.auth.token;

        if (!token) {
            return next(new Error('Authentication required'));
        }

        const decoded = jwt.verify(
            token,
            process.env.JWT_SECRET
        );

        socket.userId = decoded.userId;

        next();

    } catch (error) {
        next(new Error('Invalid or expired token'));
    }
});

// =====================================
// SOCKET.IO CONNECTION
// =====================================

io.on('connection', (socket) => {

    console.log('A user connected');

    const userId = socket.userId;

    if (!userId) {
        console.log('User ID missing');
        socket.disconnect(true);
        return;
    }

    // Store socket ID for this user
    if (!usersocketmap[userId]) {
        usersocketmap[userId] = new Set();
    }

    usersocketmap[userId].add(socket.id);

    // Broadcast online users
    io.emit(
        'getonlineUsers',
        Object.keys(usersocketmap)
    );

    // =====================================
    // TYPING INDICATOR
    // =====================================

    socket.on('typing', ({ receiverId, senderName }) => {

        console.log('SERVER GOT TYPING');
        console.log(receiverId);
        console.log(senderName);

        const receiverSockets = usersocketmap[receiverId];

        if (receiverSockets) {
            receiverSockets.forEach((socketId) => {
                io.to(socketId).emit('typing', senderName);
            });
        }
    });

    // =====================================
    // STOP TYPING
    // =====================================

    socket.on('stopTyping', ({ receiverId }) => {

        const receiverSockets = usersocketmap[receiverId];

        if (receiverSockets) {
            receiverSockets.forEach((socketId) => {
                io.to(socketId).emit('stopTyping');
            });
        }
    });

    // =====================================
    // DISCONNECT
    // =====================================

    socket.on('disconnect', () => {

        console.log('User disconnected');

        // Remove this socket ID
        usersocketmap[userId]?.delete(socket.id);

        // Remove user only if no sockets remain
        if (usersocketmap[userId]?.size === 0) {
            delete usersocketmap[userId];
        }

        // Broadcast updated online users
        io.emit(
            'getonlineUsers',
            Object.keys(usersocketmap)
        );
    });

}); // Important: closes io.on('connection')

// =====================================
// EXPRESS MIDDLEWARE
// =====================================

app.use(morgan('dev'));

app.use(express.json({ limit: '50mb' }));

app.use(cors());

app.use(express.urlencoded({ extended: true }));

// =====================================
// ROUTES
// =====================================

app.use('/api/users', userRouter);

app.use('/api/messages', messageRouter);

app.use('/api/ai', aiRouter);

app.use('/api/status', (req, res) => {
    res.status(200).json({
        message: 'Status check successful'
    });
});

// =====================================
// DATABASE CONNECTION & SERVER START
// =====================================

const startServer = async () => {
    try {

        await connectDB();

        server.listen(PORT, () => {
            console.log(`Server is running on port ${PORT}`);
        });

    } catch (error) {

        console.error('Failed to start server:', error);

        process.exit(1);
    }
};

startServer();

export default server;
