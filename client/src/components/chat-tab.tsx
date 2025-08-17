import React, { useState, useEffect, useRef } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { Separator } from '@/components/ui/separator';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Users, MessageCircle, Send, Plus, ArrowLeft, UserPlus, Zap, UserCheck, UserX } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { useVisibility } from '@/hooks/use-visibility';
import { useWebSocket } from '@/hooks/use-websocket';
import { apiRequest } from '@/lib/queryClient';

interface ChatTabProps {
  userId: string;
  userWeyId: string;
  userName: string;
}

interface Contact {
  id: string;
  contactName: string;
  contactWeyId: string;
  lastMessage: string;
  lastMessageTime: string;
  unreadCount: number;
  isOnline?: boolean;
}

interface Message {
  id: string;
  content: string;
  messageType: 'text' | 'ping';
  isRead: boolean;
  createdAt: string;
  fromUserId: string;
  isFromCurrentUser: boolean;
}

interface GlobalMessage {
  id: string;
  content: string;
  createdAt: string;
  user: {
    id: string;
    fullName: string;
    weyId: string;
  };
}

interface FriendRequest {
  id: string;
  fromUserId: string;
  toUserId: string;
  message?: string;
  createdAt: string;
  fromUser: {
    id: string;
    fullName: string;
    weyId: string;
  };
  status: 'pending' | 'accepted' | 'rejected';
}

const formatTime = (dateString: string) => {
  const date = new Date(dateString);
  return date.toLocaleTimeString('id-ID', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false
  });
};

const formatDate = (dateString: string) => {
  const date = new Date(dateString);
  const today = new Date();

  if (date.toDateString() === today.toDateString()) {
    return formatTime(dateString);
  }

  const yesterday = new Date(today);
  yesterday.setDate(yesterday.getDate() - 1);

  if (date.toDateString() === yesterday.toDateString()) {
    return 'Kemarin';
  }

  return date.toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'short'
  });
};

export default function ChatTab({ userId, userWeyId, userName }: ChatTabProps) {
  const [activeChat, setActiveChat] = useState<'contacts' | 'global' | string>('contacts');
  const [selectedContact, setSelectedContact] = useState<Contact | null>(null);
  const [messageInput, setMessageInput] = useState('');
  const [newContactWeyId, setNewContactWeyId] = useState('');
  const [newContactName, setNewContactName] = useState('');
  const [isAddContactOpen, setIsAddContactOpen] = useState(false);
  const [lastActivity, setLastActivity] = useState(Date.now());
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const isPageVisible = useVisibility();
  
  // WebSocket connection for real-time chat
  const { isConnected: isWebSocketConnected } = useWebSocket({
    userId,
    onMessage: (data) => {
      if (data.type === 'new_message') {
        // Show notification for new messages
        toast({
          title: "💬 Pesan Baru",
          description: `Dari ${data.message.fromUser?.fullName || data.message.fromUser?.weyId}`,
        });
      }
    }
  });

  // Update activity timestamp when user interacts
  const updateActivity = () => {
    setLastActivity(Date.now());
  };

  // Check if user has been inactive for more than 5 minutes
  const isInactive = Date.now() - lastActivity > 5 * 60 * 1000;

  // Mock user object for demonstration purposes, replace with actual auth context
  const user = { id: userId, fullName: userName, weyId: userWeyId };

  // Fetch contacts with optimized polling
  const { data: contacts = [], refetch: refetchContacts } = useQuery<Contact[]>({
    queryKey: ['/api/chat/contacts', userId],
    queryFn: async () => {
      const res = await apiRequest('GET', `/api/chat/contacts/${userId}`);
      if (!res.ok) throw new Error('Failed to fetch contacts');
      return res.json();
    },
    enabled: !!userId,
    refetchInterval: (activeChat === 'contacts' && isPageVisible && !isInactive && !isWebSocketConnected) ? 60000 : false, // Reduced polling with WebSocket
    staleTime: 20000, // Consider data fresh for 20 seconds
    gcTime: 60000, // Keep in cache for 60 seconds
  });

  // Fetch private messages for selected contact with smart polling
  const {
    data: privateMessages = [],
    refetch: refetchPrivateMessages
  } = useQuery({
    queryKey: ['privateMessages', userId, selectedContact?.contactWeyId],
    queryFn: async () => {
      if (!selectedContact?.contactWeyId) return [];
      const response = await apiRequest('GET', `/api/chat/messages/${userId}/${selectedContact.contactWeyId}`);
      if (!response.ok) {
        throw new Error('Gagal mengambil pesan');
      }
      return response.json();
    },
    enabled: !!selectedContact?.contactWeyId && activeChat === selectedContact.contactWeyId,
    refetchInterval: (activeChat === selectedContact?.contactWeyId && isPageVisible && !isInactive && !isWebSocketConnected) ? 30000 : false, // Reduced polling with WebSocket
    staleTime: 10000, // Fresh for 10 seconds
    gcTime: 30000, // Cache for 30 seconds
  });

  // Fetch global messages with conditional polling
  const { data: globalMessages = [], refetch: refetchGlobalMessages } = useQuery<GlobalMessage[]>({
    queryKey: ['/api/chat/global'],
    queryFn: async () => {
      const res = await apiRequest('GET', '/api/chat/global');
      if (!res.ok) throw new Error('Failed to fetch global messages');
      return res.json();
    },
    refetchInterval: (activeChat === 'global' && isPageVisible && !isInactive && !isWebSocketConnected) ? 40000 : false, // Reduced polling with WebSocket
    staleTime: 15000, // Consider data fresh for 15 seconds
    gcTime: 45000, // Keep in cache for 45 seconds
  });

  // Auto scroll to bottom
  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [selectedContact, activeChat === 'global' ? globalMessages : privateMessages]); // Re-scroll when messages change

  // Fetch friend requests with reduced polling
  const { data: friendRequests = [], refetch: refetchFriendRequests } = useQuery<FriendRequest[]>({
    queryKey: ['/api/chat/friend-requests', userId],
    queryFn: async () => {
      const res = await apiRequest('GET', `/api/chat/friend-requests/${userId}`);
      if (!res.ok) throw new Error('Failed to fetch friend requests');
      return res.json();
    },
    enabled: !!userId,
    refetchInterval: (isPageVisible && !isInactive) ? 60000 : false, // Stop polling when inactive
    staleTime: 45000, // Consider fresh for 45 seconds
    gcTime: 120000, // Keep in cache for 2 minutes
  });

  // Add contact mutation
  const addContactMutation = useMutation({
    mutationFn: async (data: { contactWeyId: string; contactName: string }) => {
      const response = await apiRequest('POST', `/api/chat/contacts/${userId}`, {
        toWeyId: data.contactWeyId,
        message: `Halo! Saya ${userName}, mari berteman!`
      });
      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.message || 'Gagal menambahkan kontak');
      }
      return response.json();
    },
    onSuccess: () => {
      refetchContacts();
      setNewContactWeyId('');
      setNewContactName('');
      setIsAddContactOpen(false);
      toast({
        title: '✅ Berhasil',
        description: 'Permintaan pertemanan terkirim',
      });
    },
    onError: (error: any) => {
      toast({
        title: '❌ Gagal',
        description: error.message || 'Wey ID tidak ditemukan atau sudah ada',
      });
    },
  });

  // Send private message mutation
  const sendPrivateMessageMutation = useMutation({
    mutationFn: async (data: { toWeyId: string; content: string; messageType: 'text' | 'ping' }) => {
      const response = await apiRequest('POST', `/api/chat/messages/${userId}`, data);
      if (!response.ok) {
        throw new Error('Gagal mengirim pesan');
      }
      return response.json();
    },
    onSuccess: (data) => {
      console.log('Private message sent successfully:', data);
      refetchPrivateMessages();
      refetchContacts(); // To update unread counts
      setMessageInput('');
    },
    onError: (error) => {
      console.error('Private message send error:', error);
      toast({
        title: '❌ Gagal',
        description: 'Pesan tidak terkirim',
      });
    },
  });

  // Send global message mutation
  const sendGlobalMessageMutation = useMutation({
    mutationFn: async (data: { content: string }) => {
      const response = await apiRequest('POST', `/api/chat/global/${userId}`, data);
      if (!response.ok) {
        throw new Error('Gagal mengirim pesan global');
      }
      return response.json();
    },
    onSuccess: () => {
      refetchGlobalMessages();
      setMessageInput('');
    },
    onError: () => {
      toast({
        title: '❌ Gagal',
        description: 'Pesan global tidak terkirim',
      });
    },
  });

  // Respond to friend request mutation
  const respondToFriendRequestMutation = useMutation({
    mutationFn: async (data: { requestId: string; response: 'accepted' | 'rejected' }) => {
      const response = await apiRequest('PUT', `/api/chat/friend-requests/${data.requestId}`, { 
        response: data.response,
        userId: userId 
      });
      if (!response.ok) {
        throw new Error(`Gagal ${data.response === 'accepted' ? 'menerima' : 'menolak'} permintaan`);
      }
      return response.json();
    },
    onSuccess: (data) => {
      refetchFriendRequests();
      refetchContacts(); // Refresh contacts to include newly accepted friends
      toast({
        title: '✅ Sukses',
        description: data.message,
      });
    },
    onError: (error: any) => {
      toast({
        title: '❌ Gagal',
        description: error.message,
      });
    },
  });

  const handleSendMessage = (messageType: 'text' | 'ping' = 'text') => {
    if (!messageInput.trim() && messageType === 'text') return;
    
    updateActivity(); // Track user activity

    console.log('handleSendMessage called:', { messageType, messageInput, activeChat, selectedContact });

    if (activeChat === 'global') {
      sendGlobalMessageMutation.mutate({
        content: messageType === 'ping' ? '⚡ WEY!' : messageInput,
      });
    } else if (selectedContact) {
      console.log('Sending private message to:', selectedContact.contactWeyId);
      sendPrivateMessageMutation.mutate({
        toWeyId: selectedContact.contactWeyId,
        content: messageType === 'ping' ? '⚡ WEY!' : messageInput,
        messageType,
      });
    } else {
      console.log('No contact selected for private message');
    }
  };

  const handleAddContact = () => {
    if (!newContactWeyId.trim() || !newContactName.trim()) return;
    
    updateActivity(); // Track user activity

    addContactMutation.mutate({
      contactWeyId: newContactWeyId.toUpperCase(),
      contactName: newContactName,
    });
  };



  // Main chat interface
  return (
    <div className="h-[600px] flex flex-col bg-white rounded-lg shadow-sm">
      {/* Header */}
      <div className="p-4 border-b bg-green-50">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-xl font-bold text-green-800">💬 Wey Chat</h2>
            <p className="text-sm text-green-600">Wey ID Anda: <span className="font-mono font-bold">{userWeyId}</span></p>
          </div>
          <Dialog open={isAddContactOpen} onOpenChange={setIsAddContactOpen}>
            <DialogTrigger asChild>
              <Button size="sm" className="bg-green-600 hover:bg-green-700">
                <UserPlus className="h-4 w-4 mr-2" />
                Tambah Teman
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Tambah Teman / Kontak</DialogTitle>
              </DialogHeader>
              <div className="space-y-4">
                <div>
                  <Label htmlFor="weyId">Wey ID Teman</Label>
                  <Input
                    id="weyId"
                    placeholder="Masukkan Wey ID teman (8 karakter)"
                    value={newContactWeyId}
                    onChange={(e) => setNewContactWeyId(e.target.value.toUpperCase())}
                    maxLength={8}
                    className="font-mono"
                  />
                </div>
                <div>
                  <Label htmlFor="contactName">Nama Panggilan (Opsional)</Label>
                  <Input
                    id="contactName"
                    placeholder="Masukkan nama panggilan untuk teman"
                    value={newContactName}
                    onChange={(e) => setNewContactName(e.target.value)}
                  />
                </div>
                <Button
                  onClick={handleAddContact}
                  className="w-full"
                  disabled={addContactMutation.isPending}
                >
                  {addContactMutation.isPending ? 'Mengirim...' : 'Kirim Permintaan Teman'}
                </Button>
              </div>
            </DialogContent>
          </Dialog>
        </div>
      </div>

      {/* Friend Requests */}
      {friendRequests.length > 0 && (
        <div className="p-4 border-b bg-yellow-50">
          <h3 className="font-semibold text-yellow-800 mb-2">Permintaan Pertemanan</h3>
          <div className="space-y-2">
            {friendRequests.map((request) => (
              <div key={request.id} className="bg-white p-3 rounded-lg border">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="font-medium">{request.fromUser.fullName}</p>
                    <p className="text-sm text-gray-600">@{request.fromUser.weyId}</p>
                    {request.message && (
                      <p className="text-sm text-gray-500 mt-1">"{request.message}"</p>
                    )}
                  </div>
                  <div className="flex gap-2">
                    <Button
                      size="sm"
                      onClick={() => respondToFriendRequestMutation.mutate({
                        requestId: request.id,
                        response: 'accepted'
                      })}
                      className="bg-green-600 hover:bg-green-700"
                    >
                      Terima
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => respondToFriendRequestMutation.mutate({
                        requestId: request.id,
                        response: 'rejected'
                      })}
                    >
                      Tolak
                    </Button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Main Content */}
      {!selectedContact ? (
        // Tabs for navigation
        <Tabs value={activeChat} onValueChange={setActiveChat} className="flex-1 flex flex-col">
          <TabsList className="grid w-full grid-cols-2 mx-4 mt-4">
            <TabsTrigger value="contacts" className="flex items-center gap-2 relative">
              <Users className="h-4 w-4" />
              Kontak
              {isWebSocketConnected && (
                <div className="absolute -top-1 -right-1 h-2 w-2 bg-green-500 rounded-full" title="Real-time terhubung"></div>
              )}
            </TabsTrigger>
            <TabsTrigger value="global" className="flex items-center gap-2 relative">
              <MessageCircle className="h-4 w-4" />
              Global Chat
              {isWebSocketConnected && (
                <div className="absolute -top-1 -right-1 h-2 w-2 bg-green-500 rounded-full" title="Real-time terhubung"></div>
              )}
            </TabsTrigger>
          </TabsList>

          <TabsContent value="contacts" className="flex-1 p-4">
            {contacts.length === 0 ? (
              <div className="text-center py-12 text-gray-500">
                <Users className="h-12 w-12 mx-auto mb-4 text-gray-300" />
                <p>Belum ada kontak</p>
                <p className="text-sm">Tambah kontak atau kirim permintaan teman untuk mulai chat</p>
              </div>
            ) : (
              <ScrollArea className="h-full">
                <div className="space-y-2">
                  {contacts.map((contact) => (
                    <div
                      key={contact.id}
                      onClick={() => setSelectedContact(contact)}
                      className="flex items-center p-3 rounded-lg hover:bg-gray-50 cursor-pointer border"
                    >
                      <Avatar className="h-12 w-12 mr-3 bg-green-100">
                        <AvatarFallback className="text-green-700 font-semibold">
                          {contact.contactName.charAt(0).toUpperCase()}
                        </AvatarFallback>
                      </Avatar>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between">
                          <h3 className="font-semibold text-gray-900 truncate">{contact.contactName}</h3>
                          <span className="text-xs text-gray-500">{formatDate(contact.lastMessageTime)}</span>
                        </div>
                        <div className="flex items-center justify-between">
                          <p className="text-sm text-gray-600 truncate font-mono">{contact.contactWeyId}</p>
                          {contact.unreadCount > 0 && (
                            <Badge className="bg-green-600 text-white">{contact.unreadCount}</Badge>
                          )}
                        </div>
                        <div className="flex items-center justify-between">
                          <p className="text-sm text-gray-500 truncate">{contact.lastMessage}</p>
                          {contact.isOnline && <div className="w-2 h-2 bg-green-500 rounded-full ml-2"></div>}
                          {!contact.isOnline && <div className="w-2 h-2 bg-gray-400 rounded-full ml-2"></div>}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </ScrollArea>
            )}
          </TabsContent>

          <TabsContent value="global" className="flex-1 flex flex-col">
            {/* Global Chat Messages - WhatsApp style with history above */}
            <ScrollArea className="flex-1 p-4">
              <div className="space-y-3 flex flex-col-reverse">
                <div ref={messagesEndRef} />
                {[...globalMessages].reverse().map((message) => (
                  <div
                    key={message.id}
                    className={`flex ${message.user?.id === userId ? 'justify-end' : 'justify-start'}`}
                  >
                    <div
                      className={`max-w-[80%] p-3 rounded-lg ${
                        message.user?.id === userId
                          ? 'bg-blue-600 text-white'
                          : 'bg-gray-100 text-gray-900'
                      }`}
                    >
                      {message.user?.id !== userId && (
                        <div className="text-xs font-semibold mb-1 opacity-75">
                          {message.user?.fullName} ({message.user?.weyId})
                        </div>
                      )}
                      <div className="text-sm">{message.content}</div>
                      <div className="text-xs opacity-75 mt-1">{formatTime(message.createdAt)}</div>
                    </div>
                  </div>
                ))}
              </div>
            </ScrollArea>

            {/* Global Chat Input */}
            <div className="p-4 border-t bg-gray-50">
              <div className="flex items-center space-x-2">
                <Input
                  placeholder="Ketik pesan..."
                  value={messageInput}
                  onChange={(e) => setMessageInput(e.target.value)}
                  onKeyPress={(e) => e.key === 'Enter' && handleSendMessage()}
                  className="flex-1"
                />
                <Button onClick={() => handleSendMessage('ping')} variant="outline" size="sm">
                  <Zap className="h-4 w-4" />
                </Button>
                <Button onClick={() => handleSendMessage()} size="sm" disabled={!messageInput.trim()}>
                  <Send className="h-4 w-4" />
                </Button>
              </div>
            </div>
          </TabsContent>
        </Tabs>
      ) : (
        // Private Chat View
        <>
          {/* Private Chat Header */}
          <div className="p-4 border-b bg-green-50 flex items-center">
            <Button variant="ghost" size="sm" onClick={() => setSelectedContact(null)} className="mr-3">
              <ArrowLeft className="h-4 w-4" />
            </Button>
            <Avatar className="h-10 w-10 mr-3 bg-green-100">
              <AvatarFallback className="text-green-700 font-semibold">
                {selectedContact.contactName.charAt(0).toUpperCase()}
              </AvatarFallback>
            </Avatar>
            <div>
              <h2 className="text-lg font-bold text-green-800">{selectedContact.contactName}</h2>
              <p className="text-sm text-green-600 font-mono">{selectedContact.contactWeyId}</p>
            </div>
          </div>

          {/* Private Messages - WhatsApp style with history above */}
          <ScrollArea className="flex-1 p-4">
            <div className="space-y-3 flex flex-col-reverse">
              <div ref={messagesEndRef} />
              {[...privateMessages].reverse().map((message) => (
                <div
                  key={message.id}
                  className={`flex ${message.isFromCurrentUser ? 'justify-end' : 'justify-start'}`}
                >
                  <div
                    className={`max-w-[80%] p-3 rounded-lg ${
                      message.isFromCurrentUser
                        ? 'bg-green-600 text-white'
                        : 'bg-gray-100 text-gray-900'
                    }`}
                  >
                    <div className="text-sm">{message.content}</div>
                    <div className="text-xs opacity-75 mt-1">{formatTime(message.createdAt)}</div>
                  </div>
                </div>
              ))}
            </div>
          </ScrollArea>

          {/* Private Chat Input */}
          <div className="p-4 border-t bg-gray-50">
            <div className="flex items-center space-x-2">
              <Input
                placeholder="Ketik pesan..."
                value={messageInput}
                onChange={(e) => setMessageInput(e.target.value)}
                onKeyPress={(e) => e.key === 'Enter' && handleSendMessage()}
                className="flex-1"
              />
              <Button onClick={() => handleSendMessage('ping')} variant="outline" size="sm">
                <Zap className="h-4 w-4" />
              </Button>
              <Button onClick={() => handleSendMessage()} size="sm" disabled={!messageInput.trim()}>
                <Send className="h-4 w-4" />
              </Button>
            </div>
          </div>
        </>
      )}
    </div>
  );
}