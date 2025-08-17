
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
import { Users, MessageCircle, Send, Plus, ArrowLeft, UserPlus, Zap, UserCheck, UserX, Wifi, WifiOff } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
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
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [privateMessages, setPrivateMessages] = useState<Message[]>([]);
  const [globalMessages, setGlobalMessages] = useState<GlobalMessage[]>([]);
  const [friendRequests, setFriendRequests] = useState<FriendRequest[]>([]);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const queryClient = useQueryClient();
  const { toast } = useToast();

  // WebSocket connection
  const { isConnected, sendMessage: sendWsMessage } = useWebSocket({
    userId,
    onMessage: (data) => {
      console.log('WebSocket message received:', data);
      
      switch (data.type) {
        case 'auth_success':
          console.log('WebSocket authenticated successfully');
          break;
          
        case 'new_message':
          // Add new message to chat
          if (selectedContact?.contactWeyId === data.message.fromUser.weyId) {
            setPrivateMessages(prev => [...prev, {
              ...data.message,
              isFromCurrentUser: false
            }]);
          }
          
          // Show notification
          toast({
            title: '💬 Pesan Baru',
            description: `Dari ${data.message.fromUser.fullName}`,
          });
          break;
          
        case 'new_global_message':
          // Add new global message
          setGlobalMessages(prev => [...prev, data.message]);
          break;
          
        case 'friend_request':
          // Add new friend request
          setFriendRequests(prev => [...prev, data.request]);
          toast({
            title: '👋 Permintaan Pertemanan',
            description: `Dari ${data.request.fromUser.fullName}`,
          });
          break;
          
        case 'friend_request_response':
          // Remove from friend requests and show notification
          toast({
            title: data.response === 'accepted' ? '✅ Diterima' : '❌ Ditolak',
            description: data.message,
          });
          break;
          
        case 'contacts_updated':
          // Update contacts list
          setContacts(data.contacts);
          break;
          
        case 'message_sent':
          // Add sent message to chat
          if (selectedContact?.contactWeyId === data.message.toWeyId) {
            setPrivateMessages(prev => [...prev, {
              ...data.message,
              isFromCurrentUser: true
            }]);
          }
          break;
          
        case 'add_contact_success':
          toast({
            title: '✅ Berhasil',
            description: data.message,
          });
          setIsAddContactOpen(false);
          setNewContactWeyId('');
          setNewContactName('');
          break;
          
        case 'error':
          toast({
            title: '❌ Error',
            description: data.message,
          });
          break;
      }
    }
  });

  // Load initial data
  useEffect(() => {
    const loadInitialData = async () => {
      try {
        // Load contacts
        const contactsRes = await apiRequest('GET', `/api/chat/contacts/${userId}`);
        if (contactsRes.ok) {
          const contactsData = await contactsRes.json();
          setContacts(contactsData);
        }

        // Load friend requests
        const requestsRes = await apiRequest('GET', `/api/chat/friend-requests/${userId}`);
        if (requestsRes.ok) {
          const requestsData = await requestsRes.json();
          setFriendRequests(requestsData);
        }

        // Load global messages
        const globalRes = await apiRequest('GET', '/api/chat/global');
        if (globalRes.ok) {
          const globalData = await globalRes.json();
          setGlobalMessages(globalData);
        }
      } catch (error) {
        console.error('Error loading initial data:', error);
      }
    };

    if (userId) {
      loadInitialData();
    }
  }, [userId]);

  // Load private messages when contact is selected
  useEffect(() => {
    const loadPrivateMessages = async () => {
      if (!selectedContact) {
        setPrivateMessages([]);
        return;
      }

      try {
        const messagesRes = await apiRequest('GET', `/api/chat/messages/${userId}/${selectedContact.contactWeyId}`);
        if (messagesRes.ok) {
          const messagesData = await messagesRes.json();
          setPrivateMessages(messagesData);
          
          // Mark messages as read
          sendWsMessage({
            type: 'mark_messages_read',
            contactWeyId: selectedContact.contactWeyId
          });
        }
      } catch (error) {
        console.error('Error loading private messages:', error);
      }
    };

    loadPrivateMessages();
  }, [selectedContact, userId, sendWsMessage]);

  // Auto scroll to bottom
  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [privateMessages, globalMessages]);

  const handleSendMessage = (messageType: 'text' | 'ping' = 'text') => {
    if (!messageInput.trim() && messageType === 'text') return;

    const content = messageType === 'ping' ? '⚡ WEY!' : messageInput;

    if (activeChat === 'global') {
      sendWsMessage({
        type: 'send_global_message',
        messageData: { content }
      });
    } else if (selectedContact) {
      sendWsMessage({
        type: 'send_message',
        messageData: {
          toWeyId: selectedContact.contactWeyId,
          content,
          messageType
        }
      });
    }

    setMessageInput('');
  };

  const handleAddContact = () => {
    if (!newContactWeyId.trim() || !newContactName.trim()) return;

    sendWsMessage({
      type: 'add_contact',
      toWeyId: newContactWeyId.toUpperCase(),
      message: `Halo! Saya ${userName}, mari berteman!`
    });
  };

  const handleFriendRequestResponse = (requestId: string, response: 'accepted' | 'rejected') => {
    sendWsMessage({
      type: 'respond_friend_request',
      requestId,
      response
    });

    // Remove from local state
    setFriendRequests(prev => prev.filter(req => req.id !== requestId));
  };

  // Main chat interface
  return (
    <div className="h-[600px] flex flex-col bg-white rounded-lg shadow-sm">
      {/* Header */}
      <div className="p-4 border-b bg-green-50">
        <div className="flex items-center justify-between">
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-xl font-bold text-green-800">💬 Wey Chat</h2>
              {isConnected ? (
                <Wifi className="h-4 w-4 text-green-600" />
              ) : (
                <WifiOff className="h-4 w-4 text-red-600" />
              )}
            </div>
            <p className="text-sm text-green-600">Wey ID Anda: <span className="font-mono font-bold">{userWeyId}</span></p>
            <p className="text-xs text-gray-500">
              Status: {isConnected ? '🟢 Terhubung' : '🔴 Tidak terhubung'}
            </p>
            {!isConnected && (
              <p className="text-xs text-orange-600">
                Mencoba menghubungkan kembali...
              </p>
            )}
          </div>
          <Dialog open={isAddContactOpen} onOpenChange={setIsAddContactOpen}>
            <DialogTrigger asChild>
              <Button size="sm" className="bg-green-600 hover:bg-green-700" disabled={!isConnected}>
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
                  disabled={!isConnected}
                >
                  Kirim Permintaan Teman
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
                      onClick={() => handleFriendRequestResponse(request.id, 'accepted')}
                      className="bg-green-600 hover:bg-green-700"
                      disabled={!isConnected}
                    >
                      Terima
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => handleFriendRequestResponse(request.id, 'rejected')}
                      disabled={!isConnected}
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
            <TabsTrigger value="contacts" className="flex items-center gap-2">
              <Users className="h-4 w-4" />
              Kontak
            </TabsTrigger>
            <TabsTrigger value="global" className="flex items-center gap-2">
              <MessageCircle className="h-4 w-4" />
              Global Chat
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
            {/* Global Chat Messages */}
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
                  disabled={!isConnected}
                />
                <Button onClick={() => handleSendMessage('ping')} variant="outline" size="sm" disabled={!isConnected}>
                  <Zap className="h-4 w-4" />
                </Button>
                <Button onClick={() => handleSendMessage()} size="sm" disabled={!messageInput.trim() || !isConnected}>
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

          {/* Private Messages */}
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
                disabled={!isConnected}
              />
              <Button onClick={() => handleSendMessage('ping')} variant="outline" size="sm" disabled={!isConnected}>
                <Zap className="h-4 w-4" />
              </Button>
              <Button onClick={() => handleSendMessage()} size="sm" disabled={!messageInput.trim() || !isConnected}>
                <Send className="h-4 w-4" />
              </Button>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
