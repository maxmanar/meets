"use client";

import React, { useState, useEffect, useRef, useCallback } from 'react';
import mqtt from 'mqtt';
import {
  Send, Camera, Video, Mic, Smile, Users, ShieldCheck,
  RefreshCw, Trash2, CheckCircle2, CircleDot, X, StopCircle, Sparkles,
  Reply, Pin, Volume2, VolumeX, Paperclip, Crown, Lock, Megaphone, AtSign, Bell
} from 'lucide-react';
import {
  EMOJI_LIST,
  QUICK_REACTIONS,
  COMMANDS_CATALOG,
  playAppSound,
  unlockAudioEngine,
  triggerDesktopNotification,
  askModernAI
} from './ai-helper';
import OwnerModal from './owner-modal';

interface ChatMessage {
  id: string;
  senderId: string;
  senderName: string;
  senderRole?: 'owner' | 'ai' | 'user';
  senderTitle?: string;
  type: 'text' | 'image' | 'video' | 'audio';
  content: string;
  time: string;
  replyTo?: { id: string; senderName: string; preview: string } | null;
  reactions?: Record<string, string[]>;
}

interface ControlPayload {
  controlType:
    | 'typing'
    | 'reaction'
    | 'pin'
    | 'clear_all'
    | 'delete_msg'
    | 'lock_chat'
    | 'ban_user'
    | 'mute_user'
    | 'unmute_user'
    | 'unban_all'
    | 'rename_user'
    | 'set_title'
    | 'global_alert'
    | 'set_theme'
    | 'slow_mode'
    | 'rain_effect'
    | 'ring_all';
  senderId: string;
  senderName: string;
  status?: 'typing' | 'recording' | 'idle';
  msgId?: string;
  emoji?: string;
  pinnedMsg?: { id: string; senderName: string; preview: string } | null;
  targetName?: string;
  newValue?: string | number | boolean;
}

interface UserRecord {
  deviceId: string;
  name: string;
  online: boolean;
  lastSeen: number;
}

const MQTT_BROKERS = [
  'wss://broker.emqx.io:8084/mqtt',
  'wss://broker.hivemq.com:8884/mqtt'
];
const CHAT_TOPIC = 'whatapp_vercel_turbo_room_v6';
const MAX_MESSAGES_IN_RAM = 70;
const OWNER_PIN = '9999';

export default function WhatApp() {
  const [deviceId, setDeviceId] = useState<string>('');
  const [myName, setMyName] = useState<string>('');
  const [nameInput, setNameInput] = useState<string>('');
  const [isRegistered, setIsRegistered] = useState<boolean>(false);

  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [textInput, setTextInput] = useState<string>('');
  const [users, setUsers] = useState<UserRecord[]>([]);
  const [showUsersSidebar, setShowUsersSidebar] = useState<boolean>(false);
  const [showEmojiPicker, setShowEmojiPicker] = useState<boolean>(false);
  const [showMentionPopup, setShowMentionPopup] = useState<boolean>(false);
  const [mentionFilter, setMentionFilter] = useState<string>('');
  const [connectionStatus, setConnectionStatus] = useState<'connected' | 'reconnecting'>('reconnecting');
  const [selfHealCount, setSelfHealCount] = useState<number>(0);

  const [replyingTo, setReplyingTo] = useState<{ id: string; senderName: string; preview: string } | null>(null);
  const [pinnedMessage, setPinnedMessage] = useState<{ id: string; senderName: string; preview: string } | null>(null);
  const [soundMuted, setSoundMuted] = useState<boolean>(false);
  const [typingUsers, setTypingUsers] = useState<Record<string, { name: string; status: string; expires: number }>>({});
  const [unreadBgCount, setUnreadBgCount] = useState<number>(0);
  const [mentionToast, setMentionToast] = useState<string>('');

  // حالات المالك والمؤثرات
  const [isOwner, setIsOwner] = useState<boolean>(false);
  const [showOwnerModal, setShowOwnerModal] = useState<boolean>(false);
  const [ownerPinInput, setOwnerPinInput] = useState<string>('');
  const [chatLocked, setChatLocked] = useState<boolean>(false);
  const [slowMode, setSlowMode] = useState<number>(0);
  const [lastSentTime, setLastSentTime] = useState<number>(0);
  const [bannedUsers, setBannedUsers] = useState<string[]>([]);
  const [mutedUsers, setMutedUsers] = useState<string[]>([]);
  const [userTitles, setUserTitles] = useState<Record<string, string>>({});
  const [globalAlert, setGlobalAlert] = useState<string>('');
  const [globalAlertInput, setGlobalAlertInput] = useState<string>('');
  const [appTheme, setAppTheme] = useState<string>('emerald');
  const [rainEmoji, setRainEmoji] = useState<string>('');
  const [secretGuessNumber, setSecretGuessNumber] = useState<number | null>(null);
  const [fastTypeTarget, setFastTypeTarget] = useState<string>('');

  const [aiEnabled, setAiEnabled] = useState<boolean>(true);
  const [aiPrefix, setAiPrefix] = useState<string>('!');
  const [openRouterKey, setOpenRouterKey] = useState<string>('');
  const [fakeSenderInput, setFakeSenderInput] = useState<string>('');
  const [fakeMsgInput, setFakeMsgInput] = useState<string>('');
  const [aiThinking, setAiThinking] = useState<boolean>(false);

  // الكاميرا والمايكروفون
  const [cameraMode, setCameraMode] = useState<'none' | 'photo' | 'video'>('none');
  const [isRecordingVideo, setIsRecordingVideo] = useState<boolean>(false);
  const [isRecordingAudio, setIsRecordingAudio] = useState<boolean>(false);
  const [recordingSeconds, setRecordingSeconds] = useState<number>(0);

  const videoPreviewRef = useRef<HTMLVideoElement | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const recordedChunksRef = useRef<Blob[]>([]);
  const mqttClientRef = useRef<mqtt.MqttClient | null>(null);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const timerRef = useRef<NodeJS.Timeout | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const seenMessageIdsRef = useRef<Set<string>>(new Set());
  const lastTypingSentRef = useRef<number>(0);
  const soundMutedRef = useRef<boolean>(false);
  const myNameRef = useRef<string>('');

  useEffect(() => {
    soundMutedRef.current = soundMuted;
  }, [soundMuted]);

  useEffect(() => {
    myNameRef.current = myName;
  }, [myName]);

  // فك قفل الصوت وطلب إذن الإشعارات عند أول ضغطة في الصفحة
  useEffect(() => {
    const handleFirstInteraction = () => {
      unlockAudioEngine();
      if (typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'default') {
        Notification.requestPermission().catch(() => {});
      }
    };
    window.addEventListener('click', handleFirstInteraction, { once: true });
    window.addEventListener('keydown', handleFirstInteraction, { once: true });
    return () => {
      window.removeEventListener('click', handleFirstInteraction);
      window.removeEventListener('keydown', handleFirstInteraction);
    };
  }, []);

  // إعادة عنوان الصفحة الطبيعي عندما يرجع المستخدم للتبويب
  useEffect(() => {
    const handleVisibility = () => {
      if (!document.hidden) {
        setUnreadBgCount(0);
        document.title = 'whatapp | الدردشة الفورية السريعة';
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);
    window.addEventListener('focus', handleVisibility);
    return () => {
      document.removeEventListener('visibilitychange', handleVisibility);
      window.removeEventListener('focus', handleVisibility);
    };
  }, []);

  // نظام الإصلاح الذاتي
  const stopAllMediaStreams = useCallback(() => {
    try {
      if (mediaStreamRef.current) {
        mediaStreamRef.current.getTracks().forEach((track) => track.stop());
        mediaStreamRef.current = null;
      }
      if (timerRef.current) clearInterval(timerRef.current);
      setIsRecordingVideo(false);
      setIsRecordingAudio(false);
      setCameraMode('none');
      setRecordingSeconds(0);
    } catch {}
  }, []);

  useEffect(() => {
    const handleGlobalError = () => {
      setSelfHealCount((c) => c + 1);
      stopAllMediaStreams();
      return true;
    };
    window.addEventListener('error', handleGlobalError);
    window.addEventListener('unhandledrejection', handleGlobalError);
    return () => {
      window.removeEventListener('error', handleGlobalError);
      window.removeEventListener('unhandledrejection', handleGlobalError);
    };
  }, [stopAllMediaStreams]);

  // تحميل بيانات المتصفح
  useEffect(() => {
    try {
      let storedId = localStorage.getItem('whatapp_device_id');
      if (!storedId) {
        storedId = 'dev_' + Math.random().toString(36).substring(2, 11) + '_' + Date.now();
        localStorage.setItem('whatapp_device_id', storedId);
      }
      setDeviceId(storedId);

      const storedName = localStorage.getItem('whatapp_user_name');
      if (storedName) {
        setMyName(storedName);
        setIsRegistered(true);
      }
      if (localStorage.getItem('whatapp_is_owner') === 'true') setIsOwner(true);
      const savedKey = localStorage.getItem('whatapp_openrouter_key');
      if (savedKey) setOpenRouterKey(savedKey);
      const savedPrefix = localStorage.getItem('whatapp_ai_prefix');
      if (savedPrefix) setAiPrefix(savedPrefix);
    } catch {}
  }, []);

  // تحديث الحالة في السيرفر
  const syncUserPresence = useCallback(async (onlineStatus: boolean, customName?: string, outgoingMsg?: ChatMessage) => {
    const activeName = customName || myName;
    if (!deviceId || !activeName) return;
    try {
      const res = await fetch('/api/users', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ deviceId, name: activeName, online: onlineStatus, message: outgoingMsg })
      });
      if (res.ok) {
        const data = await res.json();
        if (data.users) setUsers(data.users);
      }
    } catch {}
  }, [deviceId, myName]);

  // فحص الإشارة (المنشن) وتشغيل طنة الصفحة الثانية
  const handleIncomingNotification = useCallback((msg: ChatMessage) => {
    const currentName = myNameRef.current;
    const isMe = msg.senderName === currentName;
    if (isMe) return;

    const text = msg.content || '';
    const isMentioned =
      (currentName && text.includes(`@${currentName}`)) ||
      text.includes('@الكل') ||
      text.includes('@جميع');

    const isBgTab = typeof document !== 'undefined' && (document.hidden || !document.hasFocus());

    if (isMentioned) {
      playAppSound('mention', soundMutedRef.current);
      setMentionToast(`🔔 ${msg.senderName} سوا لك منشن الآن!`);
      setTimeout(() => setMentionToast(''), 5000);
      triggerDesktopNotification(`🔔 منشن جديد من ${msg.senderName}`, text);
      if (isBgTab) {
        setUnreadBgCount((c) => {
          const next = c + 1;
          document.title = `🔔 (${next}) ${msg.senderName} ذكرك في الشات!`;
          return next;
        });
      }
    } else if (isBgTab) {
      // المستخدم في صفحة ثانية -> طنة عالية ومسموعة + إشعار + وميض التبويب
      playAppSound('receive_bg', soundMutedRef.current);
      const preview = msg.type === 'text' ? text : 'أرسل وسائط جديدة 📎';
      triggerDesktopNotification(`💬 رسالة جديدة من ${msg.senderName}`, preview);
      setUnreadBgCount((c) => {
        const next = c + 1;
        document.title = `🔔 (${next}) رسالة من ${msg.senderName} - whatapp`;
        return next;
      });
    } else {
      playAppSound('receive', soundMutedRef.current);
    }
  }, []);

  const triggerRainEffect = useCallback((emoji: string) => {
    setRainEmoji(emoji);
    playAppSound('celebrate', soundMutedRef.current);
    setTimeout(() => setRainEmoji(''), 4500);
  }, []);

  const fetchUsersAndMessages = useCallback(async () => {
    try {
      const res = await fetch('/api/users');
      if (res.ok) {
        const data = await res.json();
        if (data.users) setUsers(data.users);
        if (data.messages && Array.isArray(data.messages)) {
          data.messages.forEach((m: ChatMessage) => {
            if (!seenMessageIdsRef.current.has(m.id)) {
              seenMessageIdsRef.current.add(m.id);
              handleIncomingNotification(m);
              setMessages((prev) => [...prev.slice(-(MAX_MESSAGES_IN_RAM - 1)), m]);
            }
          });
        }
      }
    } catch {}
  }, [handleIncomingNotification]);

  // معالجة أوامر التحكم الحية
  const handleControlSignal = useCallback((ctrl: ControlPayload) => {
    if (ctrl.controlType === 'typing' && ctrl.senderId !== deviceId) {
      if (ctrl.status === 'idle') {
        setTypingUsers((prev) => {
          const next = { ...prev };
          delete next[ctrl.senderId];
          return next;
        });
      } else {
        setTypingUsers((prev) => ({
          ...prev,
          [ctrl.senderId]: { name: ctrl.senderName, status: ctrl.status || 'typing', expires: Date.now() + 3500 }
        }));
      }
    } else if (ctrl.controlType === 'reaction' && ctrl.msgId && ctrl.emoji) {
      setMessages((prev) =>
        prev.map((m) => {
          if (m.id !== ctrl.msgId) return m;
          const reactions = { ...(m.reactions || {}) };
          const list = reactions[ctrl.emoji!] || [];
          reactions[ctrl.emoji!] = list.includes(ctrl.senderName)
            ? list.filter((n) => n !== ctrl.senderName)
            : [...list, ctrl.senderName];
          return { ...m, reactions };
        })
      );
    } else if (ctrl.controlType === 'pin') {
      setPinnedMessage(ctrl.pinnedMsg || null);
    } else if (ctrl.controlType === 'clear_all') {
      setMessages([]);
      setPinnedMessage(null);
    } else if (ctrl.controlType === 'delete_msg' && ctrl.msgId) {
      setMessages((prev) => prev.filter((m) => m.id !== ctrl.msgId));
    } else if (ctrl.controlType === 'lock_chat') {
      setChatLocked(Boolean(ctrl.newValue));
    } else if (ctrl.controlType === 'ban_user' && ctrl.targetName) {
      setBannedUsers((prev) => Array.from(new Set([...prev, ctrl.targetName!])));
    } else if (ctrl.controlType === 'mute_user' && ctrl.targetName) {
      setMutedUsers((prev) => Array.from(new Set([...prev, ctrl.targetName!])));
    } else if (ctrl.controlType === 'unmute_user' && ctrl.targetName) {
      setMutedUsers((prev) => prev.filter((u) => u !== ctrl.targetName));
    } else if (ctrl.controlType === 'unban_all') {
      setBannedUsers([]);
      setMutedUsers([]);
    } else if (ctrl.controlType === 'rename_user' && ctrl.targetName && typeof ctrl.newValue === 'string') {
      if (myNameRef.current === ctrl.targetName) {
        setMyName(ctrl.newValue);
        localStorage.setItem('whatapp_user_name', ctrl.newValue);
      }
    } else if (ctrl.controlType === 'set_title' && ctrl.targetName && typeof ctrl.newValue === 'string') {
      setUserTitles((prev) => ({ ...prev, [ctrl.targetName!]: String(ctrl.newValue) }));
    } else if (ctrl.controlType === 'global_alert') {
      setGlobalAlert(String(ctrl.newValue || ''));
      if (ctrl.newValue) playAppSound('alert', soundMutedRef.current);
    } else if (ctrl.controlType === 'set_theme' && typeof ctrl.newValue === 'string') {
      setAppTheme(ctrl.newValue);
    } else if (ctrl.controlType === 'slow_mode' && typeof ctrl.newValue === 'number') {
      setSlowMode(ctrl.newValue);
    } else if (ctrl.controlType === 'rain_effect' && typeof ctrl.newValue === 'string') {
      triggerRainEffect(ctrl.newValue);
    } else if (ctrl.controlType === 'ring_all') {
      playAppSound('mention', false);
      setMentionToast('🔔 المالك أرسل طنة تنبيه للجميع!');
      setTimeout(() => setMentionToast(''), 4000);
    }
  }, [deviceId, triggerRainEffect]);

  // الاتصال الفوري عبر WebSockets MQTT
  useEffect(() => {
    if (!isRegistered || !deviceId) return;
    let brokerIdx = 0;
    let client: mqtt.MqttClient | null = null;

    const connectMqtt = () => {
      try {
        client = mqtt.connect(MQTT_BROKERS[brokerIdx], {
          clientId: `whatapp_${deviceId}_${Math.random().toString(16).slice(2, 6)}`,
          clean: true,
          connectTimeout: 4000,
          reconnectPeriod: 2000
        });

        client.on('connect', () => {
          setConnectionStatus('connected');
          client?.subscribe(CHAT_TOPIC, { qos: 0 });
        });

        client.on('message', (topic, payload) => {
          if (topic !== CHAT_TOPIC) return;
          try {
            const parsed = JSON.parse(payload.toString());
            if (parsed.controlType) {
              handleControlSignal(parsed as ControlPayload);
              return;
            }
            const incoming: ChatMessage = parsed;
            if (!seenMessageIdsRef.current.has(incoming.id)) {
              seenMessageIdsRef.current.add(incoming.id);
              handleIncomingNotification(incoming);
              setMessages((prev) => [...prev.slice(-(MAX_MESSAGES_IN_RAM - 1)), incoming]);
            }
          } catch {}
        });

        client.on('error', () => {
          setConnectionStatus('reconnecting');
          brokerIdx = (brokerIdx + 1) % MQTT_BROKERS.length;
        });

        mqttClientRef.current = client;
      } catch {}
    };

    connectMqtt();
    syncUserPresence(true);

    const presenceInterval = setInterval(() => fetchUsersAndMessages(), 2500);
    const heartbeatInterval = setInterval(() => syncUserPresence(true), 12000);
    const typingCleanup = setInterval(() => {
      const now = Date.now();
      setTypingUsers((prev) => {
        const next = { ...prev };
        Object.keys(next).forEach((k) => {
          if (next[k].expires < now) delete next[k];
        });
        return next;
      });
    }, 1500);

    const handleBeforeUnload = () => {
      setMessages([]);
      try {
        navigator.sendBeacon('/api/users', JSON.stringify({ deviceId, name: myName, online: false }));
      } catch {}
    };
    window.addEventListener('beforeunload', handleBeforeUnload);

    return () => {
      clearInterval(presenceInterval);
      clearInterval(heartbeatInterval);
      clearInterval(typingCleanup);
      window.removeEventListener('beforeunload', handleBeforeUnload);
      client?.end(true);
    };
  }, [isRegistered, deviceId, myName, syncUserPresence, fetchUsersAndMessages, handleControlSignal, handleIncomingNotification]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const publishControl = useCallback((payload: Omit<ControlPayload, 'senderId' | 'senderName'>) => {
    if (!mqttClientRef.current || !deviceId) return;
    const full: ControlPayload = { ...payload, senderId: deviceId, senderName: myName };
    try {
      mqttClientRef.current.publish(CHAT_TOPIC, JSON.stringify(full), { qos: 0 });
    } catch {}
  }, [deviceId, myName]);

  const broadcastMessage = useCallback(
    (
      type: 'text' | 'image' | 'video' | 'audio',
      content: string,
      customSender?: { name: string; role: 'owner' | 'ai' | 'user' }
    ) => {
      if (!content.trim()) return;
      const now = new Date();
      const timeStr = now.toLocaleTimeString('ar-SA', { hour: '2-digit', minute: '2-digit' });
      const senderNameFinal = customSender ? customSender.name : myName;

      const newMsg: ChatMessage = {
        id: 'msg_' + Date.now() + '_' + Math.random().toString(36).substring(2, 7),
        senderId: customSender ? 'system_bot' : deviceId,
        senderName: senderNameFinal,
        senderRole: customSender ? customSender.role : isOwner ? 'owner' : 'user',
        senderTitle: userTitles[senderNameFinal] || undefined,
        type,
        content,
        time: timeStr,
        replyTo: replyingTo,
        reactions: {}
      };

      seenMessageIdsRef.current.add(newMsg.id);
      setMessages((prev) => [...prev.slice(-(MAX_MESSAGES_IN_RAM - 1)), newMsg]);
      setReplyingTo(null);
      playAppSound('send', soundMuted);

      try {
        if (mqttClientRef.current && mqttClientRef.current.connected) {
          mqttClientRef.current.publish(CHAT_TOPIC, JSON.stringify(newMsg), { qos: 0 });
        }
      } catch {}

      syncUserPresence(true, undefined, newMsg);
    },
    [deviceId, myName, isOwner, replyingTo, soundMuted, syncUserPresence, userTitles]
  );

  // تنفيذ أوامر المالك
  const broadcastOwnerAction = useCallback((action: string, target?: string, value?: string | number | boolean) => {
    if (action === 'clear_all') {
      setMessages([]);
      setPinnedMessage(null);
      publishControl({ controlType: 'clear_all' });
    } else if (action === 'delete_msg' && target) {
      setMessages((prev) => prev.filter((m) => m.id !== target));
      publishControl({ controlType: 'delete_msg', msgId: target });
    } else if (action === 'lock_chat') {
      setChatLocked(Boolean(value));
      publishControl({ controlType: 'lock_chat', newValue: value });
    } else if (action === 'ban_user' && target) {
      setBannedUsers((prev) => Array.from(new Set([...prev, target])));
      publishControl({ controlType: 'ban_user', targetName: target });
    } else if (action === 'mute_user' && target) {
      setMutedUsers((prev) => Array.from(new Set([...prev, target])));
      publishControl({ controlType: 'mute_user', targetName: target });
    } else if (action === 'unmute_user' && target) {
      setMutedUsers((prev) => prev.filter((u) => u !== target));
      publishControl({ controlType: 'unmute_user', targetName: target });
    } else if (action === 'unban_all') {
      setBannedUsers([]);
      setMutedUsers([]);
      publishControl({ controlType: 'unban_all' });
    } else if (action === 'rename_user' && target && typeof value === 'string') {
      publishControl({ controlType: 'rename_user', targetName: target, newValue: value });
    } else if (action === 'set_title' && target && typeof value === 'string') {
      setUserTitles((prev) => ({ ...prev, [target]: value }));
      publishControl({ controlType: 'set_title', targetName: target, newValue: value });
    } else if (action === 'global_alert') {
      setGlobalAlert(String(value || ''));
      publishControl({ controlType: 'global_alert', newValue: value });
    } else if (action === 'set_theme' && typeof value === 'string') {
      setAppTheme(value);
      publishControl({ controlType: 'set_theme', newValue: value });
    } else if (action === 'slow_mode' && typeof value === 'number') {
      setSlowMode(value);
      publishControl({ controlType: 'slow_mode', newValue: value });
    } else if (action === 'rain_effect' && typeof value === 'string') {
      triggerRainEffect(value);
      publishControl({ controlType: 'rain_effect', newValue: value });
    } else if (action === 'ring_all') {
      playAppSound('mention', false);
      publishControl({ controlType: 'ring_all' });
    }
  }, [publishControl, triggerRainEffect]);

  // معالج الـ 56 أمر + الذكاء الاصطناعي
  const handleCommandAndAI = useCallback(async (rawCmd: string) => {
    const clean = rawCmd.slice(aiPrefix.length).trim();
    if (!clean) return;

    const sendBot = (txt: string) => broadcastMessage('text', txt, { name: '🤖 البوت الذكي', role: 'ai' });

    // التحقق من ألعاب التخمين والسرعة
    if (secretGuessNumber !== null && !isNaN(Number(clean))) {
      const num = Number(clean);
      if (num === secretGuessNumber) {
        setSecretGuessNumber(null);
        triggerRainEffect('🎉');
        sendBot(`🏆 كفووو يا @${myName}! إجابة صحيحة، الرقم السري هو (${num})!`);
      } else if (num < secretGuessNumber) {
        sendBot(`⬆️ الرقم السري أكبر من ${num}! حاول مرة ثانية.`);
      } else {
        sendBot(`⬇️ الرقم السري أصغر من ${num}! حاول مرة ثانية.`);
      }
      return;
    }

    // 1. أوامر الإدارة والتحكم (للمالك)
    if (isOwner) {
      if (clean === 'امسح' || clean === 'مسح') {
        broadcastOwnerAction('clear_all');
        sendBot('🧹 تم مسح الشات بالكامل بأمر المالك 👑.');
        return;
      }
      if (clean === 'قفل') {
        broadcastOwnerAction('lock_chat', undefined, true);
        sendBot('🔒 تم قفل الدردشة بأمر المالك.');
        return;
      }
      if (clean === 'فتح') {
        broadcastOwnerAction('lock_chat', undefined, false);
        sendBot('🔓 تم فتح الدردشة للجميع بأمر المالك.');
        return;
      }
      if (clean.startsWith('طرد ')) {
        const target = clean.replace('طرد ', '').trim();
        broadcastOwnerAction('ban_user', target);
        sendBot(`🚫 تم طرد وحظر (${target}) بأمر المالك.`);
        return;
      }
      if (clean.startsWith('كتم ')) {
        const target = clean.replace('كتم ', '').trim();
        broadcastOwnerAction('mute_user', target);
        sendBot(`🔇 تم كتم (${target}) عن الكتابة.`);
        return;
      }
      if (clean.startsWith('فك_كتم ')) {
        const target = clean.replace('فك_كتم ', '').trim();
        broadcastOwnerAction('unmute_user', target);
        sendBot(`🔊 تم فك الكتم عن (${target}).`);
        return;
      }
      if (clean === 'فك') {
        broadcastOwnerAction('unban_all');
        sendBot('✅ تم فك الحظر والكتم عن جميع المستخدمين.');
        return;
      }
      if (clean.startsWith('ثبت ')) {
        const txt = clean.replace('ثبت ', '').trim();
        const pinObj = { id: 'pin_' + Date.now(), senderName: '👑 المالك', preview: txt };
        setPinnedMessage(pinObj);
        publishControl({ controlType: 'pin', pinnedMsg: pinObj });
        return;
      }
      if (clean === 'الغاء_تثبيت') {
        setPinnedMessage(null);
        publishControl({ controlType: 'pin', pinnedMsg: null });
        sendBot('📌 تم إلغاء تثبيت الرسالة العلوية.');
        return;
      }
      if (clean.startsWith('اعلان ')) {
        const txt = clean.replace('اعلان ', '').trim();
        broadcastOwnerAction('global_alert', undefined, txt);
        return;
      }
      if (clean === 'اخفاء_اعلان') {
        broadcastOwnerAction('global_alert', undefined, '');
        return;
      }
      if (clean.startsWith('بطيء ')) {
        const sec = parseInt(clean.replace('بطيء ', '').trim()) || 0;
        broadcastOwnerAction('slow_mode', undefined, sec);
        sendBot(`🐢 تم ضبط الوضع البطيء على (${sec}) ثانية.`);
        return;
      }
      if (clean === 'سريع') {
        broadcastOwnerAction('slow_mode', undefined, 0);
        sendBot('⚡ تم إلغاء الوضع البطيء، الدردشة سريعة الآن!');
        return;
      }
      if (clean.startsWith('لقب ')) {
        const parts = clean.replace('لقب ', '').trim().split(' ');
        const target = parts[0];
        const title = parts.slice(1).join(' ') || '⭐ عضو مميز';
        if (target) {
          broadcastOwnerAction('set_title', target, title);
          sendBot(`🎖️ تم منح العضو @${target} لقب: [${title}] بأمر المالك!`);
        }
        return;
      }
      if (clean === 'طنة' || clean === 'تنبيه_الكل') {
        broadcastOwnerAction('ring_all');
        sendBot('🔔 تم إرسال طنة صوتية عالية لجميع المتواجدين في الموقع! @الكل');
        return;
      }
    }

    // 2. أوامر الثيمات والمؤثرات البصرية
    if (clean === 'ثيم ذهبي') { broadcastOwnerAction('set_theme', undefined, 'gold'); return; }
    if (clean === 'ثيم مظلم') { broadcastOwnerAction('set_theme', undefined, 'dark'); return; }
    if (clean === 'ثيم اخضر') { broadcastOwnerAction('set_theme', undefined, 'emerald'); return; }
    if (clean === 'ثيم بنفسجي') { broadcastOwnerAction('set_theme', undefined, 'purple'); return; }
    if (clean === 'ثيم احمر') { broadcastOwnerAction('set_theme', undefined, 'red'); return; }
    if (clean === 'ثيم ازرق') { broadcastOwnerAction('set_theme', undefined, 'blue'); return; }
    if (clean === 'مطر_قلوب') { broadcastOwnerAction('rain_effect', undefined, '❤️'); return; }
    if (clean === 'مطر_نار') { broadcastOwnerAction('rain_effect', undefined, '🔥'); return; }
    if (clean === 'مطر_فلوس') { broadcastOwnerAction('rain_effect', undefined, '💸'); return; }
    if (clean === 'احتفال') { broadcastOwnerAction('rain_effect', undefined, '🎉'); return; }

    // 3. أوامر التفاعل والغرفة
    if (clean === 'اوامر') {
      const listTxt = COMMANDS_CATALOG.map((c) => `${c.cmd.trim()} : ${c.desc}`).join('\n');
      sendBot(`📋 قائمة أوامر الشات الـ (${COMMANDS_CATALOG.length} أمر):\n${listTxt}`);
      return;
    }
    if (clean.startsWith('منشن_الكل')) {
      const customTxt = clean.replace('منشن_الكل', '').trim() || 'انتباه يا شباب!';
      const allMentions = users.map((u) => `@${u.name}`).join(' ');
      sendBot(`📢 نداء عاجل للجميع (@الكل): ${customTxt}\n${allMentions}`);
      return;
    }
    if (clean.startsWith('تصويت ')) {
      const q = clean.replace('تصويت ', '').trim();
      sendBot(`📊 تصويت جديد للجميع (@الكل):\n❓ "${q}"\nتفاعلوا على هذه الرسالة بـ 👍 (موافق) أو ❤️ (ممتاز) أو 🔥!`);
      return;
    }
    if (clean === 'تحدي') {
      const challenges = [
        'أول شخص يرسل إيموجي تاج 👑 يفوز بالتحدي!',
        'أول شخص يكتب جملة "سبحان الله وبحمده" يفوز!',
        'أول شخص يعمل منشن لصديقه في الشات يفوز!'
      ];
      sendBot(`⚡ تحدي سريع للجميع: ${challenges[Math.floor(Math.random() * challenges.length)]}`);
      return;
    }
    if (clean.startsWith('ترحيب ')) {
      const target = clean.replace('ترحيب ', '').trim();
      triggerRainEffect('🎉');
      sendBot(`👑 أهلاً وسهلاً بك يا @${target} في شات whatapp! نورت الغرفة بوجودك ✨🌹`);
      return;
    }
    if (clean.startsWith('شكر ')) {
      const target = clean.replace('شكر ', '').trim();
      sendBot(`🏅 شهادة شكر وتقدير خاصة للعضو المبدع @${target} على تفاعله وحضوره الراقي! 👏✨`);
      return;
    }
    if (clean === 'احصائيات') {
      const onCount = users.filter((u) => u.online).length;
      sendBot(`📈 إحصائيات الغرفة الآن:\n🟢 المتصلون حالياً: ${onCount}\n👥 إجمالي الأعضاء المسجلين: ${users.length}\n💬 الرسائل النشطة: ${messages.length}\n🔒 حالة الشات: ${chatLocked ? 'مقفل' : 'مفتوح للجميع'}`);
      return;
    }
    if (clean === 'المتصلين') {
      const names = users.filter((u) => u.online).map((u) => `🟢 ${u.name}`).join(' ، ') || 'لا يوجد أحد';
      sendBot(`👥 المتصلون الآن في الغرفة:\n${names}`);
      return;
    }
    if (clean === 'قوانين') {
      sendBot(`📜 قوانين غرفة whatapp الرسمية:\n1️⃣ الاحترام المتبادل بين جميع الأعضاء.\n2️⃣ يمنع الإزعاج أو السبام المتكرر.\n3️⃣ استمتع بوقتك واستخدم المنشن (@) والأوامر الذكية!`);
      return;
    }

    // 4. الألعاب السريعة والأوامر الحسابية والترفيهية
    if (clean === 'نرد') {
      const roll = Math.floor(Math.random() * 6) + 1;
      sendBot(`🎲 @${myName} رمى حجر النرد وطلعت النتيجة: 【 ${roll} 】!`);
      return;
    }
    if (clean === 'عملة') {
      const side = Math.random() > 0.5 ? '🪙 صورة (ملك)' : '🪙 كتابة (نقش)';
      sendBot(`رمى @${myName} العملة المعدنية وطلعت: 【 ${side} 】!`);
      return;
    }
    if (clean === 'حظي') {
      const luck = Math.floor(Math.random() * 101);
      sendBot(`🎯 نسبة حظك اليوم يا @${myName} هي: 【 ${luck}% 】 ${luck > 70 ? '🔥 يومك ذهبي!' : '✨ بالتوفيق!'}`);
      return;
    }
    if (clean.startsWith('توافق ')) {
      const parts = clean.replace('توافق ', '').trim().split(' ');
      const p1 = parts[0] || myName;
      const p2 = parts[1] || 'الشات';
      const pct = Math.floor(Math.random() * 51) + 50;
      sendBot(`💞 نسبة التوافق والصداقة بين (${p1}) و (${p2}) هي: 【 ${pct}% 】 🔥✨`);
      return;
    }
    if (clean.startsWith('اختر ')) {
      const opts = clean.replace('اختر ', '').split(/او|أو|,|،/).map((s) => s.trim()).filter(Boolean);
      if (opts.length > 0) {
        const pick = opts[Math.floor(Math.random() * opts.length)];
        sendBot(`🤔 بعد التفكير يا @${myName}، أختار لك: 【 ${pick} 】!`);
      }
      return;
    }
    if (clean.startsWith('احسب ')) {
      const expr = clean.replace('احسب ', '').replace(/[^0-9+\-*/().]/g, '');
      try {
        const res = Function(`"use strict"; return (${expr})`)();
        sendBot(`🧮 نتيجة العملية الحسابية (${expr}) = 【 ${res} 】`);
      } catch {
        sendBot('⚠️ اكتب عملية حسابية صحيحة مثل: !احسب 25 * 4');
      }
      return;
    }
    if (clean === 'خمن') {
      const secret = Math.floor(Math.random() * 20) + 1;
      setSecretGuessNumber(secret);
      sendBot(`🎯 بدأت لعبة التخمين! اخترت رقماً سرياً بين 1 و 20.. اكتب مثلاً (!10) لتخمينه!`);
      return;
    }
    if (clean === 'اسرع') {
      const phrases = ['لا إله إلا الله', 'محمد رسول الله', 'الشات السريع', 'الذكاء الاصطناعي'];
      const chosen = phrases[Math.floor(Math.random() * phrases.length)];
      setFastTypeTarget(chosen);
      sendBot(`⚡ تحدي السرعة! أول شخص يكتب هذه الجملة بالضبط في الشات يفوز:\n👉 "${chosen}"`);
      return;
    }
    if (clean === 'ذكر') {
      const adhkar = [
        '🌿 سبحان الله وبحمده، سبحان الله العظيم.',
        '🌿 اللهم صلِّ وسلم على نبينا محمد.',
        '🌿 لا حول ولا قوة إلا بالله العلي العظيم.',
        '🌿 أستغفر الله العظيم وأتوب إليه.'
      ];
      sendBot(adhkar[Math.floor(Math.random() * adhkar.length)]);
      return;
    }
    if (clean === 'وقت') {
      const nowStr = new Date().toLocaleString('ar-SA', { dateStyle: 'full', timeStyle: 'medium' });
      sendBot(`🕒 الوقت والتاريخ الآن:\n${nowStr}`);
      return;
    }

    // 5. أوامر الذكاء الاصطناعي التوليدية (نكتة، لغز، شعر، مدح، قصف، ترجمة، سؤال حر)
    if (!aiEnabled) return;
    setAiThinking(true);

    let aiPrompt = clean;
    if (clean === 'نكتة') aiPrompt = 'أعطني نكتة عربية مضحكة جداً وجديدة في سطرين.';
    else if (clean === 'لغز') aiPrompt = 'أعطني لغزاً ذكياً ومشوقاً مع كتابة الجواب في السطر الأخير.';
    else if (clean === 'حكمة') aiPrompt = 'أعطني حكمة عربية فخمة وعميقة جداً.';
    else if (clean === 'قصة') aiPrompt = 'ألف لي قصة قصيرة جداً ومشوقة في 4 أسطر.';
    else if (clean === 'شعر') aiPrompt = 'اكتب بيتين من الشعر العربي الفخم في الفخر والمرجلة.';
    else if (clean.startsWith('مدح ')) aiPrompt = `اكتب كلام مدح فخم جداً وقصيدة قصيرة في شخص اسمه (${clean.replace('مدح ', '')}).`;
    else if (clean.startsWith('قصف ')) aiPrompt = `امزح واقصف جبهة صديقنا (${clean.replace('قصف ', '')}) بطريقة كوميدية مضحكة ومحترمة جداً في سطرين.`;
    else if (clean === 'نصيحة') aiPrompt = 'قدم لي نصيحة ذهبية ملهمة للنجاح في الحياة.';
    else if (clean === 'هل_تعلم') aiPrompt = 'أعطني معلومة غريبة ومدهشة تبدأ بـ (هل تعلم أن...).';
    else if (clean.startsWith('ترجم ')) aiPrompt = `ترجم هذا النص بدقة (إذا كان عربياً ترجمه للإنجليزية والعكس): ${clean.replace('ترجم ', '')}`;
    else if (clean.startsWith('لخص ')) aiPrompt = `لخص هذا النص في نقاط سريعة وواضحة: ${clean.replace('لخص ', '')}`;

    const aiReply = await askModernAI(aiPrompt, openRouterKey);
    setAiThinking(false);
    sendBot(aiReply);
  }, [aiPrefix, aiEnabled, isOwner, openRouterKey, users, messages.length, chatLocked, myName, secretGuessNumber, broadcastMessage, broadcastOwnerAction, publishControl, triggerRainEffect]);

  // إرسال الرسائل النصية
  const handleSendText = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const txt = textInput.trim();
    if (!txt) return;

    if (txt === `/owner ${OWNER_PIN}`) {
      setIsOwner(true);
      localStorage.setItem('whatapp_is_owner', 'true');
      setTextInput('');
      setShowOwnerModal(true);
      return;
    }

    if (!isOwner && mutedUsers.includes(myName)) return;
    if (!isOwner && chatLocked) return;

    if (!isOwner && slowMode > 0) {
      const elapsed = (Date.now() - lastSentTime) / 1000;
      if (elapsed < slowMode) return;
    }

    setLastSentTime(Date.now());
    broadcastMessage('text', txt);
    setTextInput('');
    setShowEmojiPicker(false);
    setShowMentionPopup(false);
    publishControl({ controlType: 'typing', status: 'idle' });

    // التحقق من تحدي أسرع كاتب
    if (fastTypeTarget && txt === fastTypeTarget) {
      setFastTypeTarget('');
      triggerRainEffect('🎉');
      broadcastMessage('text', `🏆 الفائز بتحدي السرعة هو البطل @${myName}! أسرع أصابع في الغرفة ⚡👏`, {
        name: '🤖 البوت الذكي',
        role: 'ai'
      });
      return;
    }

    if (txt.startsWith(aiPrefix)) {
      handleCommandAndAI(txt);
    }
  };

  // التحكم بالكتابة وإظهار قائمة المنشن (@) التلقائية
  const handleTextChange = (val: string) => {
    setTextInput(val);

    // فحص إذا كان المستخدم يكتب @ لفتح قائمة المنشن الفورية
    const lastAt = val.lastIndexOf('@');
    if (lastAt !== -1) {
      const afterAt = val.slice(lastAt + 1);
      if (!afterAt.includes(' ')) {
        setMentionFilter(afterAt);
        setShowMentionPopup(true);
      } else {
        setShowMentionPopup(false);
      }
    } else {
      setShowMentionPopup(false);
    }

    const now = Date.now();
    if (now - lastTypingSentRef.current > 1800) {
      lastTypingSentRef.current = now;
      publishControl({ controlType: 'typing', status: 'typing' });
    }
  };

  // إدراج المنشن عند اختيار شخص
  const insertMention = (targetName: string) => {
    const lastAt = textInput.lastIndexOf('@');
    if (lastAt !== -1 && !textInput.slice(lastAt + 1).includes(' ')) {
      const prefix = textInput.slice(0, lastAt);
      setTextInput(`${prefix}@${targetName} `);
    } else {
      setTextInput((prev) => `${prev}${prev.endsWith(' ') || !prev ? '' : ' '}@${targetName} `);
    }
    setShowMentionPopup(false);
  };

  const toggleReaction = (msgId: string, emoji: string) => {
    setMessages((prev) =>
      prev.map((m) => {
        if (m.id !== msgId) return m;
        const reactions = { ...(m.reactions || {}) };
        const list = reactions[emoji] || [];
        reactions[emoji] = list.includes(myName) ? list.filter((n) => n !== myName) : [...list, myName];
        return { ...m, reactions };
      })
    );
    publishControl({ controlType: 'reaction', msgId, emoji });
  };

  const pinMessage = (msg: ChatMessage) => {
    const preview = msg.type === 'text' ? msg.content : msg.type === 'image' ? '📷 صورة' : msg.type === 'video' ? '🎥 فيديو' : '🎤 رسالة صوتية';
    const pinned = { id: msg.id, senderName: msg.senderName, preview };
    setPinnedMessage(pinned);
    publishControl({ controlType: 'pin', pinnedMsg: pinned });
  };

  // إرفاق ملفات
  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.type.startsWith('image/')) {
      const reader = new FileReader();
      reader.onload = () => {
        const img = new Image();
        img.onload = () => {
          const canvas = document.createElement('canvas');
          const maxW = 520;
          const scale = Math.min(1, maxW / img.width);
          canvas.width = img.width * scale;
          canvas.height = img.height * scale;
          const ctx = canvas.getContext('2d');
          ctx?.drawImage(img, 0, 0, canvas.width, canvas.height);
          broadcastMessage('image', canvas.toDataURL('image/jpeg', 0.65));
        };
        img.src = reader.result as string;
      };
      reader.readAsDataURL(file);
    } else if (file.type.startsWith('video/') && file.size <= 3.5 * 1024 * 1024) {
      const reader = new FileReader();
      reader.onloadend = () => {
        if (typeof reader.result === 'string') broadcastMessage('video', reader.result);
      };
      reader.readAsDataURL(file);
    }
    e.target.value = '';
  };

  // الكاميرا والمايكروفون
  const openCamera = async (mode: 'photo' | 'video') => {
    stopAllMediaStreams();
    setCameraMode(mode);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { width: { ideal: 480 }, height: { ideal: 360 }, facingMode: 'user' },
        audio: mode === 'video'
      });
      mediaStreamRef.current = stream;
      if (videoPreviewRef.current) {
        videoPreviewRef.current.srcObject = stream;
        videoPreviewRef.current.play().catch(() => {});
      }
    } catch {
      stopAllMediaStreams();
    }
  };

  const capturePhoto = () => {
    if (!videoPreviewRef.current) return;
    try {
      const video = videoPreviewRef.current;
      const canvas = document.createElement('canvas');
      canvas.width = 480;
      canvas.height = 360;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
        broadcastMessage('image', canvas.toDataURL('image/jpeg', 0.6));
      }
      stopAllMediaStreams();
    } catch {
      stopAllMediaStreams();
    }
  };

  const startVideoRecording = () => {
    if (!mediaStreamRef.current) return;
    try {
      recordedChunksRef.current = [];
      const recorder = new MediaRecorder(mediaStreamRef.current);
      mediaRecorderRef.current = recorder;
      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) recordedChunksRef.current.push(e.data);
      };
      recorder.onstop = () => {
        const blob = new Blob(recordedChunksRef.current, { type: 'video/webm' });
        const reader = new FileReader();
        reader.onloadend = () => {
          if (typeof reader.result === 'string') broadcastMessage('video', reader.result);
        };
        reader.readAsDataURL(blob);
        stopAllMediaStreams();
      };
      recorder.start();
      setIsRecordingVideo(true);
      setRecordingSeconds(0);
      timerRef.current = setInterval(() => {
        setRecordingSeconds((s) => {
          if (s >= 9) recorder.stop();
          return s + 1;
        });
      }, 1000);
    } catch {
      stopAllMediaStreams();
    }
  };

  const startAudioRecording = async () => {
    stopAllMediaStreams();
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      mediaStreamRef.current = stream;
      recordedChunksRef.current = [];
      const recorder = new MediaRecorder(stream);
      mediaRecorderRef.current = recorder;
      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) recordedChunksRef.current.push(e.data);
      };
      recorder.onstop = () => {
        const blob = new Blob(recordedChunksRef.current, { type: 'audio/webm' });
        const reader = new FileReader();
        reader.onloadend = () => {
          if (typeof reader.result === 'string') broadcastMessage('audio', reader.result);
        };
        reader.readAsDataURL(blob);
        stopAllMediaStreams();
        publishControl({ controlType: 'typing', status: 'idle' });
      };
      recorder.start();
      setIsRecordingAudio(true);
      setRecordingSeconds(0);
      publishControl({ controlType: 'typing', status: 'recording' });
      timerRef.current = setInterval(() => {
        setRecordingSeconds((s) => {
          if (s >= 20) recorder.stop();
          return s + 1;
        });
      }, 1000);
    } catch {
      stopAllMediaStreams();
    }
  };

  const verifyOwnerPin = () => {
    if (ownerPinInput.trim() === OWNER_PIN) {
      setIsOwner(true);
      localStorage.setItem('whatapp_is_owner', 'true');
      setOwnerPinInput('');
    }
  };

  const saveOwnerAiSettings = () => {
    localStorage.setItem('whatapp_openrouter_key', openRouterKey.trim());
    localStorage.setItem('whatapp_ai_prefix', aiPrefix.trim() || '!');
  };

  const sendAsFakeUser = () => {
    if (!fakeMsgInput.trim()) return;
    const sender = fakeSenderInput.trim() || '🤖 البوت الذكي';
    broadcastMessage('text', fakeMsgInput.trim(), { name: sender, role: 'ai' });
    setFakeMsgInput('');
  };

  const handleRegisterName = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = nameInput.trim();
    if (!clean) return;
    unlockAudioEngine();
    localStorage.setItem('whatapp_user_name', clean);
    setMyName(clean);
    setIsRegistered(true);
    syncUserPresence(true, clean);
  };

  const handleQuickCommandFromModal = (cmdText: string) => {
    if (cmdText.endsWith(' ')) {
      setTextInput(cmdText);
    } else {
      broadcastMessage('text', cmdText);
      handleCommandAndAI(cmdText);
    }
  };

  // شاشة الحظر
  if (isRegistered && !isOwner && bannedUsers.includes(myName)) {
    return (
      <div className="min-h-screen bg-red-950 flex items-center justify-center p-4 text-white text-center">
        <div className="bg-red-900/50 border border-red-500 p-8 rounded-3xl max-w-md space-y-3">
          <Lock className="w-14 h-14 text-red-400 mx-auto" />
          <h1 className="text-2xl font-bold">تم حظرك من الدردشة 🚫</h1>
          <p className="text-sm text-red-200">قام مالك الموقع بحظر حسابك من دخول غرفة الدردشة.</p>
        </div>
      </div>
    );
  }

  // شاشة إدخال الاسم لأول مرة فقط
  if (!isRegistered) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-[#042f24] via-[#064e3b] to-[#022c22] flex items-center justify-center p-4 text-white">
        <div className="w-full max-w-md bg-[#063e2f]/90 backdrop-blur-xl border border-emerald-500/30 rounded-3xl p-8 shadow-2xl">
          <div className="flex flex-col items-center text-center mb-6">
            <div className="w-20 h-20 rounded-2xl bg-emerald-500 flex items-center justify-center shadow-lg mb-4">
              <Sparkles className="w-10 h-10 text-emerald-950" />
            </div>
            <h1 className="text-3xl font-extrabold text-emerald-300">whatapp</h1>
            <p className="text-emerald-200/80 text-sm mt-2">
              دردشة فورية، منشن صوتي، و56 أمر ذكي بدون حسابات
            </p>
          </div>

          <form onSubmit={handleRegisterName} className="space-y-4">
            <div>
              <label className="block text-xs font-medium text-emerald-300 mb-2">
                اكتب اسمك فقط (يحفظ في متصفحك تلقائياً):
              </label>
              <input
                type="text"
                required
                maxLength={25}
                value={nameInput}
                onChange={(e) => setNameInput(e.target.value)}
                placeholder="مثال: محمد"
                className="w-full px-4 py-3.5 rounded-xl bg-emerald-950/80 border border-emerald-500/40 text-white placeholder-emerald-500/60 focus:outline-none focus:ring-2 focus:ring-emerald-400 text-lg"
              />
            </div>
            <button
              type="submit"
              className="w-full py-3.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-emerald-950 font-bold text-lg transition shadow-lg"
            >
              دخول الدردشة الفورية 🚀
            </button>
          </form>
        </div>
      </div>
    );
  }

  const onlineCount = users.filter((u) => u.online).length;
  const activeTypingList = Object.values(typingUsers);

  const themeBg =
    appTheme === 'gold'
      ? 'bg-[#1f1605]'
      : appTheme === 'dark'
      ? 'bg-[#090d16]'
      : appTheme === 'purple'
      ? 'bg-[#170926]'
      : appTheme === 'red'
      ? 'bg-[#220808]'
      : appTheme === 'blue'
      ? 'bg-[#06182c]'
      : 'bg-[#04281e]';

  const headerBg =
    appTheme === 'gold'
      ? 'bg-[#2e2108] border-amber-600/40'
      : appTheme === 'dark'
      ? 'bg-[#111827] border-gray-800'
      : appTheme === 'purple'
      ? 'bg-[#250f3d] border-purple-700/50'
      : appTheme === 'red'
      ? 'bg-[#360d0d] border-red-800/50'
      : appTheme === 'blue'
      ? 'bg-[#0b2545] border-blue-800/50'
      : 'bg-[#06382a] border-emerald-800/60';

  const mentionCandidates = users.filter((u) =>
    !mentionFilter || u.name.toLowerCase().includes(mentionFilter.toLowerCase())
  );

  return (
    <div className={`h-screen w-screen overflow-hidden flex flex-col ${themeBg} text-white select-none relative`}>
      {/* مؤثر المطر الاحتفالي في الشاشة */}
      {rainEmoji && (
        <div className="fixed inset-0 pointer-events-none z-50 overflow-hidden flex justify-around items-start">
          {Array.from({ length: 18 }).map((_, i) => (
            <span
              key={i}
              className="text-4xl animate-bounce"
              style={{
                animationDuration: `${0.8 + (i % 4) * 0.3}s`,
                marginTop: `${(i % 5) * 45}px`
              }}
            >
              {rainEmoji}
            </span>
          ))}
        </div>
      )}

      {/* إشعار منبثق عند وجود منشن */}
      {mentionToast && (
        <div className="fixed top-16 left-1/2 -translate-x-1/2 z-50 bg-amber-500 text-emerald-950 font-extrabold px-5 py-2.5 rounded-2xl shadow-2xl flex items-center gap-2 animate-bounce">
          <Bell className="w-5 h-5" />
          <span className="text-sm">{mentionToast}</span>
        </div>
      )}

      {/* شريط الإعلان العام للمالك */}
      {globalAlert && (
        <div className="bg-gradient-to-r from-amber-500 via-yellow-400 to-amber-500 text-emerald-950 px-4 py-2 flex items-center justify-between font-bold text-xs sm:text-sm shadow-md z-30">
          <div className="flex items-center gap-2">
            <Megaphone className="w-4 h-4 animate-bounce" />
            <span>إعلان الإدارة: {globalAlert}</span>
          </div>
          {isOwner && (
            <button onClick={() => broadcastOwnerAction('global_alert', undefined, '')} className="bg-emerald-950/20 px-2 py-0.5 rounded-lg text-xs">
              إخفاء ✕
            </button>
          )}
        </div>
      )}

      {/* الشريط العلوي */}
      <header className={`h-16 ${headerBg} border-b px-3 sm:px-4 flex items-center justify-between shadow-md z-20 shrink-0`}>
        <div className="flex items-center gap-2.5">
          <div className="w-10 h-10 rounded-xl bg-emerald-500 flex items-center justify-center text-emerald-950 font-black text-xl shadow">
            W
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="font-bold text-base sm:text-lg text-emerald-300 leading-tight">whatapp</h1>
              {isOwner && (
                <span className="bg-amber-400/20 border border-amber-400/50 text-amber-300 text-[10px] px-2 py-0.5 rounded-full font-bold flex items-center gap-1">
                  <Crown className="w-3 h-3" /> المالك
                </span>
              )}
              <span className={`text-[10px] px-2 py-0.5 rounded-full flex items-center gap-1 ${
                connectionStatus === 'connected' ? 'bg-emerald-500/20 text-emerald-300' : 'bg-amber-500/20 text-amber-300'
              }`}>
                <span className={`w-1.5 h-1.5 rounded-full ${connectionStatus === 'connected' ? 'bg-emerald-400 animate-ping' : 'bg-amber-400'}`} />
                {connectionStatus === 'connected' ? 'متصل' : 'يتصل...'}
              </span>
            </div>
            <p className="text-[11px] text-emerald-400/80">
              أنت: <span className="text-white font-semibold">{myName}</span>
              {userTitles[myName] ? ` (${userTitles[myName]})` : ''} • المتصلون ({onlineCount})
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            onClick={() => setShowOwnerModal(true)}
            className={`p-2 rounded-xl border transition flex items-center gap-1 text-xs font-bold ${
              isOwner
                ? 'bg-amber-500 text-emerald-950 border-amber-300 shadow-lg'
                : 'bg-emerald-900/60 hover:bg-emerald-800/70 text-amber-300 border-amber-500/30'
            }`}
            title="لوحة المالك وكتالوج الـ 56 أمر"
          >
            <Crown className="w-4 h-4" />
            <span className="hidden md:inline">{isOwner ? 'لوحة المالك (56 أمر)' : 'المالك'}</span>
          </button>

          <button
            onClick={() => setSoundMuted(!soundMuted)}
            className="p-2 rounded-xl bg-emerald-900/60 hover:bg-emerald-800/70 text-emerald-200 border border-emerald-700/40"
            title={soundMuted ? 'تشغيل صوت الطنة والتنبيهات' : 'كتم الصوت'}
          >
            {soundMuted ? <VolumeX className="w-4 h-4 text-red-400" /> : <Volume2 className="w-4 h-4 text-emerald-300" />}
          </button>

          <button
            onClick={() => setMessages([])}
            className="p-2 rounded-xl bg-emerald-900/60 hover:bg-emerald-800/70 text-emerald-200 border border-emerald-700/40"
            title="تنظيف شاشتي"
          >
            <Trash2 className="w-4 h-4" />
          </button>

          <button
            onClick={() => setShowUsersSidebar(!showUsersSidebar)}
            className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-emerald-500 text-emerald-950 font-bold text-xs shadow hover:bg-emerald-400 transition"
          >
            <Users className="w-4 h-4" />
            <span>المستخدمين ({users.length})</span>
          </button>
        </div>
      </header>

      {/* شريط الرسالة المثبتة */}
      {pinnedMessage && (
        <div className="bg-emerald-900/90 border-b border-emerald-700/60 px-4 py-2 flex items-center justify-between text-xs z-10 shrink-0">
          <div className="flex items-center gap-2 truncate">
            <Pin className="w-4 h-4 text-amber-400 shrink-0" />
            <span className="font-bold text-amber-300">مثبتة ({pinnedMessage.senderName}):</span>
            <span className="text-emerald-100 truncate">{pinnedMessage.preview}</span>
          </div>
          <button
            onClick={() => {
              setPinnedMessage(null);
              publishControl({ controlType: 'pin', pinnedMsg: null });
            }}
            className="text-emerald-400 hover:text-white p-1"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* منطقة الرسائل + القائمة الجانبية */}
      <div className="flex-1 flex overflow-hidden relative">
        <main className="flex-1 flex flex-col overflow-y-auto p-3 sm:p-4 space-y-3">
          <div className="mx-auto max-w-lg bg-emerald-950/70 border border-emerald-700/40 rounded-2xl px-4 py-2 text-center text-xs text-emerald-300 flex items-center justify-center gap-2">
            <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
            <span>
              للمنشن اكتب <span className="text-amber-300 font-bold">@</span> أو <span className="text-amber-300 font-bold">@الكل</span> • للأوامر اكتب <span className="text-amber-300 font-bold">{aiPrefix}اوامر</span>
              {selfHealCount > 0 && ` • إصلاح تلقائي (${selfHealCount})`}
            </span>
          </div>

          {messages.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center text-emerald-500/60 text-center p-6">
              <Sparkles className="w-12 h-12 mb-2 stroke-1" />
              <p className="text-sm font-semibold text-emerald-300/80">لا توجد رسائل حالياً</p>
              <p className="text-xs mt-1">جرب كتابة @ لعمل منشن بصوت عالٍ، أو اكتب {aiPrefix}اوامر لتجربة الـ 56 أمر!</p>
            </div>
          ) : (
            messages.map((msg) => {
              const isMe = msg.senderId === deviceId && msg.senderRole !== 'ai';
              const isMsgOwner = msg.senderRole === 'owner';
              const isMsgAi = msg.senderRole === 'ai';
              const isMentionedMe =
                !isMe &&
                msg.type === 'text' &&
                ((myName && msg.content.includes(`@${myName}`)) ||
                  msg.content.includes('@الكل') ||
                  msg.content.includes('@جميع'));

              const activeReactions = Object.entries(msg.reactions || {}).filter(([, arr]) => arr.length > 0);
              const badgeTitle = msg.senderTitle || userTitles[msg.senderName];

              return (
                <div key={msg.id} className={`flex flex-col ${isMe ? 'items-start' : 'items-end'} group`}>
                  <div
                    className={`max-w-[85%] sm:max-w-[72%] rounded-2xl p-3 shadow-lg relative transition ${
                      isMentionedMe
                        ? 'bg-amber-500/25 text-white border-2 border-amber-400 ring-4 ring-amber-400/20'
                        : isMsgAi
                        ? 'bg-gradient-to-br from-indigo-950 via-emerald-950 to-teal-950 text-white border border-cyan-400/50'
                        : isMsgOwner
                        ? 'bg-gradient-to-br from-amber-600/90 to-yellow-700/90 text-white border border-amber-300'
                        : isMe
                        ? 'bg-emerald-600 text-white rounded-tr-none'
                        : 'bg-[#084c38] text-emerald-50 border border-emerald-700/50 rounded-tl-none'
                    }`}
                  >
                    {/* شارة المنشن إذا تم ذكرك */}
                    {isMentionedMe && (
                      <div className="mb-1.5 bg-amber-400 text-emerald-950 text-[10px] font-extrabold px-2 py-0.5 rounded-md inline-flex items-center gap-1">
                        <Bell className="w-3 h-3" /> إشارة إليك (@منشن)
                      </div>
                    )}

                    {/* أزرار التفاعل السريع + زر المنشن السريع (@) */}
                    <div className="hidden group-hover:flex items-center gap-1 absolute -top-3 left-2 bg-emerald-950/95 border border-emerald-700 rounded-full px-2 py-0.5 shadow-lg z-10">
                      {QUICK_REACTIONS.map((emo) => (
                        <button
                          key={emo}
                          onClick={() => toggleReaction(msg.id, emo)}
                          className="hover:scale-125 transition text-xs px-0.5"
                        >
                          {emo}
                        </button>
                      ))}
                      <button
                        onClick={() => insertMention(msg.senderName)}
                        className="text-amber-300 hover:text-white px-1 font-bold text-xs"
                        title={`منشن @${msg.senderName}`}
                      >
                        @
                      </button>
                      <button
                        onClick={() =>
                          setReplyingTo({
                            id: msg.id,
                            senderName: msg.senderName,
                            preview: msg.type === 'text' ? msg.content.slice(0, 40) : '📎 وسائط'
                          })
                        }
                        className="text-emerald-300 hover:text-white px-1"
                        title="رد"
                      >
                        <Reply className="w-3.5 h-3.5" />
                      </button>
                      <button onClick={() => pinMessage(msg)} className="text-amber-300 hover:text-white px-1" title="تثبيت">
                        <Pin className="w-3.5 h-3.5" />
                      </button>
                      {isOwner && (
                        <button
                          onClick={() => broadcastOwnerAction('delete_msg', msg.id)}
                          className="text-red-400 hover:text-red-200 px-1"
                          title="حذف الرسالة لدى الجميع"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>

                    <div className="flex items-center justify-between gap-3 mb-1">
                      <span className="text-[11px] font-bold flex items-center gap-1 text-emerald-200">
                        {isMsgOwner && <Crown className="w-3.5 h-3.5 text-amber-300" />}
                        {isMe ? 'أنت' : msg.senderName}
                        {badgeTitle && (
                          <span className="bg-black/30 text-amber-300 px-1.5 py-0.2 rounded text-[9px] font-bold">
                            {badgeTitle}
                          </span>
                        )}
                      </span>
                      <span className="text-[10px] text-emerald-200/70">{msg.time}</span>
                    </div>

                    {msg.replyTo && (
                      <div className="mb-2 bg-black/25 border-r-2 border-amber-400 rounded px-2 py-1 text-[11px]">
                        <span className="font-bold text-amber-300 block">{msg.replyTo.senderName}</span>
                        <span className="text-emerald-100/80 truncate block">{msg.replyTo.preview}</span>
                      </div>
                    )}

                    {msg.type === 'text' && (
                      <p className="text-sm sm:text-base whitespace-pre-wrap break-words leading-relaxed">{msg.content}</p>
                    )}

                    {msg.type === 'image' && (
                      <img src={msg.content} alt="صورة" className="rounded-xl max-h-64 w-auto object-cover mt-1 border border-white/10" />
                    )}

                    {msg.type === 'video' && (
                      <video src={msg.content} controls playsInline className="rounded-xl max-h-64 w-auto mt-1 border border-white/10" />
                    )}

                    {msg.type === 'audio' && (
                      <audio src={msg.content} controls className="mt-1 max-w-[230px] h-10" />
                    )}

                    {activeReactions.length > 0 && (
                      <div className="flex flex-wrap gap-1 mt-2">
                        {activeReactions.map(([emo, list]) => (
                          <button
                            key={emo}
                            onClick={() => toggleReaction(msg.id, emo)}
                            className="text-[11px] bg-black/30 hover:bg-black/50 px-2 py-0.5 rounded-full flex items-center gap-1 border border-white/10"
                          >
                            <span>{emo}</span>
                            <span className="font-bold">{list.length}</span>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              );
            })
          )}

          {aiThinking && (
            <div className="text-xs text-cyan-300 flex items-center gap-2 px-3 py-1 animate-pulse">
              <Sparkles className="w-4 h-4" />
              <span>🤖 البوت الذكي يجهز الرد...</span>
            </div>
          )}

          <div ref={messagesEndRef} />
        </main>

        {/* القائمة الجانبية للمستخدمين + زر المنشن وتحكم المالك */}
        {showUsersSidebar && (
          <aside className="w-80 bg-[#053125] border-r border-emerald-800/70 p-4 flex flex-col z-30 absolute sm:static inset-y-0 left-0 shadow-2xl">
            <div className="flex items-center justify-between pb-3 border-b border-emerald-800">
              <h2 className="font-bold text-emerald-300 flex items-center gap-2 text-sm">
                <Users className="w-4 h-4" />
                المتصفحات المسجلة ({users.length})
              </h2>
              <button onClick={() => setShowUsersSidebar(false)} className="p-1 rounded-lg hover:bg-emerald-800/50">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto py-3 space-y-2">
              <button
                onClick={() => {
                  insertMention('الكل');
                  setShowUsersSidebar(false);
                }}
                className="w-full p-2.5 rounded-xl bg-amber-500/20 hover:bg-amber-500/30 border border-amber-400/40 text-amber-300 font-bold text-xs flex items-center justify-center gap-2"
              >
                <AtSign className="w-4 h-4" /> عمل منشن للجميع (@الكل)
              </button>

              {users.map((u) => (
                <div key={u.deviceId} className="p-3 rounded-xl bg-emerald-950/60 border border-emerald-800/50 space-y-2">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      {u.online ? (
                        <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                      ) : (
                        <CircleDot className="w-4 h-4 text-gray-500 shrink-0" />
                      )}
                      <div>
                        <span className="font-semibold text-sm block">{u.name}</span>
                        {userTitles[u.name] && (
                          <span className="text-[10px] text-amber-300">{userTitles[u.name]}</span>
                        )}
                      </div>
                    </div>
                    <div className="flex items-center gap-1">
                      <button
                        onClick={() => {
                          insertMention(u.name);
                          setShowUsersSidebar(false);
                        }}
                        className="text-[11px] bg-emerald-800 hover:bg-emerald-700 text-amber-300 px-2 py-0.5 rounded-lg font-bold"
                        title="منشن"
                      >
                        @منشن
                      </button>
                      <span
                        className={`text-[10px] px-2 py-0.5 rounded-full font-bold ${
                          u.online ? 'bg-emerald-500/20 text-emerald-300' : 'bg-gray-700/40 text-gray-400'
                        }`}
                      >
                        {u.online ? 'متصل الآن' : 'مغلق المتصفح'}
                      </span>
                    </div>
                  </div>

                  {isOwner && u.deviceId !== deviceId && (
                    <div className="flex items-center gap-1 pt-1 border-t border-emerald-800/50">
                      <button
                        onClick={() => broadcastOwnerAction('mute_user', u.name)}
                        className="flex-1 bg-amber-500/20 hover:bg-amber-500/40 text-amber-300 text-[10px] py-1 rounded-lg font-bold"
                      >
                        🔇 كتم
                      </button>
                      <button
                        onClick={() => broadcastOwnerAction('ban_user', u.name)}
                        className="flex-1 bg-red-500/20 hover:bg-red-500/40 text-red-300 text-[10px] py-1 rounded-lg font-bold"
                      >
                        🚫 طرد
                      </button>
                      <button
                        onClick={() => {
                          const t = prompt('اكتب اللقب الجديد للعضو:', '👑 عضو ملكي');
                          if (t) broadcastOwnerAction('set_title', u.name, t);
                        }}
                        className="flex-1 bg-emerald-700/40 hover:bg-emerald-700 text-emerald-200 text-[10px] py-1 rounded-lg font-bold"
                      >
                        🎖️ لقب
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>

            <button
              onClick={fetchUsersAndMessages}
              className="mt-2 w-full py-2.5 rounded-xl bg-emerald-800/60 hover:bg-emerald-700/60 text-xs font-semibold flex items-center justify-center gap-2"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              تحديث القائمة الآن
            </button>
          </aside>
        )}
      </div>

      {/* نافذة المالك والـ 56 أمر */}
      {showOwnerModal && (
        <OwnerModal
          isOwner={isOwner}
          ownerPinInput={ownerPinInput}
          setOwnerPinInput={setOwnerPinInput}
          verifyOwnerPin={verifyOwnerPin}
          setShowOwnerModal={setShowOwnerModal}
          chatLocked={chatLocked}
          slowMode={slowMode}
          appTheme={appTheme}
          bannedUsers={bannedUsers}
          mutedUsers={mutedUsers}
          broadcastOwnerAction={broadcastOwnerAction}
          globalAlertInput={globalAlertInput}
          setGlobalAlertInput={setGlobalAlertInput}
          fakeSenderInput={fakeSenderInput}
          setFakeSenderInput={setFakeSenderInput}
          fakeMsgInput={fakeMsgInput}
          setFakeMsgInput={setFakeMsgInput}
          sendAsFakeUser={sendAsFakeUser}
          aiEnabled={aiEnabled}
          setAiEnabled={setAiEnabled}
          aiPrefix={aiPrefix}
          setAiPrefix={setAiPrefix}
          openRouterKey={openRouterKey}
          setOpenRouterKey={setOpenRouterKey}
          saveOwnerAiSettings={saveOwnerAiSettings}
          onQuickCommand={handleQuickCommandFromModal}
        />
      )}

      {/* نافذة الكاميرا */}
      {cameraMode !== 'none' && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-4">
          <div className="bg-[#06382a] border border-emerald-500/40 rounded-3xl p-4 w-full max-w-md flex flex-col items-center">
            <div className="w-full flex justify-between items-center mb-3">
              <span className="text-sm font-bold text-emerald-300">
                {cameraMode === 'photo' ? 'التقاط صورة فورية' : `تسجيل فيديو (${recordingSeconds} ث)`}
              </span>
              <button onClick={stopAllMediaStreams} className="p-1.5 rounded-lg bg-red-500/20 text-red-300">
                <X className="w-5 h-5" />
              </button>
            </div>
            <video ref={videoPreviewRef} muted playsInline className="w-full h-64 bg-black rounded-2xl object-cover mb-4 border border-emerald-700" />
            {cameraMode === 'photo' ? (
              <button onClick={capturePhoto} className="w-full py-3 rounded-xl bg-emerald-500 text-emerald-950 font-bold">
                التقاط وإرسال  📸
              </button>
            ) : !isRecordingVideo ? (
              <button onClick={startVideoRecording} className="w-full py-3 rounded-xl bg-red-500 text-white font-bold">
                بدء تسجيل الفيديو 🔴
              </button>
            ) : (
              <button onClick={() => mediaRecorderRef.current?.stop()} className="w-full py-3 rounded-xl bg-amber-500 text-emerald-950 font-bold">
                إيقاف وإرسال الفيديو ✅
              </button>
            )}
          </div>
        </div>
      )}

      {/* قائمة المنشن (@) المنبثقة التلقائية */}
      {showMentionPopup && (
        <div className="bg-[#06382a] border-t border-amber-500/50 px-3 py-2 max-h-40 overflow-y-auto z-30 shadow-2xl">
          <div className="flex items-center justify-between mb-1.5">
            <span className="text-[11px] font-bold text-amber-300 flex items-center gap-1">
              <AtSign className="w-3.5 h-3.5" /> اختر شخصاً لعمل منشن وتنبيهه بصوت عالٍ:
            </span>
            <button onClick={() => setShowMentionPopup(false)} className="text-xs text-emerald-300">إغلاق ✕</button>
          </div>
          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => insertMention('الكل')}
              className="px-3 py-1 rounded-xl bg-amber-500 text-emerald-950 font-bold text-xs"
            >
              🔔 @الكل (منشن للجميع)
            </button>
            {mentionCandidates.map((u) => (
              <button
                key={u.deviceId}
                type="button"
                onClick={() => insertMention(u.name)}
                className="px-3 py-1 rounded-xl bg-emerald-900 hover:bg-emerald-700 border border-emerald-600 text-xs font-semibold flex items-center gap-1"
              >
                <span className={`w-2 h-2 rounded-full ${u.online ? 'bg-emerald-400' : 'bg-gray-400'}`} />
                @{u.name}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* لوحة الإيموجيات */}
      {showEmojiPicker && (
        <div className="bg-[#06382a] border-t border-emerald-700/60 p-3 max-h-52 overflow-y-auto z-20">
          <div className="flex items-center justify-between mb-2 px-1">
            <span className="text-xs text-emerald-300 font-bold">اختر إيموجي ({EMOJI_LIST.length}):</span>
            <button onClick={() => setShowEmojiPicker(false)} className="text-xs text-emerald-400">إغلاق ✕</button>
          </div>
          <div className="grid grid-cols-8 sm:grid-cols-12 md:grid-cols-16 gap-1.5">
            {EMOJI_LIST.map((emoji, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => setTextInput((prev) => prev + emoji)}
                className="text-xl p-1.5 hover:bg-emerald-800/60 rounded-lg transition"
              >
                {emoji}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* مؤشر يكتب الآن */}
      {activeTypingList.length > 0 && (
        <div className="bg-[#053024] px-4 py-1 text-[11px] text-emerald-300 flex items-center gap-2">
          <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping" />
          <span>
            {activeTypingList.map((u) => `${u.name} (${u.status === 'recording' ? 'يسجل صوتاً 🎤' : 'يكتب الآن...'})`).join(' ، ')}
          </span>
        </div>
      )}

      {/* شريط الرد */}
      {replyingTo && (
        <div className="bg-emerald-950 border-t border-emerald-700 px-4 py-1.5 flex items-center justify-between text-xs">
          <div className="truncate">
            <span className="text-amber-300 font-bold ml-2">الرد على {replyingTo.senderName}:</span>
            <span className="text-emerald-200">{replyingTo.preview}</span>
          </div>
          <button onClick={() => setReplyingTo(null)} className="text-emerald-400 hover:text-white">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* الشريط السفلي للإرسال */}
      <footer className={`${headerBg} border-t p-2.5 sm:p-3 shrink-0`}>
        <input ref={fileInputRef} type="file" accept="image/*,video/*" onChange={handleFileUpload} className="hidden" />

        {isRecordingAudio ? (
          <div className="flex items-center justify-between bg-red-950/60 border border-red-500/40 rounded-2xl px-4 py-2.5">
            <div className="flex items-center gap-2 text-red-300 text-sm font-bold">
              <span className="w-3 h-3 rounded-full bg-red-500 animate-ping" />
              <span>جاري تسجيل الصوت... ({recordingSeconds} ثانية)</span>
            </div>
            <button
              onClick={() => mediaRecorderRef.current?.stop()}
              className="px-4 py-1.5 rounded-xl bg-emerald-500 text-emerald-950 font-bold text-xs flex items-center gap-1"
            >
              <StopCircle className="w-4 h-4" /> إرسال الصوت
            </button>
          </div>
        ) : (
          <form onSubmit={handleSendText} className="flex items-center gap-1.5 sm:gap-2">
            <button
              type="button"
              onClick={() => setShowEmojiPicker(!showEmojiPicker)}
              className="p-2.5 rounded-xl bg-emerald-900/70 hover:bg-emerald-800 text-emerald-300 transition shrink-0"
              title="إيموجي"
            >
              <Smile className="w-5 h-5" />
            </button>

            <button
              type="button"
              onClick={() => {
                setShowMentionPopup(!showMentionPopup);
                setMentionFilter('');
              }}
              className="p-2.5 rounded-xl bg-emerald-900/70 hover:bg-emerald-800 text-amber-300 transition shrink-0"
              title="منشن شخص (@)"
            >
              <AtSign className="w-5 h-5" />
            </button>

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="p-2.5 rounded-xl bg-emerald-900/70 hover:bg-emerald-800 text-emerald-300 transition shrink-0"
              title="إرفاق صورة أو فيديو"
            >
              <Paperclip className="w-5 h-5" />
            </button>

            <button
              type="button"
              onClick={() => openCamera('photo')}
              className="p-2.5 rounded-xl bg-emerald-900/70 hover:bg-emerald-800 text-emerald-300 transition shrink-0 hidden sm:flex"
              title="تصوير صورة"
            >
              <Camera className="w-5 h-5" />
            </button>

            <button
              type="button"
              onClick={() => openCamera('video')}
              className="p-2.5 rounded-xl bg-emerald-900/70 hover:bg-emerald-800 text-emerald-300 transition shrink-0 hidden sm:flex"
              title="تصوير فيديو"
            >
              <Video className="w-5 h-5" />
            </button>

            <button
              type="button"
              onClick={startAudioRecording}
              className="p-2.5 rounded-xl bg-emerald-900/70 hover:bg-emerald-800 text-emerald-300 transition shrink-0"
              title="تسجيل رسالة صوتية"
            >
              <Mic className="w-5 h-5" />
            </button>

            <input
              type="text"
              value={textInput}
              onChange={(e) => handleTextChange(e.target.value)}
              disabled={!isOwner && (chatLocked || mutedUsers.includes(myName))}
              placeholder={
                !isOwner && mutedUsers.includes(myName)
                  ? '🔇 تم كتمك من قبل المالك'
                  : !isOwner && chatLocked
                  ? '🔒 الدردشة مقفلة حالياً من قبل المالك'
                  : `اكتب رسالة، أو @ للمنشن، أو ${aiPrefix}اوامر للـ 56 أمر...`
              }
              className="flex-1 px-4 py-2.5 rounded-xl bg-emerald-950/90 border border-emerald-700/60 text-white placeholder-emerald-500/60 focus:outline-none focus:border-emerald-400 text-sm sm:text-base disabled:opacity-50"
            />

            <button
              type="submit"
              className="px-4 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-emerald-950 font-bold flex items-center gap-1 transition shadow-md shrink-0"
            >
              <Send className="w-5 h-5" />
              <span className="hidden sm:inline text-sm">إرسال</span>
            </button>
          </form>
        )}
      </footer>
    </div>
  );
}
```
