"use client";

import React, { useState, useEffect, useRef, useCallback } from 'react';
import mqtt from 'mqtt';
import {
  Send, Mic, Video, Camera, Paperclip, Smile, Users,
  Crown, Trash2, Lock, Unlock, Pin, Reply, X, CheckCheck,
  Sparkles, ShieldAlert, Volume2, VolumeX, RefreshCw, StopCircle,
  Radio, MessageSquare, AtSign, Bell, ShieldCheck, ZoomIn,
  Download, Copy, Check, Palette, Flame
} from 'lucide-react';

import {
  EMOJI_LIST, QUICK_REACTIONS, COMMANDS_CATALOG,
  unlockAudioEngine, playAppSound, triggerDesktopNotification,
  detectNaturalSiteActions, parseAIResponseCommands, askModernAI, SiteAction
} from './ai-helper';
import { OwnerModal } from './owner-modal';
import { CallRoom } from './call-room';

const MQTT_BROKERS = [
  'wss://broker.emqx.io:8084/mqtt',
  'wss://broker.hivemq.com:8884/mqtt'
];
const ROOM_TOPIC = 'whatapp_vercel_turbo_room_v6';
const MAX_MESSAGES_IN_RAM = 80;
const SESSION_COOKIE_NAME = 'whatapp_browser_alive_v1';
const SESSION_STORAGE_MSGS_KEY = 'whatapp_active_session_msgs_v1';

interface ChatMsg {
  id: string;
  senderId: string;
  senderName: string;
  senderBadge?: string;
  isOwner?: boolean;
  isAI?: boolean;
  text: string;
  mediaUrl?: string;
  mediaType?: 'image' | 'video' | 'audio';
  replyTo?: { id: string; senderName: string; text: string };
  reactions: Record<string, string[]>;
  timestamp: number;
}

interface UserInfo {
  deviceId: string;
  name: string;
  online: boolean;
  lastSeen: number;
  isOwner?: boolean;
  badge?: string;
}

// دوال إدارة بقاء الرسائل طوال فتح المتصفح ومسحها فقط عند إغلاق المتصفح بالكامل
function isBrowserSessionAlive(): boolean {
  if (typeof window === 'undefined') return false;
  const hasCookie = document.cookie.split(';').some(c => c.trim().startsWith(`${SESSION_COOKIE_NAME}=1`));
  const hasSessionFlag = sessionStorage.getItem(SESSION_COOKIE_NAME) === '1';
  return hasCookie || hasSessionFlag;
}

function markBrowserSessionAlive() {
  if (typeof window === 'undefined') return;
  // كوكي الجلسة بدون تاريخ انتهاء (Expires) يظل محفوظاً عند التنقل بين كل الصفحات، ويُحذف تلقائياً فقط عند إغلاق المتصفح كامل
  document.cookie = `${SESSION_COOKIE_NAME}=1; path=/; SameSite=Lax`;
  sessionStorage.setItem(SESSION_COOKIE_NAME, '1');
}

function loadSessionMessages(): ChatMsg[] {
  if (typeof window === 'undefined') return [];
  try {
    if (!isBrowserSessionAlive()) {
      // المتصفح تم إغلاقه بالكامل وفتحه من جديد -> امسح الرسائل القديمة وابدأ جلسة جديدة
      localStorage.removeItem(SESSION_STORAGE_MSGS_KEY);
      sessionStorage.removeItem(SESSION_STORAGE_MSGS_KEY);
      markBrowserSessionAlive();
      return [];
    }
    markBrowserSessionAlive();
    const raw = sessionStorage.getItem(SESSION_STORAGE_MSGS_KEY) || localStorage.getItem(SESSION_STORAGE_MSGS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.slice(-MAX_MESSAGES_IN_RAM) : [];
  } catch (e) {
    return [];
  }
}

function saveSessionMessages(msgs: ChatMsg[]) {
  if (typeof window === 'undefined') return;
  try {
    markBrowserSessionAlive();
    const trimmed = msgs.slice(-MAX_MESSAGES_IN_RAM);
    const serialized = JSON.stringify(trimmed);
    sessionStorage.setItem(SESSION_STORAGE_MSGS_KEY, serialized);
    localStorage.setItem(SESSION_STORAGE_MSGS_KEY, serialized);
  } catch (e) {
    // في حال امتلأت الذاكرة بسبب صور/فيديوهات كبيرة، نحفظ آخر 30 رسالة نصية
    try {
      const lightMsgs = msgs.slice(-30).map(m => (
        m.mediaUrl && m.mediaUrl.length > 120000 ? { ...m, mediaUrl: undefined, text: m.text || '📎 [ملف وسائط]' } : m
      ));
      const str = JSON.stringify(lightMsgs);
      sessionStorage.setItem(SESSION_STORAGE_MSGS_KEY, str);
      localStorage.setItem(SESSION_STORAGE_MSGS_KEY, str);
    } catch (_) {}
  }
}

function clearSessionMessagesStorage() {
  if (typeof window === 'undefined') return;
  try {
    sessionStorage.removeItem(SESSION_STORAGE_MSGS_KEY);
    localStorage.removeItem(SESSION_STORAGE_MSGS_KEY);
  } catch (_) {}
}

export default function WhatApp() {
  // الهوية والجهاز
  const [deviceId, setDeviceId] = useState<string>('');
  const [userName, setUserName] = useState<string>('');
  const [tempName, setTempName] = useState<string>('');
  const [isRegistered, setIsRegistered] = useState<boolean>(false);

  // الرسائل والغرفة
  const [messages, setMessages] = useState<ChatMsg[]>([]);
  const [sessionLoaded, setSessionLoaded] = useState<boolean>(false);
  const [inputText, setInputText] = useState<string>('');
  const [replyingTo, setReplyingTo] = useState<ChatMsg | null>(null);
  const [pinnedMessage, setPinnedMessage] = useState<ChatMsg | null>(null);
  const [users, setUsers] = useState<UserInfo[]>([]);
  const [showUsersSidebar, setShowUsersSidebar] = useState<boolean>(false);
  const [userSearchQuery, setUserSearchQuery] = useState<string>('');
  const [showEmojiPicker, setShowEmojiPicker] = useState<boolean>(false);
  const [activeReactionMsgId, setActiveReactionMsgId] = useState<string | null>(null);
  const [copiedMsgId, setCopiedMsgId] = useState<string | null>(null);
  const [lightboxImage, setLightboxImage] = useState<string | null>(null);

  // نظام المنشن (@) والإشعارات
  const [showMentionPopup, setShowMentionPopup] = useState<boolean>(false);
  const [mentionFilter, setMentionFilter] = useState<string>('');
  const [unreadCount, setUnreadCount] = useState<number>(0);
  const [mentionToast, setMentionToast] = useState<{ sender: string; text: string } | null>(null);
  const [soundEnabled, setSoundEnabled] = useState<boolean>(true);

  // الصلاحيات والأونر والذكاء الاصطناعي
  const [isOwner, setIsOwner] = useState<boolean>(false);
  const [showOwnerModal, setShowOwnerModal] = useState<boolean>(false);
  const [ownerPinInput, setOwnerPinInput] = useState<string>('');
  const [roomLocked, setRoomLocked] = useState<boolean>(false);
  const [slowModeSeconds, setSlowModeSeconds] = useState<number>(0);
  const [lastSentTime, setLastSentTime] = useState<number>(0);
  const [kickedIds, setKickedIds] = useState<string[]>([]);
  const [mutedIds, setMutedIds] = useState<string[]>([]);
  const [userBadges, setUserBadges] = useState<Record<string, string>>({});
  const [appTheme, setAppTheme] = useState<'emerald' | 'gold' | 'dark' | 'purple' | 'red' | 'blue'>('emerald');
  const [customBgColor, setCustomBgColor] = useState<string>('');
  const [siteTitle, setSiteTitle] = useState<string>('whatapp');
  const [chatFontSize, setChatFontSize] = useState<'normal' | 'large' | 'small'>('normal');
  const [aiEnabled, setAiEnabled] = useState<boolean>(true);
  const [aiPrefix, setAiPrefix] = useState<string>('!');
  const [openRouterKey, setOpenRouterKey] = useState<string>('');
  const [aiLoading, setAiLoading] = useState<boolean>(false);

  // المؤثرات التفاعلية
  const [globalAlert, setGlobalAlert] = useState<string | null>(null);
  const [floatingEmojis, setFloatingEmojis] = useState<{ id: number; emoji: string; left: number }[]>([]);
  const [typingUsers, setTypingUsers] = useState<Record<string, { name: string; action: string; time: number }>>({});

  // الوسائط (كاميرا، فيديو، صوت) + نافذة طلب الإذن الذكية
  const [isRecordingAudio, setIsRecordingAudio] = useState<boolean>(false);
  const [recordingSeconds, setRecordingSeconds] = useState<number>(0);
  const [showCameraModal, setShowCameraModal] = useState<boolean>(false);
  const [cameraMode, setCameraMode] = useState<'photo' | 'video'>('photo');
  const [isRecordingVideo, setIsRecordingVideo] = useState<boolean>(false);
  const [mqttConnected, setMqttConnected] = useState<boolean>(false);
  const [permissionModal, setPermissionModal] = useState<{
    open: boolean;
    type: 'mic' | 'camera' | 'both';
    status: 'prompt' | 'denied';
    errorMsg?: string;
  }>({ open: false, type: 'mic', status: 'prompt' });
  const [micPermissionGranted, setMicPermissionGranted] = useState<boolean>(false);

  // المراجع (Refs)
  const mqttClientRef = useRef<mqtt.MqttClient | null>(null);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const inputFieldRef = useRef<HTMLInputElement | null>(null);
  const videoPreviewRef = useRef<HTMLVideoElement | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const mediaChunksRef = useRef<Blob[]>([]);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const processedMsgIdsRef = useRef<Set<string>>(new Set());
  const lastTypingEmitRef = useRef<number>(0);
  const soundEnabledRef = useRef<boolean>(true);

  useEffect(() => {
    soundEnabledRef.current = soundEnabled;
  }, [soundEnabled]);

  // 1. نظام المعالجة الذاتية للأخطاء (Self-Healing System)
  useEffect(() => {
    const handleGlobalError = (event: ErrorEvent) => {
      console.warn('🛡️ [Self-Healing] تم احتواء خطأ برمجي تلقائياً:', event.message);
      event.preventDefault();
    };
    const handleRejection = (event: PromiseRejectionEvent) => {
      console.warn('🛡️ [Self-Healing] تم احتواء خطأ اتصال تلقائياً:', event.reason);
      event.preventDefault();
    };
    window.addEventListener('error', handleGlobalError);
    window.addEventListener('unhandledrejection', handleRejection);
    return () => {
      window.removeEventListener('error', handleGlobalError);
      window.removeEventListener('unhandledrejection', handleRejection);
    };
  }, []);

  // 2. فحص صلاحية المايكروفون وتنبيهات المتصفح عندفتح الموقع
  useEffect(() => {
    const unlockOnFirstClick = () => {
      unlockAudioEngine();
    };
    window.addEventListener('click', unlockOnFirstClick, { once: true });
    window.addEventListener('touchstart', unlockOnFirstClick, { once: true });

    if (typeof navigator !== 'undefined' && navigator.permissions && navigator.permissions.query) {
      navigator.permissions.query({ name: 'microphone' as PermissionName }).then((res) => {
        if (res.state === 'granted') setMicPermissionGranted(true);
        res.onchange = () => setMicPermissionGranted(res.state === 'granted');
      }).catch(() => {});
    }

    const handleVisibilityChange = () => {
      if (!document.hidden) {
        setUnreadCount(0);
        document.title = `${siteTitle} — متصل الآن`;
      }
    };
    window.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('focus', handleVisibilityChange);

    return () => {
      window.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('focus', handleVisibilityChange);
    };
  }, [siteTitle]);

  // 3. تهيئة الهوية + استرجاع رسائل الجلسة (تبقى عند الانتقال لصفحة أخرى وتُمسح فقط عند إغلاق المتصفح كامل)
  useEffect(() => {
    let savedId = localStorage.getItem('whatapp_device_id');
    if (!savedId) {
      savedId = 'dev_' + Math.random().toString(36).substring(2, 10) + '_' + Date.now().toString(36);
      localStorage.setItem('whatapp_device_id', savedId);
    }
    setDeviceId(savedId);

    const savedName = localStorage.getItem('whatapp_user_name');
    if (savedName) {
      setUserName(savedName);
      setIsRegistered(true);
    }

    if (localStorage.getItem('whatapp_is_owner') === 'true') setIsOwner(true);
    const savedKey = localStorage.getItem('whatapp_or_key');
    if (savedKey) setOpenRouterKey(savedKey);
    const savedPrefix = localStorage.getItem('whatapp_ai_prefix');
    if (savedPrefix) setAiPrefix(savedPrefix);
    const savedTheme = localStorage.getItem('whatapp_theme') as any;
    if (savedTheme) setAppTheme(savedTheme);

    // استرجاع الرسائل المحفوظة في جلسة المتصفح الحالية
    const restoredMsgs = loadSessionMessages();
    if (restoredMsgs.length > 0) {
      restoredMsgs.forEach(m => processedMsgIdsRef.current.add(m.id));
      setMessages(restoredMsgs);
    }
    setSessionLoaded(true);
  }, []);

  // حفظ الرسائل تلقائياً في جلسة المتصفح عند أي تحديث (تبقى محفوظة عند التنقل بين الصفحات)
  useEffect(() => {
    if (!sessionLoaded) return;
    saveSessionMessages(messages);
  }, [messages, sessionLoaded]);

  // عداد ثواني التسجيل الصوتي
  useEffect(() => {
    let timer: any;
    if (isRecordingAudio) {
      setRecordingSeconds(0);
      timer = setInterval(() => setRecordingSeconds(s => s + 1), 1000);
    } else {
      setRecordingSeconds(0);
    }
    return () => clearInterval(timer);
  }, [isRecordingAudio]);

  // التمرير السلس لأسفل المحادثة
  const scrollToBottom = useCallback(() => {
    setTimeout(() => {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }, 60);
  }, []);

  // إطلاق مطر الإيموجي الاحتفالي
  const triggerEmojiRain = useCallback((emojiChar: string) => {
    const items = Array.from({ length: 24 }).map((_, idx) => ({
      id: Date.now() + idx,
      emoji: emojiChar,
      left: Math.floor(Math.random() * 92) + 4
    }));
    setFloatingEmojis(items);
    if (soundEnabledRef.current) playAppSound('celebrate');
    setTimeout(() => setFloatingEmojis([]), 3800);
  }, []);

  // إضافة رسالة بأمان مع حماية الرام وتشغيل طنة الخلفية والمنشن
  const appendMessageSafely = useCallback((msg: ChatMsg, currentUserName?: string, myDevId?: string) => {
    if (!msg || !msg.id) return;
    if (processedMsgIdsRef.current.has(msg.id)) return;
    processedMsgIdsRef.current.add(msg.id);

    setMessages(prev => {
      const updated = [...prev, msg];
      if (updated.length > MAX_MESSAGES_IN_RAM) {
        return updated.slice(updated.length - MAX_MESSAGES_IN_RAM);
      }
      return updated;
    });

    const isFromMe = msg.senderId === myDevId;
    if (!isFromMe) {
      const isMentioned =
        (currentUserName && msg.text && msg.text.includes(`@${currentUserName}`)) ||
        (msg.text && (msg.text.includes('@الكل') || msg.text.includes('@all')));

      const isTabHidden = typeof document !== 'undefined' && (document.hidden || !document.hasFocus());

      if (isMentioned) {
        if (soundEnabledRef.current) playAppSound('mention');
        setMentionToast({ sender: msg.senderName, text: msg.text });
        setTimeout(() => setMentionToast(null), 6000);
        triggerDesktopNotification(`🔔 منشن جديد من ${msg.senderName}`, msg.text);
      } else if (isTabHidden) {
        if (soundEnabledRef.current) playAppSound('receive_bg');
        triggerDesktopNotification(`💬 رسالة جديدة من ${msg.senderName}`, msg.text || 'أرسل مرفقاً صوتياً أو مرئياً');
      } else {
        if (soundEnabledRef.current) playAppSound('receive');
      }

      if (isTabHidden) {
        setUnreadCount(prev => {
          const next = prev + 1;
          document.title = `(${next}) 🔔 رسالة جديدة — واتاب`;
          return next;
        });
      }
    }
    scrollToBottom();
  }, [scrollToBottom]);

  // 4. محرك الاتصال الفوري المزدوج (MQTT WebSockets + Vercel API Fallback)
  useEffect(() => {
    if (!isRegistered || !deviceId) return;

    let brokerIdx = 0;
    let client: mqtt.MqttClient | null = null;

    const connectMqtt = () => {
      try {
        client = mqtt.connect(MQTT_BROKERS[brokerIdx], {
          clientId: `whatapp_${deviceId}_${Math.random().toString(16).slice(2, 6)}`,
          clean: true,
          connectTimeout: 5000,
          reconnectPeriod: 3000
        });

        client.on('connect', () => {
          setMqttConnected(true);
          client?.subscribe(ROOM_TOPIC, { qos: 0 });
        });

        client.on('error', () => {
          setMqttConnected(false);
          brokerIdx = (brokerIdx + 1) % MQTT_BROKERS.length;
        });

        client.on('message', (topic, payload) => {
          if (topic !== ROOM_TOPIC) return;
          try {
            const data = JSON.parse(payload.toString());
            handleIncomingRealtimeEvent(data);
          } catch (e) {}
        });

        mqttClientRef.current = client;
      } catch (err) {
        setMqttConnected(false);
      }
    };

    connectMqtt();
    return () => {
      try { client?.end(true); } catch (e) {}
    };
  }, [isRegistered, deviceId, userName]);

  // معالجة الأحداث الفورية
  const handleIncomingRealtimeEvent = (data: any) => {
    if (!data || !data.eventType) return;

    switch (data.eventType) {
      case 'CHAT_MSG':
        appendMessageSafely(data.payload, userName, deviceId);
        break;
      case 'REACTION':
        setMessages(prev => prev.map(m => {
          if (m.id !== data.msgId) return m;
          const reactions = { ...(m.reactions || {}) };
          const list = reactions[data.emoji] || [];
          if (list.includes(data.userName)) {
            reactions[data.emoji] = list.filter((u: string) => u !== data.userName);
          } else {
            reactions[data.emoji] = [...list, data.userName];
          }
          return { ...m, reactions };
        }));
        break;
      case 'CLEAR_CHAT':
        setMessages([]);
        setPinnedMessage(null);
        clearSessionMessagesStorage();
        break;
      case 'DELETE_MSG':
        setMessages(prev => prev.filter(m => m.id !== data.msgId));
        break;
      case 'PIN_MSG':
        setPinnedMessage(data.msg);
        break;
      case 'ROOM_LOCK':
        setRoomLocked(Boolean(data.locked));
        break;
      case 'SLOW_MODE':
        setSlowModeSeconds(Number(data.seconds || 0));
        break;
      case 'THEME_CHANGE':
        if (data.theme) {
          setAppTheme(data.theme);
          localStorage.setItem('whatapp_theme', data.theme);
          setCustomBgColor('');
        }
        break;
      case 'BG_CHANGE':
        setCustomBgColor(data.color || '');
        break;
      case 'TITLE_CHANGE':
        if (data.title) setSiteTitle(data.title);
        break;
      case 'FONT_CHANGE':
        if (data.size) setChatFontSize(data.size);
        break;
      case 'RING_ALL':
        if (soundEnabledRef.current) playAppSound('mention');
        setGlobalAlert(`🔔 طنة تنبيه للجميع من ${data.sender || 'الأونر'}!`);
        setTimeout(() => setGlobalAlert(null), 5000);
        break;
      case 'KICK_USER':
        setKickedIds(prev => Array.from(new Set([...prev, data.targetId])));
        break;
      case 'MUTE_USER':
        setMutedIds(prev =>
          prev.includes(data.targetId)
            ? prev.filter(id => id !== data.targetId)
            : [...prev, data.targetId]
        );
        break;
      case 'UNBAN_ALL':
        setKickedIds([]);
        setMutedIds([]);
        break;
      case 'SET_BADGE':
        setUserBadges(prev => ({ ...prev, [data.targetId]: data.badge }));
        break;
      case 'GLOBAL_ALERT':
        setGlobalAlert(data.text);
        if (soundEnabledRef.current) playAppSound('alert');
        setTimeout(() => setGlobalAlert(null), 7000);
        break;
      case 'EMOJI_RAIN':
        triggerEmojiRain(data.emoji || '🎉');
        break;
      case 'TYPING':
        if (data.senderId !== deviceId) {
          setTypingUsers(prev => ({
            ...prev,
            [data.senderId]: { name: data.senderName, action: data.action, time: Date.now() }
          }));
        }
        break;
    }
  };

  // بث حدث فوري
  const broadcastEvent = useCallback((eventData: any) => {
    handleIncomingRealtimeEvent(eventData);
    try {
      if (mqttClientRef.current && mqttClientRef.current.connected) {
        mqttClientRef.current.publish(ROOM_TOPIC, JSON.stringify(eventData), { qos: 0 });
      }
    } catch (e) {}

    if (eventData.eventType === 'CHAT_MSG') {
      fetch('/api/users', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'broadcast_msg', message: eventData.payload })
      }).catch(() => {});
    }
  }, [deviceId, userName]);

  // 5. مزامنة المتواجدين مع قاعدة بيانات Vercel
  useEffect(() => {
    if (!isRegistered || !deviceId || !userName) return;

    const syncPresence = async (onlineStatus: boolean) => {
      try {
        const res = await fetch('/api/users', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            action: 'heartbeat',
            deviceId,
            name: userName,
            online: onlineStatus,
            isOwner,
            badge: userBadges[deviceId] || ''
          })
        });
        if (res.ok) {
          const data = await res.json();
          if (Array.isArray(data.users)) setUsers(data.users);
          if (Array.isArray(data.messages)) {
            data.messages.forEach((m: ChatMsg) => appendMessageSafely(m, userName, deviceId));
          }
        }
      } catch (e) {}
    };

    syncPresence(true);
    const interval = setInterval(() => syncPresence(true), 4500);

    const handleBeforeUnload = () => {
      // نحدث فقط حالة المستخدم إلى أوفلاين بدون مسح رسائل الجلسة حتى لا تضيع عند تحديث الصفحة أو الانتقال لصفحة أخرى
      const payload = JSON.stringify({ action: 'offline', deviceId, name: userName });
      navigator.sendBeacon?.('/api/users', payload);
    };
    window.addEventListener('beforeunload', handleBeforeUnload);

    return () => {
      clearInterval(interval);
      window.removeEventListener('beforeunload', handleBeforeUnload);
    };
  }, [isRegistered, deviceId, userName, isOwner, userBadges, appendMessageSafely]);

  // تنظيف مؤشر "يكتب الآن..."
  useEffect(() => {
    const timer = setInterval(() => {
      const now = Date.now();
      setTypingUsers(prev => {
        const copy = { ...prev };
        let changed = false;
        Object.keys(copy).forEach(k => {
          if (now - copy[k].time > 3500) {
            delete copy[k];
            changed = true;
          }
        });
        return changed ? copy : prev;
      });
    }, 1500);
    return () => clearInterval(timer);
  }, []);

  const emitTyping = (actionText: string) => {
    const now = Date.now();
    if (now - lastTypingEmitRef.current < 1500) return;
    lastTypingEmitRef.current = now;
    broadcastEvent({
      eventType: 'TYPING',
      senderId: deviceId,
      senderName: userName,
      action: actionText
    });
  };

  // التسجيل لأول مرة
  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = tempName.trim();
    if (!clean) return;
    unlockAudioEngine();
    localStorage.setItem('whatapp_user_name', clean);
    setUserName(clean);
    setIsRegistered(true);
    markBrowserSessionAlive();
    if (typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'default') {
      try { await Notification.requestPermission(); } catch (_) {}
    }
  };

  // التعامل مع الكتابة وظهور قائمة المنشن @
  const handleInputChange = (val: string) => {
    setInputText(val);
    emitTyping('يكتب الآن...');

    const lastAtPos = val.lastIndexOf('@');
    if (lastAtPos !== -1) {
      const charBefore = lastAtPos > 0 ? val[lastAtPos - 1] : ' ';
      const queryAfter = val.slice(lastAtPos + 1);
      if ((charBefore === ' ' || lastAtPos === 0) && !queryAfter.includes(' ')) {
        setMentionFilter(queryAfter);
        setShowMentionPopup(true);
        return;
      }
    }
    setShowMentionPopup(false);
  };

  const insertMention = (targetName: string) => {
    const lastAtPos = inputText.lastIndexOf('@');
    if (lastAtPos !== -1) {
      const before = inputText.slice(0, lastAtPos);
      setInputText(`${before}@${targetName} `);
    } else {
      setInputText(prev => `${prev} @${targetName} `.trimStart());
    }
    setShowMentionPopup(false);
    inputFieldRef.current?.focus();
  };

  // إرسال رسالة من البوت أو النظام
  const sendBotSystemMessage = useCallback((text: string) => {
    const botMsg: ChatMsg = {
      id: 'ai_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
      senderId: 'whatapp_ai_bot',
      senderName: '🤖 ذكاء واتاب الخارق',
      senderBadge: 'تحكم كامل بالموقع ⚡',
      isAI: true,
      text,
      reactions: {},
      timestamp: Date.now()
    };
    broadcastEvent({ eventType: 'CHAT_MSG', payload: botMsg });
  }, [broadcastEvent]);

  // تنفيذ أوامر التعديل المباشر على الموقع (سواء من البوت الذكي أو الأونر)
  const executeSiteActionsList = useCallback((actions: SiteAction[]) => {
    actions.forEach(act => {
      switch (act.type) {
        case 'THEME':
          broadcastEvent({ eventType: 'THEME_CHANGE', theme: act.value });
          break;
        case 'BG':
          broadcastEvent({ eventType: 'BG_CHANGE', color: act.value });
          break;
        case 'TITLE':
          broadcastEvent({ eventType: 'TITLE_CHANGE', title: act.value });
          break;
        case 'FONT':
          broadcastEvent({ eventType: 'FONT_CHANGE', size: act.value });
          break;
        case 'CLEAR':
          broadcastEvent({ eventType: 'CLEAR_CHAT' });
          break;
        case 'LOCK':
          broadcastEvent({ eventType: 'ROOM_LOCK', locked: act.value === 'true' });
          break;
        case 'RAIN':
          broadcastEvent({ eventType: 'EMOJI_RAIN', emoji: act.value || '🎉' });
          break;
        case 'ALERT':
          broadcastEvent({ eventType: 'GLOBAL_ALERT', text: act.value });
          break;
        case 'PIN': {
          const pinMsg: ChatMsg = {
            id: 'pin_' + Date.now(),
            senderId: deviceId,
            senderName: userName,
            isOwner: true,
            text: act.value,
            reactions: {},
            timestamp: Date.now()
          };
          broadcastEvent({ eventType: 'PIN_MSG', msg: pinMsg });
          break;
        }
        case 'RING':
          broadcastEvent({ eventType: 'RING_ALL', sender: userName });
          break;
        case 'SLOW':
          broadcastEvent({ eventType: 'SLOW_MODE', seconds: Number(act.value || 0) });
          break;
        case 'UNBAN':
          broadcastEvent({ eventType: 'UNBAN_ALL' });
          break;
        case 'KICK': {
          const target = users.find(u => u.name.includes(act.value));
          if (target) broadcastEvent({ eventType: 'KICK_USER', targetId: target.deviceId });
          break;
        }
        case 'MUTE': {
          const target = users.find(u => u.name.includes(act.value));
          if (target) broadcastEvent({ eventType: 'MUTE_USER', targetId: target.deviceId });
          break;
        }
        case 'BADGE': {
          const [uName, badgeTitle] = act.value.split('|').map(s => s.trim());
          const target = users.find(u => u.name.includes(uName));
          if (target && badgeTitle) {
            broadcastEvent({ eventType: 'SET_BADGE', targetId: target.deviceId, badge: badgeTitle });
          }
          break;
        }
      }
    });
  }, [broadcastEvent, deviceId, userName, users]);

  // معالج الـ 56 أمر + الذكاء الاصطناعي المتحكم بالموقع
  const processUnifiedCommandOrAI = async (rawCommandBody: string) => {
    const trimmed = rawCommandBody.trim();
    const parts = trimmed.split(' ');
    const cmd = parts[0].toLowerCase();
    const arg = parts.slice(1).join(' ').trim();

    if (isOwner) {
      if (cmd === 'مسح' || cmd === 'clear') {
        broadcastEvent({ eventType: 'CLEAR_CHAT' });
        return;
      }
      if (cmd === 'قفل' || cmd === 'lock') {
        broadcastEvent({ eventType: 'ROOM_LOCK', locked: true });
        sendBotSystemMessage('🔒 تم قفل الدردشة بأمر الأونر.');
        return;
      }
      if (cmd === 'فتح' || cmd === 'unlock') {
        broadcastEvent({ eventType: 'ROOM_LOCK', locked: false });
        sendBotSystemMessage('🔓 تم فتح الدردشة للجميع.');
        return;
      }
      if (cmd === 'اعلان' || cmd === 'alert') {
        broadcastEvent({ eventType: 'GLOBAL_ALERT', text: arg || 'تنبيه هام من الأونر 👑' });
        return;
      }
      if (cmd === 'تثبيت' || cmd === 'pin') {
        if (arg) {
          const pinMsg: ChatMsg = {
            id: 'pin_' + Date.now(),
            senderId: deviceId,
            senderName: userName,
            isOwner: true,
            text: arg,
            reactions: {},
            timestamp: Date.now()
          };
          broadcastEvent({ eventType: 'PIN_MSG', msg: pinMsg });
        }
        return;
      }
      if (cmd === 'الغاء_تثبيت') {
        broadcastEvent({ eventType: 'PIN_MSG', msg: null });
        return;
      }
      if (cmd === 'طنة' || cmd === 'تنبيه_الكل') {
        broadcastEvent({ eventType: 'RING_ALL', sender: userName });
        return;
      }
      if (cmd === 'وضع_بطيء') {
        const sec = parseInt(arg, 10) || 5;
        broadcastEvent({ eventType: 'SLOW_MODE', seconds: sec });
        sendBotSystemMessage(`🐢 تم تفعيل الوضع البطيء (${sec} ثوانٍ بين كل رسالة).`);
        return;
      }
      if (cmd === 'وضع_سريع') {
        broadcastEvent({ eventType: 'SLOW_MODE', seconds: 0 });
        sendBotSystemMessage('⚡ تم إلغاء الوضع البطيء وتفعيل السرعة القصوى!');
        return;
      }
      if (cmd === 'طرد') {
        const target = users.find(u => u.name.includes(arg));
        if (target) {
          broadcastEvent({ eventType: 'KICK_USER', targetId: target.deviceId });
          sendBotSystemMessage(`🚫 تم طرد (${target.name}) من الغرفة.`);
        }
        return;
      }
      if (cmd === 'كتم') {
        const target = users.find(u => u.name.includes(arg));
        if (target) {
          broadcastEvent({ eventType: 'MUTE_USER', targetId: target.deviceId });
          sendBotSystemMessage(`🔇 تم تغيير حالة كتم (${target.name}).`);
        }
        return;
      }
      if (cmd === 'فك_الكل') {
        broadcastEvent({ eventType: 'UNBAN_ALL' });
        sendBotSystemMessage('✅ تم العفو العام وفك الطرد والكتم عن الجميع.');
        return;
      }
      if (cmd === 'لقب') {
        const [targetName, ...badgeParts] = arg.split(' ');
        const badgeText = badgeParts.join(' ') || 'مميز ⭐';
        const target = users.find(u => u.name.includes(targetName));
        if (target) {
          broadcastEvent({ eventType: 'SET_BADGE', targetId: target.deviceId, badge: badgeText });
          sendBotSystemMessage(`🎖️ تم منح اللقب [${badgeText}] للمستخدم ${target.name}.`);
        }
        return;
      }

      const themeMap: Record<string, 'emerald' | 'gold' | 'dark' | 'purple' | 'red' | 'blue'> = {
        'ثيم_اخضر': 'emerald',
        'ثيم_ذهبي': 'gold',
        'ثيم_مظلم': 'dark',
        'ثيم_بنفسجي': 'purple',
        'ثيم_احمر': 'red',
        'ثيم_ازرق': 'blue'
      };
      if (themeMap[cmd]) {
        broadcastEvent({ eventType: 'THEME_CHANGE', theme: themeMap[cmd] });
        sendBotSystemMessage(`🎨 تم تغيير ثيم الموقع للجميع إلى (${cmd.replace('ثيم_', '')}).`);
        return;
      }

      const rainMap: Record<string, string> = {
        'مطر': arg || '🎉',
        'قلوب': '❤️',
        'نار': '🔥',
        'تاج': '👑',
        'فلوس': '💸',
        'ورد': '🌹',
        'نجوم': '✨',
        'ضحك': '😂',
        'تصفيق': '👏',
        'برق': '⚡',
        'الماس': '💎',
        'صواريخ': '🚀',
        'فراشات': '🦋'
      };
      if (rainMap[cmd]) {
        broadcastEvent({ eventType: 'EMOJI_RAIN', emoji: rainMap[cmd] });
        return;
      }
    }

    if (cmd === 'اوامر' || cmd === 'help') {
      const allTriggers = COMMANDS_CATALOG.map(c => c.trigger).join(' ، ');
      sendBotSystemMessage(`📋 قائمة الأوامر المتاحة (${COMMANDS_CATALOG.length} أمر):\n${allTriggers}\n\n💡 كما يمكنك أن تطلب مني مباشرة أي تعديل في الموقع (مثلاً: غير الثيم للأسود المظلم، غير اسم الموقع، امسح الشات، مطر قلوب) أو تسألني أي سؤال عام!`);
      return;
    }
    if (cmd === 'الوقت') {
      sendBotSystemMessage(`🕒 الوقت والتاريخ الآن: ${new Date().toLocaleString('ar-SA')}`);
      return;
    }
    if (cmd === 'المتصلين' || cmd === 'احصائيات') {
      const onCount = users.filter(u => u.online).length;
      sendBotSystemMessage(`📊 إحصائيات واتاب اللحظية:\n🟢 المتصلون الآن: ${onCount}\n👥 إجمالي الأجهزة المسجلة: ${users.length}\n💬 الرسائل بالذاكرة الحية: ${messages.length}`);
      return;
    }
    if (cmd === 'حظي') {
      const pct = Math.floor(Math.random() * 101);
      sendBotSystemMessage(`🍀 نسبة حظك اليوم يا ${userName} هي: ${pct}% ${pct > 75 ? '🔥 يومك ذهبي!' : '✨ بالتوفيق!'}`);
      return;
    }
    if (cmd === 'نرد') {
      const dice = Math.floor(Math.random() * 6) + 1;
      sendBotSystemMessage(`🎲 رميت النرد يا ${userName} وطلع لك الرقم: [ ${dice} ]`);
      return;
    }
    if (cmd === 'عملة') {
      const side = Math.random() > 0.5 ? '🪙 ملك (صورة)' : '🪙 كتابة (نقش)';
      sendBotSystemMessage(`رميت العملة المعدنية والنتيجة: ${side}`);
      return;
    }
    if (cmd === 'توافق') {
      const pct = Math.floor(Math.random() * 40) + 60;
      sendBotSystemMessage(`💖 نسبة التوافق مع (${arg || 'الجميع'}) هي: ${pct}%!`);
      return;
    }
    if (cmd === 'ترحيب') {
      broadcastEvent({ eventType: 'EMOJI_RAIN', emoji: '🌹' });
      sendBotSystemMessage(`✨ أهلاً وسهلاً بـ (${arg || 'ضيوفنا الكرام'}) في شات واتاب السريع! نورتوا المكان 🌹`);
      return;
    }
    if (cmd === 'قهوة') {
      sendBotSystemMessage(`☕ تفضل أحلى فنجان قهوة عربية مهيلة من ${userName} للجميع!`);
      return;
    }

    // فحص الأوامر الطبيعية للتحكم بالموقع مباشرة
    const naturalResult = detectNaturalSiteActions(trimmed);
    if (naturalResult.matched) {
      executeSiteActionsList(naturalResult.actions);
      sendBotSystemMessage(naturalResult.reply);
      return;
    }

    // إرسال للذكاء الاصطناعي الشامل
    if (aiEnabled) {
      setAiLoading(true);
      const aiPromptsMap: Record<string, string> = {
        'نكتة': 'أعطني نكتة عربية مضحكة جداً وقصيرة',
        'حكمة': 'أعطني حكمة عربية بليغة وملهمة',
        'سؤال': 'اسألني سؤالاً تفاعلياً ممتعاً للدردشة مع الأصدقاء',
        'لغز': 'أعطني لغزاً ذكياً مع إجابته المخفية في السطر الأخير',
        'تحدي': 'أعطني تحدياً سريعاً وممتعاً لأعضاء غرفة الشات',
        'اعتراف': 'اطرح سؤال صراحة وجرأة لطيف لأعضاء الشات',
        'شعر': `اكتب بيتين شعر فخم ومدح عن: ${arg || userName}`,
        'تخيل': `صف لي مشهداً خيالياً مذهلاً عن: ${arg || 'مدينة المستقبل'}`,
        'ترجم': `ترجم النص التالي للعربية أو الإنجليزية بدقة: ${arg}`,
        'تلخيص': `لخص لي هذه الفكرة باختصار شديد: ${arg}`,
        'كود': `اكتب لي كود برمجي مختصر وواضح لـ: ${arg}`,
        'تحليل': `حلل شخصية شخص يحب: ${arg || 'الهدوء والقهوة'}`,
        'هل_تعلم': 'أعطني معلومة غريبة ومدهشة بصيغة هل تعلم',
        'اذكار': 'أعطني ذكراً أو دعاءً مأثوراً يريح القلب',
        'قصة': `اكتب قصة مشوقة قصيرة جداً في 3 أسطر عن: ${arg || 'مغامرة غامضة'}`,
        'نصيحة': 'أعطني نصيحة ذهبية للنجاح في الحياة',
        'مدح': `امدح ${arg || userName} بكلمات راقية وفخمة جداً`,
        'قصف': `رد جبهة فكاهي ومضحك بدون إساءة على: ${arg || 'شخص يتأخر دائماً'}`
      };

      const finalQuery = aiPromptsMap[cmd] || trimmed;
      const rawReply = await askModernAI(finalQuery, openRouterKey, {
        siteTitle,
        currentTheme: appTheme,
        onlineCount: users.filter(u => u.online).length,
        userName,
        isOwner
      });

      const parsed = parseAIResponseCommands(rawReply);
      if (parsed.actions.length > 0) {
        executeSiteActionsList(parsed.actions);
      }

      setAiLoading(false);
      sendBotSystemMessage(parsed.cleanText || '✅ تم تنفيذ طلبك في الموقع بنجاح!');
    }
  };

  // إرسال الرسائل النصية
  const handleSendMessage = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const text = inputText.trim();
    if (!text) return;

    unlockAudioEngine();

    if (text === '/owner 9999') {
      setIsOwner(true);
      localStorage.setItem('whatapp_is_owner', 'true');
      setInputText('');
      if (soundEnabledRef.current) playAppSound('celebrate');
      return;
    }

    if (kickedIds.includes(deviceId) && !isOwner) return;
    if (mutedIds.includes(deviceId) && !isOwner) {
      alert('🔇 أنت مكتوم حالياً من قِبل الأونر.');
      return;
    }
    if (roomLocked && !isOwner) {
      alert('🔒 الغرفة مقفلة حالياً من قِبل الأونر.');
      return;
    }

    if (slowModeSeconds > 0 && !isOwner) {
      const elapsed = Math.floor((Date.now() - lastSentTime) / 1000);
      if (elapsed < slowModeSeconds) {
        alert(`🐢 الوضع البطيء مفعل: انتظر ${slowModeSeconds - elapsed} ثانية قبل إرسال رسالتك التالية.`);
        return;
      }
    }

    const newMsg: ChatMsg = {
      id: 'msg_' + Date.now() + '_' + Math.random().toString(36).slice(2, 7),
      senderId: deviceId,
      senderName: userName,
      senderBadge: userBadges[deviceId] || undefined,
      isOwner,
      text,
      replyTo: replyingTo
        ? { id: replyingTo.id, senderName: replyingTo.senderName, text: replyingTo.text }
        : undefined,
      reactions: {},
      timestamp: Date.now()
    };

    setInputText('');
    setReplyingTo(null);
    setShowEmojiPicker(false);
    setShowMentionPopup(false);
    setLastSentTime(Date.now());
    if (soundEnabledRef.current) playAppSound('send');
    broadcastEvent({ eventType: 'CHAT_MSG', payload: newMsg });

    if (text.startsWith(aiPrefix) && text.length > aiPrefix.length) {
      const commandBody = text.slice(aiPrefix.length).trim();
      await processUnifiedCommandOrAI(commandBody);
    } else if (text.startsWith('!') && text.length > 1) {
      const commandBody = text.slice(1).trim();
      await processUnifiedCommandOrAI(commandBody);
    }
  };

  // إرسال رسالة وسائط
  const sendMediaMessage = (dataUrl: string, mediaType: 'image' | 'video' | 'audio', caption = '') => {
    const newMsg: ChatMsg = {
      id: 'med_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
      senderId: deviceId,
      senderName: userName,
      senderBadge: userBadges[deviceId] || undefined,
      isOwner,
      text: caption,
      mediaUrl: dataUrl,
      mediaType,
      reactions: {},
      timestamp: Date.now()
    };
    if (soundEnabledRef.current) playAppSound('send');
    broadcastEvent({ eventType: 'CHAT_MSG', payload: newMsg });
  };

  // ضغط الصور قبل الإرسال
  const compressImageFile = (file: File): Promise<string> => {
    return new Promise((resolve) => {
      const reader = new FileReader();
      reader.onload = (ev) => {
        const img = new Image();
        img.onload = () => {
          const canvas = document.createElement('canvas');
          const maxDim = 800;
          let w = img.width;
          let h = img.height;
          if (w > h && w > maxDim) {
            h = Math.round((h * maxDim) / w);
            w = maxDim;
          } else if (h > maxDim) {
            w = Math.round((w * maxDim) / h);
            h = maxDim;
          }
          canvas.width = w;
          canvas.height = h;
          const ctx = canvas.getContext('2d');
          ctx?.drawImage(img, 0, 0, w, h);
          resolve(canvas.toDataURL('image/jpeg', 0.72));
        };
        img.src = ev.target?.result as string;
      };
      reader.readAsDataURL(file);
    });
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.type.startsWith('image/')) {
      const compressed = await compressImageFile(file);
      sendMediaMessage(compressed, 'image', '📷 صورة مرفقة');
    } else if (file.type.startsWith('video/')) {
      if (file.size > 7 * 1024 * 1024) {
        alert('حجم الفيديو كبير جداً، يرجى اختيار مقطع أقل من 7 ميجابايت لضمان عدم التعليق.');
        return;
      }
      const reader = new FileReader();
      reader.onload = () => sendMediaMessage(reader.result as string, 'video', '🎥 مقطع فيديو');
      reader.readAsDataURL(file);
    }
    e.target.value = '';
  };

  // نظام التسجيل الصوتي الذكي مع نافذة طلب الإذن
  const startAudioRecordingNow = async () => {
    try {
      unlockAudioEngine();
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        setPermissionModal({
          open: true,
          type: 'mic',
          status: 'denied',
          errorMsg: 'متصفحك الحالي لا يدعم تشغيل المايكروفون أو أن الرابط ليس HTTPS.'
        });
        return;
      }

      const stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true }
      });

      setMicPermissionGranted(true);
      setPermissionModal(prev => ({ ...prev, open: false }));
      mediaStreamRef.current = stream;

      const supportedTypes = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg'];
      let chosenMime = '';
      for (const t of supportedTypes) {
        if (typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported && MediaRecorder.isTypeSupported(t)) {
          chosenMime = t;
          break;
        }
      }

      const recorder = chosenMime ? new MediaRecorder(stream, { mimeType: chosenMime }) : new MediaRecorder(stream);
      mediaChunksRef.current = [];
      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) mediaChunksRef.current.push(ev.data);
      };
      recorder.onstop = () => {
        const blob = new Blob(mediaChunksRef.current, { type: chosenMime || 'audio/webm' });
        const reader = new FileReader();
        reader.onload = () => sendMediaMessage(reader.result as string, 'audio', '🎤 رسالة صوتية');
        reader.readAsDataURL(blob);
        stream.getTracks().forEach(t => t.stop());
      };
      recorder.start();
      mediaRecorderRef.current = recorder;
      setIsRecordingAudio(true);
      emitTyping('يسجل مقطعاً صوتياً 🎤...');
    } catch (err: any) {
      setPermissionModal({
        open: true,
        type: 'mic',
        status: 'denied',
        errorMsg: 'تم رفض الوصول للمايكروفون في المتصفح. اضغط على أيقونة القفل 🔒 بجانب رابط الموقع في الأعلى ثم اختر "السماح" (Allow) للمايكروفون.'
      });
    }
  };

  const toggleAudioRecording = async () => {
    if (isRecordingAudio) {
      try { mediaRecorderRef.current?.stop(); } catch (_) {}
      setIsRecordingAudio(false);
      return;
    }

    if (typeof navigator !== 'undefined' && navigator.permissions && navigator.permissions.query) {
      try {
        const perm = await navigator.permissions.query({ name: 'microphone' as PermissionName });
        if (perm.state === 'prompt') {
          setPermissionModal({ open: true, type: 'mic', status: 'prompt' });
          return;
        } else if (perm.state === 'denied') {
          setPermissionModal({
            open: true,
            type: 'mic',
            status: 'denied',
            errorMsg: 'المايكروفون محظور في إعدادات المتصفح لديك. اضغط على علامة القفل 🔒 أعلى المتصفح وفعّل خيار المايكروفون.'
          });
          return;
        }
      } catch (_) {}
    }

    await startAudioRecordingNow();
  };

  // فتح الكاميرا (صورة أو فيديو)
  const openCamera = async (mode: 'photo' | 'video') => {
    setCameraMode(mode);
    setShowCameraModal(true);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 } },
        audio: mode === 'video'
      });
      mediaStreamRef.current = stream;
      setTimeout(() => {
        if (videoPreviewRef.current) {
          videoPreviewRef.current.srcObject = stream;
        }
      }, 150);
    } catch (err) {
      setShowCameraModal(false);
      setPermissionModal({
        open: true,
        type: 'camera',
        status: 'denied',
        errorMsg: 'يرجى السماح للموقع باستخدام الكاميرا والمايكروفون من أيقونة القفل 🔒 بجانب رابط الموقع في الأعلى.'
      });
    }
  };

  const closeCamera = () => {
    mediaStreamRef.current?.getTracks().forEach(t => t.stop());
    setIsRecordingVideo(false);
    setShowCameraModal(false);
  };

  const capturePhotoFromCamera = () => {
    if (!videoPreviewRef.current) return;
    const video = videoPreviewRef.current;
    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth || 640;
    canvas.height = video.videoHeight || 480;
    canvas.getContext('2d')?.drawImage(video, 0, 0, canvas.width, canvas.height);
    const dataUrl = canvas.toDataURL('image/jpeg', 0.78);
    sendMediaMessage(dataUrl, 'image', '📸 لقطة كاميرا مباشرة');
    closeCamera();
  };

  const toggleVideoCapture = () => {
    if (!mediaStreamRef.current) return;
    if (isRecordingVideo) {
      mediaRecorderRef.current?.stop();
      setIsRecordingVideo(false);
    } else {
      mediaChunksRef.current = [];
      const recorder = new MediaRecorder(mediaStreamRef.current);
      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) mediaChunksRef.current.push(ev.data);
      };
      recorder.onstop = () => {
        const blob = new Blob(mediaChunksRef.current, { type: 'video/webm' });
        const reader = new FileReader();
        reader.onload = () => sendMediaMessage(reader.result as string, 'video', '📹 فيديو مباشر');
        reader.readAsDataURL(blob);
        closeCamera();
      };
      recorder.start();
      mediaRecorderRef.current = recorder;
      setIsRecordingVideo(true);
      setTimeout(() => {
        if (mediaRecorderRef.current && mediaRecorderRef.current.state === 'recording') {
          mediaRecorderRef.current.stop();
          setIsRecordingVideo(false);
        }
      }, 15000);
    }
  };

  const copyMessageText = (msg: ChatMsg) => {
    if (!msg.text) return;
    navigator.clipboard?.writeText(msg.text);
    setCopiedMsgId(msg.id);
    setTimeout(() => setCopiedMsgId(null), 1800);
  };

  // تنسيق نص الرسالة مع إبراز المنشن (@) بشكل احترافي Pro Max
  const renderFormattedText = (text: string) => {
    if (!text) return null;
    const parts = text.split(/(@[\u0600-\u06FFa-zA-Z0-9_]+)/g);
    return parts.map((part, idx) => {
      if (part.startsWith('@')) {
        const isMe = part === `@${userName}` || part === '@الكل' || part === '@all';
        return (
          <span
            key={idx}
            className={`inline-flex items-center px-2 py-0.5 mx-0.5 rounded-lg text-xs font-extrabold transition-all ${
              isMe
                ? 'bg-amber-400 text-black shadow-[0_0_12px_rgba(251,191,36,0.6)] animate-pulse'
                : 'bg-white/15 text-amber-300 border border-amber-400/30'
            }`}
          >
            {part}
          </span>
        );
      }
      return <React.Fragment key={idx}>{part}</React.Fragment>;
    });
  };

  // نظام الألوان والثيمات الـ 6 بمعايير UI/UX Pro Max
  const themeStylesMap: Record<string, {
    bg: string;
    header: string;
    bubbleMe: string;
    accent: string;
    glow1: string;
    glow2: string;
    ring: string;
    badge: string;
  }> = {
    emerald: {
      bg: 'bg-[#040d0a]',
      header: 'bg-[#061510]/75 border-emerald-500/20',
      bubbleMe: 'bg-gradient-to-br from-emerald-600 via-emerald-700 to-teal-900 border-emerald-400/30 shadow-[0_8px_25px_-5px_rgba(16,185,129,0.35)]',
      accent: 'from-emerald-500 to-teal-500',
      glow1: 'bg-emerald-500/15',
      glow2: 'bg-teal-500/10',
      ring: 'focus:border-emerald-400/60',
      badge: 'text-emerald-400 bg-emerald-500/10 border-emerald-500/25'
    },
    gold: {
      bg: 'bg-[#0c0904]',
      header: 'bg-[#171105]/80 border-amber-500/25',
      bubbleMe: 'bg-gradient-to-br from-amber-600 via-amber-700 to-yellow-900 border-amber-400/35 shadow-[0_8px_25px_-5px_rgba(245,158,11,0.35)]',
      accent: 'from-amber-500 to-yellow-500',
      glow1: 'bg-amber-500/15',
      glow2: 'bg-yellow-500/10',
      ring: 'focus:border-amber-400/60',
      badge: 'text-amber-400 bg-amber-500/10 border-amber-500/25'
    },
    dark: {
      bg: 'bg-[#030509]',
      header: 'bg-[#080d16]/80 border-slate-700/40',
      bubbleMe: 'bg-gradient-to-br from-slate-700 via-slate-800 to-zinc-900 border-slate-500/30 shadow-[0_8px_25px_-5px_rgba(100,116,139,0.25)]',
      accent: 'from-blue-500 to-indigo-600',
      glow1: 'bg-blue-500/10',
      glow2: 'bg-indigo-500/10',
      ring: 'focus:border-blue-400/60',
      badge: 'text-blue-400 bg-blue-500/10 border-blue-500/25'
    },
    purple: {
      bg: 'bg-[#08040f]',
      header: 'bg-[#120824]/80 border-purple-500/25',
      bubbleMe: 'bg-gradient-to-br from-purple-600 via-purple-700 to-fuchsia-950 border-purple-400/35 shadow-[0_8px_25px_-5px_rgba(168,85,247,0.35)]',
      accent: 'from-purple-500 to-fuchsia-500',
      glow1: 'bg-purple-500/15',
      glow2: 'bg-fuchsia-500/10',
      ring: 'focus:border-purple-400/60',
      badge: 'text-purple-400 bg-purple-500/10 border-purple-500/25'
    },
    red: {
      bg: 'bg-[#0d0405]',
      header: 'bg-[#1c0709]/80 border-rose-500/25',
      bubbleMe: 'bg-gradient-to-br from-rose-600 via-red-700 to-rose-950 border-rose-400/35 shadow-[0_8px_25px_-5px_rgba(244,63,94,0.35)]',
      accent: 'from-rose-500 to-red-600',
      glow1: 'bg-rose-500/15',
      glow2: 'bg-red-500/10',
      ring: 'focus:border-rose-400/60',
      badge: 'text-rose-400 bg-rose-500/10 border-rose-500/25'
    },
    blue: {
      bg: 'bg-[#030812]',
      header: 'bg-[#071326]/80 border-sky-500/25',
      bubbleMe: 'bg-gradient-to-br from-sky-600 via-blue-700 to-indigo-950 border-sky-400/35 shadow-[0_8px_25px_-5px_rgba(14,165,233,0.35)]',
      accent: 'from-sky-400 to-blue-600',
      glow1: 'bg-sky-500/15',
      glow2: 'bg-blue-500/10',
      ring: 'focus:border-sky-400/60',
      badge: 'text-sky-400 bg-sky-500/10 border-sky-500/25'
    }
  };
  const themeStyles = themeStylesMap[appTheme] || themeStylesMap.emerald;

  const fontSizeClass =
    chatFontSize === 'large' ? 'text-base md:text-lg' : chatFontSize === 'small' ? 'text-xs' : 'text-sm md:text-[15px]';

  // شاشة الحظر
  if (kickedIds.includes(deviceId) && !isOwner) {
    return (
      <div className="min-h-screen bg-[#050507] text-white flex flex-col items-center justify-center p-6 text-center font-sans">
        <div className="w-24 h-24 rounded-3xl bg-red-500/10 border border-red-500/30 flex items-center justify-center mb-5 shadow-[0_0_50px_rgba(239,68,68,0.3)]">
          <ShieldAlert className="w-12 h-12 text-red-500 animate-bounce" />
        </div>
        <h1 className="text-2xl font-black text-red-400 mb-2">تم إبعادك من الغرفة 🚫</h1>
        <p className="text-gray-400 max-w-md text-sm">قام أونر الغرفة بإبعاد هذا المتصفح من المحادثة الحالية.</p>
      </div>
    );
  }

  // شاشة الترحيب (مربع الاسم فقط بمعايير Pro Max Spatial UI)
  if (!isRegistered) {
    return (
      <div className="min-h-screen bg-[#030907] text-white flex items-center justify-center p-4 relative overflow-hidden">
        <style jsx global>{`
          @import url('https://fonts.googleapis.com/css2?family=Cairo:wght@400;600;700;800;900&display=swap');
          body { font-family: 'Cairo', sans-serif; }
        `}</style>
        <div className="absolute -top-32 -right-32 w-96 h-96 bg-emerald-500/20 rounded-full blur-[130px] pointer-events-none" />
        <div className="absolute -bottom-32 -left-32 w-96 h-96 bg-teal-500/15 rounded-full blur-[130px] pointer-events-none" />

        <div className="w-full max-w-md bg-white/[0.04] backdrop-blur-2xl border border-white/[0.1] rounded-[32px] p-8 shadow-[0_25px_70px_rgba(0,0,0,0.75)] relative z-10">
          <div className="flex flex-col items-center text-center mb-7">
            <div className="w-20 h-20 rounded-3xl bg-gradient-to-tr from-emerald-500 via-emerald-400 to-teal-300 flex items-center justify-center shadow-[0_12px_35px_rgba(16,185,129,0.45)] mb-4 rotate-3 hover:rotate-0 transition-transform duration-300">
              <MessageSquare className="w-10 h-10 text-slate-950 stroke-[2.5]" />
            </div>
            <h1 className="text-3xl font-black tracking-tight bg-gradient-to-r from-white via-emerald-200 to-emerald-400 bg-clip-text text-transparent">
              واتاب • whatapp
            </h1>
            <p className="text-emerald-300/75 text-xs mt-1.5 font-semibold">
              الجيل الجديد من المحادثات الفورية • UI/UX Pro Max ⚡
            </p>
            <div className="flex flex-wrap items-center justify-center gap-1.5 mt-4">
              <span className="px-2.5 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/25 text-emerald-300 text-[10px] font-bold">بدون حساب أو كلمة مرور</span>
              <span className="px-2.5 py-1 rounded-full bg-amber-500/10 border border-amber-500/25 text-amber-300 text-[10px] font-bold">مكالمات صوت وكاميرا</span>
              <span className="px-2.5 py-1 rounded-full bg-purple-500/10 border border-purple-500/25 text-purple-300 text-[10px] font-bold">ذكاء اصطناعي خارق</span>
            </div>
          </div>

          <form onSubmit={handleRegister} className="space-y-4">
            <div>
              <label className="block text-xs font-bold text-emerald-200/90 mb-2 mr-1">
                اكتب اسمك فقط للدخول الفوري:
              </label>
              <input
                type="text"
                required
                maxLength={24}
                value={tempName}
                onChange={(e) => setTempName(e.target.value)}
                placeholder="مثال: أبو فهد، سارة، سلطان..."
                className="w-full px-4 py-4 rounded-2xl bg-black/50 border border-emerald-500/30 text-white placeholder-gray-500 focus:outline-none focus:border-emerald-400 focus:ring-2 focus:ring-emerald-400/20 text-base font-bold transition-all"
              />
            </div>
            <button
              type="submit"
              className="w-full py-4 rounded-2xl bg-gradient-to-r from-emerald-500 via-emerald-400 to-teal-400 hover:from-emerald-400 hover:to-teal-300 text-slate-950 font-black text-base shadow-[0_10px_30px_rgba(16,185,129,0.4)] transition-all active:scale-[0.98] cursor-pointer"
            >
              دخول الدردشة الآن 🚀
            </button>
          </form>

          <p className="text-[11px] text-gray-400 text-center mt-5 leading-relaxed">
            🔒 تُحفظ الرسائل أثناء تنقلك بين الصفحات، وتُمسح تلقائياً فور إغلاق المتصفح بالكامل.
          </p>
        </div>
      </div>
    );
  }

  const onlineCount = users.filter(u => u.online).length || 1;
  const mentionCandidates = users.filter(u =>
    u.name.toLowerCase().includes(mentionFilter.toLowerCase())
  );
  const filteredSidebarUsers = users.filter(u =>
    u.name.toLowerCase().includes(userSearchQuery.toLowerCase())
  );

  return (
    <div
      style={customBgColor ? { backgroundColor: customBgColor } : undefined}
      className={`h-screen w-screen overflow-hidden flex flex-col ${customBgColor ? '' : themeStyles.bg} text-white select-none relative`}
    >
      {/* خطوط وتأثيرات UI/UX Pro Max */}
      <style jsx global>{`
        @import url('https://fonts.googleapis.com/css2?family=Cairo:wght@400;500;600;700;800;900&display=swap');
        body {
          font-family: 'Cairo', sans-serif;
          overflow: hidden;
        }
        ::-webkit-scrollbar {
          width: 5px;
          height: 5px;
        }
        ::-webkit-scrollbar-track {
          background: transparent;
        }
        ::-webkit-scrollbar-thumb {
          background: rgba(255, 255, 255, 0.14);
          border-radius: 9999px;
        }
        ::-webkit-scrollbar-thumb:hover {
          background: rgba(255, 255, 255, 0.28);
        }
        @keyframes floatDownPro {
          0% { transform: translateY(-40px) rotate(0deg) scale(0.8); opacity: 1; }
          100% { transform: translateY(100vh) rotate(360deg) scale(1.2); opacity: 0; }
        }
        .animate-float-pro {
          animation: floatDownPro 3.5s cubic-bezier(0.25, 0.46, 0.45, 0.94) forwards;
        }
      `}</style>

      {/* إضاءة محيطية خلفية (Spatial Aurora Ambient Glow) */}
      <div className={`fixed -top-36 -right-36 w-[420px] h-[420px] rounded-full blur-[140px] pointer-events-none transition-all duration-700 ${themeStyles.glow1}`} />
      <div className={`fixed -bottom-36 -left-36 w-[420px] h-[420px] rounded-full blur-[140px] pointer-events-none transition-all duration-700 ${themeStyles.glow2}`} />

      {/* مطر الإيموجي */}
      {floatingEmojis.length > 0 && (
        <div className="fixed inset-0 pointer-events-none z-50 overflow-hidden">
          {floatingEmojis.map((item) => (
            <div
              key={item.id}
              style={{ left: `${item.left}%`, top: '-40px' }}
              className="absolute text-4xl animate-float-pro"
            >
              {item.emoji}
            </div>
          ))}
        </div>
      )}

      {/* إشعار المنشن العائم */}
      {mentionToast && (
        <div className="fixed top-20 left-1/2 -translate-x-1/2 z-50 bg-gradient-to-r from-amber-500 via-yellow-400 to-amber-500 text-slate-950 font-black px-5 py-3 rounded-2xl shadow-[0_15px_40px_rgba(245,158,11,0.5)] flex items-center gap-2.5 animate-bounce border border-white/40 max-w-md w-[92%]">
          <Bell className="w-5 h-5 shrink-0" />
          <div className="truncate text-xs md:text-sm">
            <span>🔔 {mentionToast.sender} أشار إليك: </span>
            <span className="font-bold opacity-90">{mentionToast.text}</span>
          </div>
        </div>
      )}

      {/* الإعلان العاجل الشامل */}
      {globalAlert && (
        <div className="bg-gradient-to-r from-amber-500 via-yellow-400 to-amber-500 text-slate-950 font-black px-4 py-2.5 text-center text-xs md:text-sm flex items-center justify-center gap-2 shadow-xl z-40">
          <Sparkles className="w-4 h-4 shrink-0 animate-spin" />
          <span>{globalAlert}</span>
          <button onClick={() => setGlobalAlert(null)} className="mr-3 bg-black/20 hover:bg-black/30 rounded-full p-1 transition-all cursor-pointer">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* الشريط العلوي الزجاجي (Pro Max Header) */}
      <header className={`${themeStyles.header} backdrop-blur-2xl border-b px-3 md:px-6 py-2.5 flex items-center justify-between z-30 shadow-[0_10px_30px_rgba(0,0,0,0.4)]`}>
        <div className="flex items-center gap-3">
          <div className="relative group">
            <div className={`w-11 h-11 rounded-2xl bg-gradient-to-tr ${themeStyles.accent} flex items-center justify-center shadow-lg transition-transform duration-200 group-hover:scale-105`}>
              <MessageSquare className="w-5 h-5 text-slate-950 stroke-[2.5]" />
            </div>
            <span className="absolute -bottom-0.5 -right-0.5 w-3.5 h-3.5 rounded-full bg-emerald-400 ring-2 ring-[#040d0a] animate-pulse" />
          </div>

          <div>
            <div className="flex items-center gap-2">
              <h1 className="font-black text-base md:text-lg tracking-tight text-white">{siteTitle}</h1>
              {isOwner && (
                <span className="px-2 py-0.5 text-[10px] font-black rounded-full bg-gradient-to-r from-amber-400 to-yellow-300 text-slate-950 flex items-center gap-1 shadow-[0_0_15px_rgba(251,191,36,0.4)]">
                  <Crown className="w-3 h-3" /> أونر
                </span>
              )}
              {userBadges[deviceId] && (
                <span className={`px-2 py-0.5 text-[10px] font-bold rounded-full border ${themeStyles.badge}`}>
                  {userBadges[deviceId]}
                </span>
              )}
            </div>

            <div className="flex items-center gap-2 text-[11px] text-gray-300/80">
              <span className="inline-flex items-center gap-1 text-emerald-400 font-bold">
                <Radio className="w-3 h-3 animate-pulse" />
                {mqttConnected ? 'بث فوري' : 'مزامنة سحابية'}
              </span>
              <span className="opacity-40">•</span>
              <span className="font-semibold">{onlineCount} متصل الآن</span>
              {roomLocked && <span className="text-red-400 font-bold flex items-center gap-0.5">• 🔒 مقفلة</span>}
              {slowModeSeconds > 0 && <span className="text-amber-300 font-bold">• 🐢 {slowModeSeconds}ث</span>}
            </div>
          </div>
        </div>

        {/* أزرار التحكم السريعة Pro Max */}
        <div className="flex items-center gap-1.5 md:gap-2">
          {/* مبدل الثيمات السريع في الهيدر */}
          <div className="hidden lg:flex items-center gap-1 bg-white/[0.04] border border-white/[0.08] px-2 py-1.5 rounded-2xl">
            {([
              { id: 'emerald', color: 'bg-emerald-500' },
              { id: 'gold', color: 'bg-amber-400' },
              { id: 'dark', color: 'bg-slate-400' },
              { id: 'purple', color: 'bg-purple-500' },
              { id: 'red', color: 'bg-rose-500' },
              { id: 'blue', color: 'bg-sky-400' }
            ] as const).map(t => (
              <button
                key={t.id}
                onClick={() => {
                  setAppTheme(t.id);
                  localStorage.setItem('whatapp_theme', t.id);
                  setCustomBgColor('');
                }}
                title={`ثيم ${t.id}`}
                className={`w-4 h-4 rounded-full ${t.color} transition-all cursor-pointer ${
                  appTheme === t.id ? 'ring-2 ring-white scale-110' : 'opacity-50 hover:opacity-100'
                }`}
              />
            ))}
          </div>

          {/* زر كتم/تشغيل المؤثرات الصوتية */}
          <button
            onClick={() => setSoundEnabled(!soundEnabled)}
            title={soundEnabled ? 'الصوت مفعل' : 'الصوت مكتوم'}
            className={`p-2.5 rounded-2xl border transition-all cursor-pointer ${
              soundEnabled
                ? 'bg-white/[0.05] hover:bg-white/[0.1] border-white/10 text-emerald-300'
                : 'bg-red-500/10 border-red-500/30 text-red-400'
            }`}
          >
            {soundEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
          </button>

          {/* زر تفعيل المايكروفون السريع */}
          {!micPermissionGranted && (
            <button
              onClick={() => setPermissionModal({ open: true, type: 'mic', status: 'prompt' })}
              className="hidden sm:flex items-center gap-1.5 px-3 py-2 rounded-2xl bg-amber-500/15 hover:bg-amber-500/25 border border-amber-400/30 text-amber-300 text-xs font-bold transition-all cursor-pointer"
              title="تفعيل إذن المايكروفون والكاميرا"
            >
              <ShieldCheck className="w-4 h-4" />
              <span>تفعيل المايك</span>
            </button>
          )}

          {/* زر المتواجدين */}
          <button
            onClick={() => setShowUsersSidebar(!showUsersSidebar)}
            className="flex items-center gap-1.5 px-3 py-2 rounded-2xl bg-white/[0.06] hover:bg-white/[0.12] border border-white/10 text-xs font-bold transition-all active:scale-95 cursor-pointer"
          >
            <Users className="w-4 h-4 text-emerald-400" />
            <span className="hidden sm:inline">المتواجدين</span>
            <span className="px-1.5 py-0.5 rounded-lg bg-emerald-500/20 text-emerald-300 text-[10px] font-black">
              {users.length}
            </span>
          </button>

          {/* زر لوحة الأونر والـ 56 أمر */}
          <button
            onClick={() => setShowOwnerModal(true)}
            className={`p-2.5 rounded-2xl border transition-all active:scale-95 cursor-pointer ${
              isOwner
                ? 'bg-amber-400/20 border-amber-400/50 text-amber-300 shadow-[0_0_20px_rgba(251,191,36,0.25)]'
                : 'bg-white/[0.05] border-white/10 text-gray-300 hover:text-white'
            }`}
            title="لوحة الأونر والأوامر الـ 56"
          >
            <Crown className="w-4 h-4" />
          </button>
        </div>
      </header>

      {/* غرفة المكالمات الصوتية المباشرة + الكاميرا الاختيارية */}
      <CallRoom
        deviceId={deviceId}
        userName={userName}
        mqttClient={mqttClientRef.current}
        soundEnabled={soundEnabled}
      />

      {/* الرسالة المثبتة (Pinned Message Banner) */}
      {pinnedMessage && (
        <div className="bg-white/[0.04] backdrop-blur-xl border-b border-amber-500/25 px-4 py-2 flex items-center justify-between text-xs z-20">
          <div className="flex items-center gap-2.5 truncate">
            <div className="p-1.5 rounded-xl bg-amber-500/20 text-amber-400">
              <Pin className="w-3.5 h-3.5 shrink-0" />
            </div>
            <div className="truncate">
              <span className="font-black text-amber-300 ml-1.5">{pinnedMessage.senderName}:</span>
              <span className="text-gray-200">{pinnedMessage.text || 'مرفق وسائط مثبت'}</span>
            </div>
          </div>
          {isOwner && (
            <button
              onClick={() => broadcastEvent({ eventType: 'PIN_MSG', msg: null })}
              className="text-gray-400 hover:text-red-400 p-1 rounded-lg hover:bg-white/5 transition-all cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      )}

      {/* منطقة الرسائل الرئيسية + القائمة الجانبية */}
      <div className="flex-1 flex overflow-hidden relative">
        <main
          className="flex-1 overflow-y-auto px-3 md:px-8 py-5 space-y-4 relative z-10"
          style={{
            backgroundImage: 'radial-gradient(rgba(255, 255, 255, 0.04) 1px, transparent 1px)',
            backgroundSize: '28px 28px'
          }}
        >
          {/* شارة معلومات الجلسة الذكية */}
          <div className="text-center my-2">
            <span className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-white/[0.04] border border-white/[0.08] text-gray-300 text-[11px] backdrop-blur-xl shadow-sm">
              <Sparkles className="w-3.5 h-3.5 text-emerald-400" />
              <span>الرسائل محفوظة أثناء تنقلك بين الصفحات • وتُمسح تلقائياً عند إغلاق المتصفح بالكامل</span>
            </span>
          </div>

          {messages.length === 0 && (
            <div className="h-[55vh] flex flex-col items-center justify-center text-center text-gray-400 space-y-3">
              <div className="w-20 h-20 rounded-3xl bg-white/[0.03] border border-white/[0.08] flex items-center justify-center shadow-inner">
                <MessageSquare className="w-9 h-9 text-emerald-400/50" />
              </div>
              <p className="text-base font-extrabold text-gray-200">أهلاً بك يا {userName} في واتاب Pro Max!</p>
              <p className="text-xs text-gray-400 max-w-sm leading-relaxed">
                استخدم <span className="text-amber-300 font-bold">@</span> لعمل منشن، أو اكتب <span className="text-emerald-400 font-bold">{aiPrefix}اوامر</span> لاستعراض 56 أمر أو اطلب من البوت تعديل أي شيء في الموقع!
              </p>
            </div>
          )}

          {messages.map((msg) => {
            const isMe = msg.senderId === deviceId;
            const isAI = Boolean(msg.isAI);
            const senderBadge = msg.senderBadge || userBadges[msg.senderId];
            const isMentioningMe =
              !isMe &&
              msg.text &&
              (msg.text.includes(`@${userName}`) || msg.text.includes('@الكل') || msg.text.includes('@all'));

            const avatarInitial = msg.senderName ? msg.senderName.trim().charAt(0) : '؟';

            return (
              <div
                key={msg.id}
                className={`flex items-end gap-2.5 ${isMe ? 'flex-row-reverse' : 'flex-row'} group transition-all`}
              >
                {/* أفاتار المستخدم Pro Max */}
                <div
                  onClick={() => !isMe && !isAI && insertMention(msg.senderName)}
                  title={!isMe ? `اضغط لعمل منشن لـ ${msg.senderName}` : undefined}
                  className={`w-9 h-9 rounded-2xl shrink-0 flex items-center justify-center font-black text-xs shadow-md border transition-transform group-hover:scale-105 ${
                    isAI
                      ? 'bg-gradient-to-tr from-indigo-600 to-purple-500 border-amber-400/50 text-white'
                      : isMe
                      ? `bg-gradient-to-tr ${themeStyles.accent} border-white/20 text-slate-950`
                      : 'bg-white/[0.07] border-white/15 text-emerald-300 cursor-pointer hover:border-emerald-400/50'
                  }`}
                >
                  {isAI ? '🤖' : avatarInitial}
                </div>

                {/* فقاعة الرسالة */}
                <div
                  className={`max-w-[82%] md:max-w-[65%] rounded-3xl p-3.5 relative border transition-all duration-200 ${
                    isAI
                      ? 'bg-gradient-to-br from-indigo-950/90 via-purple-950/85 to-slate-950/95 border-amber-400/40 text-white shadow-[0_10px_30px_rgba(139,92,246,0.25)]'
                      : isMentioningMe
                      ? 'bg-gradient-to-br from-amber-950/90 to-slate-900/95 border-amber-400 ring-2 ring-amber-400/50 text-white shadow-[0_0_25px_rgba(251,191,36,0.3)]'
                      : isMe
                      ? `${themeStyles.bubbleMe} text-white rounded-br-lg`
                      : 'bg-white/[0.06] backdrop-blur-2xl border-white/[0.1] text-gray-100 rounded-bl-lg shadow-[0_8px_25px_rgba(0,0,0,0.25)]'
                  }`}
                >
                  {/* رأس الرسالة */}
                  <div className="flex items-center justify-between gap-3 mb-1.5">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span
                        onClick={() => !isMe && !isAI && insertMention(msg.senderName)}
                        className={`text-xs font-extrabold cursor-pointer hover:underline ${
                          isAI ? 'text-amber-300' : isMe ? 'text-white/95' : 'text-emerald-300'
                        }`}
                      >
                        {msg.senderName}
                      </span>
                      {msg.isOwner && (
                        <span className="px-1.5 py-0.5 text-[9px] font-black rounded-md bg-amber-400 text-slate-950 flex items-center gap-0.5">
                          <Crown className="w-2.5 h-2.5" /> أونر
                        </span>
                      )}
                      {senderBadge && (
                        <span className="px-1.5 py-0.5 text-[9px] font-bold rounded-md bg-white/15 text-amber-200 border border-white/10">
                          {senderBadge}
                        </span>
                      )}
                    </div>

                    {/* أزرار التفاعل السريع مع الرسالة */}
                    <div className="flex items-center gap-1 opacity-80 md:opacity-0 group-hover:opacity-100 transition-opacity">
                      {msg.text && (
                        <button
                          onClick={() => copyMessageText(msg)}
                          className="p-1 rounded-lg hover:bg-black/25 text-gray-200 cursor-pointer"
                          title="نسخ النص"
                        >
                          {copiedMsgId === msg.id ? <Check className="w-3.5 h-3.5 text-emerald-300" /> : <Copy className="w-3.5 h-3.5" />}
                        </button>
                      )}
                      <button
                        onClick={() => setActiveReactionMsgId(activeReactionMsgId === msg.id ? null : msg.id)}
                        className="p-1 rounded-lg hover:bg-black/25 text-gray-200 cursor-pointer"
                        title="تفاعل بإيموجي"
                      >
                        <Smile className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => setReplyingTo(msg)}
                        className="p-1 rounded-lg hover:bg-black/25 text-gray-200 cursor-pointer"
                        title="رد على الرسالة"
                      >
                        <Reply className="w-3.5 h-3.5" />
                      </button>
                      {isOwner && (
                        <>
                          <button
                            onClick={() => broadcastEvent({ eventType: 'PIN_MSG', msg })}
                            className="p-1 rounded-lg hover:bg-black/25 text-amber-300 cursor-pointer"
                            title="تثبيت الرسالة"
                          >
                            <Pin className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => broadcastEvent({ eventType: 'DELETE_MSG', msgId: msg.id })}
                            className="p-1 rounded-lg hover:bg-black/25 text-red-300 cursor-pointer"
                            title="حذف للجميع"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </>
                      )}
                    </div>
                  </div>

                  {/* اقتباس الرد */}
                  {msg.replyTo && (
                    <div className="mb-2 p-2.5 rounded-2xl bg-black/30 border-r-4 border-emerald-400 text-xs">
                      <span className="font-bold text-emerald-300 block">{msg.replyTo.senderName}</span>
                      <span className="text-gray-300 line-clamp-1">{msg.replyTo.text || 'مرفق وسائط'}</span>
                    </div>
                  )}

                  {/* الوسائط المرفقة */}
                  {msg.mediaUrl && msg.mediaType === 'image' && (
                    <div className="relative group/img mb-2 overflow-hidden rounded-2xl border border-white/10 bg-black/30">
                      <img
                        src={msg.mediaUrl}
                        alt="صورة"
                        onClick={() => setLightboxImage(msg.mediaUrl!)}
                        className="rounded-2xl max-h-72 w-auto object-cover cursor-zoom-in transition-transform duration-300 group-hover/img:scale-[1.02]"
                      />
                      <button
                        onClick={() => setLightboxImage(msg.mediaUrl!)}
                        className="absolute bottom-2 left-2 p-1.5 rounded-xl bg-black/60 backdrop-blur-md text-white opacity-0 group-hover/img:opacity-100 transition-opacity cursor-pointer"
                      >
                        <ZoomIn className="w-4 h-4" />
                      </button>
                    </div>
                  )}

                  {msg.mediaUrl && msg.mediaType === 'video' && (
                    <video
                      src={msg.mediaUrl}
                      controls
                      playsInline
                      className="rounded-2xl max-h-72 w-full mb-2 border border-white/10 bg-black"
                    />
                  )}

                  {msg.mediaUrl && msg.mediaType === 'audio' && (
                    <div className="my-1.5 p-2 rounded-2xl bg-black/25 border border-white/10">
                      <audio src={msg.mediaUrl} controls className="w-56 md:w-64 h-10" />
                    </div>
                  )}

                  {/* نص الرسالة */}
                  {msg.text && (
                    <p className={`${fontSizeClass} leading-relaxed whitespace-pre-wrap break-words select-text font-medium`}>
                      {renderFormattedText(msg.text)}
                    </p>
                  )}

                  {/* شريط اختيار الإيموجي السريع */}
                  {activeReactionMsgId === msg.id && (
                    <div className="flex items-center gap-1.5 mt-2.5 p-1.5 rounded-2xl bg-slate-950/95 border border-white/15 w-fit shadow-2xl">
                      {QUICK_REACTIONS.map(em => (
                        <button
                          key={em}
                          onClick={() => {
                            broadcastEvent({ eventType: 'REACTION', msgId: msg.id, emoji: em, userName });
                            setActiveReactionMsgId(null);
                          }}
                          className="hover:scale-125 transition-transform text-base px-1.5 cursor-pointer"
                        >
                          {em}
                        </button>
                      ))}
                    </div>
                  )}

                  {/* عرض التفاعلات */}
                  {msg.reactions && Object.keys(msg.reactions).length > 0 && (
                    <div className="flex flex-wrap gap-1.5 mt-2">
                      {Object.entries(msg.reactions).map(([emoji, reactors]) => {
                        if (!reactors || reactors.length === 0) return null;
                        return (
                          <button
                            key={emoji}
                            onClick={() => broadcastEvent({ eventType: 'REACTION', msgId: msg.id, emoji, userName })}
                            className="px-2.5 py-0.5 rounded-full bg-black/35 hover:bg-black/50 border border-white/15 text-xs flex items-center gap-1 transition-all cursor-pointer"
                            title={reactors.join('، ')}
                          >
                            <span>{emoji}</span>
                            <span className="text-[10px] font-black text-emerald-300">{reactors.length}</span>
                          </button>
                        );
                      })}
                    </div>
                  )}

                  {/* وقت الرسالة وعلامة القراءة */}
                  <div className="flex items-center justify-end gap-1 mt-1.5 text-[10px] text-white/60">
                    <span>
                      {new Date(msg.timestamp).toLocaleTimeString('ar-SA', {
                        hour: '2-digit',
                        minute: '2-digit'
                      })}
                    </span>
                    {isMe && <CheckCheck className="w-3.5 h-3.5 text-emerald-300" />}
                  </div>
                </div>
              </div>
            );
          })}

          {/* مؤشر "يكتب الآن..." و"البوت يفكر..." */}
          {(Object.keys(typingUsers).length > 0 || aiLoading) && (
            <div className="flex items-center gap-2.5 text-xs text-emerald-300 bg-white/[0.05] backdrop-blur-xl px-4 py-2 rounded-full w-fit border border-emerald-500/25 shadow-lg">
              <RefreshCw className="w-3.5 h-3.5 animate-spin" />
              {aiLoading ? (
                <span className="font-bold">🤖 ذكاء واتاب ينفذ طلبك الآن...</span>
              ) : (
                <span className="font-semibold">
                  {Object.values(typingUsers)
                    .map(u => `${u.name} (${u.action})`)
                    .join(' ، ')}
                </span>
              )}
            </div>
          )}

          <div ref={messagesEndRef} />
        </main>

        {/* القائمة الجانبية للمتصلين (Pro Max Glass Drawer) */}
        {showUsersSidebar && (
          <aside className="w-80 bg-[#060f0c]/95 backdrop-blur-2xl border-r border-white/10 flex flex-col z-30 absolute md:static inset-y-0 left-0 shadow-[0_0_50px_rgba(0,0,0,0.8)]">
            <div className="p-4 border-b border-white/10 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="font-black text-sm flex items-center gap-2 text-emerald-300">
                  <Users className="w-4 h-4" />
                  <span>الأعضاء المسجلون ({users.length})</span>
                </h2>
                <button
                  onClick={() => setShowUsersSidebar(false)}
                  className="text-gray-400 hover:text-white p-1.5 rounded-xl hover:bg-white/5 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <input
                type="text"
                value={userSearchQuery}
                onChange={(e) => setUserSearchQuery(e.target.value)}
                placeholder="ابحث عن عضو..."
                className="w-full px-3 py-2 rounded-xl bg-black/40 border border-white/10 text-xs text-white placeholder-gray-500 focus:outline-none focus:border-emerald-400"
              />
            </div>

            <div className="flex-1 overflow-y-auto p-3 space-y-2">
              {filteredSidebarUsers.map((u) => (
                <div
                  key={u.deviceId}
                  className="p-3 rounded-2xl bg-white/[0.04] border border-white/[0.07] flex items-center justify-between hover:bg-white/[0.08] transition-all"
                >
                  <div className="flex items-center gap-2.5 truncate">
                    <span
                      className={`w-2.5 h-2.5 rounded-full shrink-0 ${
                        u.online ? 'bg-emerald-400 shadow-[0_0_10px_#34d399]' : 'bg-gray-600'
                      }`}
                    />
                    <div className="truncate">
                      <div className="flex items-center gap-1.5">
                        <span className="text-xs font-extrabold text-white truncate">{u.name}</span>
                        {u.isOwner && <Crown className="w-3.5 h-3.5 text-amber-400 shrink-0" />}
                      </div>
                      <span className="text-[10px] text-gray-400 block">
                        {u.online ? '🟢 متصل الآن' : '⚪ مغلق المتصفح'}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-1">
                    <button
                      onClick={() => {
                        insertMention(u.name);
                        setShowUsersSidebar(false);
                      }}
                      className="text-[10px] px-2.5 py-1 rounded-xl bg-emerald-500/15 text-emerald-300 hover:bg-emerald-500/25 font-bold cursor-pointer"
                    >
                      @منشن
                    </button>
                    {isOwner && u.deviceId !== deviceId && (
                      <>
                        <button
                          onClick={() => broadcastEvent({ eventType: 'MUTE_USER', targetId: u.deviceId })}
                          className={`text-[10px] px-2 py-1 rounded-xl cursor-pointer ${
                            mutedIds.includes(u.deviceId)
                              ? 'bg-amber-500 text-black font-bold'
                              : 'bg-white/10 text-gray-300'
                          }`}
                        >
                          {mutedIds.includes(u.deviceId) ? 'فك' : 'كتم'}
                        </button>
                        <button
                          onClick={() => broadcastEvent({ eventType: 'KICK_USER', targetId: u.deviceId })}
                          className="text-[10px] px-2 py-1 rounded-xl bg-red-500/20 text-red-300 hover:bg-red-500/40 cursor-pointer"
                        >
                          طرد
                        </button>
                      </>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </aside>
        )}
      </div>

      {/* شريط الرد على رسالة */}
      {replyingTo && (
        <div className="bg-[#0b1f17]/95 backdrop-blur-xl border-t border-emerald-500/30 px-4 py-2 flex items-center justify-between text-xs z-20">
          <div className="truncate">
            <span className="text-emerald-400 font-black ml-1.5">الرد على {replyingTo.senderName}:</span>
            <span className="text-gray-300">{replyingTo.text || 'مرفق وسائط'}</span>
          </div>
          <button onClick={() => setReplyingTo(null)} className="text-gray-400 hover:text-white p-1 cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* نافذة المنشن التلقائية (@) */}
      {showMentionPopup && (
        <div className="absolute bottom-20 right-4 left-4 md:left-auto md:w-80 bg-[#071510]/95 backdrop-blur-2xl border border-emerald-500/35 rounded-3xl p-2.5 shadow-[0_20px_50px_rgba(0,0,0,0.8)] z-40 max-h-56 overflow-y-auto">
          <div className="text-[11px] font-black text-emerald-300 px-3 py-1.5 border-b border-white/10 mb-1 flex items-center justify-between">
            <span>🔔 اختر شخصاً لعمل منشن وتنبيهه:</span>
            <button onClick={() => setShowMentionPopup(false)} className="text-gray-400 hover:text-white">
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
          <button
            type="button"
            onClick={() => insertMention('الكل')}
            className="w-full text-right px-3 py-2 rounded-2xl hover:bg-amber-500/20 text-amber-300 font-black text-xs flex items-center justify-between transition-colors cursor-pointer"
          >
            <span>@الكل (تنبيه جميع الأعضاء 🔔)</span>
            <span className="text-[10px] bg-amber-400/20 px-2 py-0.5 rounded-lg">الكل</span>
          </button>
          {mentionCandidates.map(u => (
            <button
              key={u.deviceId}
              type="button"
              onClick={() => insertMention(u.name)}
              className="w-full text-right px-3 py-2 rounded-2xl hover:bg-white/10 text-white text-xs flex items-center justify-between transition-colors cursor-pointer"
            >
              <span className="font-bold">@{u.name}</span>
              <span className={`text-[10px] ${u.online ? 'text-emerald-400' : 'text-gray-500'}`}>
                {u.online ? '🟢 متصل' : '⚪ غير متصل'}
              </span>
            </button>
          ))}
        </div>
      )}

      {/* لوحة الإيموجي */}
      {showEmojiPicker && (
        <div className="bg-[#071410]/95 backdrop-blur-2xl border-t border-white/10 p-3 max-h-52 overflow-y-auto grid grid-cols-8 sm:grid-cols-12 md:grid-cols-16 gap-1.5 z-30">
          {EMOJI_LIST.map((em, idx) => (
            <button
              key={idx}
              type="button"
              onClick={() => setInputText(prev => prev + em)}
              className="text-xl hover:scale-125 transition-transform p-1.5 rounded-xl hover:bg-white/10 cursor-pointer"
            >
              {em}
            </button>
          ))}
        </div>
      )}

      {/* شريط الإدخال السفلي الزجاجي الفاخر (Pro Max Composer Dock) */}
      <footer className={`${themeStyles.header} backdrop-blur-2xl border-t px-2.5 md:px-6 py-2.5 z-20`}>
        <form onSubmit={handleSendMessage} className="max-w-6xl mx-auto flex items-center gap-1.5 md:gap-2">
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*,video/*"
            onChange={handleFileUpload}
            className="hidden"
          />

          {/* أزرار الوسائط والمنشن والإيموجي */}
          <div className="flex items-center gap-1 bg-white/[0.04] border border-white/[0.08] p-1 rounded-2xl">
            <button
              type="button"
              onClick={() => setShowEmojiPicker(!showEmojiPicker)}
              className="p-2 rounded-xl hover:bg-white/10 text-amber-300 transition-colors cursor-pointer"
              title="إيموجي"
            >
              <Smile className="w-5 h-5" />
            </button>

            <button
              type="button"
              onClick={() => {
                setInputText(prev => (prev.endsWith('@') ? prev : `${prev} @`.trimStart()));
                setMentionFilter('');
                setShowMentionPopup(true);
                inputFieldRef.current?.focus();
              }}
              className="p-2 rounded-xl hover:bg-white/10 text-amber-400 transition-colors cursor-pointer"
              title="منشن عضو (@)"
            >
              <AtSign className="w-5 h-5" />
            </button>

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="p-2 rounded-xl hover:bg-white/10 text-emerald-300 transition-colors cursor-pointer"
              title="إرفاق صورة أو فيديو"
            >
              <Paperclip className="w-5 h-5" />
            </button>

            <button
              type="button"
              onClick={() => openCamera('photo')}
              className="p-2 rounded-xl hover:bg-white/10 text-sky-300 transition-colors cursor-pointer"
              title="تصوير بالكاميرا"
            >
              <Camera className="w-5 h-5" />
            </button>

            <button
              type="button"
              onClick={() => openCamera('video')}
              className="hidden sm:flex p-2 rounded-xl hover:bg-white/10 text-purple-300 transition-colors cursor-pointer"
              title="تسجيل فيديو مباشر"
            >
              <Video className="w-5 h-5" />
            </button>
          </div>

          {/* زر استدعاء البوت الذكي السريع */}
          <button
            type="button"
            onClick={() => {
              setInputText(prev => (prev.startsWith(aiPrefix) ? prev : `${aiPrefix}${prev}`));
              inputFieldRef.current?.focus();
            }}
            className="hidden md:flex items-center gap-1 px-3 py-2.5 rounded-2xl bg-purple-500/15 hover:bg-purple-500/25 border border-purple-500/30 text-purple-300 text-xs font-extrabold transition-all shrink-0 cursor-pointer"
            title="اسأل ذكاء واتاب أو اطلب منه تعديل الموقع"
          >
            <Sparkles className="w-4 h-4" />
            <span>ذكاء واتاب</span>
          </button>

          {/* حقل الكتابة أو عداد التسجيل الصوتي */}
          {isRecordingAudio ? (
            <div className="flex-1 px-4 py-3 rounded-2xl bg-red-500/15 border border-red-500/40 flex items-center justify-between text-red-300 text-xs md:text-sm font-black animate-pulse">
              <div className="flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-red-500 animate-ping" />
                <span>🎤 جاري تسجيل الصوت... ({recordingSeconds} ثانية)</span>
              </div>
              <span className="text-[11px] text-white/80">اضغط زر الإيقاف للإرسال</span>
            </div>
          ) : (
            <input
              ref={inputFieldRef}
              type="text"
              value={inputText}
              onChange={(e) => handleInputChange(e.target.value)}
              placeholder={
                roomLocked && !isOwner
                  ? '🔒 الغرفة مقفلة من قِبل الأونر...'
                  : `اكتب رسالتك، أو @ للمنشن، أو ${aiPrefix} لأوامر الموقع والذكاء الاصطناعي...`
              }
              disabled={roomLocked && !isOwner}
              className={`flex-1 px-4 py-3 rounded-2xl bg-black/45 border border-white/15 text-white placeholder-gray-400 focus:outline-none ${themeStyles.ring} text-sm font-medium transition-all`}
            />
          )}

          {/* زر الإرسال أو التسجيل الصوتي */}
          {inputText.trim() ? (
            <button
              type="submit"
              className={`p-3.5 rounded-2xl bg-gradient-to-r ${themeStyles.accent} text-slate-950 font-black shadow-lg transition-all active:scale-90 cursor-pointer`}
            >
              <Send className="w-5 h-5" />
            </button>
          ) : (
            <button
              type="button"
              onClick={toggleAudioRecording}
              className={`p-3.5 rounded-2xl transition-all shadow-lg cursor-pointer ${
                isRecordingAudio
                  ? 'bg-red-500 text-white animate-bounce shadow-[0_0_20px_rgba(239,68,68,0.6)]'
                  : 'bg-white/[0.08] hover:bg-white/[0.15] border border-white/10 text-emerald-400'
              }`}
              title={isRecordingAudio ? 'إيقاف وإرسال التسجيل' : 'تسجيل رسالة صوتية'}
            >
              {isRecordingAudio ? <StopCircle className="w-5 h-5" /> : <Mic className="w-5 h-5" />}
            </button>
          )}
        </form>
      </footer>

      {/* عارض الصور بالحجم الكامل (Pro Max Lightbox) */}
      {lightboxImage && (
        <div
          onClick={() => setLightboxImage(null)}
          className="fixed inset-0 bg-black/90 backdrop-blur-2xl z-50 flex flex-col items-center justify-center p-4"
        >
          <div className="flex items-center gap-3 mb-4">
            <a
              href={lightboxImage}
              download={`whatapp_${Date.now()}.jpg`}
              onClick={(e) => e.stopPropagation()}
              className="px-4 py-2 rounded-2xl bg-emerald-500 text-slate-950 font-black text-xs flex items-center gap-1.5 shadow-lg"
            >
              <Download className="w-4 h-4" /> تحميل الصورة
            </a>
            <button
              onClick={() => setLightboxImage(null)}
              className="px-4 py-2 rounded-2xl bg-white/10 hover:bg-white/20 text-white font-bold text-xs flex items-center gap-1 cursor-pointer"
            >
              <X className="w-4 h-4" /> إغلاق
            </button>
          </div>
          <img
            src={lightboxImage}
            alt="عرض كامل"
            onClick={(e) => e.stopPropagation()}
            className="max-h-[82vh] max-w-[94vw] rounded-3xl border border-white/15 shadow-2xl object-contain"
          />
        </div>
      )}

      {/* نافذة الكاميرا المباشرة */}
      {showCameraModal && (
        <div className="fixed inset-0 bg-black/85 backdrop-blur-2xl flex items-center justify-center p-4 z-50">
          <div className="bg-[#091813] border border-emerald-500/30 rounded-3xl p-4 w-full max-w-md space-y-4 shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 className="font-black text-sm text-emerald-300">
                {cameraMode === 'photo' ? '📸 التقاط صورة فورية' : '📹 تسجيل فيديو مباشر'}
              </h3>
              <button onClick={closeCamera} className="text-gray-400 hover:text-white cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>

            <video
              ref={videoPreviewRef}
              autoPlay
              muted
              playsInline
              className="w-full h-72 object-cover rounded-2xl bg-black border border-white/10"
            />

            <div className="flex justify-center">
              {cameraMode === 'photo' ? (
                <button
                  onClick={capturePhotoFromCamera}
                  className="px-6 py-3 rounded-2xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-sm shadow-lg cursor-pointer"
                >
                  التقاط وإرسال فوراً 📸
                </button>
              ) : (
                <button
                  onClick={toggleVideoCapture}
                  className={`px-6 py-3 rounded-2xl font-black text-sm shadow-lg cursor-pointer ${
                    isRecordingVideo ? 'bg-red-500 text-white animate-pulse' : 'bg-purple-500 text-white'
                  }`}
                >
                  {isRecordingVideo ? '⏹️ إيقاف وإرسال الفيديو' : '🔴 بدء تسجيل الفيديو'}
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* نافذة طلب إذن المايكروفون والكاميرا الذكية */}
      {permissionModal.open && (
        <div className="fixed inset-0 bg-black/85 backdrop-blur-2xl flex items-center justify-center p-4 z-50">
          <div className="bg-[#0a1813] border border-emerald-500/40 rounded-3xl p-6 w-full max-w-md space-y-4 shadow-2xl text-center">
            <div className="w-16 h-16 rounded-2xl bg-emerald-500/20 border border-emerald-400/40 flex items-center justify-center mx-auto text-emerald-300">
              {permissionModal.type === 'camera' ? <Camera className="w-8 h-8" /> : <Mic className="w-8 h-8" />}
            </div>

            <h3 className="text-lg font-black text-white">
              {permissionModal.status === 'prompt'
                ? '🎙️ السماح باستخدام المايكروفون والكاميرا'
                : '⚠️ تنبيه صلاحية المايكروفون / الكاميرا'}
            </h3>

            {permissionModal.status === 'prompt' ? (
              <p className="text-xs text-gray-300 leading-relaxed">
                يرغب موقع <b>واتاب</b> في استخدام المايكروفون لتسجيل الرسائل الصوتية والمكالمات. عند الضغط على الزر بالأسفل ستظهر لك نافذة من المتصفح، اختر منها <b>&quot;السماح / Allow&quot;</b>.
              </p>
            ) : (
              <div className="bg-red-500/10 border border-red-500/30 rounded-2xl p-3.5 text-xs text-red-200 space-y-2 text-right leading-relaxed">
                <p className="font-bold text-red-300">{permissionModal.errorMsg}</p>
                <p className="text-gray-300">
                  <b>طريقة التفعيل في ثوانٍ:</b><br />
                  1️⃣ اضغط على علامة القفل 🔒 أو الإعدادات بجانب رابط الموقع أعلى المتصفح.<br />
                  2️⃣ غيّر خيار <b>المايكروفون (Microphone)</b> و<b>الكاميرا</b> إلى <b>السماح (Allow)</b>.<br />
                  3️⃣ اضغط زر المحاولة بالأسفل.
                </p>
              </div>
            )}

            <div className="flex items-center gap-2 pt-2">
              <button
                onClick={async () => {
                  if (permissionModal.type === 'camera') {
                    setPermissionModal(prev => ({ ...prev, open: false }));
                    openCamera(cameraMode);
                  } else {
                    await startAudioRecordingNow();
                  }
                }}
                className="flex-1 py-3 rounded-2xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-xs shadow-lg cursor-pointer"
              >
                ✅ موافق، اطلب الإذن الآن
              </button>
              <button
                onClick={() => setPermissionModal(prev => ({ ...prev, open: false }))}
                className="px-4 py-3 rounded-2xl bg-white/10 hover:bg-white/20 text-gray-300 text-xs font-bold cursor-pointer"
              >
                إغلاق
              </button>
            </div>
          </div>
        </div>
      )}

      {/* لوحة الأونر وكتالوج الـ 56 أمر */}
      <OwnerModal
        show={showOwnerModal}
        onClose={() => setShowOwnerModal(false)}
        isOwner={isOwner}
        ownerPinInput={ownerPinInput}
        setOwnerPinInput={setOwnerPinInput}
        onUnlockOwner={() => {
          if (ownerPinInput === '9999') {
            setIsOwner(true);
            localStorage.setItem('whatapp_is_owner', 'true');
            setOwnerPinInput('');
            if (soundEnabledRef.current) playAppSound('celebrate');
          } else {
            alert('رمز الأونر غير صحيح!');
          }
        }}
        roomLocked={roomLocked}
        onToggleLock={() => broadcastEvent({ eventType: 'ROOM_LOCK', locked: !roomLocked })}
        onClearChat={() => broadcastEvent({ eventType: 'CLEAR_CHAT' })}
        onEmojiRain={(em) => broadcastEvent({ eventType: 'EMOJI_RAIN', emoji: em })}
        appTheme={appTheme}
        onChangeTheme={(th) => broadcastEvent({ eventType: 'THEME_CHANGE', theme: th })}
        aiEnabled={aiEnabled}
        setAiEnabled={setAiEnabled}
        aiPrefix={aiPrefix}
        setAiPrefix={setAiPrefix}
        openRouterKey={openRouterKey}
        setOpenRouterKey={setOpenRouterKey}
        onSaveSettings={() => {
          localStorage.setItem('whatapp_or_key', openRouterKey.trim());
          localStorage.setItem('whatapp_ai_prefix', aiPrefix.trim() || '!');
          setShowOwnerModal(false);
        }}
        onExecuteQuickCommand={(trigger) => {
          const cleanBody = trigger.startsWith('!') ? trigger.slice(1) : trigger;
          processUnifiedCommandOrAI(cleanBody);
        }}
      />
    </div>
  );
}
