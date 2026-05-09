import React, {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useRef,
  useState,
  useEffect,
} from 'react';
import { toaster } from '@/components/ui/toaster';
import { LiveTalkingClient } from '@/services/livetalking-client';
import {
  AvatarAudioMessage,
  AvatarRendererMode,
  AvatarRendererState,
  LiveTalkingConfig,
  Ue5Config,
  defaultAvatarRendererState,
} from '@/types/avatar-renderer';
import { getErrorMessage } from '@/utils/avatar-audio';

interface AvatarRendererContextValue extends AvatarRendererState {
  liveTalkingStream: MediaStream | null;
  setMode: (mode: AvatarRendererMode) => void;
  setLiveTalkingConfig: (config: LiveTalkingConfig) => void;
  setUe5Config: (config: Ue5Config) => void;
  connectLiveTalking: () => Promise<void>;
  consumeLiveTalkingAudio: (message: AvatarAudioMessage) => Promise<void>;
  interruptActiveRenderer: () => Promise<void>;
}

const AvatarRendererContext = createContext<AvatarRendererContextValue | null>(null);

export function AvatarRendererProvider({ children }: { children: React.ReactNode }) {
  const [state, setReactState] = useState<AvatarRendererState>(defaultAvatarRendererState);
  const [liveTalkingStream, setLiveTalkingStream] = useState<MediaStream | null>(null);
  const liveTalkingClientRef = useRef<LiveTalkingClient | null>(null);
  const connectionPromiseRef = useRef<Promise<LiveTalkingClient | null> | null>(null);
  const stateRef = useRef<AvatarRendererState>(defaultAvatarRendererState);
  const mountedRef = useRef(true);
  const connectionIdRef = useRef(0);

  const setState = useCallback((updater: (current: AvatarRendererState) => AvatarRendererState) => {
    if (!mountedRef.current) {
      return;
    }

    const next = updater(stateRef.current);
    stateRef.current = next;
    setReactState(next);
  }, []);

  const disconnectLiveTalking = useCallback(() => {
    connectionIdRef.current += 1;
    connectionPromiseRef.current = null;
    liveTalkingClientRef.current?.disconnect();
    liveTalkingClientRef.current = null;

    if (mountedRef.current) {
      setLiveTalkingStream(null);
    }
  }, []);

  useEffect(() => {
    return () => {
      mountedRef.current = false;
      disconnectLiveTalking();
    };
  }, [disconnectLiveTalking]);

  const setMode = useCallback((mode: AvatarRendererMode) => {
    if (mode !== 'livetalking') {
      disconnectLiveTalking();
    }

    setState((current) => ({
      ...current,
      mode,
      status: 'idle',
      statusMessage:
        mode === 'live2d'
          ? 'Live2D ready'
          : mode === 'livetalking'
            ? 'LiveTalking disconnected'
            : '待连接 Pixel Streaming',
    }));
  }, [disconnectLiveTalking, setState]);

  const setLiveTalkingConfig = useCallback((config: LiveTalkingConfig) => {
    disconnectLiveTalking();
    setState((current) => ({
      ...current,
      liveTalking: config,
      status: current.mode === 'livetalking' ? 'idle' : current.status,
      statusMessage: current.mode === 'livetalking'
        ? 'LiveTalking disconnected'
        : current.statusMessage,
    }));
  }, [disconnectLiveTalking, setState]);

  const setUe5Config = useCallback((config: Ue5Config) => {
    setState((current) => ({
      ...current,
      ue5: config,
      statusMessage: current.mode === 'ue5' && config.pixelStreamingUrl
        ? 'Pixel Streaming configured'
        : current.statusMessage,
    }));
  }, [setState]);

  const connectLiveTalkingClient = useCallback(async (): Promise<LiveTalkingClient | null> => {
    const activeClient = liveTalkingClientRef.current;
    if (activeClient?.getSessionId()) {
      return activeClient;
    }

    if (connectionPromiseRef.current) {
      return connectionPromiseRef.current;
    }

    const connectionId = connectionIdRef.current + 1;
    connectionIdRef.current = connectionId;
    liveTalkingClientRef.current?.disconnect();
    liveTalkingClientRef.current = null;

    if (mountedRef.current) {
      setLiveTalkingStream(null);
    }

    setState((current) => ({
      ...current,
      mode: 'livetalking',
      status: 'connecting',
      statusMessage: 'Connecting to LiveTalking',
    }));

    const client = new LiveTalkingClient(stateRef.current.liveTalking);
    liveTalkingClientRef.current = client;

    const connectionPromise = (async () => {
      try {
        const sessionId = await client.connect((stream) => {
          if (mountedRef.current && connectionIdRef.current === connectionId) {
            setLiveTalkingStream(stream);
          }
        });

        if (!mountedRef.current || connectionIdRef.current !== connectionId) {
          client.disconnect();
          return null;
        }

        setState((current) => ({
          ...current,
          mode: 'livetalking',
          status: 'ready',
          statusMessage: `LiveTalking connected: ${sessionId}`,
        }));

        return client;
      } catch (error) {
        const cancelled = !mountedRef.current || connectionIdRef.current !== connectionId;
        client.disconnect();

        if (liveTalkingClientRef.current === client) {
          liveTalkingClientRef.current = null;
        }

        if (cancelled) {
          return null;
        }

        if (mountedRef.current) {
          setLiveTalkingStream(null);
        }

        const message = getErrorMessage(error);
        setState((current) => ({
          ...current,
          mode: 'livetalking',
          status: 'error',
          statusMessage: `LiveTalking connection failed: ${message}`,
        }));
        toaster.create({
          title: `LiveTalking connection failed: ${message}`,
          type: 'error',
          duration: 3000,
        });

        throw error;
      } finally {
        if (connectionIdRef.current === connectionId) {
          connectionPromiseRef.current = null;
        }
      }
    })();

    connectionPromiseRef.current = connectionPromise;
    return connectionPromise;
  }, [setState]);

  const connectLiveTalking = useCallback(async () => {
    const client = await connectLiveTalkingClient();
    if (!client) {
      throw new Error('LiveTalking connection was cancelled');
    }
  }, [connectLiveTalkingClient]);

  const consumeLiveTalkingAudio = useCallback(async (message: AvatarAudioMessage) => {
    if (!message.audio) {
      return;
    }

    const client = liveTalkingClientRef.current?.getSessionId()
      ? liveTalkingClientRef.current
      : await connectLiveTalkingClient();
    if (!client) {
      throw new Error('LiveTalking client is not available');
    }

    setState((current) => ({
      ...current,
      status: 'speaking',
      statusMessage: 'Forwarding audio to LiveTalking',
    }));

    try {
      await client.sendAudio(message.audio);

      if (liveTalkingClientRef.current !== client) {
        return;
      }

      setState((current) => ({
        ...current,
        status: 'ready',
        statusMessage: 'LiveTalking ready',
      }));
    } catch (error) {
      if (liveTalkingClientRef.current !== client) {
        return;
      }

      const errorMessage = getErrorMessage(error);
      setState((current) => ({
        ...current,
        status: 'error',
        statusMessage: `LiveTalking audio forwarding failed: ${errorMessage}`,
      }));
      toaster.create({
        title: `LiveTalking audio forwarding failed: ${errorMessage}`,
        type: 'error',
        duration: 3000,
      });
      throw error;
    }
  }, [connectLiveTalkingClient, setState]);

  const interruptActiveRenderer = useCallback(async () => {
    if (stateRef.current.mode !== 'livetalking') {
      return;
    }

    const client = liveTalkingClientRef.current;
    if (!client) {
      return;
    }

    try {
      await client.interrupt();

      if (liveTalkingClientRef.current !== client) {
        return;
      }

      setState((current) => ({
        ...current,
        status: 'ready',
        statusMessage: 'LiveTalking interrupted',
      }));
    } catch (error) {
      if (liveTalkingClientRef.current !== client) {
        return;
      }

      const message = getErrorMessage(error);
      setState((current) => ({
        ...current,
        status: 'error',
        statusMessage: `LiveTalking interrupt failed: ${message}`,
      }));
      toaster.create({
        title: `LiveTalking interrupt failed: ${message}`,
        type: 'error',
        duration: 3000,
      });
      throw error;
    }
  }, [setState]);

  const value = useMemo<AvatarRendererContextValue>(() => ({
    ...state,
    liveTalkingStream,
    setMode,
    setLiveTalkingConfig,
    setUe5Config,
    connectLiveTalking,
    consumeLiveTalkingAudio,
    interruptActiveRenderer,
  }), [
    state,
    liveTalkingStream,
    setMode,
    setLiveTalkingConfig,
    setUe5Config,
    connectLiveTalking,
    consumeLiveTalkingAudio,
    interruptActiveRenderer,
  ]);

  return (
    <AvatarRendererContext.Provider value={value}>
      {children}
    </AvatarRendererContext.Provider>
  );
}

export function useAvatarRenderer() {
  const context = useContext(AvatarRendererContext);

  if (!context) {
    throw new Error('useAvatarRenderer must be used within AvatarRendererProvider');
  }

  return context;
}
