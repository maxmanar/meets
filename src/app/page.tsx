'use client';

import React, { useState, useEffect, useRef } from 'react';
import mqtt from 'mqtt';
import { askModernAI, playAppSound, triggerDesktopNotification } from './ai-helper';

interface Message {
  id: string;
  user: string;
  text: string;
  time: string;
  type: 'text' | 'image' | 'system';
  mediaUrl?: string;
  replyTo?: Message;
  reactions?: Record<string, string[]>;
}

type ThemeKey = 'classic' | 'emerald' | 'dark' | 'gold' | 'purple' | 'blue';

const CHAT_TOPIC = 'whatapp_vercel_turbo_room_v6';
const CALL_TOPIC = 'whatapp_vercel_turbo_call_v6';
const BROKER_URL = 'wss://broker.emqx.io:8084/mqtt';
const ADMIN_PIN = '123344';

const THEMES: Record<ThemeKey, { name: string; header: string; bg: string; bubbleSent: string; bubbleRecv: string; text: string }> = {
  classic: { name: 'واتساب كلاسيك', header: 'bg-[#075e54]', bg: 'bg-[#efeae2]', bubbleSent: 'bg-[#d9fdd3] text-black', bubbleRecv: 'bg-white text-black', text: 'text-white' },
  emerald: { name: 'أخضر زمردي', header: 'bg-emerald-700', bg: 'bg-emerald-50', bubbleSent: 'bg-emerald-200 text-black', bubbleRecv: 'bg-white text-black', text: 'text-white' },
  dark: { name: 'ليلي داكن', header: 'bg-gray-900', bg: 'bg-gray-950', bubbleSent: 'bg-emerald-800 text-white', bubbleRecv: 'bg-gray-800 text-white', text: 'text-white' },
  gold: { name: 'ذهبي ملكي', header: 'bg-amber-700', bg: 'bg-amber-50', bubbleSent: 'bg-amber-200 text-black', bubbleRecv: 'bg-white text-black', text: 'text-white' },
  purple: { name: 'بنفسجي أنيق', header: 'bg-purple-800', bg: 'bg-purple-50', bubbleSent: 'bg-purple-200 text-black', bubbleRecv: 'bg-white text-black', text: 'text-white' },
  blue: { name: 'أزرق عصري', header: 'bg-sky-700', bg: 'bg-sky-50', bubbleSent: 'bg-sky-200 text-black', bubbleRecv: 'bg-white text-black', text: 'text-white' },
};

const uid = () => Math.random().toString(36).substring(2, 9);

export default function WhatAppChat() {
  const [messages, setMessages] = useState<Message[]>([]);
  const [username, setUsername] = useState<string>('');
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [inputMsg, setInputMsg] = useState('');
  const [replyMsg, setReplyMsg] = useState<Message | null>(null);
  const [attachedImage, setAttachedImage] = useState<string | null>(null);
  const [theme, setTheme] = useState<ThemeKey>('classic');

  // Typing status
  const [typingStatus, setTypingStatus] = useState<string>('');
  const typingTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const lastTypingSentRef = useRef<number>(0);

  // Admin states
  const [isAdmin, setIsAdmin] = useState(false);
  const [isChatLocked, setIsChatLocked] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [isKicked, setIsKicked] = useState(false);
  const [onlineUsers, setOnlineUsers] = useState<{ name: string; lastSeen: number }[]>([]);
  const [showMembers, setShowMembers] = useState(false);
  const [showAdminModal, setShowAdminModal] = useState(false);
  const [adminInputPin, setAdminInputPin] = useState('');
  const [adminActionUser, setAdminActionUser] = useState('');
  const [adminNewName, setAdminNewName] = useState('');

  // Permissions modal
  const [showPermissionsModal, setShowPermissionsModal] = useState(false);
  const [permissions, setPermissions] = useState({ camera: 'unknown', mic: 'unknown', notif: 'unknown' });

  // Stickers drawer
  const [showStickers, setShowStickers] = useState(false);

  // Call states (Modal Overlay)
  const [isInCall, setIsInCall] = useState(false);
  const [showCallModal, setShowCallModal] = useState(false);
  const [isMicMuted, setIsMicMuted] = useState(false);
  const [isSpeakerMuted, setIsSpeakerMuted] = useState(false);
  const [isCamOff, setIsCamOff] = useState(false);

  // Quick Camera snap modal
  const [showCamera, setShowCamera] = useState(false);
  const [camFacing, setCamFacing] = useState<'user' | 'environment'>('user');

  // Refs
  const mqttClientRef = useRef<mqtt.MqttClient | null>(null);
  const localStreamRef = useRef<MediaStream | null>(null);
  const peerConnectionRef = useRef<RTCPeerConnection | null>(null);
  const localVideoRef = useRef<HTMLVideoElement | null>(null);
  const remoteVideoRef = useRef<HTMLVideoElement | null>(null);
  const cameraVideoRef = useRef<HTMLVideoElement | null>(null);
  const cameraStreamRef = useRef<MediaStream | null>(null);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const lastSendTimeRef = useRef<number>(0);

  // Initial load
  useEffect(() => {
    localStorage.removeItem('whatapp_messages_cache_v5');
    sessionStorage.removeItem('whatapp_session_msgs');

    const savedUser = localStorage.getItem('whatapp_username');
    if (savedUser) {
      setUsername(savedUser);
      setIsLoggedIn(true);
    }
    const savedAdmin = localStorage.getItem('whatapp_admin_123344');
    if (savedAdmin === 'true') {
      setIsAdmin(true);
    }
    checkPermissionsStatus();
  }, []);

  const checkPermissionsStatus = () => {
    if (typeof window !== 'undefined') {
      if (typeof Notification !== 'undefined') {
        setPermissions(p => ({ ...p, notif: Notification.permission }));
      }
      if (navigator.permissions && navigator.permissions.query) {
        navigator.permissions.query({ name: 'camera' as PermissionName }).then(res => {
          setPermissions(p => ({ ...p, camera: res.state }));
        }).catch(() => {});
        navigator.permissions.query({ name: 'microphone' as PermissionName }).then(res => {
          setPermissions(p => ({ ...p, mic: res.state }));
        }).catch(() => {});
      }
    }
  };

  const requestAllPermissions = async () => {
    try {
      if (typeof Notification !== 'undefined') {
        const res = await Notification.requestPermission();
        setPermissions(p => ({ ...p, notif: res }));
      }
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true, video: true });
      stream.getTracks().forEach(t => t.stop());
      checkPermissionsStatus();
      alert('تم منح وتحديث الصلاحيات بنجاح!');
    } catch {
      alert('تم رفض بعض الصلاحيات أو أن جهازك لا يدعمها مباشرة.');
    }
  };

  // MQTT connection & real-time messaging
  useEffect(() => {
    if (!isLoggedIn || !username) return;

    const client = mqtt.connect(BROKER_URL, {
      clientId: `whatapp_${username}_${uid()}`,
      clean: true,
      keepalive: 30
    });
    mqttClientRef.current = client;

    client.on('connect', () => {
      client.subscribe([CHAT_TOPIC, CALL_TOPIC]);
      broadcastSystem(`${username} انضم للمحادثة`);
      sendHeartbeat();
    });

    const heartbeatInterval = setInterval(() => {
      sendHeartbeat();
    }, 15000);

    client.on('message', (topic, payload) => {
      try {
        const data = JSON.parse(payload.toString());
        if (topic === CHAT_TOPIC) {
          handleIncomingChatMessage(data);
        } else if (topic === CALL_TOPIC) {
          handleIncomingCallSignal(data);
        }
      } catch {}
    });

    return () => {
      clearInterval(heartbeatInterval);
      client.end();
    };
  }, [isLoggedIn, username]);

  const sendHeartbeat = () => {
    if (!mqttClientRef.current?.connected) return;
    mqttClientRef.current.publish(CHAT_TOPIC, JSON.stringify({
      type: 'HEARTBEAT',
      user: username,
      time: Date.now()
    }));
  };

  const broadcastSystem = (txt: string) => {
    if (!mqttClientRef.current?.connected) return;
    const msg: Message = {
      id: uid(),
      user: 'النظام',
      text: txt,
      time: new Date().toLocaleTimeString('ar-SA', { hour: '2-digit', minute: '2-digit' }),
      type: 'system'
    };
    mqttClientRef.current.publish(CHAT_TOPIC, JSON.stringify(msg));
  };

  const handleTypingBroadcast = () => {
    const now = Date.now();
    if (now - lastTypingSentRef.current > 2000) {
      lastTypingSentRef.current = now;
      mqttClientRef.current?.publish(CHAT_TOPIC, JSON.stringify({ type: 'TYPING', user: username }));
    }
  };

  const handleIncomingChatMessage = (data: any) => {
    if (data.type === 'HEARTBEAT') {
      setOnlineUsers(prev => {
        const now = Date.now();
        const filtered = prev.filter(u => u.name !== data.user && now - u.lastSeen < 35000);
        return [...filtered, { name: data.user, lastSeen: now }];
      });
      return;
    }

    if (data.type === 'TYPING' && data.user !== username) {
      setTypingStatus(`${data.user} يكتب الآن...`);
      if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
      typingTimeoutRef.current = setTimeout(() => {
        setTypingStatus('');
      }, 3000);
      return;
    }

    // Admin commands
    if (data.type === 'LOCK_CHAT') {
      setIsChatLocked(data.locked);
      return;
    }
    if (data.type === 'MUTE_USER' && data.target === username) {
      setIsMuted(data.muted);
      alert(data.muted ? 'تم كتمك بواسطة المشرف' : 'تم إلغاء كتمك بواسطة المشرف');
      return;
    }
    if (data.type === 'KICK_USER' && data.target === username) {
      setIsKicked(true);
      mqttClientRef.current?.end();
      return;
    }
    if (data.type === 'RENAME_USER' && data.target === username) {
      setUsername(data.newName);
      localStorage.setItem('whatapp_username', data.newName);
      alert(`قام المشرف بتغيير اسمك إلى: ${data.newName}`);
      return;
    }
    if (data.type === 'CLEAR_CHAT') {
      setMessages([]);
      return;
    }
    if (data.type === 'REACTION') {
      setMessages(prev => prev.map(m => {
        if (m.id !== data.msgId) return m;
        const currentReactions = m.reactions || {};
        const userList = currentReactions[data.emoji] || [];
        const nextList = userList.includes(data.user) ? userList.filter(u => u !== data.user) : [...userList, data.user];
        return { ...m, reactions: { ...currentReactions, [data.emoji]: nextList } };
      }));
      return;
    }
    if (data.type === 'DELETE_MSG') {
      setMessages(prev => prev.filter(m => m.id !== data.msgId));
      return;
    }

    if (data.id && data.user) {
      setMessages(prev => (prev.some(m => m.id === data.id) ? prev : [...prev, data]));
      if (data.user !== username) {
        playAppSound('receive');
        triggerDesktopNotification(data.user, data.text || 'أرسل وسائط');
      }
    }
  };

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const handleLogin = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = username.trim();
    if (!trimmed) return;
    localStorage.setItem('whatapp_username', trimmed);
    setIsLoggedIn(true);
  };

  // AI Command processing for Admin (#)
  const handleAICommand = async (prompt: string) => {
    const cleanPrompt = prompt.substring(1).trim();
    const systemBotReply = (text: string) => {
      const bMsg: Message = {
        id: uid(),
        user: 'الذكاء الاصطناعي 🤖',
        text,
        time: new Date().toLocaleTimeString('ar-SA', { hour: '2-digit', minute: '2-digit' }),
        type: 'system'
      };
      setMessages(p => [...p, bMsg]);
      mqttClientRef.current?.publish(CHAT_TOPIC, JSON.stringify(bMsg));
    };

    if (cleanPrompt.startsWith('اقفل الشات')) {
      setIsChatLocked(true);
      mqttClientRef.current?.publish(CHAT_TOPIC, JSON.stringify({ type: 'LOCK_CHAT', locked: true }));
      systemBotReply('تم إقفال الشات بأمر من المشرف 🔒');
      return;
    }
    if (cleanPrompt.startsWith('افتح الشات')) {
      setIsChatLocked(false);
      mqttClientRef.current?.publish(CHAT_TOPIC, JSON.stringify({ type: 'LOCK_CHAT', locked: false }));
      systemBotReply('تم فتح الشات للجميع 🔓');
      return;
    }
    if (cleanPrompt.startsWith('كتم ') || cleanPrompt.startsWith('اسكت ')) {
      const target = cleanPrompt.replace(/^(كتم|اسكت)\s+/, '').trim();
      mqttClientRef.current?.publish(CHAT_TOPIC, JSON.stringify({ type: 'MUTE_USER', target, muted: true }));
      systemBotReply(`تم كتم العضو [${target}] بواسطة الذكاء الاصطناعي 🔇`);
      return;
    }
    if (cleanPrompt.startsWith('فك كتم ') || cleanPrompt.startsWith('تكلم ')) {
      const target = cleanPrompt.replace(/^(فك كتم|تكلم)\s+/, '').trim();
      mqttClientRef.current?.publish(CHAT_TOPIC, JSON.stringify({ type: 'MUTE_USER', target, muted: false }));
      systemBotReply(`تم فك كتم العضو [${target}] 🔊`);
      return;
    }
    if (cleanPrompt.startsWith('طرد ') || cleanPrompt.startsWith('باند ')) {
      const target = cleanPrompt.replace(/^(طرد|باند)\s+/, '').trim();
      mqttClientRef.current?.publish(CHAT_TOPIC, JSON.stringify({ type: 'KICK_USER', target }));
      systemBotReply(`تم طرد العضو [${target}] نهائياً ⛔`);
      return;
    }
    if (cleanPrompt.startsWith('مسح') || cleanPrompt.startsWith('تنظيف')) {
      setMessages([]);
      mqttClientRef.current?.publish(CHAT_TOPIC, JSON.stringify({ type: 'CLEAR_CHAT' }));
      systemBotReply('تم مسح المحادثة بالكامل 🧹');
      return;
    }
    if (cleanPrompt.startsWith('غير اسم ')) {
      const parts = cleanPrompt.replace('غير اسم ', '').split(' الى ');
      if (parts.length === 2) {
        const oldN = parts[0].trim();
        const newN = parts[1].trim();
        mqttClientRef.current?.publish(CHAT_TOPIC, JSON.stringify({ type: 'RENAME_USER', target: oldN, newName: newN }));
        systemBotReply(`تم تغيير اسم [${oldN}] إلى [${newN}] ✏️`);
        return;
      }
    }

    try {
      const aiAns = await askModernAI(cleanPrompt);
      systemBotReply(aiAns);
    } catch {
      systemBotReply('عذراً، حدث خطأ أثناء الاتصال بالذكاء الاصطناعي.');
    }
  };

  const sendMsg = (txt = inputMsg) => {
    if (Date.now() - lastSendTimeRef.current < 400) return;
    if (isChatLocked && !isAdmin) { alert('المحادثة مقفلة حالياً من قبل المشرف'); return; }
    if (isMuted) { alert('أنت مكتوم من قبل المشرف'); return; }

    const media = attachedImage;
    const textToSend = txt.trim();
    if (!textToSend && !media) return;

    lastSendTimeRef.current = Date.now();

    if (textToSend.startsWith('/admin ')) {
      const pin = textToSend.replace('/admin ', '').trim();
      if (pin === ADMIN_PIN) {
        setIsAdmin(true);
        localStorage.setItem('whatapp_admin_123344', 'true');
        alert('تم تفعيل وضع المشرف بنجاح! الرمز صحيح.');
        setInputMsg('');
        return;
      }
    }

    const newMsg: Message = {
      id: uid(),
      user: username,
      text: textToSend,
      time: new Date().toLocaleTimeString('ar-SA', { hour: '2-digit', minute: '2-digit' }),
      type: media ? 'image' : 'text',
      mediaUrl: media || undefined,
      replyTo: replyMsg || undefined,
      reactions: {}
    };

    setMessages(prev => prev.some(m => m.id === newMsg.id) ? prev : [...prev, newMsg]);
    mqttClientRef.current?.publish(CHAT_TOPIC, JSON.stringify(newMsg));
    
    setInputMsg('');
    setReplyMsg(null);
    setAttachedImage(null);
    playAppSound('send');

    if (textToSend.startsWith('#')) {
      if (!isAdmin) {
        alert('عذراً، الذكاء الاصطناعي (#) مخصص للمشرف فقط!');
        return;
      }
      handleAICommand(textToSend);
    }
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (!f) return;
    const r = new FileReader();
    r.onload = ev => {
      if (ev.target?.result) setAttachedImage(ev.target.result as string);
    };
    r.readAsDataURL(f);
    e.target.value = '';
  };

  const handlePaste = (e: React.ClipboardEvent) => {
    const files = e.clipboardData.files;
    if (files && files[0] && files[0].type.startsWith('image/')) {
      e.preventDefault();
      const r = new FileReader();
      r.onload = ev => {
        if (ev.target?.result) setAttachedImage(ev.target.result as string);
      };
      r.readAsDataURL(files[0]);
    }
  };

  const deleteMessage = (msgId: string) => {
    setMessages(prev => prev.filter(m => m.id !== msgId));
    mqttClientRef.current?.publish(CHAT_TOPIC, JSON.stringify({ type: 'DELETE_MSG', msgId }));
  };

  const copyMessage = (text: string) => {
    navigator.clipboard.writeText(text);
    alert('تم نسخ الرسالة إلى الحافظة 📋');
  };

  const toggleReaction = (msgId: string, emoji: string) => {
    mqttClientRef.current?.publish(CHAT_TOPIC, JSON.stringify({ type: 'REACTION', msgId, emoji, user: username }));
  };

  // Quick Camera Snap tool
  const openCamera = async () => {
    setShowCamera(true);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: camFacing, width: { ideal: 640 }, height: { ideal: 480 } },
        audio: false
      });
      cameraStreamRef.current = stream;
      if (cameraVideoRef.current) {
        cameraVideoRef.current.srcObject = stream;
      }
    } catch {
      alert('تعذر فتح الكاميرا');
      setShowCamera(false);
    }
  };

  const stopCameraPreview = () => {
    cameraStreamRef.current?.getTracks().forEach(t => t.stop());
    cameraStreamRef.current = null;
  };

  const flipCamera = () => {
    stopCameraPreview();
    const nextFacing = camFacing === 'user' ? 'environment' : 'user';
    setCamFacing(nextFacing);
    setTimeout(openCamera, 200);
  };

  const snapPhoto = () => {
    if (!cameraVideoRef.current) return;
    const v = cameraVideoRef.current;
    const canvas = document.createElement('canvas');
    canvas.width = 480;
    canvas.height = 360;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.drawImage(v, 0, 0, 480, 360);
      const dataUrl = canvas.toDataURL('image/webp', 0.65);
      setAttachedImage(dataUrl);
    }
    setShowCamera(false);
    stopCameraPreview();
  };

  // Call System (Restored to Overlay Modal)
  const handleIncomingCallSignal = async (data: any) => {
    if (data.sender === username) return;

    if (data.type === 'CALL_START') {
      if (!isInCall) {
        const accept = window.confirm(`مكالمة فيديو واردة من ${data.sender}. هل تقبل؟`);
        if (accept) {
          setIsInCall(true);
          setShowCallModal(true);
          await startLocalCallStream();
          createPeerConnection(data.sender, false);
        }
      }
    } else if (data.type === 'OFFER' && isInCall) {
      if (!peerConnectionRef.current) createPeerConnection(data.sender, false);
      await peerConnectionRef.current?.setRemoteDescription(new RTCSessionDescription(data.offer));
      const answer = await peerConnectionRef.current?.createAnswer();
      await peerConnectionRef.current?.setLocalDescription(answer);
      mqttClientRef.current?.publish(CALL_TOPIC, JSON.stringify({ type: 'ANSWER', answer, sender: username }));
    } else if (data.type === 'ANSWER' && isInCall) {
      await peerConnectionRef.current?.setRemoteDescription(new RTCSessionDescription(data.answer));
    } else if (data.type === 'CANDIDATE' && isInCall) {
      try {
        await peerConnectionRef.current?.addIceCandidate(new RTCIceCandidate(data.candidate));
      } catch {}
    } else if (data.type === 'HANGUP') {
      endCall(false);
    }
  };

  const startLocalCallStream = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: true,
        video: { frameRate: { ideal: 60, min: 30 }, width: { ideal: 640 }, height: { ideal: 480 } }
      });
      localStreamRef.current = stream;
      if (localVideoRef.current) localVideoRef.current.srcObject = stream;
      return stream;
    } catch {
      alert('تعذر فتح الكاميرا أو المايك للمكالمة');
      return null;
    }
  };

  const createPeerConnection = (targetUser: string, isInitiator: boolean) => {
    const pc = new RTCPeerConnection({
      iceServers: [{ urls: 'stun:stun.l.google.com:19302' }]
    });
    peerConnectionRef.current = pc;

    localStreamRef.current?.getTracks().forEach(track => {
      pc.addTrack(track, localStreamRef.current!);
    });

    pc.ontrack = event => {
      if (remoteVideoRef.current && !isSpeakerMuted) {
        remoteVideoRef.current.srcObject = event.streams[0];
      }
    };

    pc.onicecandidate = event => {
      if (event.candidate) {
        mqttClientRef.current?.publish(CALL_TOPIC, JSON.stringify({ type: 'CANDIDATE', candidate: event.candidate, sender: username }));
      }
    };

    if (isInitiator) {
      pc.onnegotiationneeded = async () => {
        const offer = await pc.createOffer();
        await pc.setLocalDescription(offer);
        mqttClientRef.current?.publish(CALL_TOPIC, JSON.stringify({ type: 'OFFER', offer, sender: username }));
      };
    }
  };

  const initiateCall = async () => {
    setIsInCall(true);
    setShowCallModal(true);
    const s = await startLocalCallStream();
    if (s) {
      createPeerConnection('all', true);
      mqttClientRef.current?.publish(CALL_TOPIC, JSON.stringify({ type: 'CALL_START', sender: username }));
    }
  };

  const endCall = (sendSignal = true) => {
    if (sendSignal) {
      mqttClientRef.current?.publish(CALL_TOPIC, JSON.stringify({ type: 'HANGUP', sender: username }));
    }
    localStreamRef.current?.getTracks().forEach(t => t.stop());
    localStreamRef.current = null;
    peerConnectionRef.current?.close();
    peerConnectionRef.current = null;
    setIsInCall(false);
    setShowCallModal(false);
  };

  const toggleMic = () => {
    if (localStreamRef.current) {
      const audioTrack = localStreamRef.current.getAudioTracks()[0];
      if (audioTrack) {
        audioTrack.enabled = !audioTrack.enabled;
        setIsMicMuted(!audioTrack.enabled);
      }
    }
  };

  const toggleCam = () => {
    if (localStreamRef.current) {
      const videoTrack = localStreamRef.current.getVideoTracks()[0];
      if (videoTrack) {
        videoTrack.enabled = !videoTrack.enabled;
        setIsCamOff(!videoTrack.enabled);
      }
    }
  };

  if (isKicked) {
    return (
      <div className="h-screen w-screen bg-red-950 text-white flex flex-col items-center justify-center p-6 text-center font-sans">
        <div className="text-6xl mb-4">⛔</div>
        <h1 className="text-2xl font-bold mb-2">تم طردك وحظرك من الموقع</h1>
        <p className="text-gray-300">قام المشرف بطردك نهائياً من الغرفة لمخالفتك القوانين.</p>
      </div>
    );
  }

  if (!isLoggedIn) {
    return (
      <div className="h-screen w-screen bg-[#075e54] flex items-center justify-center p-4 font-sans" dir="rtl">
        <div className="bg-white rounded-2xl p-6 w-full max-w-sm shadow-2xl text-center">
          <div className="w-16 h-16 bg-emerald-600 rounded-full flex items-center justify-center mx-auto mb-4 text-3xl text-white shadow-md">
            💬
          </div>
          <h1 className="text-2xl font-bold text-gray-800 mb-1">واتاب - WhatApp</h1>
          <p className="text-xs text-gray-500 mb-6">محادثات فورية آمنة ومؤقتة في الرام (RAM)</p>

          <form onSubmit={handleLogin} className="space-y-4">
            <input
              type="text"
              required
              placeholder="اكتب اسمك المستعار..."
              value={username}
              onChange={e => setUsername(e.target.value)}
              className="w-full px-4 py-3 border border-gray-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500 text-sm text-gray-900 bg-white"
            />
            <button
              type="submit"
              className="w-full bg-[#25d366] hover:bg-[#20bd5a] text-white font-bold py-3 rounded-xl shadow-lg transition-all"
            >
              دخول المحادثة
            </button>
          </form>
          <p className="text-[10px] text-gray-400 mt-4">ملاحظة: بمجرد اختيار الاسم لا يمكنك تغييره بنفسك.</p>
        </div>
      </div>
    );
  }

  const currentTheme = THEMES[theme];

  return (
    <div className={`h-screen w-screen flex flex-col font-sans ${currentTheme.bg} overflow-hidden`} dir="rtl">
      {/* Top Header */}
      <header className={`${currentTheme.header} ${currentTheme.text} px-3 py-2 flex items-center justify-between shadow-md z-10 flex-shrink-0`}>
        <div className="flex items-center gap-2">
          <div className="w-9 h-9 rounded-full bg-emerald-500 flex items-center justify-center font-bold text-white text-lg">
            {username.charAt(0).toUpperCase()}
          </div>
          <div className="flex flex-col">
            <span className="font-bold text-sm leading-tight flex items-center gap-1">
              {username} {isAdmin && <span className="bg-amber-400 text-black text-[9px] px-1.5 py-0.5 rounded-full font-black">مشرف</span>}
            </span>
            <span className="text-[10px] text-gray-200">
              {typingStatus ? (
                <span className="text-yellow-300 font-bold animate-pulse">{typingStatus}</span>
              ) : isChatLocked ? (
                '🔒 الشات مقفل'
              ) : (
                `🟢 متصل (${onlineUsers.length + 1})`
              )}
            </span>
          </div>
        </div>

        {/* Action Controls */}
        <div className="flex items-center gap-1 text-sm">
          <button
            onClick={() => {
              if (isInCall) setShowCallModal(!showCallModal);
              else initiateCall();
            }}
            className={`px-2 py-1 rounded-md text-xs font-bold transition flex items-center gap-1 ${isInCall ? 'bg-amber-500 text-black animate-pulse' : 'bg-black/20 hover:bg-black/30'}`}
          >
            📹 {isInCall ? (showCallModal ? 'إخفاء المكالمة' : 'عرض المكالمة') : 'اتصال'}
          </button>

          <button
            onClick={() => setShowMembers(true)}
            className="px-2 py-1 bg-black/20 hover:bg-black/30 rounded-md text-xs"
            title="الأعضاء المتصلين"
          >
            👥
          </button>

          <button
            onClick={() => setShowPermissionsModal(true)}
            className="px-2 py-1 bg-black/20 hover:bg-black/30 rounded-md text-xs"
            title="إدارة الأذونات"
          >
            🛡️
          </button>

          <button
            onClick={() => setShowAdminModal(true)}
            className={`px-2 py-1 rounded-md text-xs font-bold ${isAdmin ? 'bg-amber-400 text-black' : 'bg-black/20 hover:bg-black/30'}`}
            title="لوحة تحكم المشرف"
          >
            ⚙️
          </button>

          <select
            value={theme}
            onChange={e => setTheme(e.target.value as ThemeKey)}
            className="bg-black/20 hover:bg-black/30 rounded-md text-[11px] p-1 border-none focus:outline-none"
          >
            {Object.entries(THEMES).map(([k, v]) => (
              <option key={k} value={k} className="text-black">{v.name}</option>
            ))}
          </select>
        </div>
      </header>

      {/* CHAT VIEW */}
      <main className="flex-1 flex flex-col overflow-hidden relative">
        <div className="flex-1 overflow-y-auto p-3 space-y-2">
          {messages.map(m => {
            if (m.type === 'system') {
              return (
                <div key={m.id} className="flex justify-center my-1">
                  <span className="bg-black/30 backdrop-blur-sm text-white text-[11px] px-3 py-0.5 rounded-full shadow-sm">
                    {m.text}
                  </span>
                </div>
              );
            }

            const isMe = m.user === username;
            return (
              <div key={m.id} className={`flex flex-col ${isMe ? 'items-end' : 'items-start'} group relative select-text`}>
                <div className={`max-w-[85%] sm:max-w-md rounded-xl p-2.5 shadow-sm text-sm relative ${isMe ? currentTheme.bubbleSent : currentTheme.bubbleRecv}`}>
                  {m.replyTo && (
                    <div className="bg-black/5 border-r-4 border-emerald-600 p-1.5 rounded mb-1 text-[11px] text-gray-700">
                      <span className="font-bold">{m.replyTo.user}: </span>
                      <span>{m.replyTo.text || 'وسائط'}</span>
                    </div>
                  )}

                  {!isMe && (
                    <p className="text-[11px] font-bold text-emerald-700 mb-0.5">{m.user}</p>
                  )}

                  {m.mediaUrl && m.type === 'image' && (
                    <img src={m.mediaUrl} alt="صورة" className="rounded-lg max-h-60 w-auto object-cover mb-1 cursor-pointer" onClick={() => window.open(m.mediaUrl, '_blank')} />
                  )}

                  {m.text && <p className="text-sm select-text whitespace-pre-wrap break-words">{m.text}</p>}

                  {/* Message Time (Without checkmarks) */}
                  <div className="flex items-center justify-end gap-1 mt-1 text-[10px] text-gray-500">
                    <span>{m.time}</span>
                  </div>

                  {/* Reactions */}
                  {m.reactions && Object.keys(m.reactions).length > 0 && (
                    <div className="flex flex-wrap gap-1 mt-1">
                      {Object.entries(m.reactions).map(([emoji, users]) => users.length > 0 && (
                        <button key={emoji} onClick={() => toggleReaction(m.id, emoji)} className="bg-white/80 rounded-full px-1.5 py-0.5 text-[10px] shadow-sm border border-gray-200">
                          {emoji} {users.length}
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                {/* Message Actions */}
                <div className="opacity-0 group-hover:opacity-100 transition flex items-center gap-1 mt-0.5 text-xs bg-white/90 shadow px-2 py-0.5 rounded-full border border-gray-200">
                  <button onClick={() => setReplyMsg(m)} title="رد" className="hover:scale-125 transition">↩️</button>
                  <button onClick={() => copyMessage(m.text || m.mediaUrl || '')} title="نسخ" className="hover:scale-125 transition">📋</button>
                  <button onClick={() => toggleReaction(m.id, '❤️')} className="hover:scale-125 transition">❤️</button>
                  <button onClick={() => toggleReaction(m.id, '😂')} className="hover:scale-125 transition">😂</button>
                  <button onClick={() => toggleReaction(m.id, '👍')} className="hover:scale-125 transition">👍</button>
                  {(isMe || isAdmin) && (
                    <button onClick={() => deleteMessage(m.id)} title="حذف" className="text-red-500 hover:scale-125 transition">🗑️</button>
                  )}
                </div>
              </div>
            );
          })}
          <div ref={messagesEndRef} />
        </div>

        {/* Typing indicator above input */}
        {typingStatus && (
          <div className="px-4 py-1 text-xs text-emerald-700 font-bold bg-white/70 border-t border-gray-200 animate-pulse flex items-center gap-1">
            <span>✏️</span> {typingStatus}
          </div>
        )}

        {/* Reply Quote Preview */}
        {replyMsg && (
          <div className="p-2 bg-emerald-50 text-xs flex justify-between items-center border-b border-emerald-200 flex-shrink-0">
            <span>↩️ الرد على <b>{replyMsg.user}</b>: {replyMsg.text || 'وسائط'}</span>
            <button type="button" onClick={() => setReplyMsg(null)} className="text-red-500 font-bold px-2">✕</button>
          </div>
        )}

        {/* Attached Image Preview */}
        {attachedImage && (
          <div className="p-2 bg-gray-100 flex items-center justify-between border-b border-gray-300 flex-shrink-0">
            <div className="flex items-center gap-2 overflow-hidden">
              <img src={attachedImage} alt="مرفق" className="w-12 h-12 object-cover rounded-lg border border-gray-300 flex-shrink-0" />
              <span className="text-xs text-gray-700 font-bold truncate">📷 تم إرفاق الصورة (اكتب رسالتك معها واضغط إرسال)</span>
            </div>
            <button type="button" onClick={() => setAttachedImage(null)} className="bg-red-500 text-white rounded-full w-6 h-6 flex items-center justify-center text-xs font-bold hover:bg-red-600 flex-shrink-0">✕</button>
          </div>
        )}

        {/* Stickers Tray */}
        {showStickers && (
          <div className="p-2 bg-white/95 border-t border-gray-200 grid grid-cols-6 gap-2 text-2xl flex-shrink-0">
            {['😂', '❤️', '🔥', '👏', '😍', '👍', '🎉', '🌹', '✨', '😎', '🙏', '💯'].map(st => (
              <button key={st} onClick={() => { sendMsg(st); setShowStickers(false); }} className="hover:scale-125 transition">
                {st}
              </button>
            ))}
          </div>
        )}

        {/* Chat Input Bar */}
        <form onSubmit={e => { e.preventDefault(); sendMsg(); }} className="p-2 bg-[#f0f2f5] flex items-center gap-1.5 border-t border-gray-200 flex-shrink-0">
          <button type="button" onClick={() => setShowStickers(!showStickers)} className="text-xl p-1 text-gray-600 hover:text-gray-800">
            😊
          </button>

          <label className="text-xl p-1 text-gray-600 hover:text-gray-800 cursor-pointer" title="إرفاق صورة">
            📎
            <input type="file" accept="image/*" className="hidden" onChange={handleFileUpload} />
          </label>

          <button type="button" onClick={openCamera} className="text-xl p-1 text-gray-600 hover:text-gray-800" title="كاميرا سريعة">
            📷
          </button>

          <input
            type="text"
            placeholder={isChatLocked && !isAdmin ? 'الشات مقفل بواسطة المشرف...' : attachedImage ? 'اكتب كلاماً مع الصورة واضغط إرسال...' : 'اكتب رسالة أو # للذكاء الاصطناعي...'}
            disabled={isChatLocked && !isAdmin}
            value={inputMsg}
            onPaste={handlePaste}
            onChange={e => {
              setInputMsg(e.target.value);
              handleTypingBroadcast();
            }}
            className="flex-1 bg-white text-gray-900 placeholder-gray-500 px-3 py-2 rounded-full border border-gray-300 focus:outline-none focus:ring-1 focus:ring-emerald-500 text-sm font-medium"
          />

          <button
            type="submit"
            className="bg-[#00a884] hover:bg-[#008f6f] text-white p-2.5 rounded-full flex items-center justify-center shadow-md transition disabled:opacity-50"
            disabled={isChatLocked && !isAdmin}
          >
            ➤
          </button>
        </form>
      </main>

      {/* CALL MODAL OVERLAY (Restored to previous popup style) */}
      {isInCall && showCallModal && (
        <div className="fixed inset-0 bg-black/90 z-50 flex flex-col justify-between p-3 text-white">
          <div className="flex justify-between items-center bg-gray-800 px-4 py-2 rounded-xl text-xs">
            <span>📹 مكالمة جارية</span>
            <button onClick={() => setShowCallModal(false)} className="bg-emerald-600 hover:bg-emerald-700 px-3 py-1 rounded font-bold">
              تصغير المكالمة والرجوع للشات 💬
            </button>
          </div>

          <div className="flex-1 grid grid-cols-1 md:grid-cols-2 gap-3 my-3 overflow-hidden items-center">
            <div className="relative h-full bg-black rounded-2xl overflow-hidden border border-gray-700 flex items-center justify-center min-h-[160px]">
              <video ref={localVideoRef} autoPlay playsInline muted className={`w-full h-full object-cover ${isCamOff ? 'hidden' : ''}`} />
              {isCamOff && <div className="text-gray-400 text-sm font-bold">الكاميرا مطفأة</div>}
              <span className="absolute bottom-2 right-2 bg-black/60 px-2 py-1 rounded text-xs">أنت {isMicMuted && '🔇'}</span>
            </div>

            <div className="relative h-full bg-black rounded-2xl overflow-hidden border border-gray-700 flex items-center justify-center min-h-[160px]">
              <video ref={remoteVideoRef} autoPlay playsInline muted={isSpeakerMuted} className="w-full h-full object-cover" />
              <span className="absolute bottom-2 right-2 bg-black/60 px-2 py-1 rounded text-xs">الطرف الآخر {isSpeakerMuted && '🔇'}</span>
            </div>
          </div>

          <div className="bg-gray-800 p-3 rounded-2xl flex items-center justify-center gap-4 flex-wrap">
            <button onClick={toggleMic} className={`w-12 h-12 rounded-full font-bold flex items-center justify-center text-lg ${isMicMuted ? 'bg-red-600' : 'bg-gray-700'}`}>
              {isMicMuted ? '🔇' : '🎙️'}
            </button>
            <button onClick={toggleCam} className={`w-12 h-12 rounded-full font-bold flex items-center justify-center text-lg ${isCamOff ? 'bg-red-600' : 'bg-gray-700'}`}>
              {isCamOff ? '🚫' : '📷'}
            </button>
            <button onClick={() => setIsSpeakerMuted(!isSpeakerMuted)} className={`w-12 h-12 rounded-full font-bold flex items-center justify-center text-lg ${isSpeakerMuted ? 'bg-red-600' : 'bg-gray-700'}`}>
              {isSpeakerMuted ? '🔇' : '🔊'}
            </button>
            <button onClick={() => endCall(true)} className="bg-red-600 hover:bg-red-700 text-white px-6 py-3 rounded-full font-bold shadow-lg">
              إنهاء المكالمة 📞
            </button>
          </div>
        </div>
      )}

      {/* QUICK CAMERA MODAL */}
      {showCamera && (
        <div className="fixed inset-0 bg-black/90 z-50 flex flex-col items-center justify-between p-4">
          <div className="w-full flex justify-between items-center text-white">
            <button onClick={flipCamera} className="bg-gray-800 px-3 py-1.5 rounded-lg text-sm font-bold">
              قلب الكاميرا 🔄
            </button>
            <button onClick={() => { setShowCamera(false); stopCameraPreview(); }} className="bg-red-600 text-white px-3 py-1.5 rounded-lg text-sm font-bold">
              إلغاء ✕
            </button>
          </div>

          <div className="relative w-full max-w-sm aspect-[3/4] bg-black rounded-2xl overflow-hidden border border-gray-700 flex items-center justify-center">
            <video ref={cameraVideoRef} autoPlay playsInline className="w-full h-full object-cover" />
          </div>

          <div className="w-full flex justify-center pb-6">
            <button onClick={snapPhoto} className="w-16 h-16 rounded-full border-4 border-white bg-red-500 shadow-xl hover:scale-105 active:scale-95 transition" />
          </div>
        </div>
      )}

      {/* MEMBERS MODAL */}
      {showMembers && (
        <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl p-4 w-full max-w-xs shadow-2xl">
            <div className="flex justify-between items-center mb-3 border-b pb-2">
              <h3 className="font-bold text-sm">الأعضاء المتصلين ({onlineUsers.length + 1})</h3>
              <button onClick={() => setShowMembers(false)} className="text-gray-500 font-bold">✕</button>
            </div>
            <div className="max-h-60 overflow-y-auto space-y-2 text-sm">
              <div className="flex justify-between items-center p-2 rounded bg-emerald-50 font-bold text-emerald-800">
                <span>{username} (أنت)</span>
                {isAdmin && <span className="text-[10px] bg-amber-400 text-black px-1.5 py-0.5 rounded">مشرف</span>}
              </div>
              {onlineUsers.map(u => (
                <div key={u.name} className="flex justify-between items-center p-2 rounded hover:bg-gray-50 border-b border-gray-100">
                  <span>{u.name}</span>
                  <button onClick={() => { setInputMsg(`@${u.name} `); setShowMembers(false); }} className="text-xs text-emerald-600 font-bold">مناداة</button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* PERMISSIONS MODAL */}
      {showPermissionsModal && (
        <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl p-5 w-full max-w-sm shadow-2xl">
            <div className="flex justify-between items-center mb-4 border-b pb-2">
              <h3 className="font-bold text-sm">🛡️ قائمة أذونات المتصفح</h3>
              <button onClick={() => setShowPermissionsModal(false)} className="text-gray-500 font-bold">✕</button>
            </div>
            <div className="space-y-3 text-sm">
              <div className="flex justify-between items-center bg-gray-50 p-2 rounded-lg">
                <span>📷 الكاميرا:</span>
                <span className="font-bold">{permissions.camera}</span>
              </div>
              <div className="flex justify-between items-center bg-gray-50 p-2 rounded-lg">
                <span>🎙️ الميكروفون:</span>
                <span className="font-bold">{permissions.mic}</span>
              </div>
              <div className="flex justify-between items-center bg-gray-50 p-2 rounded-lg">
                <span>🔔 الإشعارات:</span>
                <span className="font-bold">{permissions.notif}</span>
              </div>
            </div>
            <button
              onClick={requestAllPermissions}
              className="mt-5 w-full bg-emerald-600 hover:bg-emerald-700 text-white font-bold py-2.5 rounded-xl text-sm transition"
            >
              طلب وتفعيل الصلاحيات الآن
            </button>
          </div>
        </div>
      )}

      {/* ADMIN CONTROL MODAL */}
      {showAdminModal && (
        <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl p-5 w-full max-w-sm shadow-2xl">
            <div className="flex justify-between items-center mb-4 border-b pb-2">
              <h3 className="font-bold text-sm">⚙️ لوحة تحكم المشرف</h3>
              <button onClick={() => setShowAdminModal(false)} className="text-gray-500 font-bold">✕</button>
            </div>

            {!isAdmin ? (
              <div className="space-y-3">
                <p className="text-xs text-gray-600">أدخل رمز الدخول السري لتفعيل صلاحيات المشرف:</p>
                <input
                  type="password"
                  placeholder="رمز المشرف..."
                  value={adminInputPin}
                  onChange={e => setAdminInputPin(e.target.value)}
                  className="w-full px-3 py-2 border rounded-xl text-center text-sm font-bold text-gray-900 bg-white"
                />
                <button
                  onClick={() => {
                    if (adminInputPin === ADMIN_PIN) {
                      setIsAdmin(true);
                      localStorage.setItem('whatapp_admin_123344', 'true');
                      alert('تم التفعيل بنجاح!');
                    } else {
                      alert('الرمز غير صحيح!');
                    }
                  }}
                  className="w-full bg-amber-500 hover:bg-amber-600 text-black font-bold py-2 rounded-xl text-sm"
                >
                  تأكيد الرمز
                </button>
              </div>
            ) : (
              <div className="space-y-3 text-xs">
                <div className="flex gap-2">
                  <button
                    onClick={() => {
                      const lock = !isChatLocked;
                      setIsChatLocked(lock);
                      mqttClientRef.current?.publish(CHAT_TOPIC, JSON.stringify({ type: 'LOCK_CHAT', locked: lock }));
                    }}
                    className={`flex-1 py-2 rounded-xl font-bold text-white ${isChatLocked ? 'bg-green-600' : 'bg-red-600'}`}
                  >
                    {isChatLocked ? 'فتح الشات 🔓' : 'قفل الشات 🔒'}
                  </button>

                  <button
                    onClick={() => {
                      setMessages([]);
                      mqttClientRef.current?.publish(CHAT_TOPIC, JSON.stringify({ type: 'CLEAR_CHAT' }));
                    }}
                    className="flex-1 py-2 rounded-xl font-bold bg-gray-800 text-white"
                  >
                    مسح المحادثة 🧹
                  </button>
                </div>

                <div className="border-t pt-2 space-y-2">
                  <span className="font-bold text-gray-700 block">إجراء على عضو محدد:</span>
                  <input
                    type="text"
                    placeholder="اسم العضو بالضبط..."
                    value={adminActionUser}
                    onChange={e => setAdminActionUser(e.target.value)}
                    className="w-full p-2 border rounded-lg text-xs text-gray-900 bg-white"
                  />

                  <div className="flex gap-2">
                    <button
                      onClick={() => {
                        if (!adminActionUser) return;
                        mqttClientRef.current?.publish(CHAT_TOPIC, JSON.stringify({ type: 'MUTE_USER', target: adminActionUser, muted: true }));
                        alert(`تم إرسال أمر كتم لـ ${adminActionUser}`);
                      }}
                      className="flex-1 bg-yellow-500 text-black py-1.5 rounded-lg font-bold"
                    >
                      كتم 🔇
                    </button>
                    <button
                      onClick={() => {
                        if (!adminActionUser) return;
                        mqttClientRef.current?.publish(CHAT_TOPIC, JSON.stringify({ type: 'MUTE_USER', target: adminActionUser, muted: false }));
                        alert(`تم فك كتم ${adminActionUser}`);
                      }}
                      className="flex-1 bg-yellow-600 text-white py-1.5 rounded-lg font-bold"
                    >
                      فك كتم 🔊
                    </button>
                    <button
                      onClick={() => {
                        if (!adminActionUser) return;
                        mqttClientRef.current?.publish(CHAT_TOPIC, JSON.stringify({ type: 'KICK_USER', target: adminActionUser }));
                        alert(`تم طرد ${adminActionUser}`);
                      }}
                      className="flex-1 bg-red-600 text-white py-1.5 rounded-lg font-bold"
                    >
                      طرد ⛔
                    </button>
                  </div>

                  <div className="pt-2 flex gap-1">
                    <input
                      type="text"
                      placeholder="الاسم الجديد..."
                      value={adminNewName}
                      onChange={e => setAdminNewName(e.target.value)}
                      className="flex-1 p-2 border rounded-lg text-xs text-gray-900 bg-white"
                    />
                    <button
                      onClick={() => {
                        if (!adminActionUser || !adminNewName) return;
                        mqttClientRef.current?.publish(CHAT_TOPIC, JSON.stringify({ type: 'RENAME_USER', target: adminActionUser, newName: adminNewName }));
                        alert(`تم تغيير اسم ${adminActionUser} إلى ${adminNewName}`);
                        setAdminNewName('');
                      }}
                      className="bg-emerald-600 text-white px-3 py-1 rounded-lg font-bold"
                    >
                      تغيير الاسم
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
