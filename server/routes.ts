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

  // Chat routes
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
      // Cache contacts for 10 seconds
      res.set('Cache-Control', 'public, max-age=10');
      res.json(contacts);
    } catch (error) {
      res.status(500).json({ message: "Gagal mengambil kontak" });
    }
  });

  app.post("/api/chat/contacts/:userId", async (req, res) => {
    try {
      const { userId } = req.params;
      const { toWeyId, message } = req.body;

      if (!toWeyId || !userId) {
        return res.status(400).json({ message: "Data tidak lengkap" });
      }

      // Check if contact exists
      const contactUser = await storage.getUserByWeyId(toWeyId);
      if (!contactUser) {
        return res.status(404).json({ message: "Wey ID tidak ditemukan" });
      }

      const request = await storage.sendFriendRequest(userId, toWeyId, message);
      res.json({ message: "Permintaan pertemanan terkirim", request });
    } catch (error: any) {
      console.error('Add contact error:', error);
      if (error.message === 'Already friends') {
        return res.status(400).json({ message: "Sudah berteman" });
      }
      if (error.message === 'Friend request already sent') {
        return res.status(400).json({ message: "Permintaan pertemanan sudah dikirim" });
      }
      res.status(500).json({ message: "Gagal mengirim permintaan pertemanan" });
    }
  });

  app.get("/api/chat/messages/:userId/:contactWeyId", async (req, res) => {
    try {
      const { userId, contactWeyId } = req.params;
      const messages = await storage.getChatMessages(userId, contactWeyId);
      // Cache messages for 5 seconds
      res.set('Cache-Control', 'public, max-age=5');
      res.json(messages);
    } catch (error) {
      res.status(500).json({ message: "Gagal mengambil pesan" });
    }
  });

  app.post("/api/chat/messages/:userId", async (req, res) => {
    try {
      const { userId } = req.params;
      const data = insertChatMessageSchema.parse(req.body);

      console.log('Sending message:', { userId, data });
      const message = await storage.sendMessage(userId, data);
      console.log('Message sent:', message);
      
      // Send real-time notification to recipient
      const recipientUser = await storage.getUserByWeyId(data.toWeyId);
      if (recipientUser && (global as any).sendRealtimeNotification) {
        const senderUser = await storage.getUserById(userId);
        (global as any).sendRealtimeNotification(recipientUser.id, {
          type: 'new_message',
          message: {
            ...message,
            fromUser: {
              id: userId,
              weyId: senderUser?.weyId,
              fullName: senderUser?.fullName
            }
          }
        });
      }
      
      res.json(message);
    } catch (error) {
      console.error('Message send error:', error);
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: "Data pesan tidak valid", errors: error.errors });
      }
      res.status(500).json({ message: "Gagal mengirim pesan" });
    }
  });

  app.post("/api/chat/messages/:userId/:contactWeyId/read", async (req, res) => {
    try {
      const { userId, contactWeyId } = req.params;
      await storage.markMessagesAsRead(userId, contactWeyId);
      res.json({ message: "Pesan ditandai sebagai dibaca" });
    } catch (error) {
      res.status(500).json({ message: "Gagal menandai pesan" });
    }
  });

  // Friend request routes with caching
  app.get("/api/chat/friend-requests/:userId", async (req, res) => {
    try {
      const { userId } = req.params;
      const requests = await storage.getFriendRequests(userId);
      // Cache friend requests for 20 seconds
      res.set('Cache-Control', 'public, max-age=20');
      res.json(requests);
    } catch (error) {
      res.status(500).json({ message: "Gagal mengambil permintaan pertemanan" });
    }
  });

  app.put("/api/chat/friend-requests/:requestId", async (req, res) => {
    try {
      const { requestId } = req.params;
      const { response, userId } = req.body;

      if (!['accepted', 'rejected'].includes(response)) {
        return res.status(400).json({ message: "Response tidak valid" });
      }

      if (!userId) {
        return res.status(400).json({ message: "User ID diperlukan" });
      }

      const request = await storage.respondToFriendRequest(requestId, userId, response);
      res.json({ 
        message: response === 'accepted' ? "Permintaan pertemanan diterima" : "Permintaan pertemanan ditolak",
        request 
      });
    } catch (error: any) {
      console.error('Friend request response error:', error);
      res.status(500).json({ message: error.message || "Gagal merespon permintaan pertemanan" });
    }
  });

  // User status routes
  app.post("/api/user/status/:userId", async (req, res) => {
    try {
      const { userId } = req.params;
      const { isOnline } = req.body;

      await storage.updateUserStatus(userId, isOnline);
      res.json({ message: "Status berhasil diupdate" });
    } catch (error) {
      res.status(500).json({ message: "Gagal mengupdate status" });
    }
  });

  app.get("/api/user/status/:weyId", async (req, res) => {
    try {
      const { weyId } = req.params;
      const status = await storage.getUserStatus(weyId);
      res.json(status);
    } catch (error) {
      res.status(500).json({ message: "Gagal mengambil status user" });
    }
  });

  // Global Chat routes with caching
  app.get("/api/chat/global", async (req, res) => {
    try {
      const messages = await storage.getGlobalChatMessages();
      // Cache for 8 seconds to reduce redundant requests
      res.set('Cache-Control', 'public, max-age=8');
      res.json(messages);
    } catch (error) {
      res.status(500).json({ message: "Gagal mengambil pesan global" });
    }
  });

  app.post("/api/chat/global/:userId", async (req, res) => {
    try {
      const { userId } = req.params;
      const data = insertGlobalChatSchema.parse(req.body);

      const message = await storage.sendGlobalMessage(userId, data);
      
      // Broadcast global message to all connected users
      if ((global as any).broadcastToAll) {
        (global as any).broadcastToAll({
          type: 'new_global_message',
          message: message
        });
      }
      
      res.json(message);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: "Data pesan global tidak valid", errors: error.errors });
      }
      res.status(500).json({ message: "Gagal mengirim pesan global" });
    }
  });

  const httpServer = createServer(app);
  
  // WebSocket Server untuk real-time chat
  const wss = new WebSocketServer({ server: httpServer, path: '/ws' });
  
  // Store user connections
  const userConnections = new Map<string, WebSocket>();
  
  wss.on('connection', (ws: WebSocket, req) => {
    console.log('WebSocket connection established');
    
    ws.on('message', (data) => {
      try {
        const message = JSON.parse(data.toString());
        
        if (message.type === 'auth') {
          // Store user connection with their ID
          userConnections.set(message.userId, ws);
          console.log(`User ${message.userId} connected to WebSocket`);
          
          ws.send(JSON.stringify({
            type: 'auth_success',
            message: 'Connected to real-time chat'
          }));
        }
      } catch (error) {
        console.error('WebSocket message error:', error);
      }
    });
    
    ws.on('close', () => {
      // Remove user connection when they disconnect
      userConnections.forEach((socket, userId) => {
        if (socket === ws) {
          userConnections.delete(userId);
          console.log(`User ${userId} disconnected from WebSocket`);
        }
      });
    });
    
    ws.on('error', (error) => {
      console.error('WebSocket error:', error);
    });
  });
  
  // Function to send real-time notifications
  (global as any).sendRealtimeNotification = (userId: string, notification: any) => {
    const userSocket = userConnections.get(userId);
    if (userSocket && userSocket.readyState === WebSocket.OPEN) {
      userSocket.send(JSON.stringify(notification));
    }
  };
  
  // Function to notify all connected users
  (global as any).broadcastToAll = (notification: any) => {
    userConnections.forEach((socket, userId) => {
      if (socket.readyState === WebSocket.OPEN) {
        socket.send(JSON.stringify(notification));
      }
    });
  };
  
  return httpServer;
}