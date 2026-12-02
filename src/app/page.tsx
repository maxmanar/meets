"use client";

import React, { useState, useEffect, useRef, useCallback } from 'react';
import * as AI from './ai-helper';

const ADMIN_PIN = '123344';
const STICKERS = ['❤️', '😂', '🔥', '👍', '👏', '🎉', '😍', '😎', '🌹', '✨', '🤝', '🫡'];

const THEMES: Record<string, { name: string; pageBg: string; headerBg: string; chatBg: string; myMsg: string; otherMsg: string; barBg: string; inputBg: string; accent: string }> = {
  classic: { name: 'واتاب الأصلي', pageBg: 'bg-[#efeae2] text-slate-900', headerBg: 'bg-[#075e54] text-white shadow-md', chatBg: 'bg-[#efeae2]', myMsg: 'bg-[#d9fdd3] text-slate-900 border-[#b8e9b0]', otherMsg: 'bg-white text-slate-900 border-slate-200', barBg: 'bg-[#f0f2f5] border-t border-slate-300 text-slate-900', inputBg: 'bg-white text-slate-900 placeholder-slate-400 border border-slate-300', accent: 'bg-[#00a884] hover:bg-[#075e54] text-white' },
  emerald: { name: 'أبيض وأخضر', pageBg: 'bg-[#f2fbf7] text-slate-800', headerBg: 'bg-gradient-to-r from-[#065f46] to-[#10b981] text-white shadow-md', chatBg: 'bg-white', myMsg: 'bg-[#059669] text-white border-emerald-700', otherMsg: 'bg-[#f0fdf4] text-slate-800 border-emerald-200', barBg: 'bg-white border-t border-emerald-200 text-slate-800', inputBg: 'bg-[#f0fdf4] text-slate-900 placeholder-slate-400 border border-emerald-300', accent: 'bg-[#10b981] hover:bg-[#059669] text-white' },
  dark: { name: 'ليلي داكن', pageBg: 'bg-[#0b141a] text-white', headerBg: 'bg-[#202c33] text-white', chatBg: 'bg-[#0b141a]', myMsg: 'bg-[#005c4b] text-white border-emerald-800', otherMsg: 'bg-[#202c33] text-slate-100 border-slate-700', barBg: 'bg-[#202c33] border-t border-slate-800 text-white', inputBg: 'bg-[#2a3942] text-white placeholder-slate-400 border-slate-700', accent: 'bg-[#00a884] hover:bg-emerald-500 text-white' },
  gold: { name: 'ذهبي ملكي', pageBg: 'bg-[#141008] text-amber-50', headerBg: 'bg-gradient-to-r from-amber-800 to-yellow-600 text-white', chatBg: 'bg-[#18130a]', myMsg: 'bg-amber-600 text-white border-amber-400/30', otherMsg: 'bg-amber-950/80 text-amber-100 border-amber-800/50', barBg: 'bg-[#1c160c] border-t border-amber-900/50 text-white', inputBg: 'bg-amber-950/60 text-white placeholder-amber-300/50 border-amber-700/50', accent: 'bg-amber-500 hover:bg-amber-600 text-black' },
  purple: { name: 'بنفسجي نيون', pageBg: 'bg-[#12071f] text-purple-50', headerBg: 'bg-gradient-to-r from-purple-900 to-fuchsia-800 text-white', chatBg: 'bg-[#160926]', myMsg: 'bg-fuchsia-600 text-white border-fuchsia-400/30', otherMsg: 'bg-purple-950/80 text-purple-100 border-purple-800/50', barBg: 'bg-[#1a0b2e] border-t border-purple-900/50 text-white', inputBg: 'bg-purple-950/60 text-white placeholder-purple-300/50 border-purple-700/50', accent: 'bg-fuchsia-600 hover:bg-fuchsia-500 text-white' },
  blue: { name: 'أزرق وأبيض', pageBg: 'bg-sky-50 text-slate-800', headerBg: 'bg-gradient-to-r from-sky-700 to-blue-600 text-white', chatBg: 'bg-white', myMsg: 'bg-blue-600 text-white border-blue-700', otherMsg: 'bg-sky-50 text-slate-800 border-sky-200', barBg: 'bg-white border-t border-sky-200 text-slate-800', inputBg: 'bg-sky-50 text-slate-900 placeholder-slate-400 border-sky-300', accent: 'bg-blue-600 hover:bg-blue-700 text-white' }
};

export default function WhatApp() {
  const [username, setUsername] = useState('');
  const [inputName, setInputName] = useState('');
  const [messages, setMessages] = useState<any[]>([]);
  const [inputText, setInputText] = useState('');
  const [replyTo, setReplyTo] = useState<{ id: string; sender: string; text: string } | null>(null);
  const [showStickers, setShowStickers] = useState(false);
  const [onlineUsers, setOnlineUsers] = useState<string[]>([]);
  const [isConnected, setIsConnected] = useState(false);
  const [activePage, setActivePage] = useState<'chat' | 'call'>('chat');
  const [inCall, setInCall] = useState(false);

  const [theme, setTheme] = useState('classic');
  const [customBg, setCustomBg] = useState('');
  const [roomTitle, setRoomTitle] = useState('واتاب');
  const [fontSize, setFontSize] = useState<'small' | 'normal' | 'large'>('normal');
  const [isChatLocked, setIsChatLocked] = useState(false);
  const [pinnedMessage, setPinnedMessage] = useState('');
  const [emojiRain, setEmojiRain] = useState<string | null>(null);

  const [isAdmin, setIsAdmin] = useState(false);
  const [adminPassInput, setAdminPassInput] = useState('');
  const [mutedUsers, setMutedUsers] = useState<string[]>([]);
  const [kickedUsers, setKickedUsers] = useState<string[]>([]);
  const [targetUserInput, setTargetUserInput] = useState('');
  const [newNameInput, setNewNameInput] = useState('');
  const [isAiTyping, setIsAiTyping] = useState(false);

  const [showOwnerModal, setShowOwnerModal] = useState(false);
  const [showMembersModal, setShowMembersModal] = useState(false);
  const [showPermsModal, setShowPermsModal] = useState(false);
  const [showSnapModal, setShowSnapModal] = useState(false);
  const [previewMedia, setPreviewMedia] = useState<{ url: string; type: string } | null>(null);
  const [mentionAlert, setMentionAlert] = useState<string | null>(null);
  const [isRecording, setIsRecording] = useState(false);
  const [permsStatus, setPermsStatus] = useState({ camera: 'طلب إذن', mic: 'طلب إذن', notify: 'طلب إذن', files: 'جاهز', audio: 'طلب إذن' });

  const [snapFacing, setSnapFacing] = useState<'user' | 'environment'>('user');
  const snapVideoRef = useRef<HTMLVideoElement | null>(null);
  const snapStreamRef = useRef<MediaStream | null>(null);

  const [callPeers, setCallPeers] = useState<string[]>([]);
  const [remoteFrames, setRemoteFrames] = useState<Record<string, string>>({});
  const [remoteVideoReady, setRemoteVideoReady] = useState<Record<string, boolean>>({});
  const [isMuted, setIsMuted] = useState(false);
  const [isSpeakerOff, setIsSpeakerOff] = useState(false);
  const [isCamOn, setIsCamOn] = useState(false);
  const [zoomedPeer, setZoomedPeer] = useState<string | null>(null);

  const mqttClientRef = useRef<any>(null);
  const callMqttRef = useRef<any>(null);
  const localStreamRef = useRef<MediaStream | null>(null);
  const localVideoRef = useRef<HTMLVideoElement | null>(null);
  const remoteVideoRefs = useRef<Record<string, HTMLVideoElement | null>>({});
  const remoteStreamsRef = useRef<Record<string, MediaStream>>({});
  const peersRef = useRef<Record<string, RTCPeerConnection>>({});
  const frameCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const seenIdsRef = useRef<Set<string>>(new Set());
  const joinTimeRef = useRef<number>(Date.now());

  useEffect(() => {
    joinTimeRef.current = Date.now();
    try {
      localStorage.removeItem('whatapp_active_session_msgs_v1');
      localStorage.removeItem('whatapp_active_session_msgs_v2');
      sessionStorage.clear();
    } catch {}
    const savedName = localStorage.getItem('whatapp_username');
    if (savedName) setUsername(savedName);
    if (localStorage.getItem('whatapp_admin_123344') === 'true') setIsAdmin(true);
    if (typeof Notification !== 'undefined' && Notification.permission === 'granted') {
      setPermsStatus((p) => ({ ...p, notify: 'مفعل ✅' }));
    }
  }, []);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'auto' });
  }, [messages]);

  const requestCameraPerm = async () => {
    try { const s = await navigator.mediaDevices.getUserMedia({ video: true }); s.getTracks().forEach((t) => t.stop()); setPermsStatus((p) => ({ ...p, camera: 'مفعل ✅' })); }
    catch { setPermsStatus((p) => ({ ...p, camera: 'مرفوض ❌' })); }
  };
  const requestMicPerm = async () => {
    try { const s = await navigator.mediaDevices.getUserMedia({ audio: true }); s.getTracks().forEach((t) => t.stop()); setPermsStatus((p) => ({ ...p, mic: 'مفعل ✅' })); }
    catch { setPermsStatus((p) => ({ ...p, mic: 'مرفوض ❌' })); }
  };
  const requestNotifyPerm = async () => {
    if (typeof Notification === 'undefined') return;
    const res = await Notification.requestPermission();
    setPermsStatus((p) => ({ ...p, notify: res === 'granted' ? 'مفعل ✅' : 'مرفوض ❌' }));
  };

  // ميزة لصق الصور من الحافظة (Paste from Clipboard)
  const handlePaste = (e: React.ClipboardEvent) => {
    if (mutedUsers.includes(username) && !isAdmin) return;
    const items = e.clipboardData?.items;
    if (!items) return;
    for (let i = 0; i < items.length; i++) {
      if (items[i].type.startsWith('image')) {
        const file = items[i].getAsFile();
        if (file) {
          e.preventDefault();
          const reader = new FileReader();
          reader.onload = () => {
            emit({
              type: 'CHAT',
              sender: username,
              text: '📋 صورة من الحافظة (لصق)',
              replyTo,
              mediaUrl: reader.result as string,
              mediaType: 'image',
              time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
            });
            setReplyTo(null);
          };
          reader.readAsDataURL(file);
          break;
        }
      }
    }
  };

  useEffect(() => {
    if (!showSnapModal) {
      snapStreamRef.current?.getTracks().forEach((t) => t.stop());
      snapStreamRef.current = null;
      return;
    }
    let mounted = true;
    navigator.mediaDevices.getUserMedia({ video: { facingMode: snapFacing, width: { ideal: 640 }, height: { ideal: 480 } }, audio: false })
      .then((s) => {
        if (!mounted) { s.getTracks().forEach((t) => t.stop()); return; }
        snapStreamRef.current = s;
        setPermsStatus((p) => ({ ...p, camera: 'مفعل ✅' }));
        if (snapVideoRef.current) snapVideoRef.current.srcObject = s;
      }).catch(() => alert('يرجى تفعيل إذن الكاميرا من قائمة الأذونات 🛡️'));
    return () => { mounted = false; snapStreamRef.current?.getTracks().forEach((t) => t.stop()); };
  }, [showSnapModal, snapFacing]);

  const captureAndSendPhoto = () => {
    if (mutedUsers.includes(username) && !isAdmin) return alert('🔇 أنت مكتوم من قِبل الإدارة');
    const v = snapVideoRef.current;
    if (!v || v.readyState < 2) return;
    const c = document.createElement('canvas');
    c.width = 480; c.height = 360;
    const ctx = c.getContext('2d');
    if (ctx) {
      if (snapFacing === 'user') { ctx.translate(c.width, 0); ctx.scale(-1, 1); }
      ctx.drawImage(v, 0, 0, c.width, c.height);
      emit({ type: 'CHAT', sender: username, text: '📸 صورة بالكاميرا', replyTo, mediaUrl: c.toDataURL('image/webp', 0.65), mediaType: 'image', time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) });
      setReplyTo(null);
      setShowSnapModal(false);
    }
  };

  useEffect(() => {
    if (!inCall || !username) return;
    let active = true;
    let frameTimer: any;
    let presenceTimer: any;

    const createPeer = (target: string, initiator: boolean, stream: MediaStream) => {
      if (peersRef.current[target]) return peersRef.current[target];
      const pc = new RTCPeerConnection({ iceServers: [{ urls: 'stun:stun.l.google.com:19302' }] });
      peersRef.current[target] = pc;
      stream.getTracks().forEach((t) => pc.addTrack(t, stream));
      pc.onicecandidate = (e) => { if (e.candidate) callMqttRef.current?.publish('whatapp_vercel_turbo_call_v6', JSON.stringify({ type: 'ICE', sender: username, target, candidate: e.candidate })); };
      pc.ontrack = (e) => {
        const rem = e.streams[0];
        if (!rem) return;
        remoteStreamsRef.current[target] = rem;
        if (remoteVideoRefs.current[target]) remoteVideoRefs.current[target]!.srcObject = rem;
        if (rem.getVideoTracks().length > 0) setRemoteVideoReady((p) => ({ ...p, [target]: true }));
      };
      if (initiator) {
        pc.createOffer().then((o) => pc.setLocalDescription(o)).then(() => {
          callMqttRef.current?.publish('whatapp_vercel_turbo_call_v6', JSON.stringify({ type: 'OFFER', sender: username, target, sdp: pc.localDescription }));
        }).catch(() => {});
      }
      return pc;
    };

    navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true }, video: false }).then(async (stream) => {
      if (!active) { stream.getTracks().forEach((t) => t.stop()); return; }
      localStreamRef.current = stream;
      setPermsStatus((p) => ({ ...p, mic: 'مفعل ✅' }));
      setCallPeers([username]);
      const mqttMod = await import('mqtt');
      const client = (mqttMod.default || mqttMod).connect('wss://broker.emqx.io:8084/mqtt', { reconnectPeriod: 4000 });
      callMqttRef.current = client;
      client.on('connect', () => {
        client.subscribe('whatapp_vercel_turbo_call_v6');
        client.publish('whatapp_vercel_turbo_call_v6', JSON.stringify({ type: 'JOIN', sender: username }));
      });
      presenceTimer = setInterval(() => { if (client.connected) client.publish('whatapp_vercel_turbo_call_v6', JSON.stringify({ type: 'PRESENCE', sender: username })); }, 2500);
      frameTimer = setInterval(() => {
        const v = localVideoRef.current;
        if (!client.connected || !v || v.readyState < 2 || !localStreamRef.current?.getVideoTracks()[0]?.enabled) return;
        if (!frameCanvasRef.current) { frameCanvasRef.current = document.createElement('canvas'); frameCanvasRef.current.width = 280; frameCanvasRef.current.height = 210; }
        const ctx = frameCanvasRef.current.getContext('2d');
        if (ctx) {
          ctx.drawImage(v, 0, 0, 280, 210);
          client.publish('whatapp_vercel_turbo_call_v6', JSON.stringify({ type: 'CAM_FRAME', sender: username, frame: frameCanvasRef.current.toDataURL('image/webp', 0.45) }));
        }
      }, 100);
      client.on('message', async (_t: string, raw: Buffer) => {
        try {
          const d = JSON.parse(raw.toString());
          if (!d || d.sender === username) return;
          if (d.type === 'JOIN' || d.type === 'PRESENCE') {
            setCallPeers((p) => (p.includes(d.sender) ? p : [...p, d.sender]));
            if (d.type === 'JOIN' && localStreamRef.current) createPeer(d.sender, true, localStreamRef.current);
          } else if (d.type === 'CAM_FRAME' && d.frame) {
            setCallPeers((p) => (p.includes(d.sender) ? p : [...p, d.sender]));
            setRemoteFrames((p) => ({ ...p, [d.sender]: d.frame }));
          } else if (d.type === 'CAM_OFF') {
            setRemoteVideoReady((p) => ({ ...p, [d.sender]: false }));
            setRemoteFrames((p) => { const n = { ...p }; delete n[d.sender]; return n; });
          } else if (d.type === 'LEAVE') {
            peersRef.current[d.sender]?.close(); delete peersRef.current[d.sender];
            setCallPeers((p) => p.filter((x) => x !== d.sender));
          } else if (d.type === 'OFFER' && d.target === username && localStreamRef.current) {
            const pc = createPeer(d.sender, false, localStreamRef.current);
            await pc.setRemoteDescription(new RTCSessionDescription(d.sdp));
            const ans = await pc.createAnswer(); await pc.setLocalDescription(ans);
            client.publish('whatapp_vercel_turbo_call_v6', JSON.stringify({ type: 'ANSWER', sender: username, target: d.sender, sdp: pc.localDescription }));
          } else if (d.type === 'ANSWER' && d.target === username && peersRef.current[d.sender]) {
            await peersRef.current[d.sender].setRemoteDescription(new RTCSessionDescription(d.sdp));
          } else if (d.type === 'ICE' && d.target === username && peersRef.current[d.sender]) {
            await peersRef.current[d.sender].addIceCandidate(new RTCIceCandidate(d.candidate));
          }
        } catch {}
      });
    }).catch(() => { alert('يرجى السماح بالمايكروفون من قائمة الأذونات 🛡️'); setInCall(false); setActivePage('chat'); });

    return () => {
      active = false; clearInterval(frameTimer); clearInterval(presenceTimer);
      callMqttRef.current?.publish('whatapp_vercel_turbo_call_v6', JSON.stringify({ type: 'LEAVE', sender: username }));
      callMqttRef.current?.end(true);
      Object.values(peersRef.current).forEach((pc) => pc.close()); peersRef.current = {};
      localStreamRef.current?.getTracks().forEach((t) => t.stop());
      setIsCamOn(false); setRemoteFrames({}); setRemoteVideoReady({});
    };
  }, [inCall, username]);

  const toggleCallCamera = async () => {
    if (!localStreamRef.current) return;
    if (isCamOn) {
      localStreamRef.current.getVideoTracks().forEach((t) => { t.stop(); localStreamRef.current?.removeTrack(t); });
      setIsCamOn(false);
      callMqttRef.current?.publish('whatapp_vercel_turbo_call_v6', JSON.stringify({ type: 'CAM_OFF', sender: username }));
    } else {
      try {
        const cam = await navigator.mediaDevices.getUserMedia({ video: { width: { ideal: 640 }, height: { ideal: 480 }, frameRate: { ideal: 60, min: 30 }, facingMode: 'user' } });
        const vt = cam.getVideoTracks()[0];
        localStreamRef.current.addTrack(vt);
        setPermsStatus((p) => ({ ...p, camera: 'مفعل ✅' }));
        setIsCamOn(true);
        if (localVideoRef.current) { localVideoRef.current.srcObject = localStreamRef.current; localVideoRef.current.play().catch(() => {}); }
        for (const [peer, pc] of Object.entries(peersRef.current)) {
          const sender = pc.getSenders().find((s) => s.track?.kind === 'video');
          if (sender) await sender.replaceTrack(vt); else pc.addTrack(vt, localStreamRef.current);
          const offer = await pc.createOffer(); await pc.setLocalDescription(offer);
          callMqttRef.current?.publish('whatapp_vercel_turbo_call_v6', JSON.stringify({ type: 'OFFER', sender: username, target: peer, sdp: pc.localDescription }));
        }
      } catch { alert('يرجى تفعيل إذن الكاميرا من قائمة الأذونات 🛡️'); }
    }
  };

  const applyPayload = useCallback((d: any) => {
    if (!d) return;
    if (d.ts && d.ts < joinTimeRef.current) return;
    if (d.id) {
      if (seenIdsRef.current.has(d.id)) return;
      seenIdsRef.current.add(d.id);
    }
    if (d.type === 'CHAT') {
      setMessages((p) => [...p.slice(-50), d]);
      if (d.sender !== username) {
        const mentioned = d.text && (d.text.includes(`@${username}`) || d.text.includes('@الكل'));
        if (mentioned || (typeof document !== 'undefined' && document.hidden)) {
          AI.playAppSound?.('mention');
          AI.triggerDesktopNotification?.(`رسالة من ${d.sender}`, d.text || 'وسائط');
          if (mentioned) { setMentionAlert(`🔔 ذكرك ${d.sender}!`); setTimeout(() => setMentionAlert(null), 4000); }
        } else AI.playAppSound?.('receive');
      }
    } else if (d.type === 'REACTION') {
      setMessages((p) => p.map((m) => (m.id === d.msgId ? { ...m, reactions: { ...(m.reactions || {}), [d.user]: d.emoji } } : m)));
    } else if (d.type === 'DELETE_MSG') {
      setMessages((p) => p.filter((m) => m.id !== d.msgId));
    } else if (d.type === 'CLEAR') {
      setMessages([]);
    } else if (d.type === 'MUTE_USER' && d.target) {
      setMutedUsers((p) => (d.muted ? (p.includes(d.target) ? p : [...p, d.target]) : p.filter((u) => u !== d.target)));
    } else if (d.type === 'KICK_USER' && d.target) {
      setKickedUsers((p) => (d.kicked ? (p.includes(d.target) ? p : [...p, d.target]) : p.filter((u) => u !== d.target)));
      if (d.target === username && d.kicked) setInCall(false);
    } else if (d.type === 'RENAME_USER' && d.target && d.newName) {
      const cleanNew = d.newName.trim();
      if (username === d.target) {
        setUsername(cleanNew);
        localStorage.setItem('whatapp_username', cleanNew);
      }
      setOnlineUsers((p) => p.map((u) => (u === d.target ? cleanNew : u)));
      setMessages((p) => p.map((m) => (m.sender === d.target ? { ...m, sender: cleanNew } : m)));
    } else if (d.type === 'THEME' && THEMES[d.value]) { setTheme(d.value); setCustomBg(''); }
    else if (d.type === 'BG_COLOR') setCustomBg(d.value || '');
    else if (d.type === 'TITLE') setRoomTitle(d.value || 'واتاب');
    else if (d.type === 'FONT') setFontSize(d.value || 'normal');
    else if (d.type === 'LOCK') setIsChatLocked(Boolean(d.value));
    else if (d.type === 'PIN') setPinnedMessage(d.value || '');
    else if (d.type === 'RAIN') { setEmojiRain(d.value || '💚'); setTimeout(() => setEmojiRain(null), 4000); }
  }, [username]);

  const emit = useCallback((rawPayload: any) => {
    const payload = { ...rawPayload, id: rawPayload.id || `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`, ts: Date.now() };
    applyPayload(payload);
    if (mqttClientRef.current?.connected) mqttClientRef.current.publish('whatapp_vercel_turbo_room_v6', JSON.stringify(payload));
    if (!payload.mediaUrl) {
      fetch('/api/users', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ username, action: 'message', payload }) }).catch(() => {});
    }
  }, [applyPayload, username]);

  useEffect(() => {
    if (!username) return;
    let client: any;
    import('mqtt').then((m) => {
      client = (m.default || m).connect('wss://broker.emqx.io:8084/mqtt', { reconnectPeriod: 4000 });
      mqttClientRef.current = client;
      client.on('connect', () => { setIsConnected(true); client.subscribe('whatapp_vercel_turbo_room_v6'); });
      client.on('message', (_t: string, buf: Buffer) => { try { applyPayload(JSON.parse(buf.toString())); } catch {} });
    });
    const sync = async () => {
      try {
        const res = await fetch('/api/users', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ username, action: 'heartbeat' }) });
        const d = await res.json();
        if (d.users) setOnlineUsers(d.users);
        if (Array.isArray(d.messages)) d.messages.forEach((m: any) => applyPayload(m));
      } catch {}
    };
    sync();
    const t = setInterval(sync, 4000);
    return () => { clearInterval(t); client?.end(true); };
  }, [username, applyPayload]);

  const executeAdminControl = useCallback((text: string): string | null => {
    const s = text.trim();
    const renameMatch = s.match(/^(?:غير اسم|تغيير اسم)\s+(.+?)\s+(?:الى|إلى)\s+(.+)$/);
    if (renameMatch) {
      emit({ type: 'RENAME_USER', target: renameMatch[1].trim(), newName: renameMatch[2].trim() });
      return `✏️ تم تغيير اسم "${renameMatch[1].trim()}" إلى "${renameMatch[2].trim()}"!`;
    }
    const muteMatch = s.match(/^(?:كتم|اسكت|إسكات|اسكات)\s+(.+)$/);
    if (muteMatch) {
      emit({ type: 'MUTE_USER', target: muteMatch[1].trim(), muted: true });
      return `🔇 تم إسكات المستخدم "${muteMatch[1].trim()}"!`;
    }
    const unmuteMatch = s.match(/^(?:فك كتم|فك الكتم|تكلم|الغاء كتم)\s+(.+)$/);
    if (unmuteMatch) {
      emit({ type: 'MUTE_USER', target: unmuteMatch[1].trim(), muted: false });
      return `🔊 تم فك الكتم عن "${unmuteMatch[1].trim()}"!`;
    }
    const kickMatch = s.match(/^(?:طرد|اطرد|باند)\s+(.+)$/);
    if (kickMatch) {
      emit({ type: 'KICK_USER', target: kickMatch[1].trim(), kicked: true });
      return `🚫 تم طرد "${kickMatch[1].trim()}" من الموقع!`;
    }
    const unkickMatch = s.match(/^(?:عفو|فك طرد|ارجاع)\s+(.+)$/);
    if (unkickMatch) {
      emit({ type: 'KICK_USER', target: unkickMatch[1].trim(), kicked: false });
      return `✅ تم إلغاء طرد "${unkickMatch[1].trim()}"!`;
    }
    if (/^(مسح|تنظيف|احذف الرسائل)/.test(s)) { emit({ type: 'CLEAR' }); return '🧹 تم مسح الشات!'; }
    if (/^(قفل|اقفل الشات|سكر الشات)/.test(s)) { emit({ type: 'LOCK', value: true }); return '🔒 تم قفل الشات!'; }
    if (/^(فتح|افتح الشات)/.test(s)) { emit({ type: 'LOCK', value: false }); return '🔓 تم فتح الشات!'; }
    if (/(ثيم|لون|خلفية)/.test(s)) {
      if (/(اصلي|أصلي|كلاسيك)/.test(s)) { emit({ type: 'THEME', value: 'classic' }); return '💚 تم تفعيل شكل واتاب الأصلي!'; }
      if (/(اخضر|أخضر|ابيض|أبيض)/.test(s)) { emit({ type: 'THEME', value: 'emerald' }); return '🌿 تم تفعيل الثيم الأبيض والأخضر!'; }
      if (/(ذهبي)/.test(s)) { emit({ type: 'THEME', value: 'gold' }); return '✨ تم تفعيل الثيم الذهبي!'; }
      if (/(داكن|اسود|ليلي)/.test(s)) { emit({ type: 'THEME', value: 'dark' }); return '🌑 تم تفعيل الثيم الليلي!'; }
      if (/(بنفسجي)/.test(s)) { emit({ type: 'THEME', value: 'purple' }); return '🔮 تم تفعيل الثيم البنفسجي!'; }
      if (/(ازرق|أزرق)/.test(s)) { emit({ type: 'THEME', value: 'blue' }); return '🌊 تم تفعيل الثيم الأزرق!'; }
    }
    return null;
  }, [emit]);

  const sendMessage = async (customSticker?: string) => {
    const text = (customSticker ?? inputText).trim();
    if (!text) return;
    if (!customSticker) setInputText('');

    if (text === `/admin ${ADMIN_PIN}` || text === `/owner ${ADMIN_PIN}`) {
      setIsAdmin(true);
      localStorage.setItem('whatapp_admin_123344', 'true');
      setShowOwnerModal(true);
      return;
    }

    if (kickedUsers.includes(username) && !isAdmin) return;
    if (mutedUsers.includes(username) && !isAdmin) return alert('🔇 لقد تم إسكاتك من قِبل الإدارة.');
    if (isChatLocked && !isAdmin) return;

    const currentReply = replyTo;
    setReplyTo(null);
    setShowStickers(false);

    emit({ type: 'CHAT', sender: username, text, isSticker: Boolean(customSticker), replyTo: currentReply, time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) });
    AI.playAppSound?.('send');

    if (text.startsWith('#')) {
      if (!isAdmin) return;
      const prompt = text.slice(1).trim();
      if (!prompt) return;
      const direct = executeAdminControl(prompt);
      if (direct) {
        emit({ type: 'CHAT', sender: '🤖 مساعد الأدمن #', text: direct, isBot: true, time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) });
        return;
      }
      setIsAiTyping(true);
      try {
        const aiRaw = await AI.askModernAI(prompt, username);
        emit({ type: 'CHAT', sender: '🤖 مساعد الأدمن #', text: executeAdminControl(aiRaw) || aiRaw, isBot: true, time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) });
      } finally { setIsAiTyping(false); }
    }
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (mutedUsers.includes(username) && !isAdmin) return alert('🔇 أنت مكتوم من قِبل الإدارة');
    const file = e.target.files?.[0];
    if (!file) return;
    const r = new FileReader();
    r.onload = () => {
      emit({ type: 'CHAT', sender: username, text: file.name, replyTo, mediaUrl: r.result as string, mediaType: file.type.startsWith('video') ? 'video' : file.type.startsWith('audio') ? 'audio' : 'image', time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) });
      setReplyTo(null);
    };
    r.readAsDataURL(file);
  };

  const toggleVoiceRecording = async () => {
    if (mutedUsers.includes(username) && !isAdmin) return alert('🔇 أنت مكتوم من قِبل الإدارة');
    if (isRecording) { mediaRecorderRef.current?.stop(); setIsRecording(false); return; }
    try {
      const s = await navigator.mediaDevices.getUserMedia({ audio: true });
      setPermsStatus((p) => ({ ...p, mic: 'مفعل ✅' }));
      const rec = new MediaRecorder(s);
      audioChunksRef.current = [];
      rec.ondataavailable = (e) => audioChunksRef.current.push(e.data);
      rec.onstop = () => {
        const r = new FileReader();
        r.onload = () => {
          emit({ type: 'CHAT', sender: username, text: '🎤 رسالة صوتية', replyTo, mediaUrl: r.result as string, mediaType: 'audio', time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) });
          setReplyTo(null);
        };
        r.readAsDataURL(new Blob(audioChunksRef.current, { type: 'audio/webm' }));
        s.getTracks().forEach((t) => t.stop());
      };
      rec.start(); mediaRecorderRef.current = rec; setIsRecording(true);
    } catch { alert('يرجى تفعيل إذن المايكروفون من قائمة الأذونات 🛡️'); }
  };

  const currentTheme = THEMES[theme] || THEMES.classic;
  const fontClass = fontSize === 'large' ? 'text-lg' : fontSize === 'small' ? 'text-xs' : 'text-sm';
  const isUserMuted = mutedUsers.includes(username) && !isAdmin;

  if (!username) {
    return (
      <div dir="rtl" className="h-[100dvh] w-screen flex items-center justify-center bg-[#075e54] p-4">
        <div className="w-full max-w-md bg-white rounded-3xl p-8 shadow-2xl text-center">
          <div className="w-20 h-20 mx-auto mb-4 rounded-full bg-[#00a884] text-white flex items-center justify-center text-4xl shadow-lg">💬</div>
          <h1 className="text-3xl font-black text-[#075e54] mb-2">واتاب</h1>
          <p className="text-slate-500 text-xs mb-6">سجل اسمك للدخول (ملاحظة: الاسم ثابت ولا يتغير إلا بواسطة الإدارة)</p>
          <input value={inputName} onChange={(e) => setInputName(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && inputName.trim()) { localStorage.setItem('whatapp_username', inputName.trim()); setUsername(inputName.trim()); } }} placeholder="اكتب اسمك هنا..." className="w-full p-4 rounded-2xl bg-slate-100 border-2 border-[#00a884] text-slate-900 text-center font-bold text-lg outline-none mb-4" />
          <button onClick={() => { if (inputName.trim()) { localStorage.setItem('whatapp_username', inputName.trim()); setUsername(inputName.trim()); } }} className="w-full py-4 rounded-2xl bg-[#00a884] hover:bg-[#075e54] text-white font-black text-lg shadow-lg">دخول الدردشة 🚀</button>
        </div>
      </div>
    );
  }

  if (kickedUsers.includes(username) && !isAdmin) {
    return (
      <div dir="rtl" className="h-[100dvh] w-screen flex items-center justify-center bg-rose-950 text-white p-6 text-center">
        <div className="max-w-md bg-rose-900/60 border-2 border-rose-500 rounded-3xl p-8 shadow-2xl">
          <div className="text-6xl mb-4">🚫</div>
          <h1 className="text-2xl font-black mb-2">تم طردك من الدردشة</h1>
          <p className="text-sm text-rose-200">قام مسؤول الغرفة بطرد الحساب ({username}) من الموقع.</p>
        </div>
      </div>
    );
  }

  if (activePage === 'call') {
    return (
      <div dir="rtl" className="h-[100dvh] w-screen flex flex-col bg-slate-950 text-white overflow-hidden select-none">
        <header className="px-4 py-3 bg-[#075e54] flex items-center justify-between shadow-lg">
          <div>
            <h2 className="font-black text-base">📞 صفحة المكالمة المباشرة (60 FPS)</h2>
            <p className="text-xs text-emerald-100">المتصلون الآن ({callPeers.length}) • بث سلس جداً بدون تقطيع</p>
          </div>
          <div className="flex gap-2">
            <button onClick={() => setActivePage('chat')} className="px-4 py-2 rounded-xl bg-white text-[#075e54] font-black text-xs">💬 العودة للشات</button>
            <button onClick={() => { setInCall(false); setActivePage('chat'); }} className="px-4 py-2 rounded-xl bg-rose-600 text-white font-black text-xs">📴 إنهاء المكالمة</button>
          </div>
        </header>
        <div className="flex-1 p-4 overflow-y-auto grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 items-center">
          {callPeers.map((peer) => {
            const isMe = peer === username;
            const frame = remoteFrames[peer];
            const hasLive = isMe ? isCamOn : remoteVideoReady[peer];
            return (
              <div key={peer} onClick={() => setZoomedPeer(zoomedPeer === peer ? null : peer)} className={`relative rounded-3xl overflow-hidden border-2 border-emerald-500/40 bg-slate-900 flex flex-col items-center justify-center cursor-pointer shadow-2xl ${zoomedPeer === peer ? 'sm:col-span-2 lg:col-span-3 h-[68vh]' : 'h-64 sm:h-72'}`}>
                {isMe ? (
                  <video ref={localVideoRef} autoPlay muted playsInline style={{ transform: 'scaleX(-1) translateZ(0)' }} className={`w-full h-full object-cover ${isCamOn ? 'block' : 'hidden'}`} />
                ) : (
                  <>
                    <video ref={(el) => { remoteVideoRefs.current[peer] = el; if (el && remoteStreamsRef.current[peer]) el.srcObject = remoteStreamsRef.current[peer]; }} autoPlay playsInline muted={isSpeakerOff} style={{ transform: 'translateZ(0)' }} className={`w-full h-full object-cover ${hasLive ? 'block' : 'hidden'}`} />
                    {!hasLive && frame && <img src={frame} alt={peer} className="w-full h-full object-cover" />}
                  </>
                )}
                {((isMe && !isCamOn) || (!isMe && !hasLive && !frame)) && (
                  <div className="flex flex-col items-center gap-2">
                    <div className="w-20 h-20 rounded-full bg-[#00a884] flex items-center justify-center text-3xl font-black">{peer.charAt(0)}</div>
                    <span className="text-sm font-bold text-emerald-200">{peer} {isMe && '(أنت)'}</span>
                  </div>
                )}
                <div className="absolute bottom-3 right-3 px-3 py-1 rounded-full bg-black/60 text-xs font-bold">{peer}</div>
              </div>
            );
          })}
        </div>
        <footer className="p-4 bg-slate-900 border-t border-slate-800 flex flex-wrap justify-center gap-3">
          <button onClick={() => { if (!localStreamRef.current) return; localStreamRef.current.getAudioTracks().forEach((t) => (t.enabled = isMuted)); setIsMuted(!isMuted); }} className={`px-6 py-3 rounded-2xl font-black text-sm ${isMuted ? 'bg-amber-500 text-black' : 'bg-slate-800 text-white'}`}>{isMuted ? '🔇 المايك مكتوم' : '🎙️ كتم المايك'}</button>
          <button onClick={toggleCallCamera} className={`px-6 py-3 rounded-2xl font-black text-sm ${isCamOn ? 'bg-[#00a884] text-white' : 'bg-slate-800 text-white'}`}>{isCamOn ? '📷 إغلاق الكاميرا' : '📷 فتح الكاميرا (60 FPS)'}</button>
          <button onClick={() => setIsSpeakerOff(!isSpeakerOff)} className={`px-6 py-3 rounded-2xl font-black text-sm ${isSpeakerOff ? 'bg-amber-500 text-black' : 'bg-slate-800 text-white'}`}>{isSpeakerOff ? '🔈 السماعة مكتومة' : '🔊 كتم السماعة'}</button>
          <button onClick={() => { setInCall(false); setActivePage('chat'); }} className="px-6 py-3 rounded-2xl bg-rose-600 text-white font-black text-sm">📴 إنهاء المكالمة</button>
        </footer>
      </div>
    );
  }

  return (
    <div onPaste={handlePaste} dir="rtl" style={customBg ? { backgroundColor: customBg } : undefined} className={`h-[100dvh] w-screen overflow-hidden flex flex-col select-none ${currentTheme.pageBg} ${fontClass}`}>
      {emojiRain && <div className="fixed inset-0 pointer-events-none z-50 flex justify-around">{Array.from({ length: 14 }).map((_, i) => <span key={i} className="text-4xl animate-bounce">{emojiRain}</span>)}</div>}
      {mentionAlert && <div className="fixed top-16 left-1/2 -translate-x-1/2 z-50 px-6 py-2 rounded-2xl bg-[#075e54] text-white font-black shadow-2xl">{mentionAlert}</div>}

      <header className={`px-4 py-3 flex items-center justify-between ${currentTheme.headerBg}`}>
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-full bg-white/20 flex items-center justify-center text-xl">💬</div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="font-black text-base">{roomTitle}</h1>
              <span className="text-[11px] bg-black/20 px-2 py-0.5 rounded-full font-bold">اسمك: {username} {isAdmin && '👑'}</span>
              <span className={`w-2.5 h-2.5 rounded-full ${isConnected ? 'bg-emerald-300 animate-pulse' : 'bg-amber-300'}`} />
            </div>
            <div className="flex items-center gap-1 overflow-x-auto max-w-[42vw] sm:max-w-md mt-0.5">
              <span className="text-[11px] opacity-90 font-bold">المتواجدون ({onlineUsers.length || 1}):</span>
              {onlineUsers.map((u) => (
                <button key={u} onClick={() => setInputText((p) => `${p} @${u} `)} className="text-[10px] px-2 py-0.5 rounded-full bg-white/20 font-bold shrink-0">
                  {u} {mutedUsers.includes(u) ? '🔇' : ''}
                </button>
              ))}
            </div>
          </div>
        </div>
        <div className="flex items-center gap-1.5">
          <button onClick={() => { setInCall(true); setActivePage('call'); }} className="px-3.5 py-2 rounded-xl bg-[#00a884] hover:bg-emerald-500 text-white font-black text-xs shadow">📞 {inCall ? 'المكالمة' : 'مكالمة'}</button>
          <button onClick={() => setShowMembersModal(true)} className="px-3 py-2 rounded-xl bg-white/20 text-white font-bold text-xs">👥 الأعضاء ({onlineUsers.length || 1})</button>
          <button onClick={() => setShowPermsModal(true)} className="px-3 py-2 rounded-xl bg-white/20 text-white font-bold text-xs">🛡️ الأذونات</button>
          <button onClick={() => setShowOwnerModal(true)} className="px-3 py-2 rounded-xl bg-white/20 text-white font-bold text-xs">👑 الإدارة</button>
        </div>
      </header>

      {pinnedMessage && <div className="bg-amber-100 text-amber-900 px-4 py-1.5 text-xs font-bold flex justify-between"><span>📌 مثبت: {pinnedMessage}</span>{isAdmin && <button onClick={() => emit({ type: 'PIN', value: '' })}>✕</button>}</div>}

      <main style={customBg ? { backgroundColor: customBg } : undefined} className={`flex-1 overflow-y-auto p-4 space-y-3 ${currentTheme.chatBg}`}>
        {messages.map((m) => {
          const isMe = m.sender === username;
          const canDelete = isMe || isAdmin;
          return (
            <div key={m.id} className={`flex flex-col ${isMe ? 'items-start' : 'items-end'}`}>
              <div className={`max-w-[85%] sm:max-w-[70%] rounded-2xl px-3.5 py-2 border shadow-sm ${m.isBot ? 'bg-[#075e54] text-white' : isMe ? `${currentTheme.myMsg} rounded-tr-none` : `${currentTheme.otherMsg} rounded-tl-none`}`}>
                <div className="flex items-center justify-between gap-3 mb-1">
                  <span className="text-[11px] font-black text-[#075e54]">{m.sender}</span>
                  <div className="flex items-center gap-1.5">
                    <button onClick={() => setReplyTo({ id: m.id, sender: m.sender, text: m.text || 'مرفق وسائط' })} className="text-[11px] font-bold opacity-75 hover:opacity-100 px-1.5 py-0.5 rounded bg-black/5">↩️ رد</button>
                    {m.text && (
                      <button onClick={() => { navigator.clipboard.writeText(m.text); alert('تم نسخ الرسالة بنجاح! 📋'); }} title="نسخ الرسالة" className="text-[11px] font-bold opacity-75 hover:opacity-100 px-1.5 py-0.5 rounded bg-black/5">📋 نسخ</button>
                    )}
                    {canDelete && <button onClick={() => emit({ type: 'DELETE_MSG', msgId: m.id })} className="text-[11px] opacity-75 hover:opacity-100 text-rose-600 px-1">🗑️</button>}
                    <span className="text-[10px] opacity-60">{m.time}</span>
                  </div>
                </div>

                {m.replyTo && (
                  <div className="mb-1.5 p-2 rounded-lg bg-black/10 border-r-4 border-[#00a884] text-xs">
                    <div className="font-black text-[10px] opacity-85">رداً على {m.replyTo.sender}:</div>
                    <div className="truncate opacity-75">{m.replyTo.text}</div>
                  </div>
                )}

                {m.mediaUrl && (
                  <div className="my-1.5">
                    {m.mediaType === 'video' ? <video src={m.mediaUrl} controls className="max-h-60 rounded-xl" /> : m.mediaType === 'audio' ? <audio src={m.mediaUrl} controls className="w-56 h-10" /> : <img src={m.mediaUrl} alt="صورة" onClick={() => setPreviewMedia({ url: m.mediaUrl, type: 'image' })} className="max-h-64 rounded-xl cursor-pointer" />}
                  </div>
                )}

                <p className={`whitespace-pre-wrap break-words font-medium ${m.isSticker ? 'text-5xl py-2 text-center' : ''}`}>{m.text}</p>

                <div className="flex items-center justify-between gap-2 mt-1.5 pt-1 border-t border-black/10">
                  <div className="flex items-center gap-1">
                    {['❤️', '😂', '🔥', '👍', '👏', '🎉'].map((em) => (
                      <button key={em} onClick={() => emit({ type: 'REACTION', msgId: m.id, emoji: em, user: username })} className="text-xs opacity-65 hover:opacity-100 hover:scale-125 transition-transform">{em}</button>
                    ))}
                  </div>
                  {m.reactions && Object.keys(m.reactions).length > 0 && (
                    <div className="flex gap-1 bg-white/70 text-slate-900 px-2 py-0.5 rounded-full text-xs shadow-sm">
                      {Object.values(m.reactions).map((r: any, idx: number) => <span key={idx}>{r}</span>)}
                    </div>
                  )}
                </div>
              </div>
            </div>
          );
        })}
        {isAiTyping && <div className="text-xs font-bold text-[#075e54] animate-pulse">🤖 مساعد الأدمن (#) يكتب...</div>}
        <div ref={messagesEndRef} />
      </main>

      {replyTo && (
        <div className="px-4 py-2 bg-emerald-50 border-t border-emerald-200 flex items-center justify-between text-xs text-slate-800">
          <div className="border-r-4 border-[#00a884] pr-2">
            <span className="font-black text-[#075e54]">↩️ الرد على {replyTo.sender}: </span>
            <span className="opacity-75">{replyTo.text}</span>
          </div>
          <button onClick={() => setReplyTo(null)} className="px-2 py-0.5 rounded bg-rose-100 text-rose-700 font-bold">✕ إلغاء</button>
        </div>
      )}

      {showStickers && (
        <div className="px-4 py-2.5 bg-white border-t border-slate-200 flex items-center gap-2 overflow-x-auto">
          <span className="text-xs font-bold text-slate-500 shrink-0">ملصقات:</span>
          {STICKERS.map((st) => <button key={st} onClick={() => sendMessage(st)} className="text-2xl hover:scale-125 transition-transform px-1">{st}</button>)}
        </div>
      )}

      <footer className={`p-2.5 flex items-center gap-1.5 ${currentTheme.barBg}`}>
        <input ref={fileInputRef} type="file" accept="image/*,video/*,audio/*" onChange={handleFileUpload} className="hidden" />
        <button onClick={() => setShowSnapModal(true)} disabled={isUserMuted} className="px-3 py-2.5 rounded-2xl bg-[#00a884] text-white font-black text-xs shadow shrink-0">📷 كاميرا</button>
        <button onClick={() => setShowStickers(!showStickers)} disabled={isUserMuted} className="p-2.5 rounded-2xl bg-white border border-slate-300 text-slate-800 font-bold shrink-0">😊</button>
        <button onClick={() => fileInputRef.current?.click()} disabled={isUserMuted} className="p-2.5 rounded-2xl bg-white border border-slate-300 text-slate-800 font-bold shrink-0">📎</button>
        <button onClick={toggleVoiceRecording} disabled={isUserMuted} className={`p-2.5 rounded-2xl font-bold shrink-0 ${isRecording ? 'bg-rose-600 text-white animate-pulse' : 'bg-white border border-slate-300 text-slate-800'}`}>🎤</button>
        <input
          value={inputText}
          onPaste={handlePaste}
          onChange={(e) => setInputText(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && sendMessage()}
          disabled={(isChatLocked || isUserMuted) && !isAdmin}
          placeholder={isUserMuted ? '🔇 أنت مكتوم من قِبل الإدارة' : isChatLocked && !isAdmin ? '🔒 الدردشة مقفلة' : isAdmin ? 'اكتب أو الصق صورة، أو استخدم # للـ AI...' : 'اكتب أو الصق صورة هنا...'}
          className={`flex-1 px-4 py-2.5 rounded-2xl outline-none font-medium text-sm ${currentTheme.inputBg}`}
        />
        <button onClick={() => sendMessage()} className={`px-5 py-2.5 rounded-2xl font-black text-sm shadow-md ${currentTheme.accent}`}>إرسال</button>
      </footer>

      {showSnapModal && (
        <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-white text-slate-900 rounded-3xl overflow-hidden border-4 border-[#00a884]">
            <div className="px-4 py-3 bg-[#075e54] text-white flex justify-between"><h3 className="font-black text-sm">📷 التقاط صورة بالكاميرا</h3><button onClick={() => setShowSnapModal(false)}>✕</button></div>
            <div className="bg-black h-72"><video ref={snapVideoRef} autoPlay playsInline muted style={{ transform: snapFacing === 'user' ? 'scaleX(-1)' : 'none' }} className="w-full h-full object-cover" /></div>
            <div className="p-4 flex gap-2 bg-slate-100">
              <button onClick={() => setSnapFacing((f) => (f === 'user' ? 'environment' : 'user'))} className="px-4 py-3 rounded-2xl bg-white border text-slate-900 font-bold text-xs">🔄 قلب العدسة</button>
              <button onClick={captureAndSendPhoto} className="flex-1 py-3 rounded-2xl bg-[#00a884] text-white font-black text-sm">📸 التقاط وإرسال</button>
            </div>
          </div>
        </div>
      )}

      {/* نافذة قائمة الأعضاء المتواجدين */}
      {showMembersModal && (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4" onClick={() => setShowMembersModal(false)}>
          <div onClick={(e) => e.stopPropagation()} className="w-full max-w-sm bg-white text-slate-800 rounded-3xl overflow-hidden border-2 border-[#075e54] p-5 shadow-2xl">
            <div className="flex justify-between items-center mb-4">
              <h2 className="font-black text-base text-[#075e54]">👥 قائمة الأعضاء ({onlineUsers.length || 1})</h2>
              <button onClick={() => setShowMembersModal(false)} className="w-8 h-8 rounded-full bg-slate-100 font-bold">✕</button>
            </div>
            <div className="space-y-2 max-h-72 overflow-y-auto">
              {onlineUsers.map((u) => (
                <div key={u} className="flex items-center justify-between p-2.5 rounded-2xl bg-slate-50 border">
                  <div className="flex items-center gap-2">
                    <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse" />
                    <span className="font-bold text-sm text-slate-900">{u} {u === username && '(أنت)'}</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    {mutedUsers.includes(u) && <span className="text-[10px] bg-amber-100 text-amber-800 px-2 py-0.5 rounded-lg font-bold">🔇 مكتوم</span>}
                    <button onClick={() => { setInputText((p) => `${p} @${u} `); setShowMembersModal(false); }} className="text-xs px-2.5 py-1 rounded-xl bg-[#00a884] text-white font-bold">منشن</button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {showPermsModal && (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4" onClick={() => setShowPermsModal(false)}>
          <div onClick={(e) => e.stopPropagation()} className="w-full max-w-md bg-white text-slate-800 rounded-3xl overflow-hidden border-2 border-[#075e54]">
            <div className="px-5 py-4 bg-[#075e54] text-white flex justify-between"><h2 className="font-black text-base">🛡️ قائمة أذونات الموقع</h2><button onClick={() => setShowPermsModal(false)}>✕</button></div>
            <div className="p-5 space-y-2.5">
              <button onClick={requestCameraPerm} className="w-full p-3.5 rounded-2xl bg-slate-50 border flex justify-between items-center"><span className="font-black text-sm">📷 إذن الكاميرا</span><span className="px-3 py-1 rounded-xl bg-[#00a884] text-white text-xs font-bold">{permsStatus.camera}</span></button>
              <button onClick={requestMicPerm} className="w-full p-3.5 rounded-2xl bg-slate-50 border flex justify-between items-center"><span className="font-black text-sm">🎙️ إذن المايكروفون</span><span className="px-3 py-1 rounded-xl bg-[#00a884] text-white text-xs font-bold">{permsStatus.mic}</span></button>
              <button onClick={requestNotifyPerm} className="w-full p-3.5 rounded-2xl bg-slate-50 border flex justify-between items-center"><span className="font-black text-sm">🔔 إذن الإشعارات</span><span className="px-3 py-1 rounded-xl bg-[#00a884] text-white text-xs font-bold">{permsStatus.notify}</span></button>
              <button onClick={() => { fileInputRef.current?.click(); setPermsStatus((p) => ({ ...p, files: 'مفعل ✅' })); }} className="w-full p-3.5 rounded-2xl bg-slate-50 border flex justify-between items-center"><span className="font-black text-sm">📁 إذن الملفات والاستوديو</span><span className="px-3 py-1 rounded-xl bg-[#00a884] text-white text-xs font-bold">{permsStatus.files}</span></button>
              <button onClick={() => { AI.playAppSound?.('send'); setPermsStatus((p) => ({ ...p, audio: 'مفعل ✅' })); }} className="w-full p-3.5 rounded-2xl bg-slate-50 border flex justify-between items-center"><span className="font-black text-sm">🔊 إذن الصوت والنغمات</span><span className="px-3 py-1 rounded-xl bg-[#00a884] text-white text-xs font-bold">{permsStatus.audio}</span></button>
            </div>
          </div>
        </div>
      )}

      {showOwnerModal && (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4" onClick={() => setShowOwnerModal(false)}>
          <div onClick={(e) => e.stopPropagation()} className="w-full max-w-lg bg-white text-slate-800 rounded-3xl overflow-hidden border-2 border-[#075e54] p-5 space-y-4 max-h-[85vh] overflow-y-auto">
            <div className="flex justify-between items-center"><h2 className="font-black text-base text-[#075e54]">👑 لوحة الإدارة والثيمات</h2><button onClick={() => setShowOwnerModal(false)}>✕</button></div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {Object.entries(THEMES).map(([k, v]) => (
                <button key={k} onClick={() => emit({ type: 'THEME', value: k })} className={`p-2.5 rounded-2xl border font-bold text-xs ${theme === k ? 'bg-[#075e54] text-white' : 'bg-slate-50 text-slate-800'}`}>{v.name}</button>
              ))}
            </div>

            {!isAdmin ? (
              <div className="flex gap-2 pt-3 border-t">
                <input type="password" value={adminPassInput} onChange={(e) => setAdminPassInput(e.target.value)} placeholder="رمز الأدمن (123344)..." className="flex-1 p-3 rounded-xl bg-slate-100 border text-xs font-bold" />
                <button onClick={() => { if (adminPassInput === ADMIN_PIN) { setIsAdmin(true); localStorage.setItem('whatapp_admin_123344', 'true'); } else alert('❌ الرمز غير صحيح'); }} className="px-4 py-3 rounded-xl bg-[#075e54] text-white font-black text-xs">تفعيل الأدمن 👑</button>
              </div>
            ) : (
              <div className="space-y-3 pt-3 border-t border-slate-200">
                <div className="text-xs font-black text-emerald-800 bg-emerald-50 p-2.5 rounded-xl">
                  ✅ صلاحيات الأدمن مفعلة! يمكنك الآن استخدام الـ AI عبر البريفكس <b>#</b> (مثل: <b>#اقفل الشات</b> أو <b>#كتم فلان</b> أو <b>#طرد فلان</b> أو <b>#غير اسم فلان الى علان</b>).
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <button onClick={() => emit({ type: 'CLEAR' })} className="p-3 rounded-xl bg-rose-600 text-white font-bold text-xs">🧹 مسح الشات للجميع</button>
                  <button onClick={() => emit({ type: 'LOCK', value: !isChatLocked })} className="p-3 rounded-xl bg-amber-500 text-black font-bold text-xs">{isChatLocked ? '🔓 فتح الشات' : '🔒 قفل الشات'}</button>
                </div>

                <div className="bg-slate-50 p-3 rounded-2xl border space-y-2">
                  <div className="text-xs font-black text-slate-700">👥 التحكم بالمستخدمين (كتم / طرد / تغيير اسم):</div>
                  <div className="flex flex-wrap gap-1.5">
                    {onlineUsers.map((u) => (
                      <button key={u} onClick={() => setTargetUserInput(u)} className={`px-2.5 py-1 rounded-lg text-xs font-bold border ${targetUserInput === u ? 'bg-[#075e54] text-white' : 'bg-white text-slate-800'}`}>
                        {u} {mutedUsers.includes(u) ? '🔇' : ''} {kickedUsers.includes(u) ? '🚫' : ''}
                      </button>
                    ))}
                  </div>
                  <input value={targetUserInput} onChange={(e) => setTargetUserInput(e.target.value)} placeholder="اسم المستخدم المستهدف..." className="w-full p-2.5 rounded-xl bg-white border text-xs font-bold" />
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                    <button onClick={() => targetUserInput && emit({ type: 'MUTE_USER', target: targetUserInput.trim(), muted: true })} className="p-2 rounded-xl bg-amber-600 text-white font-bold text-xs">🔇 كتم</button>
                    <button onClick={() => targetUserInput && emit({ type: 'MUTE_USER', target: targetUserInput.trim(), muted: false })} className="p-2 rounded-xl bg-emerald-600 text-white font-bold text-xs">🔊 فك الكتم</button>
                    <button onClick={() => targetUserInput && emit({ type: 'KICK_USER', target: targetUserInput.trim(), kicked: true })} className="p-2 rounded-xl bg-rose-700 text-white font-bold text-xs">🚫 طرد</button>
                    <button onClick={() => targetUserInput && emit({ type: 'KICK_USER', target: targetUserInput.trim(), kicked: false })} className="p-2 rounded-xl bg-sky-600 text-white font-bold text-xs">✅ عفو</button>
                  </div>
                  <div className="flex gap-1.5 pt-1">
                    <input value={newNameInput} onChange={(e) => setNewNameInput(e.target.value)} placeholder="الاسم الجديد للمستخدم..." className="flex-1 p-2.5 rounded-xl bg-white border text-xs font-bold" />
                    <button onClick={() => { if (targetUserInput.trim() && newNameInput.trim()) { emit({ type: 'RENAME_USER', target: targetUserInput.trim(), newName: newNameInput.trim() }); setNewNameInput(''); } }} className="px-3 py-2 rounded-xl bg-[#075e54] text-white font-black text-xs">✏️ تغيير الاسم</button>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {previewMedia && <div onClick={() => setPreviewMedia(null)} className="fixed inset-0 z-50 bg-black/90 flex items-center justify-center p-4"><img src={previewMedia.url} alt="معاينة" className="max-h-[88vh] max-w-[92vw] rounded-2xl" /></div>}
    </div>
  );
}
