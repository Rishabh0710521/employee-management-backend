import { Server } from "socket.io";
import jwt from "jsonwebtoken";
import User from "./modules/user/userModel.js"; // adjust path to your User model

export default function initSocket(server) {
  const io = new Server(server, {
    cors: {
      origin: "http://localhost:5173",
      credentials: true,
    },
  });

  // Socket auth middleware
  io.use(async (socket, next) => {
    try {
      const token =
        socket.handshake.auth?.token ||
        socket.handshake.headers?.authorization?.replace("Bearer ", "");

      if (!token) return next(new Error("Unauthorized: No token"));

      const decoded = jwt.verify(token, process.env.JWT_SECRET);
      const user = await User.findById(decoded.id).select("_id name role email");

      if (!user) return next(new Error("Unauthorized: User not found"));

      socket.user = {
        id: String(user._id),
        role: user.role,
        name: user.name,
        email: user.email,
      };

      return next();
    } catch (err) {
      return next(new Error("Unauthorized: Invalid token"));
    }
  });

  io.on("connection", (socket) => {
    // Everyone gets personal room if needed in future
    socket.join(`user:${socket.user.id}`);

    // Only admin can join admin room
    if (socket.user.role === "admin") {
      socket.join("room:admins");
    }

    socket.on("disconnect", () => {
      // cleanup handled automatically by socket.io
    });
  });

  return io;
}