
import type { Express } from "express";
import { createServer, type Server } from "http";
import { WebSocketServer, WebSocket } from 'ws';
import { storage } from "./storage";
import { 
  loginSchema, 
  registerSchema, 
  insertTransactionSchema,
  insertContactSchema,
  insertChatMessageSchema,
  insertGlobalChatSchema,
  insertFriendRequestSchema
} from "@shared/schema";
import { z } from "zod";

// WebSocket connection management
const connectedUsers = new Map<string, WebSocket>();

export async function registerRoutes(app: Express): Promise<Server> {
  // Authentication routes
  app.post("/api/auth/register", async (req, res) => {
    try {
      const data = registerSchema.parse(req.body);

      // Check if private key already exists
      const existingUser = await storage.getUserByPrivateKey(data.privateKey);
      if (existingUser) {
        return res.status(400).json({ message: "Private key sudah digunakan" });
      }

      const user = await storage.createUser(data);
      res.json({ 
        message: "Akun berhasil dibuat", 
        user: { id: user.id, fullName: user.fullName, monthlyTarget: user.monthlyTarget, weyId: user.weyId }
      });
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: "Data tidak valid", errors: error.errors });
      }
      res.status(500).json({ message: "Terjadi kesalahan server" });
    }
  });

  app.post("/api/auth/login", async (req, res) => {
    try {
      const { privateKey } = loginSchema.parse(req.body);

      const user = await storage.getUserByPrivateKey(privateKey);
      if (!user) {
        return res.status(401).json({ message: "Private key tidak valid" });
      }

      res.json({ 
        message: "Login berhasil",
        user: { id: user.id, fullName: user.fullName, monthlyTarget: user.monthlyTarget, weyId: user.weyId }
      });
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: "Data tidak valid", errors: error.errors });
      }
      res.status(500).json({ message: "Terjadi kesalahan server" });
    }
  });

  // Transaction routes
  app.get("/api/transactions/:userId", async (req, res) => {
    try {
      const { userId } = req.params;
      const limit = req.query.limit ? parseInt(req.query.limit as string) : undefined;

      const transactions = await storage.getUserTransactions(userId, limit);
      res.json(transactions);
    } catch (error) {
      res.status(500).json({ message: "Gagal mengambil data transaksi" });
    }
  });

  app.post("/api/transactions/:userId", async (req, res) => {
    try {
      const { userId } = req.params;
      const data = insertTransactionSchema.parse(req.body);

      const transaction = await storage.createTransaction({ ...data, userId });
      res.json({ message: "Transaksi berhasil ditambahkan", transaction });
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: "Data transaksi tidak valid", errors: error.errors });
      }
      res.status(500).json({ message: "Gagal menambahkan transaksi" });
    }
  });

  app.delete("/api/transactions/:userId/:transactionId", async (req, res) => {
    try {
      const { userId, transactionId } = req.params;

      await storage.deleteTransaction(transactionId, userId);
      res.json({ message: "Transaksi berhasil dihapus" });
    } catch (error) {
      res.status(500).json({ message: "Gagal menghapus transaksi" });
    }
  });

  // Analytics routes
  app.get("/api/analytics/balance/:userId", async (req, res) => {
    try {
      const { userId } = req.params;
      const balance = await storage.getUserBalance(userId);
      res.json(balance);
    } catch (error) {
      res.status(500).json({ message: "Gagal mengambil data saldo" });
    }
  });

  app.get("/api/analytics/categories/:userId", async (req, res) => {
    try {
      const { userId } = req.params;
      const categories = await storage.getUserCategoryStats(userId);
      res.json(categories);
    } catch (error) {
      res.status(500).json({ message: "Gagal mengambil statistik kategori" });
    }
  });

  app.get("/api/analytics/transactions/:userId/range", async (req, res) => {
    try {
      const { userId } = req.params;
      const { startDate, endDate } = req.query;

      if (!startDate || !endDate) {
        return res.status(400).json({ message: "startDate dan endDate diperlukan" });
      }

      const transactions = await storage.getUserTransactionsByDateRange(
        userId,
        new Date(startDate as string),
        new Date(endDate as string)
      );
      res.json(transactions);
    } catch (error) {
      res.status(500).json({ message: "Gagal mengambil data transaksi berdasarkan rentang tanggal" });
    }
  });

  app.get("/api/analytics/weekly/:userId", async (req, res) => {
    try {
      const { userId } = req.params;
      const weekCount = req.query.weeks ? parseInt(req.query.weeks as string) : 4;

      const weeklyStats = await storage.getWeeklyStats(userId, weekCount);
      res.json(weeklyStats);
    } catch (error) {
      res.status(500).json({ message: "Gagal mengambil statistik mingguan" });
    }
  });

  // Smart quick actions - get average amounts by category
  app.get('/api/analytics/averages/:userId', async (req, res) => {
    try {
      const { userId } = req.params;

      const thirtyDaysAgo = new Date();
      thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

      const transactions = await storage.getTransactionsByDateRange(userId, thirtyDaysAgo, new Date());

      // Calculate averages by category and type
      const categoryData = transactions.reduce((acc: Record<string, { total: number; count: number; type: string; category: string }>, transaction: any) => {
        const key = `${transaction.type}_${transaction.category}`;
        if (!acc[key]) {
          acc[key] = { total: 0, count: 0, type: transaction.type, category: transaction.category };
        }
        acc[key].total += parseFloat(transaction.amount);
        acc[key].count += 1;
        return acc;
      }, {});

      // Calculate averages
      const averages = Object.values(categoryData).map((data: any) => ({
        type: data.type,
        category: data.category,
        averageAmount: Math.round(data.total / data.count),
        transactionCount: data.count
      }));

      res.json(averages);
    } catch (error) {
      console.error('Error fetching category averages:', error);
      res.status(500).json({ message: 'Gagal mengambil data rata-rata kategori' });
    }
  });

  // Chat routes - initial data loading only
  app.get("/api/auth/user/:userId", async (req, res) => {
    try {
      const { userId } = req.params;
      const user = await storage.getUserById(userId);
      if (!user) {
        return res.status(404).json({ message: "User tidak ditemukan" });
      }
      res.json({ weyId: user.weyId, fullName: user.fullName });
    } catch (error) {
      res.status(500).json({ message: "Gagal mengambil data user" });
    }
  });

  app.get("/api/chat/contacts/:userId", async (req, res) => {
    try {
      const { userId } = req.params;
      const contacts = await storage.getUserContacts(userId);
      res.json(contacts);
    } catch (error) {
      res.status(500).json({ message: "Gagal mengambil kontak" });
    }
  });

  app.get("/api/chat/messages/:userId/:contactWeyId", async (req, res) => {
    try {
      const { userId, contactWeyId } = req.params;
      const messages = await storage.getChatMessages(userId, contactWeyId);
      res.json(messages);
    } catch (error) {
      res.status(500).json({ message: "Gagal mengambil pesan" });
    }
  });

  app.get("/api/chat/global", async (req, res) => {
    try {
      const messages = await storage.getGlobalChatMessages();
      res.json(messages);
    } catch (error) {
      res.status(500).json({ message: "Gagal mengambil pesan global" });
    }
  });

  app.get("/api/chat/friend-requests/:userId", async (req, res) => {
    try {
      const { userId } = req.params;
      const requests = await storage.getFriendRequests(userId);
      res.json(requests);
    } catch (error) {
      res.status(500).json({ message: "Gagal mengambil permintaan pertemanan" });
    }
  });

  // User status routes
  app.get("/api/user/status/:weyId", async (req, res) => {
    try {
      const { weyId } = req.params;
      const status = await storage.getUserStatus(weyId);
      res.json(status);
    } catch (error) {
      res.status(500).json({ message: "Gagal mengambil status user" });
    }
  });

  const httpServer = createServer(app);

  // WebSocket Server for real-time chat
  const wss = new WebSocketServer({ 
    server: httpServer,
    path: '/ws',
    perMessageDeflate: false, // Disable compression for better compatibility
    clientTracking: true,
    maxPayload: 16 * 1024, // 16KB max message size
    handleProtocols: () => false, // No subprotocols
    verifyClient: (info) => {
      // Basic verification - can be enhanced later
      return true;
    }
  });

  // Helper function to broadcast to specific user
  const sendToUser = (userId: string, data: any) => {
    const userWs = connectedUsers.get(userId);
    if (userWs && userWs.readyState === WebSocket.OPEN) {
      userWs.send(JSON.stringify(data));
    }
  };

  // Helper function to broadcast to all connected users
  const broadcastToAll = (data: any) => {
    connectedUsers.forEach((ws) => {
      if (ws.readyState === WebSocket.OPEN) {
        ws.send(JSON.stringify(data));
      }
    });
  };

  wss.on('connection', (ws: WebSocket) => {
    console.log('New WebSocket connection');
    let userId: string | null = null;
    let isAuthenticated = false;

    ws.on('message', async (message: Buffer) => {
      try {
        const data = JSON.parse(message.toString());
        console.log('WebSocket message received:', data);

        switch (data.type) {
          case 'auth':
            // Prevent duplicate authentication
            if (isAuthenticated && userId === data.userId) {
              console.log(`User ${data.userId} already authenticated, ignoring duplicate auth`);
              ws.send(JSON.stringify({
                type: 'auth_success',
                message: 'Already connected to real-time chat'
              }));
              return;
            }
            
            const newUserId = data.userId;
            
            // Close any existing connection for this user
            const existingWs = connectedUsers.get(newUserId);
            if (existingWs && existingWs !== ws && existingWs.readyState === WebSocket.OPEN) {
              console.log(`Closing existing connection for user ${newUserId}`);
              existingWs.close(1000, 'New connection established');
              connectedUsers.delete(newUserId);
            }
            
            userId = newUserId;
            connectedUsers.set(userId, ws);
            isAuthenticated = true;
            await storage.updateUserStatus(userId, true);
            ws.send(JSON.stringify({
              type: 'auth_success',
              message: 'Connected to real-time chat'
            }));
            console.log(`User ${userId} authenticated via WebSocket`);
            break;

          case 'add_contact':
            if (!userId) break;
            try {
              const request = await storage.sendFriendRequest(userId, data.toWeyId, data.message);
              
              // Find recipient and send real-time notification
              const recipientUser = await storage.getUserByWeyId(data.toWeyId);
              if (recipientUser) {
                sendToUser(recipientUser.id, {
                  type: 'friend_request',
                  request: {
                    ...request,
                    fromUser: await storage.getUserById(userId)
                  }
                });
              }

              ws.send(JSON.stringify({
                type: 'add_contact_success',
                message: 'Permintaan pertemanan terkirim'
              }));
            } catch (error: any) {
              ws.send(JSON.stringify({
                type: 'error',
                message: error.message
              }));
            }
            break;

          case 'respond_friend_request':
            if (!userId) break;
            try {
              const request = await storage.respondToFriendRequest(data.requestId, userId, data.response);
              
              // Notify the sender
              sendToUser(request.fromUserId, {
                type: 'friend_request_response',
                response: data.response,
                message: data.response === 'accepted' ? 'Permintaan pertemanan diterima' : 'Permintaan pertemanan ditolak'
              });

              // Send updated contacts to both users
              const userContacts = await storage.getUserContacts(userId);
              ws.send(JSON.stringify({
                type: 'contacts_updated',
                contacts: userContacts
              }));

              if (data.response === 'accepted') {
                const senderContacts = await storage.getUserContacts(request.fromUserId);
                sendToUser(request.fromUserId, {
                  type: 'contacts_updated',
                  contacts: senderContacts
                });
              }

            } catch (error: any) {
              ws.send(JSON.stringify({
                type: 'error',
                message: error.message
              }));
            }
            break;

          case 'send_message':
            if (!userId) break;
            try {
              const messageData = insertChatMessageSchema.parse(data.messageData);
              const message = await storage.sendMessage(userId, messageData);
              
              // Get sender info
              const sender = await storage.getUserById(userId);
              
              // Find recipient and send real-time message
              const recipientUser = await storage.getUserByWeyId(messageData.toWeyId);
              if (recipientUser) {
                sendToUser(recipientUser.id, {
                  type: 'new_message',
                  message: {
                    ...message,
                    fromUser: sender
                  }
                });

                // Update recipient's contacts
                const recipientContacts = await storage.getUserContacts(recipientUser.id);
                sendToUser(recipientUser.id, {
                  type: 'contacts_updated',
                  contacts: recipientContacts
                });
              }

              // Send confirmation to sender
              ws.send(JSON.stringify({
                type: 'message_sent',
                message: message
              }));

              // Update sender's contacts
              const senderContacts = await storage.getUserContacts(userId);
              ws.send(JSON.stringify({
                type: 'contacts_updated',
                contacts: senderContacts
              }));

            } catch (error) {
              ws.send(JSON.stringify({
                type: 'error',
                message: 'Gagal mengirim pesan'
              }));
            }
            break;

          case 'send_global_message':
            if (!userId) break;
            try {
              const globalMessageData = insertGlobalChatSchema.parse(data.messageData);
              const message = await storage.sendGlobalMessage(userId, globalMessageData);
              
              // Get sender info
              const sender = await storage.getUserById(userId);
              
              // Broadcast to all users
              broadcastToAll({
                type: 'new_global_message',
                message: {
                  ...message,
                  user: sender
                }
              });

            } catch (error) {
              ws.send(JSON.stringify({
                type: 'error',
                message: 'Gagal mengirim pesan global'
              }));
            }
            break;

          case 'mark_messages_read':
            if (!userId) break;
            try {
              await storage.markMessagesAsRead(userId, data.contactWeyId);
              
              // Update contacts for the user
              const contacts = await storage.getUserContacts(userId);
              ws.send(JSON.stringify({
                type: 'contacts_updated',
                contacts: contacts
              }));
            } catch (error) {
              ws.send(JSON.stringify({
                type: 'error',
                message: 'Gagal menandai pesan sebagai dibaca'
              }));
            }
            break;
        }
      } catch (error) {
        console.error('WebSocket message error:', error);
        ws.send(JSON.stringify({
          type: 'error',
          message: 'Invalid message format'
        }));
      }
    });

    ws.on('close', async () => {
      if (userId && isAuthenticated) {
        console.log(`User ${userId} disconnected`);
        // Only delete if this is the current connection for the user
        if (connectedUsers.get(userId) === ws) {
          connectedUsers.delete(userId);
          await storage.updateUserStatus(userId, false);
        }
        isAuthenticated = false;
      }
    });

    ws.on('error', (error) => {
      console.error('WebSocket error:', error);
    });
  });

  return httpServer;
}
