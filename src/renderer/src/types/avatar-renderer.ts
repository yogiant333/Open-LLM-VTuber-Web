import { AudioPayload } from "@/services/websocket-service";

export type AvatarRendererMode = "live2d" | "livetalking" | "ue5";

export type AvatarRendererStatus =
  | "idle"
  | "connecting"
  | "ready"
  | "speaking"
  | "error";

export interface LiveTalkingConfig {
  serviceUrl: string;
  avatarId: string;
  useStun: boolean;
}

export interface Ue5Config {
  pixelStreamingUrl: string;
  websocketUrl: string;
  username: string;
}

export interface UeAvatarClientStatus {
  username: string;
  output: boolean;
  remote_address: string;
}

export interface UeAvatarConnectionStatus {
  connectedClients: number;
  clients: UeAvatarClientStatus[];
}

export interface AvatarRendererState {
  mode: AvatarRendererMode;
  status: AvatarRendererStatus;
  statusMessage: string;
  liveTalking: LiveTalkingConfig;
  ue5: Ue5Config;
  ueConnection: UeAvatarConnectionStatus;
}

export type AvatarAudioMessage = AudioPayload;

export const defaultAvatarRendererState: AvatarRendererState = {
  mode: "live2d",
  status: "idle",
  statusMessage: "Live2D ready",
  liveTalking: {
    serviceUrl: "http://localhost:8010",
    avatarId: "wav2lip256_avatar1",
    useStun: false,
  },
  ue5: {
    pixelStreamingUrl: "http://127.0.0.1:80",
    websocketUrl: "ws://127.0.0.1:10002",
    username: "User",
  },
  ueConnection: {
    connectedClients: 0,
    clients: [],
  },
};
