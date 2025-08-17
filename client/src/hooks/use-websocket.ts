import { useEffect, useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';

interface WebSocketHookProps {
  userId?: string;
  onMessage?: (data: any) => void;
}

export function useWebSocket({ userId, onMessage }: WebSocketHookProps) {
  const [isConnected, setIsConnected] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const wsRef = useRef<WebSocket | null>(null);
  const queryClient = useQueryClient();
  const reconnectTimeoutRef = useRef<NodeJS.Timeout>();

  const connect = () => {
    if (!userId) return;

    try {
      const protocol = window.location.protocol === "https:" ? "wss:" : "ws:";
      const wsUrl = `${protocol}//${window.location.host}/ws`;
      
      console.log('Connecting to WebSocket:', wsUrl);
      const ws = new WebSocket(wsUrl);
      
      ws.onopen = () => {
        console.log('WebSocket connected');
        setIsConnected(true);
        setError(null);
        
        // Authenticate with user ID
        ws.send(JSON.stringify({
          type: 'auth',
          userId: userId
        }));
      };

      ws.onmessage = (event) => {
        try {
          const data = JSON.parse(event.data);
          console.log('WebSocket message received:', data);
          
          if (data.type === 'auth_success') {
            console.log('WebSocket authentication successful');
          } else if (data.type === 'new_message') {
            // Invalidate messages query to refresh chat
            queryClient.invalidateQueries({ 
              queryKey: ['privateMessages', userId, data.message.fromUser.weyId] 
            });
            queryClient.invalidateQueries({ 
              queryKey: ['/api/chat/contacts', userId] 
            });
          } else if (data.type === 'new_global_message') {
            // Invalidate global messages
            queryClient.invalidateQueries({ 
              queryKey: ['/api/chat/global'] 
            });
          }
          
          // Call custom onMessage handler if provided
          if (onMessage) {
            onMessage(data);
          }
        } catch (error) {
          console.error('Error parsing WebSocket message:', error);
        }
      };

      ws.onclose = (event) => {
        console.log('WebSocket disconnected:', event.code, event.reason);
        setIsConnected(false);
        
        // Attempt to reconnect after 3 seconds if not intentionally closed
        if (event.code !== 1000 && userId) {
          console.log('Attempting to reconnect WebSocket in 3 seconds...');
          reconnectTimeoutRef.current = setTimeout(() => {
            connect();
          }, 3000);
        }
      };

      ws.onerror = (error) => {
        console.error('WebSocket error:', error);
        setError('WebSocket connection error');
        setIsConnected(false);
      };

      wsRef.current = ws;
    } catch (error) {
      console.error('Failed to create WebSocket connection:', error);
      setError('Failed to connect to real-time chat');
    }
  };

  const disconnect = () => {
    if (reconnectTimeoutRef.current) {
      clearTimeout(reconnectTimeoutRef.current);
    }
    
    if (wsRef.current) {
      wsRef.current.close(1000, 'User disconnected');
      wsRef.current = null;
    }
  };

  useEffect(() => {
    if (userId) {
      connect();
    }

    return () => {
      disconnect();
    };
  }, [userId]);

  return {
    isConnected,
    error,
    connect,
    disconnect
  };
}