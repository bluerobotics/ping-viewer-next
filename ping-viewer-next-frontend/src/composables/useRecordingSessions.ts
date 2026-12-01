import type { Ref } from 'vue';
import { onMounted, onUnmounted, ref } from 'vue';
import type { RecordingStatus } from '@/ping-device/types/common';
import { deviceKey } from '@/ping-device/utils/device-slot';

export type RecordingMessage = RecordingStatus & { RecordingStatus?: RecordingStatus };

export type RecordingListener = (message?: RecordingMessage) => void;

export interface RecordingConnectionStatus {
  isConnected: boolean;
  readyState: number | undefined;
  url: string | null;
  listenerCount: number;
}

export interface RecordingWebSocketManager {
  connect: (url: string) => void;
  disconnect: () => void;
  addListener: (listener: RecordingListener) => void;
  removeListener: (listener: RecordingListener) => void;
  getConnectionStatus: () => RecordingConnectionStatus;
}

// WebSocket manager singleton
const createWebSocketManager = (): RecordingWebSocketManager => {
  let ws: WebSocket | null = null;
  let reconnectTimeout: ReturnType<typeof setTimeout> | null = null;
  let reconnectAttempts = 0;
  const maxReconnectAttempts = 5;
  const listeners = new Set<RecordingListener>();
  let currentUrl: string | null = null;
  let isConnected = false;

  const notifyListeners = (message?: RecordingMessage): void => {
    for (const listener of listeners) {
      if (typeof listener === 'function') {
        try {
          listener(message);
        } catch (err) {
          console.error('Error in listener:', err);
        }
      }
    }
  };

  const connect = (url: string): void => {
    if (ws?.readyState === WebSocket.OPEN) {
      return;
    }

    if (reconnectTimeout) {
      clearTimeout(reconnectTimeout);
      reconnectTimeout = null;
    }

    try {
      currentUrl = url;
      let wsUrl: string;
      if (url.startsWith('http://') || url.startsWith('https://')) {
        const urlObj = new URL(url);
        const wsProtocol = urlObj.protocol === 'https:' ? 'wss:' : 'ws:';
        wsUrl = `${wsProtocol}//${urlObj.host}/ws/recording`;
      } else {
        // Handle cases where url is just host:port
        wsUrl = `ws://${url}/ws/recording`;
      }

      const socket = new WebSocket(wsUrl);
      ws = socket;

      socket.onopen = () => {
        reconnectAttempts = 0;
        isConnected = true;
        notifyListeners();
      };

      socket.onmessage = (event: MessageEvent<string>) => {
        try {
          notifyListeners(JSON.parse(event.data) as RecordingMessage);
        } catch (err) {
          console.error('Error parsing WebSocket message:', err);
        }
      };

      socket.onerror = (event) => {
        console.error('WebSocket error:', event);
        isConnected = false;
      };

      socket.onclose = () => {
        isConnected = false;
        notifyListeners();

        if (listeners.size > 0 && reconnectAttempts < maxReconnectAttempts && currentUrl) {
          const urlToReconnect = currentUrl;
          reconnectTimeout = setTimeout(() => {
            reconnectAttempts++;
            connect(urlToReconnect);
          }, 5000);
        } else if (reconnectAttempts >= maxReconnectAttempts) {
          console.error('Max reconnection attempts reached. Giving up.');
        }
      };
    } catch (err) {
      console.error('Error creating WebSocket connection:', err);
      isConnected = false;
    }
  };

  const disconnect = (): void => {
    if (ws) {
      ws.close();
      ws = null;
    }

    if (reconnectTimeout) {
      clearTimeout(reconnectTimeout);
      reconnectTimeout = null;
    }

    currentUrl = null;
    isConnected = false;
    reconnectAttempts = 0;
  };

  const addListener = (listener: RecordingListener): void => {
    if (typeof listener !== 'function') {
      console.error('Listener must be a function');
      return;
    }

    listeners.add(listener);
    // If we have a URL but no connection, try to connect
    if (currentUrl && (!ws || ws.readyState !== WebSocket.OPEN)) {
      connect(currentUrl);
    }
  };

  const removeListener = (listener: RecordingListener): void => {
    listeners.delete(listener);

    // Only disconnect if there are no more listeners
    if (listeners.size === 0) {
      disconnect();
    }
  };

  const getConnectionStatus = (): RecordingConnectionStatus => {
    return {
      isConnected,
      readyState: ws?.readyState,
      url: currentUrl,
      listenerCount: listeners.size,
    };
  };

  return {
    connect,
    disconnect,
    addListener,
    removeListener,
    getConnectionStatus,
  };
};

// Create a single instance of the WebSocket manager
const wsManager = createWebSocketManager();

export interface RecordingSessions {
  isDeviceRecording: (deviceId: string) => boolean;
  getRecordingSession: (deviceId: string) => RecordingStatus | undefined;
  recordingSessions: Ref<Map<string, RecordingStatus>>;
  isConnected: Ref<boolean>;
  error: Ref<string | null>;
}

export function useRecordingSessions(
  serverUrl: string,
  wsManagerInstance: RecordingWebSocketManager = wsManager
): RecordingSessions {
  const recordingSessions = ref(new Map<string, RecordingStatus>());
  const isConnected = ref(false);
  const error = ref<string | null>(null);

  const fetchInitialRecordingStatuses = async (): Promise<void> => {
    try {
      const response = await fetch(`${serverUrl}/v1/recordings_manager/list`);
      if (!response.ok) {
        throw new Error('Failed to fetch recording statuses');
      }
      const data = (await response.json()) as { AllRecordingStatus?: RecordingStatus[] };
      if (data.AllRecordingStatus) {
        for (const session of data.AllRecordingStatus) {
          recordingSessions.value.set(deviceKey(session), session);
        }
      }
    } catch (err) {
      console.error('Error fetching initial recording statuses:', err);
      error.value = 'Failed to fetch initial recording statuses';
    }
  };

  const isDeviceRecording = (deviceId: string): boolean => {
    const session = recordingSessions.value.get(deviceId);
    return session?.is_active || false;
  };

  const getRecordingSession = (deviceId: string): RecordingStatus | undefined => {
    return recordingSessions.value.get(deviceId);
  };

  onMounted(() => {
    wsManagerInstance.connect(serverUrl);
    fetchInitialRecordingStatuses();
  });

  onUnmounted(() => {
    // No need to remove listener since we're not adding one
  });

  return {
    isDeviceRecording,
    getRecordingSession,
    recordingSessions,
    isConnected,
    error,
  };
}

// Export the WebSocket manager for use in Main.vue
export { wsManager };
