import { LiveTalkingConfig } from '@/types/avatar-renderer';
import { base64WavToBlob } from '@/utils/avatar-audio';

interface LiveTalkingOfferResponse {
  code?: number;
  msg?: string;
  sdp?: string;
  type?: RTCSdpType;
  sessionid?: string;
}

interface LiveTalkingApiResponse {
  code?: number;
  msg?: string;
}

export class LiveTalkingClient {
  private peerConnection: RTCPeerConnection | null = null;

  private sessionId: string | null = null;

  private remoteStream: MediaStream | null = null;

  private connectionToken = 0;

  constructor(private readonly config: LiveTalkingConfig) {}

  getSessionId(): string | null {
    return this.sessionId;
  }

  getRemoteStream(): MediaStream | null {
    return this.remoteStream;
  }

  async connect(onTrack: (stream: MediaStream) => void): Promise<string> {
    this.connectionToken += 1;
    const token = this.connectionToken;
    this.closeActivePeer();

    const rtcConfiguration: RTCConfiguration = {
      sdpSemantics: 'unified-plan',
    } as RTCConfiguration;

    if (this.config.useStun) {
      rtcConfiguration.iceServers = [{ urls: ['stun:stun.l.google.com:19302'] }];
    }

    const peerConnection = new RTCPeerConnection(rtcConfiguration);
    this.peerConnection = peerConnection;

    try {
      peerConnection.addTransceiver('video', { direction: 'recvonly' });
      peerConnection.addTransceiver('audio', { direction: 'recvonly' });

      peerConnection.addEventListener('track', (event) => {
        const [stream] = event.streams;
        if (stream) {
          this.remoteStream = stream;
          onTrack(stream);
        }
      });

      const offer = await peerConnection.createOffer();
      await peerConnection.setLocalDescription(offer);
      await waitForIceGatheringComplete(peerConnection);
      this.assertActiveConnection(token, peerConnection);

      const response = await fetch(`${this.config.serviceUrl}/offer`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sdp: peerConnection.localDescription?.sdp,
          type: peerConnection.localDescription?.type,
          avatar: this.config.avatarId,
          use_stun: this.config.useStun,
        }),
      });

      this.assertActiveConnection(token, peerConnection);
      const answer = await parseLiveTalkingJson<LiveTalkingOfferResponse>(response, '/offer');
      this.assertActiveConnection(token, peerConnection);

      if (!answer.sdp || !answer.type || !answer.sessionid) {
        throw new Error('/offer returned an incomplete WebRTC answer');
      }

      await peerConnection.setRemoteDescription({
        sdp: answer.sdp,
        type: answer.type,
      });
      this.assertActiveConnection(token, peerConnection);
      this.sessionId = answer.sessionid;

      return answer.sessionid;
    } catch (error) {
      closePeerConnection(peerConnection);
      if (this.peerConnection === peerConnection) {
        this.peerConnection = null;
        this.sessionId = null;
        this.remoteStream = null;
      }
      throw error;
    }
  }

  async sendAudio(audioBase64: string): Promise<void> {
    if (!this.sessionId) {
      throw new Error('LiveTalking session is not connected');
    }

    const formData = new FormData();
    formData.append('sessionid', this.sessionId);
    formData.append('file', base64WavToBlob(audioBase64), 'reply.wav');

    const response = await fetch(`${this.config.serviceUrl}/humanaudio`, {
      method: 'POST',
      body: formData,
    });

    await parseLiveTalkingJson<LiveTalkingApiResponse>(response, '/humanaudio');
  }

  async interrupt(): Promise<void> {
    if (!this.sessionId) {
      return;
    }

    const response = await fetch(`${this.config.serviceUrl}/interrupt_talk`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ sessionid: this.sessionId }),
    });

    await parseLiveTalkingJson<LiveTalkingApiResponse>(response, '/interrupt_talk');
  }

  disconnect(): void {
    this.connectionToken += 1;
    this.closeActivePeer();
  }

  private closeActivePeer(): void {
    if (this.peerConnection) {
      closePeerConnection(this.peerConnection);
    }
    this.peerConnection = null;
    this.sessionId = null;
    this.remoteStream = null;
  }

  private assertActiveConnection(token: number, peerConnection: RTCPeerConnection): void {
    if (this.connectionToken !== token || this.peerConnection !== peerConnection) {
      throw new Error('LiveTalking connection was cancelled');
    }
  }
}

async function waitForIceGatheringComplete(peerConnection: RTCPeerConnection): Promise<void> {
  if (peerConnection.iceGatheringState === 'complete') {
    return;
  }

  await new Promise<void>((resolve, reject) => {
    const timeout = window.setTimeout(() => {
      peerConnection.removeEventListener('icegatheringstatechange', handleStateChange);
      reject(new Error('LiveTalking ICE gathering timed out'));
    }, 10000);

    const finish = () => {
      window.clearTimeout(timeout);
      peerConnection.removeEventListener('icegatheringstatechange', handleStateChange);
      resolve();
    };

    function handleStateChange() {
      if (peerConnection.iceGatheringState === 'complete') {
        finish();
      }
    }

    peerConnection.addEventListener('icegatheringstatechange', handleStateChange);
    handleStateChange();
  });
}

async function parseLiveTalkingJson<T extends LiveTalkingApiResponse>(
  response: Response,
  endpoint: string,
): Promise<T> {
  if (!response.ok) {
    const details = await response.text();
    throw new Error(
      `${endpoint} failed with HTTP ${response.status}${details ? `: ${details.slice(0, 200)}` : ''}`,
    );
  }

  let payload: T;
  try {
    payload = (await response.json()) as T;
  } catch {
    throw new Error(`${endpoint} returned invalid JSON`);
  }

  if (typeof payload.code === 'number' && payload.code !== 0) {
    throw new Error(`${endpoint} failed: ${payload.msg ?? `code ${payload.code}`}`);
  }

  return payload;
}

function closePeerConnection(peerConnection: RTCPeerConnection): void {
  peerConnection.getSenders().forEach((sender) => sender.track?.stop());
  peerConnection.getReceivers().forEach((receiver) => receiver.track?.stop());
  peerConnection.close();
}
