import { LiveTalkingConfig } from '@/types/avatar-renderer';
import { base64WavToBlob } from '@/utils/avatar-audio';

interface LiveTalkingOfferResponse {
  sdp: string;
  type: RTCSdpType;
  sessionid: string;
}

export class LiveTalkingClient {
  private peerConnection: RTCPeerConnection | null = null;

  private sessionId: string | null = null;

  private remoteStream: MediaStream | null = null;

  constructor(private readonly config: LiveTalkingConfig) {}

  getSessionId(): string | null {
    return this.sessionId;
  }

  getRemoteStream(): MediaStream | null {
    return this.remoteStream;
  }

  async connect(onTrack: (stream: MediaStream) => void): Promise<string> {
    this.disconnect();

    const peerConnection = new RTCPeerConnection({
      sdpSemantics: 'unified-plan',
    } as RTCConfiguration);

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

    if (!response.ok) {
      throw new Error(`/offer failed with HTTP ${response.status}`);
    }

    const answer = (await response.json()) as LiveTalkingOfferResponse;
    this.sessionId = answer.sessionid;
    await peerConnection.setRemoteDescription(answer);
    this.peerConnection = peerConnection;

    return answer.sessionid;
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

    if (!response.ok) {
      throw new Error(`/humanaudio failed with HTTP ${response.status}`);
    }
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

    if (!response.ok) {
      throw new Error(`/interrupt_talk failed with HTTP ${response.status}`);
    }
  }

  disconnect(): void {
    this.peerConnection?.getSenders().forEach((sender) => sender.track?.stop());
    this.peerConnection?.getReceivers().forEach((receiver) => receiver.track?.stop());
    this.peerConnection?.close();
    this.peerConnection = null;
    this.sessionId = null;
    this.remoteStream = null;
  }
}
