import express from 'express'
import cors from 'cors'
import dotenv from 'dotenv'
import mongoose from 'mongoose'
import jwt from 'jsonwebtoken'
import http from 'http'
import { connectDB } from './LIB/db.js'
import morgan from 'morgan'
import userRouter from './routes/user.routes.js'
import messageRouter from './routes/message.routes.js'
import {Server} from "socket.io"
import aiRouter from "./routes/ai.routes.js";

const PORT = process.env.PORT || 5000
dotenv.config()

const app = express()
const server = http.createServer(app);


export const io = new Server(server, {
    cors: {
        origin: "*",
    },
});

//store online users 
export const usersocketmap={};//userid : socketid

//socket.io connection handler 

io.use((socket, next) => {
    try {
        const token = socket.handshake.auth.token;

        if (!token) {
            return next(new Error("Authentication required"));
        }

        const decoded = jwt.verify(
            token,
            process.env.JWT_SECRET
        );

        socket.userId = decoded.userId;

        next();

    } catch (error) {
        next(new Error("Invalid or expired token"));
    }
});



io.on("connection", (socket) => {

    console.log("A user connected");

    const userId = socket.userId;

    if (!userId) {
        console.log("User ID missing");
        return;
    }

    // Save socket id
    if (!usersocketmap[userId]) {
    usersocketmap[userId] = new Set();
}

usersocketmap[userId].add(socket.id);

    // Send online users to everyone
    io.emit("getonlineUsers", Object.keys(usersocketmap));

    // =========================
    // Typing Indicator
    // =========================
    

    socket.on("typing", ({ receiverId, senderName }) => {
        console.log("SERVER GOT TYPING");
    console.log(receiverId);
    console.log(senderName);

       const receiverSockets = usersocketmap[receiverId];

if (receiverSockets) {
    receiverSockets.forEach((socketId) => {
        io.to(socketId).emit("typing", senderName);
    });
}

    });

    socket.on("stopTyping", ({ receiverId }) => {

        const receiverSockets = usersocketmap[receiverId];

if (receiverSockets) {
    receiverSockets.forEach((socketId) => {
        io.to(socketId).emit("stopTyping");
    });
}
    });

    // =========================
    // Disconnect
    // =========================
socket.on("disconnect", () => {

    console.log("User disconnected");

    usersocketmap[userId]?.delete(socket.id);

    // If no connections remain, remove the user
    if (usersocketmap[userId]?.size === 0) {
        delete usersocketmap[userId];
    }

    io.emit(
        "getonlineUsers",
        Object.keys(usersocketmap)
    );

});
//middleware setup
app.use(morgan('dev'));
app.use(express.json({ limit: '50mb' }));
app.use(cors());
app.use(express.urlencoded({ extended: true }));
app.use("/api/users", userRouter);
app.use("/api/messages", messageRouter);
app.use("/api/ai",aiRouter);



app.use("/api/status",(req,res) => {
    res.status(200).json({ message: "Status check successful" });
});

await connectDB();
server.listen(PORT, () => {
    console.log(`Server is running on port ${PORT}`);
});

export default server;

