import React, {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useRef,
  useState,
  useEffect,
} from "react";
import { toaster } from "@/components/ui/toaster";
import { LiveTalkingClient } from "@/services/livetalking-client";
import { UeAvatarClient } from "@/services/ue-avatar-client";
import {
  AvatarAudioMessage,
  UeAvatarConnectionStatus,
  AvatarRendererMode,
  AvatarRendererState,
  LiveTalkingConfig,
  Ue5Config,
  defaultAvatarRendererState,
} from "@/types/avatar-renderer";
import { getErrorMessage } from "@/utils/avatar-audio";

interface AvatarRendererContextValue extends AvatarRendererState {
  liveTalkingStream: MediaStream | null;
  setMode: (mode: AvatarRendererMode) => void;
  setLiveTalkingConfig: (config: LiveTalkingConfig) => void;
  setUe5Config: (config: Ue5Config) => void;
  setUeConnectionStatus: (status: UeAvatarConnectionStatus) => void;
  connectLiveTalking: () => Promise<void>;
  consumeLiveTalkingAudio: (message: AvatarAudioMessage) => Promise<void>;
  consumeUeAudio: (
    message: AvatarAudioMessage,
    baseUrl: string,
  ) => Promise<void>;
  sendUeQuestion: (text: string, baseUrl: string) => Promise<void>;
  sendUeLog: (text: string, baseUrl: string) => Promise<void>;
  sendUeText: (
    text: string,
    baseUrl: string,
    options?: { isEnd?: boolean },
  ) => Promise<void>;
  finishUeAudio: () => Promise<void>;
  interruptActiveRenderer: () => Promise<void>;
}

const AvatarRendererContext = createContext<AvatarRendererContextValue | null>(
  null,
);

export function AvatarRendererProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const [state, setReactState] = useState<AvatarRendererState>(
    defaultAvatarRendererState,
  );
  const [liveTalkingStream, setLiveTalkingStream] =
    useState<MediaStream | null>(null);
  const liveTalkingClientRef = useRef<LiveTalkingClient | null>(null);
  const ueAvatarClientRef = useRef<UeAvatarClient | null>(null);
  const ueBaseUrlRef = useRef<string>("");
  const connectionPromiseRef = useRef<Promise<LiveTalkingClient | null> | null>(
    null,
  );
  const stateRef = useRef<AvatarRendererState>(defaultAvatarRendererState);
  const mountedRef = useRef(true);
  const connectionIdRef = useRef(0);

  const setState = useCallback(
    (updater: (current: AvatarRendererState) => AvatarRendererState) => {
      if (!mountedRef.current) {
        return;
      }

      const next = updater(stateRef.current);
      stateRef.current = next;
      setReactState(next);
    },
    [],
  );

  const disconnectLiveTalking = useCallback(() => {
    connectionIdRef.current += 1;
    connectionPromiseRef.current = null;
    liveTalkingClientRef.current?.disconnect();
    liveTalkingClientRef.current = null;

    if (mountedRef.current) {
      setLiveTalkingStream(null);
    }
  }, []);

  const disconnectUeAvatar = useCallback(() => {
    ueAvatarClientRef.current?.disconnect();
    ueAvatarClientRef.current = null;
    ueBaseUrlRef.current = "";
  }, []);

  useEffect(() => {
    return () => {
      mountedRef.current = false;
      disconnectLiveTalking();
      disconnectUeAvatar();
    };
  }, [disconnectLiveTalking, disconnectUeAvatar]);

  const setMode = useCallback(
    (mode: AvatarRendererMode) => {
      if (mode !== "livetalking") {
        disconnectLiveTalking();
      }
      if (mode !== "ue5") {
        disconnectUeAvatar();
      }

      setState((current) => ({
        ...current,
        mode,
        status: "idle",
        statusMessage:
          mode === "live2d"
            ? "Live2D ready"
            : mode === "livetalking"
              ? "LiveTalking disconnected"
              : "待连接 Pixel Streaming",
      }));
    },
    [disconnectLiveTalking, disconnectUeAvatar, setState],
  );

  const setLiveTalkingConfig = useCallback(
    (config: LiveTalkingConfig) => {
      disconnectLiveTalking();
      setState((current) => ({
        ...current,
        liveTalking: config,
        status: current.mode === "livetalking" ? "idle" : current.status,
        statusMessage:
          current.mode === "livetalking"
            ? "LiveTalking disconnected"
            : current.statusMessage,
      }));
    },
    [disconnectLiveTalking, setState],
  );

  const setUe5Config = useCallback(
    (config: Ue5Config) => {
      disconnectUeAvatar();
      setState((current) => ({
        ...current,
        ue5: config,
        statusMessage:
          current.mode === "ue5" && config.pixelStreamingUrl
            ? "Pixel Streaming configured"
            : current.statusMessage,
      }));
    },
    [disconnectUeAvatar, setState],
  );

  const setUeConnectionStatus = useCallback(
    (status: UeAvatarConnectionStatus) => {
      setState((current) => ({
        ...current,
        ueConnection: status,
      }));
    },
    [setState],
  );

  const connectLiveTalkingClient =
    useCallback(async (): Promise<LiveTalkingClient | null> => {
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
        mode: "livetalking",
        status: "connecting",
        statusMessage: "Connecting to LiveTalking",
      }));

      const client = new LiveTalkingClient(stateRef.current.liveTalking);
      liveTalkingClientRef.current = client;

      const connectionPromise = (async () => {
        try {
          const sessionId = await client.connect((stream) => {
            if (
              mountedRef.current &&
              connectionIdRef.current === connectionId
            ) {
              setLiveTalkingStream(stream);
            }
          });

          if (!mountedRef.current || connectionIdRef.current !== connectionId) {
            client.disconnect();
            return null;
          }

          setState((current) => ({
            ...current,
            mode: "livetalking",
            status: "ready",
            statusMessage: `LiveTalking connected: ${sessionId}`,
          }));

          return client;
        } catch (error) {
          const cancelled =
            !mountedRef.current || connectionIdRef.current !== connectionId;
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
            mode: "livetalking",
            status: "error",
            statusMessage: `LiveTalking connection failed: ${message}`,
          }));
          toaster.create({
            title: `LiveTalking connection failed: ${message}`,
            type: "error",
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
      throw new Error("LiveTalking connection was cancelled");
    }
  }, [connectLiveTalkingClient]);

  const consumeLiveTalkingAudio = useCallback(
    async (message: AvatarAudioMessage) => {
      if (!message.audio) {
        return;
      }

      const client = liveTalkingClientRef.current?.getSessionId()
        ? liveTalkingClientRef.current
        : await connectLiveTalkingClient();
      if (!client) {
        throw new Error("LiveTalking client is not available");
      }

      setState((current) => ({
        ...current,
        status: "speaking",
        statusMessage: "Forwarding audio to LiveTalking",
      }));

      try {
        await client.sendAudio(message.audio);

        if (liveTalkingClientRef.current !== client) {
          return;
        }

        setState((current) => ({
          ...current,
          status: "ready",
          statusMessage: "LiveTalking ready",
        }));
      } catch (error) {
        if (liveTalkingClientRef.current !== client) {
          return;
        }

        const errorMessage = getErrorMessage(error);
        setState((current) => ({
          ...current,
          status: "error",
          statusMessage: `LiveTalking audio forwarding failed: ${errorMessage}`,
        }));
        toaster.create({
          title: `LiveTalking audio forwarding failed: ${errorMessage}`,
          type: "error",
          duration: 3000,
        });
        throw error;
      }
    },
    [connectLiveTalkingClient, setState],
  );

  const getUeAvatarClient = useCallback(async (): Promise<UeAvatarClient> => {
    if (!ueAvatarClientRef.current) {
      ueAvatarClientRef.current = new UeAvatarClient(stateRef.current.ue5);
    }

    await ueAvatarClientRef.current.connect();
    return ueAvatarClientRef.current;
  }, []);

  const consumeUeAudio = useCallback(
    async (message: AvatarAudioMessage, baseUrl: string) => {
      const text = message.display_text?.text ?? "";
      if (!message.audio && !text) {
        return;
      }

      setState((current) => ({
        ...current,
        status: "speaking",
        statusMessage: "Forwarding audio to UE",
      }));

      try {
        ueBaseUrlRef.current = baseUrl;
        setState((current) => ({
          ...current,
          status: "ready",
          statusMessage: "UE audio handled by backend",
        }));
      } catch (error) {
        const errorMessage = getErrorMessage(error);
        setState((current) => ({
          ...current,
          status: "error",
          statusMessage: `UE audio forwarding failed: ${errorMessage}`,
        }));
        toaster.create({
          title: `UE audio forwarding failed: ${errorMessage}`,
          type: "error",
          duration: 3000,
        });
        throw error;
      }
    },
    [setState],
  );

  const sendUeQuestion = useCallback(
    async (text: string, baseUrl: string) => {
      ueBaseUrlRef.current = baseUrl;
      const client = await getUeAvatarClient();
      await client.sendQuestion(baseUrl, text);
    },
    [getUeAvatarClient],
  );

  const sendUeLog = useCallback(
    async (text: string, baseUrl: string) => {
      ueBaseUrlRef.current = baseUrl;
      const client = await getUeAvatarClient();
      await client.sendLog(baseUrl, text);
    },
    [getUeAvatarClient],
  );

  const sendUeText = useCallback(
    async (
      text: string,
      baseUrl: string,
      options?: {
        isEnd?: boolean;
      },
    ) => {
      ueBaseUrlRef.current = baseUrl;
      const client = await getUeAvatarClient();
      await client.sendText({ text, baseUrl, isEnd: options?.isEnd });
    },
    [getUeAvatarClient],
  );

  const finishUeAudio = useCallback(async () => {
    const client = ueAvatarClientRef.current;
    if (!client || !ueBaseUrlRef.current) {
      return;
    }

    await client.sendEnd(ueBaseUrlRef.current);
  }, []);

  const interruptActiveRenderer = useCallback(async () => {
    if (stateRef.current.mode === "ue5") {
      await finishUeAudio();
      setState((current) => ({
        ...current,
        status: "ready",
        statusMessage: "UE interrupted",
      }));
      return;
    }

    if (stateRef.current.mode !== "livetalking") {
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
        status: "ready",
        statusMessage: "LiveTalking interrupted",
      }));
    } catch (error) {
      if (liveTalkingClientRef.current !== client) {
        return;
      }

      const message = getErrorMessage(error);
      setState((current) => ({
        ...current,
        status: "error",
        statusMessage: `LiveTalking interrupt failed: ${message}`,
      }));
      toaster.create({
        title: `LiveTalking interrupt failed: ${message}`,
        type: "error",
        duration: 3000,
      });
      throw error;
    }
  }, [finishUeAudio, setState]);

  const value = useMemo<AvatarRendererContextValue>(
    () => ({
      ...state,
      liveTalkingStream,
      setMode,
      setLiveTalkingConfig,
      setUe5Config,
      setUeConnectionStatus,
      connectLiveTalking,
      consumeLiveTalkingAudio,
      consumeUeAudio,
      sendUeQuestion,
      sendUeLog,
      sendUeText,
      finishUeAudio,
      interruptActiveRenderer,
    }),
    [
      state,
      liveTalkingStream,
      setMode,
      setLiveTalkingConfig,
      setUe5Config,
      setUeConnectionStatus,
      connectLiveTalking,
      consumeLiveTalkingAudio,
      consumeUeAudio,
      sendUeQuestion,
      sendUeLog,
      sendUeText,
      finishUeAudio,
      interruptActiveRenderer,
    ],
  );

  return (
    <AvatarRendererContext.Provider value={value}>
      {children}
    </AvatarRendererContext.Provider>
  );
}

export function useAvatarRenderer() {
  const context = useContext(AvatarRendererContext);

  if (!context) {
    throw new Error(
      "useAvatarRenderer must be used within AvatarRendererProvider",
    );
  }

  return context;
}
