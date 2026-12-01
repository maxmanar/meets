"use client";

import React, { useState, useEffect, useRef, useCallback } from 'react';
import mqtt from 'mqtt';
import {
  Phone, PhoneOff, Mic, MicOff, Video, VideoOff,
  Minimize2, Maximize2, Volume2, VolumeX, Users
} from 'lucide-react';
import { playAppSound, unlockAudioEngine } from './ai-helper';

interface CallRoomProps {
  deviceId: string;
  myName: string;
  soundMuted: boolean;
}

interface PeerState {
  peerId: string;
  peerName: string;
  hasVideo: boolean;
  isMuted: boolean;
  stream?: MediaStream;
}

interface SignalPayload {
  type: 'join' | 'offer' | 'answer' | 'ice' | 'media-state' | 'leave' | 'ring';
  senderId: string;
  senderName: string;
  targetId?: string;
  sdp?: RTCSessionDescriptionInit;
  candidate?: RTCIceCandidateInit;
  hasVideo?: boolean;
  isMuted?: boolean;
}

const CALL_TOPIC = 'whatapp_vercel_turbo_call_v6';
const RTC_CONFIG: RTCConfiguration = {
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' }
  ]
};

export default function CallRoom({ deviceId, myName, soundMuted }: CallRoomProps) {
  const [inCall, setInCall] = useState<boolean>(false);
  const [activeCallHost, setActiveCallHost] = useState<string>('');
  const [micMuted, setMicMuted] = useState<boolean>(false);
  const [cameraOn, setCameraOn] = useState<boolean>(false);
  const [speakerMuted, setSpeakerMuted] = useState<boolean>(false);
  const [minimized, setMinimized] = useState<boolean>(false);
  const [peers, setPeers] = useState<Record<string, PeerState>>({});
  const [callError, setCallError] = useState<string>('');

  const mqttRef = useRef<mqtt.MqttClient | null>(null);
  const localStreamRef = useRef<MediaStream | null>(null);
  const localVideoRef = useRef<HTMLVideoElement | null>(null);
  const peerConnectionsRef = useRef<Record<string, RTCPeerConnection>>({});
  const inCallRef = useRef<boolean>(false);
  const cameraOnRef = useRef<boolean>(false);
  const micMutedRef = useRef<boolean>(false);

  useEffect(() => {
    inCallRef.current = inCall;
  }, [inCall]);

  useEffect(() => {
    cameraOnRef.current = cameraOn;
  }, [cameraOn]);

  useEffect(() => {
    micMutedRef.current = micMuted;
  }, [micMuted]);

  const sendSignal = useCallback((payload: Omit<SignalPayload, 'senderId' | 'senderName'>) => {
    if (!mqttRef.current || !deviceId) return;
    const full: SignalPayload = { ...payload, senderId: deviceId, senderName: myName };
    try {
      mqttRef.current.publish(CALL_TOPIC, JSON.stringify(full), { qos: 0 });
    } catch {}
  }, [deviceId, myName]);

  const closePeer = useCallback((peerId: string) => {
    if (peerConnectionsRef.current[peerId]) {
      try {
        peerConnectionsRef.current[peerId].close();
      } catch {}
      delete peerConnectionsRef.current[peerId];
    }
    setPeers((prev) => {
      const next = { ...prev };
      delete next[peerId];
      return next;
    });
  }, []);

  const createPeerConnection = useCallback((remoteId: string, remoteName: string, isInitiator: boolean) => {
    if (peerConnectionsRef.current[remoteId]) {
      return peerConnectionsRef.current[remoteId];
    }

    const pc = new RTCPeerConnection(RTC_CONFIG);
    peerConnectionsRef.current[remoteId] = pc;

    if (localStreamRef.current) {
      localStreamRef.current.getTracks().forEach((track) => {
        pc.addTrack(track, localStreamRef.current!);
      });
    }

    pc.onicecandidate = (e) => {
      if (e.candidate) {
        sendSignal({
          type: 'ice',
          targetId: remoteId,
          candidate: e.candidate.toJSON()
        });
      }
    };

    pc.ontrack = (e) => {
      const remoteStream = e.streams[0];
      if (remoteStream) {
        setPeers((prev) => ({
          ...prev,
          [remoteId]: {
            peerId: remoteId,
            peerName: remoteName || prev[remoteId]?.peerName || 'متصل',
            hasVideo: prev[remoteId]?.hasVideo ?? false,
            isMuted: prev[remoteId]?.isMuted ?? false,
            stream: remoteStream
          }
        }));
      }
    };

    pc.onconnectionstatechange = () => {
      if (pc.connectionState === 'disconnected' || pc.connectionState === 'failed' || pc.connectionState === 'closed') {
        closePeer(remoteId);
      }
    };

    if (isInitiator) {
      pc.createOffer()
        .then((offer) => pc.setLocalDescription(offer))
        .then(() => {
          if (pc.localDescription) {
            sendSignal({
              type: 'offer',
              targetId: remoteId,
              sdp: pc.localDescription,
              hasVideo: cameraOnRef.current,
              isMuted: micMutedRef.current
            });
          }
        })
        .catch(() => {});
    }

    return pc;
  }, [closePeer, sendSignal]);

  // اتصال إشارات المكالمة عبر MQTT
  useEffect(() => {
    if (!deviceId || !myName) return;
    const client = mqtt.connect('wss://broker.emqx.io:8084/mqtt', {
      clientId: `whatapp_call_${deviceId}_${Math.random().toString(16).slice(2, 6)}`,
      clean: true
    });

    client.on('connect', () => {
      client.subscribe(CALL_TOPIC, { qos: 0 });
    });

    client.on('message', async (topic, payload) => {
      if (topic !== CALL_TOPIC) return;
      try {
        const sig: SignalPayload = JSON.parse(payload.toString());
        if (sig.senderId === deviceId) return;

        if (sig.type === 'ring' || sig.type === 'join') {
          setActiveCallHost(sig.senderName);
          if (!inCallRef.current && sig.type === 'ring') {
            playAppSound('mention', soundMuted);
          }
        }

        if (!inCallRef.current) {
          if (sig.type === 'leave') {
            setActiveCallHost('');
          }
          return;
        }

        if (sig.type === 'join') {
          setPeers((prev) => ({
            ...prev,
            [sig.senderId]: {
              peerId: sig.senderId,
              peerName: sig.senderName,
              hasVideo: Boolean(sig.hasVideo),
              isMuted: Boolean(sig.isMuted),
              stream: prev[sig.senderId]?.stream
            }
          }));
          createPeerConnection(sig.senderId, sig.senderName, true);
        } else if (sig.type === 'offer' && sig.targetId === deviceId && sig.sdp) {
          setPeers((prev) => ({
            ...prev,
            [sig.senderId]: {
              peerId: sig.senderId,
              peerName: sig.senderName,
              hasVideo: Boolean(sig.hasVideo),
              isMuted: Boolean(sig.isMuted),
              stream: prev[sig.senderId]?.stream
            }
          }));
          const pc = createPeerConnection(sig.senderId, sig.senderName, false);
          await pc.setRemoteDescription(new RTCSessionDescription(sig.sdp));
          const ans = await pc.createAnswer();
          await pc.setLocalDescription(ans);
          if (pc.localDescription) {
            sendSignal({
              type: 'answer',
              targetId: sig.senderId,
              sdp: pc.localDescription,
              hasVideo: cameraOnRef.current,
              isMuted: micMutedRef.current
            });
          }
        } else if (sig.type === 'answer' && sig.targetId === deviceId && sig.sdp) {
          const pc = peerConnectionsRef.current[sig.senderId];
          if (pc) {
            await pc.setRemoteDescription(new RTCSessionDescription(sig.sdp));
          }
          setPeers((prev) => ({
            ...prev,
            [sig.senderId]: {
              peerId: sig.senderId,
              peerName: sig.senderName,
              hasVideo: Boolean(sig.hasVideo),
              isMuted: Boolean(sig.isMuted),
              stream: prev[sig.senderId]?.stream
            }
          }));
        } else if (sig.type === 'ice' && sig.targetId === deviceId && sig.candidate) {
          const pc = peerConnectionsRef.current[sig.senderId];
          if (pc) {
            await pc.addIceCandidate(new RTCIceCandidate(sig.candidate));
          }
        } else if (sig.type === 'media-state') {
          setPeers((prev) => {
            if (!prev[sig.senderId]) return prev;
            return {
              ...prev,
              [sig.senderId]: {
                ...prev[sig.senderId],
                hasVideo: Boolean(sig.hasVideo),
                isMuted: Boolean(sig.isMuted)
              }
            };
          });
        } else if (sig.type === 'leave') {
          closePeer(sig.senderId);
        }
      } catch {}
    });

    mqttRef.current = client;
    return () => {
      client.end(true);
    };
  }, [deviceId, myName, soundMuted, createPeerConnection, sendSignal, closePeer]);

  // بدء أو الانضمام للمكالمة الصوتية (تبدأ صوت فقط)
  const startOrJoinCall = async () => {
    setCallError('');
    unlockAudioEngine();
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true, video: false });
      localStorage.setItem('whatapp_mic_granted', 'true');
      localStreamRef.current = stream;
      setInCall(true);
      setMicMuted(false);
      setCameraOn(false);
      setMinimized(false);

      if (!activeCallHost) {
        sendSignal({ type: 'ring' });
      }
      sendSignal({ type: 'join', hasVideo: false, isMuted: false });
    } catch {
      setCallError('يرجى السماح بصلاحية المايكروفون 🔒 في المتصفح للانضمام للمكالمة الصوتية.');
    }
  };

  // مغادرة المكالمة
  const leaveCall = useCallback(() => {
    sendSignal({ type: 'leave' });
    Object.keys(peerConnectionsRef.current).forEach((id) => closePeer(id));
    if (localStreamRef.current) {
      localStreamRef.current.getTracks().forEach((t) => t.stop());
      localStreamRef.current = null;
    }
    setInCall(false);
    setCameraOn(false);
    setMicMuted(false);
    setPeers({});
    setActiveCallHost('');
  }, [closePeer, sendSignal]);

  // كتم / تشغيل المايكروفون أثناء المكالمة
  const toggleMic = () => {
    if (!localStreamRef.current) return;
    const nextMuted = !micMuted;
    localStreamRef.current.getAudioTracks().forEach((t) => {
      t.enabled = !nextMuted;
    });
    setMicMuted(nextMuted);
    sendSignal({ type: 'media-state', hasVideo: cameraOn, isMuted: nextMuted });
  };

  // زر فتح / إغلاق الكاميرا الاختياري أثناء المكالمة الصوتية
  const toggleCamera = async () => {
    if (!localStreamRef.current) return;

    if (cameraOn) {
      // إغلاق الكاميرا والعودة لمكالمة صوتية فقط
      localStreamRef.current.getVideoTracks().forEach((track) => {
        track.stop();
        localStreamRef.current?.removeTrack(track);
      });
      setCameraOn(false);
      sendSignal({ type: 'media-state', hasVideo: false, isMuted: micMuted });
    } else {
      // فتح الكاميرا وإضافتها للمكالمة الجارية فوراً
      try {
        const camStream = await navigator.mediaDevices.getUserMedia({
          video: { width: { ideal: 360 }, height: { ideal: 270 }, facingMode: 'user' }
        });
        const videoTrack = camStream.getVideoTracks()[0];
        if (!videoTrack) return;

        localStreamRef.current.addTrack(videoTrack);
        setCameraOn(true);

        setTimeout(() => {
          if (localVideoRef.current && localStreamRef.current) {
            localVideoRef.current.srcObject = localStreamRef.current;
            localVideoRef.current.play().catch(() => {});
          }
        }, 100);

        // تحديث جميع المتصلين ليروا الكاميرا فوراً
        for (const [remoteId, pc] of Object.entries(peerConnectionsRef.current)) {
          pc.addTrack(videoTrack, localStreamRef.current);
          const offer = await pc.createOffer();
          await pc.setLocalDescription(offer);
          if (pc.localDescription) {
            sendSignal({
              type: 'offer',
              targetId: remoteId,
              sdp: pc.localDescription,
              hasVideo: true,
              isMuted: micMuted
            });
          }
        }
        sendSignal({ type: 'media-state', hasVideo: true, isMuted: micMuted });
      } catch {
        setCallError('لم يتم السماح بفتح الكاميرا من المتصفح.');
      }
    }
  };

  const peerList = Object.values(peers);

  return (
    <>
      {/* زر بدء المكالمة أو شريط الانضمام للمكالمة الجارية */}
      {!inCall && (
        <div className="bg-emerald-950/90 border-b border-emerald-800/80 px-3 py-1.5 flex items-center justify-between text-xs shrink-0 z-20">
          <div className="flex items-center gap-2">
            <Phone className={`w-4 h-4 ${activeCallHost ? 'text-amber-400 animate-bounce' : 'text-emerald-400'}`} />
            {activeCallHost ? (
              <span className="font-bold text-amber-300">
                📞 توجد مكالمة صوتية جارية الآن في واتاب (بدأها {activeCallHost})!
              </span>
            ) : (
              <span className="text-emerald-200">
                غرفة المكالمات الصوتية والكاميرا المباشرة في واتاب جاهزة
              </span>
            )}
          </div>

          <button
            onClick={startOrJoinCall}
            className={`px-3 py-1 rounded-xl font-bold flex items-center gap-1.5 shadow transition ${
              activeCallHost
                ? 'bg-amber-500 hover:bg-amber-400 text-emerald-950 animate-pulse'
                : 'bg-emerald-500 hover:bg-emerald-400 text-emerald-950'
            }`}
          >
            <Phone className="w-3.5 h-3.5" />
            <span>{activeCallHost ? 'انضمام للمكالمة الآن' : 'بدء مكالمة صوتية'}</span>
          </button>
        </div>
      )}

      {callError && (
        <div className="bg-red-900/80 text-white text-xs px-4 py-1.5 flex items-center justify-between">
          <span>⚠️ {callError}</span>
          <button onClick={() => setCallError('')} className="font-bold">✕</button>
        </div>
      )}

      {/* نافذة المكالمة الصوتية + الكاميرا الاختيارية */}
      {inCall && (
        <div
          className={`${
            minimized
              ? 'fixed bottom-20 left-4 w-72 rounded-2xl'
              : 'bg-[#04221a] border-b border-emerald-600/50 w-full'
          } z-40 shadow-2xl p-3 text-white transition-all`}
        >
          <div className="flex items-center justify-between mb-2">
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-ping" />
              <span className="text-xs font-extrabold text-emerald-300">
                مكالمة واتاب المباشرة ({peerList.length + 1} متصل)
              </span>
            </div>
            <button
              onClick={() => setMinimized(!minimized)}
              className="p-1 rounded-lg bg-emerald-900/70 hover:bg-emerald-800 text-emerald-200"
              title={minimized ? 'تكبير' : 'تصغير واستكمال الشات'}
            >
              {minimized ? <Maximize2 className="w-4 h-4" /> : <Minimize2 className="w-4 h-4" />}
            </button>
          </div>

          {!minimized && (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2 mb-3 max-h-60 overflow-y-auto">
              {/* بطاقتي الشخصية في المكالمة */}
              <div className="relative bg-emerald-950/90 border border-emerald-600/50 rounded-2xl h-32 flex flex-col items-center justify-center overflow-hidden">
                {cameraOn ? (
                  <video
                    ref={localVideoRef}
                    muted
                    playsInline
                    autoPlay
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-12 h-12 rounded-full bg-emerald-500 text-emerald-950 font-black flex items-center justify-center text-lg shadow">
                    {myName.slice(0, 2)}
                  </div>
                )}
                <span className="absolute bottom-1.5 right-2 bg-black/60 px-2 py-0.5 rounded text-[10px] font-bold">
                  أنت ({myName}) {micMuted ? '🔇' : '🎤'}
                </span>
              </div>

              {/* بطاقات المتصلين معك في المكالمة */}
              {peerList.map((p) => (
                <RemotePeerCard key={p.peerId} peer={p} speakerMuted={speakerMuted} />
              ))}

              {peerList.length === 0 && (
                <div className="col-span-1 sm:col-span-2 bg-emerald-950/40 border border-dashed border-emerald-700/50 rounded-2xl h-32 flex flex-col items-center justify-center text-emerald-400/80 text-xs p-3 text-center">
                  <Users className="w-6 h-6 mb-1" />
                  <span>بانتظار انضمام الأصدقاء للمكالمة...</span>
                </div>
              )}
            </div>
          )}

          {/* أزرار التحكم: المايك + زر فتح الكاميرا الاختياري + السماعة + إنهاء */}
          <div className="flex items-center justify-center gap-2">
            <button
              onClick={toggleMic}
              className={`px-3 py-2 rounded-xl font-bold text-xs flex items-center gap-1.5 transition ${
                micMuted ? 'bg-red-600 text-white' : 'bg-emerald-800 hover:bg-emerald-700 text-emerald-100'
              }`}
            >
              {micMuted ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
              <span>{micMuted ? 'المايك مكتوم' : 'كتم المايك'}</span>
            </button>

            <button
              onClick={toggleCamera}
              className={`px-3 py-2 rounded-xl font-bold text-xs flex items-center gap-1.5 transition ${
                cameraOn ? 'bg-amber-500 text-emerald-950' : 'bg-emerald-800 hover:bg-emerald-700 text-emerald-100'
              }`}
            >
              {cameraOn ? <VideoOff className="w-4 h-4" /> : <Video className="w-4 h-4" />}
              <span>{cameraOn ? 'إغلاق الكاميرا' : 'فتح الكاميرا 📷'}</span>
            </button>

            <button
              onClick={() => setSpeakerMuted(!speakerMuted)}
              className="p-2 rounded-xl bg-emerald-800 hover:bg-emerald-700 text-emerald-100"
              title="كتم/تشغيل صوت السماعة"
            >
              {speakerMuted ? <VolumeX className="w-4 h-4 text-red-400" /> : <Volume2 className="w-4 h-4" />}
            </button>

            <button
              onClick={leaveCall}
              className="px-4 py-2 rounded-xl bg-red-600 hover:bg-red-500 text-white font-bold text-xs flex items-center gap-1.5 shadow"
            >
              <PhoneOff className="w-4 h-4" />
              <span>إنهاء</span>
            </button>
          </div>
        </div>
      )}
    </>
  );
}

function RemotePeerCard({ peer, speakerMuted }: { peer: PeerState; speakerMuted: boolean }) {
  const mediaRef = useRef<HTMLVideoElement | null>(null);

  useEffect(() => {
    if (mediaRef.current && peer.stream) {
      mediaRef.current.srcObject = peer.stream;
      mediaRef.current.play().catch(() => {});
    }
  }, [peer.stream, peer.hasVideo]);

  return (
    <div className="relative bg-emerald-950/90 border border-emerald-600/50 rounded-2xl h-32 flex flex-col items-center justify-center overflow-hidden">
      <video
        ref={mediaRef}
        playsInline
        autoPlay
        muted={speakerMuted}
        className={`w-full h-full object-cover ${peer.hasVideo ? 'block' : 'hidden'}`}
      />
      {!peer.hasVideo && (
        <div className="w-12 h-12 rounded-full bg-amber-500 text-emerald-950 font-black flex items-center justify-center text-lg shadow">
          {peer.peerName.slice(0, 2)}
        </div>
      )}
      <span className="absolute bottom-1.5 right-2 bg-black/60 px-2 py-0.5 rounded text-[10px] font-bold">
        {peer.peerName} {peer.isMuted ? '🔇' : '🔊'}
      </span>
    </div>
  );
}
