/* eslint-disable react/jsx-no-constructed-context-values */
import React, { useContext, useCallback } from 'react';
import { wsService } from '@/services/websocket-service';
import { useLocalStorage } from '@/hooks/utils/use-local-storage';

const LOCAL_DEFAULT_WS_URL = 'ws://127.0.0.1:18080/client-ws';
const LOCAL_DEFAULT_BASE_URL = 'http://127.0.0.1:18080';
const DEFAULT_BACKEND_HOST = window.location.hostname || '127.0.0.1';
const DEFAULT_BACKEND_PORT = import.meta.env.VITE_BACKEND_PORT || '18080';
const DEFAULT_WS_PROTOCOL = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
const DEFAULT_WS_URL = `${DEFAULT_WS_PROTOCOL}//${DEFAULT_BACKEND_HOST}:${DEFAULT_BACKEND_PORT}/client-ws`;
const DEFAULT_BASE_URL = `${window.location.protocol}//${DEFAULT_BACKEND_HOST}:${DEFAULT_BACKEND_PORT}`;
const PREVIOUS_DEFAULT_WS_URL = 'ws://127.0.0.1:12393/client-ws';
const PREVIOUS_DEFAULT_BASE_URL = 'http://127.0.0.1:12393';
const TEMP_DEFAULT_WS_URL = 'ws://127.0.0.1:12394/client-ws';
const TEMP_DEFAULT_BASE_URL = 'http://127.0.0.1:12394';

function migrateDefaultUrl(value: string, previousDefault: string, nextDefault: string) {
  return value === previousDefault ? nextDefault : value;
}

function migrateSameHostDefaultPort(value: string, nextDefault: string) {
  try {
    const stored = new URL(value);
    const next = new URL(nextDefault);
    if (
      stored.hostname === next.hostname &&
      stored.port === '18080' &&
      stored.pathname === next.pathname
    ) {
      return nextDefault;
    }
  } catch {
    return value;
  }

  return value;
}

export interface HistoryInfo {
  uid: string;
  latest_message: {
    role: 'human' | 'ai';
    timestamp: string;
    content: string;
  } | null;
  timestamp: string | null;
}

interface WebSocketContextProps {
  sendMessage: (message: object) => void;
  wsState: string;
  reconnect: () => void;
  wsUrl: string;
  setWsUrl: (url: string) => void;
  baseUrl: string;
  setBaseUrl: (url: string) => void;
}

export const WebSocketContext = React.createContext<WebSocketContextProps>({
  sendMessage: wsService.sendMessage.bind(wsService),
  wsState: 'CLOSED',
  reconnect: () => wsService.connect(DEFAULT_WS_URL),
  wsUrl: DEFAULT_WS_URL,
  setWsUrl: () => {},
  baseUrl: DEFAULT_BASE_URL,
  setBaseUrl: () => {},
});

export function useWebSocket() {
  const context = useContext(WebSocketContext);
  if (!context) {
    throw new Error('useWebSocket must be used within a WebSocketProvider');
  }
  return context;
}

export const defaultWsUrl = DEFAULT_WS_URL;
export const defaultBaseUrl = DEFAULT_BASE_URL;

export function WebSocketProvider({ children }: { children: React.ReactNode }) {
  const [rawWsUrl, setWsUrl] = useLocalStorage('wsUrl', DEFAULT_WS_URL);
  const [rawBaseUrl, setBaseUrl] = useLocalStorage('baseUrl', DEFAULT_BASE_URL);
  const wsUrl = migrateDefaultUrl(
    migrateSameHostDefaultPort(migrateDefaultUrl(
      migrateDefaultUrl(rawWsUrl, LOCAL_DEFAULT_WS_URL, DEFAULT_WS_URL),
      PREVIOUS_DEFAULT_WS_URL,
      DEFAULT_WS_URL,
    ), DEFAULT_WS_URL),
    TEMP_DEFAULT_WS_URL,
    DEFAULT_WS_URL,
  );
  const baseUrl = migrateDefaultUrl(
    migrateSameHostDefaultPort(migrateDefaultUrl(
      migrateDefaultUrl(rawBaseUrl, LOCAL_DEFAULT_BASE_URL, DEFAULT_BASE_URL),
      PREVIOUS_DEFAULT_BASE_URL,
      DEFAULT_BASE_URL,
    ), DEFAULT_BASE_URL),
    TEMP_DEFAULT_BASE_URL,
    DEFAULT_BASE_URL,
  );
  const handleSetWsUrl = useCallback((url: string) => {
    setWsUrl(url);
    wsService.connect(url);
  }, [setWsUrl]);

  const value = {
    sendMessage: wsService.sendMessage.bind(wsService),
    wsState: 'CLOSED',
    reconnect: () => wsService.connect(wsUrl),
    wsUrl,
    setWsUrl: handleSetWsUrl,
    baseUrl,
    setBaseUrl,
  };

  return (
    <WebSocketContext.Provider value={value}>
      {children}
    </WebSocketContext.Provider>
  );
}
