import { Ue5Config } from "@/types/avatar-renderer";
import { AvatarAudioMessage } from "@/types/avatar-renderer";

interface UeAudioCacheResponse {
  url: string;
  path?: string;
}

interface UeAvatarMessageResponse {
  sent: number;
  connected_clients: number;
}

interface UeAudioPayload {
  audioBase64?: string;
  text?: string;
  timeSeconds?: number;
  action?: unknown;
  baseUrl: string;
}

interface UeTextPayload {
  text: string;
  baseUrl: string;
  isEnd?: boolean;
}

export class UeAvatarClient {
  private conversationId = "";

  private messageNo = 0;

  private hasActiveConversation = false;

  private hasActiveText = false;

  constructor(private readonly config: Ue5Config) {}

  async connect(): Promise<void> {
    return Promise.resolve();
  }

  async sendAudio(payload: UeAudioPayload): Promise<void> {
    const isFirst = this.hasActiveConversation ? 0 : 1;
    if (!this.hasActiveConversation) {
      this.conversationId = createConversationId();
      this.messageNo = 0;
      this.hasActiveConversation = true;
    }

    const audioUrl = payload.audioBase64
      ? await cacheAudio(payload.baseUrl, payload.audioBase64)
      : "";

    await sendUeAvatarMessage(payload.baseUrl, {
      Topic: "human",
      Data: {
        Key: "audio",
        Value: "",
        HttpValue: audioUrl,
        Text: payload.text ?? "",
        Time: payload.timeSeconds ?? 0,
        Type: 2,
        IsFirst: isFirst,
        IsEnd: 0,
        CONV_ID: this.conversationId,
        CONV_MSG_NO: this.messageNo,
        Sentiment: 0,
        Action: payload.action ?? undefined,
        Images: [],
        Lips: [],
      },
      Username: this.config.username || "User",
    });
    this.messageNo += 1;
  }

  async sendQuestion(baseUrl: string, text: string): Promise<void> {
    if (!text.trim()) {
      return;
    }

    await sendUeAvatarMessage(baseUrl, {
      Topic: "human",
      Data: {
        Key: "question",
        Value: text,
      },
      Username: this.config.username || "User",
    });
  }

  async sendLog(baseUrl: string, text: string): Promise<void> {
    await sendUeAvatarMessage(baseUrl, {
      Topic: "human",
      Data: {
        Key: "log",
        Value: text,
      },
      Username: this.config.username || "User",
    });
  }

  async sendText(payload: UeTextPayload): Promise<void> {
    const text = payload.text.trim();
    if (!text && !payload.isEnd) {
      return;
    }

    const isFirst = this.hasActiveText ? 0 : 1;
    await sendUeAvatarMessage(payload.baseUrl, {
      Topic: "human",
      Data: {
        Key: "text",
        Value: text,
        IsFirst: isFirst,
        IsEnd: payload.isEnd ? 1 : 0,
      },
      Username: this.config.username || "User",
    });

    this.hasActiveText = !payload.isEnd;
  }

  async sendEnd(baseUrl?: string): Promise<void> {
    if (!this.hasActiveConversation || !baseUrl) {
      if (baseUrl && this.hasActiveText) {
        await this.sendText({ baseUrl, text: "", isEnd: true });
      }
      return;
    }

    await sendUeAvatarMessage(baseUrl, {
      Topic: "human",
      Data: {
        Key: "audio",
        Value: "",
        HttpValue: "",
        Text: "",
        Time: 0,
        Type: 2,
        IsFirst: 0,
        IsEnd: 1,
        CONV_ID: this.conversationId,
        CONV_MSG_NO: this.messageNo,
        Sentiment: 0,
        Images: [],
        Lips: [],
      },
      Username: this.config.username || "User",
    });
    if (this.hasActiveText) {
      await this.sendText({ baseUrl, text: "", isEnd: true });
    }
    this.hasActiveConversation = false;
    this.messageNo = 0;
  }

  disconnect(): void {
    this.hasActiveConversation = false;
    this.hasActiveText = false;
  }
}

export function getAudioDurationSeconds(message: AvatarAudioMessage): number {
  const sliceLengthMs = message.slice_length ?? 20;
  return ((message.volumes?.length ?? 0) * sliceLengthMs) / 1000;
}

async function cacheAudio(
  baseUrl: string,
  audioBase64: string,
): Promise<string> {
  const response = await fetch(`${baseUrl}/api/runtime/ue-audio-cache`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ audio: audioBase64 }),
  });

  if (!response.ok) {
    const details = await response.text();
    throw new Error(
      `UE audio cache failed with HTTP ${response.status}${details ? `: ${details.slice(0, 200)}` : ""}`,
    );
  }

  const payload = (await response.json()) as UeAudioCacheResponse;
  if (!payload.url) {
    throw new Error("UE audio cache did not return a URL");
  }

  return payload.url;
}

async function sendUeAvatarMessage(
  baseUrl: string,
  message: Record<string, unknown>,
): Promise<void> {
  const response = await fetch(`${baseUrl}/api/runtime/ue-avatar-message`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ message }),
  });

  if (!response.ok) {
    const details = await response.text();
    throw new Error(
      `UE avatar message failed with HTTP ${response.status}${details ? `: ${details.slice(0, 200)}` : ""}`,
    );
  }

  const payload = (await response.json()) as UeAvatarMessageResponse;
  if (payload.connected_clients === 0) {
    throw new Error("No UE avatar client is connected to port 10002");
  }
}

function createConversationId(): string {
  const stamp = new Date()
    .toISOString()
    .replace(/[-:.TZ]/g, "")
    .slice(0, 14);
  const random = Math.random().toString(16).slice(2, 10);
  return `${stamp}-${random}`;
}
