import { Server } from 'socket.io';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { Conversation } from '../models/Conversation.js';
import { Message } from '../models/Message.js';

export function attachSocketServer(httpServer) {
  const io = new Server(httpServer, {
    cors: { origin: env.CLIENT_ORIGIN, credentials: true },
  });

  io.use((socket, next) => {
    const token = socket.handshake.auth?.token;
    if (!token) return next(new Error('UNAUTHORIZED'));
    try {
      const payload = jwt.verify(token, env.JWT_ACCESS_SECRET);
      socket.userId = payload.sub;
      next();
    } catch {
      next(new Error('UNAUTHORIZED'));
    }
  });

  io.on('connection', (socket) => {
    socket.on('join', async ({ conversationId }, ack) => {
      try {
        const conv = await Conversation.findById(conversationId);
        const allowed =
          conv && conv.participants.some((p) => p.toString() === socket.userId);
        if (!allowed) {
          return ack?.({ ok: false, error: 'FORBIDDEN' });
        }
        socket.join(conversationId);
        ack?.({ ok: true });
      } catch {
        ack?.({ ok: false, error: 'ERROR' });
      }
    });

    socket.on('message:send', async ({ conversationId, body }, ack) => {
      try {
        const conv = await Conversation.findById(conversationId);
        const allowed =
          conv && conv.participants.some((p) => p.toString() === socket.userId);
        if (!allowed || !body?.trim()) {
          return ack?.({ ok: false, error: 'FORBIDDEN' });
        }

        const msg = await Message.create({
          conversation: conversationId,
          sender: socket.userId,
          body: body.trim(),
          readBy: [socket.userId],
        });

        for (const p of conv.participants) {
          const pid = p.toString();
          if (pid !== socket.userId) {
            conv.unreadCounts.set(pid, (conv.unreadCounts.get(pid) || 0) + 1);
          }
        }
        conv.lastMessageAt = new Date();
        await conv.save();

        io.to(conversationId).emit('message:new', msg);
        ack?.({ ok: true, message: msg });
      } catch {
        ack?.({ ok: false, error: 'ERROR' });
      }
    });

    socket.on('typing', ({ conversationId, isTyping }) => {
      socket.to(conversationId).emit('typing', { userId: socket.userId, isTyping: !!isTyping });
    });

    socket.on('read', async ({ conversationId }) => {
      const conv = await Conversation.findById(conversationId);
      if (!conv || !conv.participants.some((p) => p.toString() === socket.userId)) return;
      conv.unreadCounts.set(socket.userId, 0);
      await conv.save();
    });
  });

  return io;
}
