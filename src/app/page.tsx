````tsx
"use client";

import React, { useState, useEffect, useRef, useCallback } from 'react';
import mqtt from 'mqtt';
import {
  Send, Mic, MicOff, Video, VideoOff, Paperclip, Smile, Users,
  Crown, Trash2, Lock, Unlock, Pin, Reply, X, Sparkles,
  Volume2, VolumeX, StopCircle, Radio, MessageSquare, AtSign,
  PhoneCall, PhoneOff, Minimize2, Maximize2, Layers, Zap
} from 'lucide-react';
import * as AI from './ai-helper';

const MQTT_URL = 'wss://broker.emqx.io:8084/mqtt';
const ROOM_TOPIC = 'whatapp_vercel_turbo_room_v6';
const CALL_TOPIC = 'whatapp_vercel_turbo_call_v6';
const SESSION_KEY = 'whatapp_browser_alive_v1';
const MSGS_KEY = 'whatapp_active_session_msgs_v1';
const RTC_CFG = { iceServers: [{ urls: 'stun:stun.l.google.com:19302' }, { urls: 'stun:stun1.l.google.com:19302' }] };

const EMOJIS: string[] = AI.EMOJI_LIST || ['😀','😂','🥹','😍','🔥','❤️','👑','✨','🎉','🌹','👍','🙏','😎','🥳','⚡','💎','🚀','☕'];
const REACTIONS: string[] = AI.QUICK_REACTIONS || ['❤️','😂','🔥','👍','👑'];

const BUILTIN_COMMANDS = [
  { trigger: '!ثيم_مظلم', desc: 'تحويل الموقع للثيم الأسود الملكي OLED' },
  { trigger: '!ثيم_اخضر', desc: 'تفعيل ثيم واتاب الزمردي الأصلي' },
  { trigger: '!ثيم_ذهبي', desc: 'تفعيل الثيم الذهبي الفاخر VIP' },
  { trigger: '!ثيم_بنفسجي', desc: 'تفعيل الثيم البنفسجي النيون' },
  { trigger: '!ثيم_احمر', desc: 'تفعيل الثيم الياقوتي الأحمر' },
  { trigger: '!ثيم_ازرق', desc: 'تفعيل الثيم الأزرق السيبراني' },
  { trigger: '!خط_كبير', desc: 'تكبير خط المحادثة للجميع' },
  { trigger: '!خط_عادي', desc: 'إرجاع حجم الخط للوضع الطبيعي' },
  { trigger: '!مطر', desc: 'إطلاق مطر احتفالي في الشاشة' },
  { trigger: '!قلوب', desc: 'إمطار الشاشة بالقلوب الحمراء' },
  { trigger: '!نار', desc: 'إشعال الشاشة بمؤثرات الحماس' },
  { trigger: '!تاج', desc: 'إمطار تيجان ملكية في الغرفة' },
  { trigger: '!فلوس', desc: 'إمطار دولارات وفلوس بالشاشة' },
  { trigger: '!ورد', desc: 'نثر الورود على جميع المتصلين' },
  { trigger: '!الماس', desc: 'إمطار ألماس متلألئ في الشاشة' },
  { trigger: '!صواريخ', desc: 'إطلاق صواريخ حماسية بالشاشة' },
  { trigger: '!مسح', desc: 'مسح وتنظيف سجل الشات بالكامل' },
  { trigger: '!قفل', desc: 'قفل الدردشة ومنع الكتابة مؤقتاً' },
  { trigger: '!فتح', desc: 'فتح الدردشة لجميع الأعضاء' },
  { trigger: '!طنة', desc: 'إرسال جرس تنبيه صوتي لكل المتواجدين' },
  { trigger: '!اعلان اهلاً بكم في واتاب', desc: 'بث شريط إعلاني عاجل أعلى الموقع' },
  { trigger: '!تثبيت حياكم الله جميعاً', desc: 'تثبيت رسالة هامة أعلى الشات' },
  { trigger: '!الغاء_تثبيت', desc: 'إزالة الرسالة المثبتة حالياً' },
  { trigger: '!احصائيات', desc: 'عرض إحصائيات الغرفة والمتصلين' },
  { trigger: '!الوقت', desc: 'عرض الوقت والتاريخ الحالي' },
  { trigger: '!ترحيب', desc: 'رسالة ترحيب ملكية مع مطر ورود' },
  { trigger: '!قهوة', desc: 'تقديم فنجان قهوة عربية للجميع' },
  { trigger: '!حظي', desc: 'قياس نسبة حظك اليوم بشكل تفاعلي' },
  { trigger: '!نرد', desc: 'رمي حجر النرد العشوائي (1 - 6)' },
  { trigger: '!عملة', desc: 'رمي العملة المعدنية (ملك أو كتابة)' },
  { trigger: '!نكتة', desc: 'طلب نكتة مضحكة من ذكاء واتاب' },
  { trigger: '!حكمة', desc: 'طلب حكمة ملهمة من ذكاء واتاب' },
  { trigger: '!لغز', desc: 'طرح لغز ذكي للأعضاء مع الحل' },
  { trigger: '!تحدي', desc: 'إطلاق تحدي تفاعلي سريع بالغرفة' },
  { trigger: '!شعر', desc: 'كتابة أبيات شعر فخمة بالذكاء الاصطناعي' },
  { trigger: '!هل_تعلم', desc: 'معلومة مدهشة وغريبة بالذكاء الاصطناعي' },
  { trigger: '!اذكار', desc: 'عرض ذكر أو دعاء يريح القلب' },
  { trigger: '!نصيحة', desc: 'نصيحة ذهبية سريعة من البوت' }
];

function loadSessionMsgs() {
  if (typeof window === 'undefined') return [];
  try {
    const alive = document.cookie.includes(`${SESSION_KEY}=1`) || sessionStorage.getItem(SESSION_KEY) === '1';
    document.cookie = `${SESSION_KEY}=1; path=/; SameSite=Lax`;
    sessionStorage.setItem(SESSION_KEY, '1');
    if (!alive) { localStorage.removeItem(MSGS_KEY); sessionStorage.removeItem(MSGS_KEY); return []; }
    const raw = sessionStorage.getItem(MSGS_KEY) || localStorage.getItem(MSGS_KEY);
    return raw ? JSON.parse(raw).slice(-80) : [];
  } catch { return []; }
}

function saveSessionMsgs(msgs: any[]) {
  if (typeof window === 'undefined') return;
  try {
    document.cookie = `${SESSION_KEY}=1; path=/; SameSite=Lax`;
    sessionStorage.setItem(SESSION_KEY, '1');
    const str = JSON.stringify(msgs.slice(-80));
    sessionStorage.setItem(MSGS_KEY, str);
    localStorage.setItem(MSGS_KEY, str);
  } catch {}
}

function LiveCallStage({ deviceId, userName, mqttClient, soundOn }: any) {
  const [inCall, setInCall] = useState(false);
  const [mini, setMini] = useState(false);
  const [micMuted, setMicMuted] = useState(false);
  const [camOn, setCamOn] = useState(false);
  const [spkMuted, setSpkMuted] = useState(false);
  const [peers, setPeers] = useState<Record<string, any>>({});
  const [callerBanner, setCallerBanner] = useState<string | null>(null);
  const [zoomPeer, setZoomPeer] = useState<string | null>(null);

  const audioStreamRef = useRef<MediaStream | null>(null);
  const camStreamRef = useRef<MediaStream | null>(null);
  const localVideoRef = useRef<HTMLVideoElement | null>(null);
  const pcsRef = useRef<Record<string, RTCPeerConnection>>({});
  const frameTimerRef = useRef<any>(null);

  const pubCall = useCallback((payload: any) => {
    if (mqttClient?.connected) {
      mqttClient.publish(CALL_TOPIC, JSON.stringify({ ...payload, senderId: deviceId, senderName: userName }));
    }
  }, [mqttClient, deviceId, userName]);

  const makePeerConn = useCallback((tid: string, tname: string, init: boolean) => {
    if (pcsRef.current[tid]) return pcsRef.current[tid];
    const pc = new RTCPeerConnection(RTC_CFG);
    pcsRef.current[tid] = pc;
    audioStreamRef.current?.getTracks().forEach(t => pc.addTrack(t, audioStreamRef.current!));
    camStreamRef.current?.getTracks().forEach(t => pc.addTrack(t, camStreamRef.current!));
    pc.onicecandidate = e => { if (e.candidate) pubCall({ type: 'ICE', targetId: tid, candidate: e.candidate }); };
    pc.ontrack = e => {
      if (e.streams?.[0]) {
        setPeers(p => ({ ...p, [tid]: { ...(p[tid] || { peerId: tid, name: tname }), stream: e.streams[0], lastSeen: Date.now() } }));
      }
    };
    if (init) {
      pc.createOffer().then(o => pc.setLocalDescription(o).then(() => pubCall({ type: 'OFFER', targetId: tid, sdp: o }))).catch(() => {});
    }
    return pc;
  }, [pubCall]);

  useEffect(() => {
    if (!mqttClient) return;
    try { mqttClient.subscribe(CALL_TOPIC); } catch {}
    const onMessage = async (topic: string, buf: Buffer) => {
      if (topic !== CALL_TOPIC) return;
      try {
        const d = JSON.parse(buf.toString());
        if (!d || d.senderId === deviceId) return;
        if (d.type === 'JOIN' || d.type === 'PRESENCE') {
          if (!inCall && d.type === 'JOIN') { setCallerBanner(d.senderName); if (soundOn) AI.playAppSound?.('mention'); }
          if (inCall) {
            setPeers(p => ({ ...p, [d.senderId]: { ...(p[d.senderId] || {}), peerId: d.senderId, name: d.senderName, camOn: d.camOn, micMuted: d.micMuted, lastSeen: Date.now() } }));
            if (!pcsRef.current[d.senderId]) makePeerConn(d.senderId, d.senderName, d.type === 'JOIN');
          }
        } else if (d.type === 'CAM_FRAME' && inCall) {
          setPeers(p => ({
            ...p,
            [d.senderId]: { ...(p[d.senderId] || { peerId: d.senderId, name: d.senderName }), name: d.senderName, camOn: true, frame: d.frame, micMuted: d.micMuted, lastSeen: Date.now() }
          }));
        } else if (d.type === 'CAM_OFF' && inCall) {
          setPeers(p => p[d.senderId] ? { ...p, [d.senderId]: { ...p[d.senderId], camOn: false, frame: null } } : p);
        } else if (d.type === 'LEAVE') {
          pcsRef.current[d.senderId]?.close(); delete pcsRef.current[d.senderId];
          setPeers(p => { const c = { ...p }; delete c[d.senderId]; return c; });
        } else if (d.type === 'OFFER' && inCall && d.targetId === deviceId) {
          const pc = makePeerConn(d.senderId, d.senderName, false);
          await pc.setRemoteDescription(new RTCSessionDescription(d.sdp));
          const ans = await pc.createAnswer(); await pc.setLocalDescription(ans);
          pubCall({ type: 'ANSWER', targetId: d.senderId, sdp: ans });
        } else if (d.type === 'ANSWER' && inCall && d.targetId === deviceId) {
          await pcsRef.current[d.senderId]?.setRemoteDescription(new RTCSessionDescription(d.sdp));
        } else if (d.type === 'ICE' && inCall && d.targetId === deviceId && d.candidate) {
          await pcsRef.current[d.senderId]?.addIceCandidate(new RTCIceCandidate(d.candidate));
        }
      } catch {}
    };
    mqttClient.on('message', onMessage);
    return () => { mqttClient.removeListener('message', onMessage); };
  }, [mqttClient, deviceId, inCall, soundOn, makePeerConn, pubCall]);

  useEffect(() => {
    if (!inCall) return;
    const iv = setInterval(() => pubCall({ type: 'PRESENCE', camOn, micMuted }), 2200);
    return () => clearInterval(iv);
  }, [inCall, camOn, micMuted, pubCall]);

  const joinCall = async () => {
    try {
      AI.unlockAudioEngine?.();
      audioStreamRef.current = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true }, video: false });
      setInCall(true); setCallerBanner(null);
      pubCall({ type: 'JOIN', camOn: false, micMuted: false });
    } catch { alert('يرجى السماح للمايكروفون من أيقونة القفل 🔒 أعلى المتصفح.'); }
  };

  const leaveCall = () => {
    pubCall({ type: 'LEAVE' });
    if (frameTimerRef.current) clearInterval(frameTimerRef.current);
    Object.values(pcsRef.current).forEach(pc => pc.close()); pcsRef.current = {};
    audioStreamRef.current?.getTracks().forEach(t => t.stop()); audioStreamRef.current = null;
    camStreamRef.current?.getTracks().forEach(t => t.stop()); camStreamRef.current = null;
    setPeers({}); setInCall(false); setCamOn(false); setMicMuted(false); setZoomPeer(null);
  };

  const toggleCamera = async () => {
    if (!camOn) {
      try {
        const vs = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user', width: 320, height: 240 } });
        camStreamRef.current = vs;
        setCamOn(true);
        setTimeout(() => {
          if (localVideoRef.current) { localVideoRef.current.srcObject = vs; localVideoRef.current.play().catch(() => {}); }
        }, 80);
        if (frameTimerRef.current) clearInterval(frameTimerRef.current);
        frameTimerRef.current = setInterval(() => {
          if (!localVideoRef.current) return;
          const v = localVideoRef.current;
          if (v.readyState >= 2) {
            const c = document.createElement('canvas'); c.width = 240; c.height = 180;
            c.getContext('2d')?.drawImage(v, 0, 0, 240, 180);
            pubCall({ type: 'CAM_FRAME', frame: c.toDataURL('image/jpeg', 0.5), micMuted });
          }
        }, 280);
      } catch { alert('يرجى السماح للكاميرا من أيقونة القفل 🔒 أعلى المتصفح.'); }
    } else {
      if (frameTimerRef.current) clearInterval(frameTimerRef.current);
      camStreamRef.current?.getTracks().forEach(t => t.stop()); camStreamRef.current = null;
      setCamOn(false); pubCall({ type: 'CAM_OFF' });
    }
  };

  return (
    <div className="bg-black/45 backdrop-blur-xl border-b border-white/10 px-4 py-2 z-20 transition-all">
      <div className="flex items-center justify-between text-xs">
        <div className="flex items-center gap-2">
          <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping" />
          <PhoneCall className="w-3.5 h-3.5 text-emerald-400" />
          <span className="font-extrabold text-gray-100">مسرح الصوت والكاميرا المباشر</span>
          {callerBanner && !inCall && (
            <span className="px-2.5 py-0.5 rounded-full bg-amber-400 text-slate-950 font-black animate-bounce">
              🔔 {callerBanner} فتح مكالمة جماعية!
            </span>
          )}
        </div>
        {!inCall ? (
          <button onClick={joinCall} className="px-3.5 py-1.5 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-400 text-slate-950 font-black text-xs flex items-center gap-1.5 shadow-lg cursor-pointer">
            <PhoneCall className="w-3.5 h-3.5" /> انضمام للمكالمة
          </button>
        ) : (
          <div className="flex items-center gap-1.5 flex-wrap">
            <button onClick={() => { const n = !micMuted; audioStreamRef.current?.getAudioTracks().forEach(t => { t.enabled = !n; }); setMicMuted(n); }} className={`px-2.5 py-1 rounded-xl text-[11px] font-bold cursor-pointer ${micMuted ? 'bg-red-500 text-white' : 'bg-white/10 text-emerald-300'}`}>
              {micMuted ? <MicOff className="w-3.5 h-3.5 inline" /> : <Mic className="w-3.5 h-3.5 inline" />} {micMuted ? 'مكتوم' : 'المايك'}
            </button>
            <button onClick={toggleCamera} className={`px-2.5 py-1 rounded-xl text-[11px] font-bold cursor-pointer ${camOn ? 'bg-amber-400 text-slate-950 shadow-[0_0_15px_rgba(251,191,36,0.5)]' : 'bg-white/10 text-sky-300'}`}>
              {camOn ? <Video className="w-3.5 h-3.5 inline" /> : <VideoOff className="w-3.5 h-3.5 inline" />} {camOn ? 'إغلاق الكاميرا' : 'فتح الكاميرا 📷'}
            </button>
            <button onClick={() => setSpkMuted(!spkMuted)} className="p-1.5 rounded-xl bg-white/10 cursor-pointer">
              {spkMuted ? <VolumeX className="w-3.5 h-3.5 text-red-400" /> : <Volume2 className="w-3.5 h-3.5 text-emerald-300" />}
            </button>
            <button onClick={() => setMini(!mini)} className="p-1.5 rounded-xl bg-white/10 cursor-pointer">
              {mini ? <Maximize2 className="w-3.5 h-3.5" /> : <Minimize2 className="w-3.5 h-3.5" />}
            </button>
            <button onClick={leaveCall} className="px-3 py-1 rounded-xl bg-red-500 text-white font-black text-[11px] cursor-pointer">
              <PhoneOff className="w-3.5 h-3.5 inline" /> خروج
            </button>
          </div>
        )}
      </div>

      {inCall && !mini && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 mt-2.5">
          <div className="relative h-28 sm:h-32 rounded-2xl bg-black/70 border border-emerald-500/40 flex items-center justify-center overflow-hidden shadow-lg">
            <video ref={localVideoRef} autoPlay muted playsInline className={`w-full h-full object-cover ${camOn ? 'block' : 'hidden'}`} />
            {!camOn && <div className="w-12 h-12 rounded-2xl bg-emerald-500/20 text-emerald-300 flex items-center justify-center font-black text-lg">{userName.charAt(0)}</div>}
            <span className="absolute bottom-1.5 right-2 text-[10px] font-bold bg-black/75 px-2 py-0.5 rounded-lg border border-white/10">{userName} (أنت) {camOn && '📷'}</span>
          </div>

          {Object.values(peers).map((p: any) => (
            <div key={p.peerId} onClick={() => p.frame && setZoomPeer(zoomPeer === p.peerId ? null : p.peerId)} className={`relative ${zoomPeer === p.peerId ? 'col-span-2 sm:col-span-3 h-64' : 'h-28 sm:h-32'} rounded-2xl bg-black/70 border border-amber-400/30 flex items-center justify-center overflow-hidden cursor-pointer transition-all`}>
              {p.stream && <audio autoPlay muted={spkMuted} ref={el => { if (el && el.srcObject !== p.stream) el.srcObject = p.stream; }} />}
              {p.camOn && p.frame ? (
                <img src={p.frame} alt={p.name} className="w-full h-full object-cover" />
              ) : (
                <div className="w-12 h-12 rounded-2xl bg-teal-500/20 text-teal-300 flex items-center justify-center font-black text-lg">{p.name?.charAt(0)}</div>
              )}
              <span className="absolute bottom-1.5 right-2 text-[10px] font-bold bg-black/75 px-2 py-0.5 rounded-lg border border-white/10">
                {p.name} {p.camOn ? '🟢 كاميرا مفتوحة (اضغط للتكبير)' : '🎙️ صوت'}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export default function WhatApp() {
  const [deviceId, setDeviceId] = useState('');
  const [userName, setUserName] = useState('');
  const [tempName, setTempName] = useState('');
  const [isRegistered, setIsRegistered] = useState(false);
  const [messages, setMessages] = useState<any[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [inputText, setInputText] = useState('');
  const [replyingTo, setReplyingTo] = useState<any>(null);
  const [pinnedMessage, setPinnedMessage] = useState<any>(null);
  const [users, setUsers] = useState<any[]>([]);
  const [showUsers, setShowUsers] = useState(false);
  const [showEmoji, setShowEmoji] = useState(false);
  const [reactMsgId, setReactMsgId] = useState<string | null>(null);
  const [lightbox, setLightbox] = useState<string | null>(null);
  const [showMentions, setShowMentions] = useState(false);
  const [soundOn, setSoundOn] = useState(true);
  const [isOwner, setIsOwner] = useState(false);
  const [showOwner, setShowOwner] = useState(false);
  const [activeSlide, setActiveSlide] = useState<0 | 1 | 2 | 3>(0);
  const [pinInput, setPinInput] = useState('');
  const [locked, setLocked] = useState(false);
  const [theme, setTheme] = useState<'emerald'|'gold'|'dark'|'purple'|'red'|'blue'>('emerald');
  const [bgColor, setBgColor] = useState('');
  const [siteTitle, setSiteTitle] = useState('whatapp');
  const [fontSize, setFontSize] = useState<'normal'|'large'|'small'>('normal');
  const [aiPrefix, setAiPrefix] = useState('!');
  const [orKey, setOrKey] = useState('');
  const [aiLoading, setAiLoading] = useState(false);
  const [alertText, setAlertText] = useState<string | null>(null);
  const [rain, setRain] = useState<any[]>([]);
  const [recAudio, setRecAudio] = useState(false);
  const [mqttOk, setMqttOk] = useState(false);

  const mqttRef = useRef<any>(null);
  const endRef = useRef<HTMLDivElement | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);
  const recRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const seenRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    const id = localStorage.getItem('whatapp_device_id') || ('dev_' + Math.random().toString(36).slice(2, 10));
    localStorage.setItem('whatapp_device_id', id); setDeviceId(id);
    const n = localStorage.getItem('whatapp_user_name'); if (n) { setUserName(n); setIsRegistered(true); }
    if (localStorage.getItem('whatapp_is_owner') === 'true') setIsOwner(true);
    setOrKey(localStorage.getItem('whatapp_or_key') || '');
    setAiPrefix(localStorage.getItem('whatapp_ai_prefix') || '!');
    setTheme((localStorage.getItem('whatapp_theme') as any) || 'emerald');
    const saved = loadSessionMsgs();
    saved.forEach((m: any) => seenRef.current.add(m.id));
    setMessages(saved); setLoaded(true);
  }, []);

  useEffect(() => { if (loaded) saveSessionMsgs(messages); }, [messages, loaded]);

  const addMsg = useCallback((m: any, myName?: string, myId?: string) => {
    if (!m?.id || seenRef.current.has(m.id)) return;
    seenRef.current.add(m.id);
    setMessages(p => [...p, m].slice(-80));
    if (m.senderId !== myId) {
      const mentioned = (myName && m.text?.includes(`@${myName}`)) || m.text?.includes('@الكل');
      const hidden = typeof document !== 'undefined' && (document.hidden || !document.hasFocus());
      if (mentioned) { if (soundOn) AI.playAppSound?.('mention'); AI.triggerDesktopNotification?.(`🔔 منشن من ${m.senderName}`, m.text); }
      else if (hidden) { if (soundOn) AI.playAppSound?.('receive_bg'); AI.triggerDesktopNotification?.(`💬 ${m.senderName}`, m.text || 'مرفق'); }
      else if (soundOn) AI.playAppSound?.('receive');
    }
    setTimeout(() => endRef.current?.scrollIntoView({ behavior: 'smooth' }), 60);
  }, [soundOn]);

  const onEvent = useCallback((d: any) => {
    if (!d?.eventType) return;
    if (d.eventType === 'CHAT_MSG') addMsg(d.payload, userName, deviceId);
    else if (d.eventType === 'REACTION') setMessages(p => p.map(m => m.id !== d.msgId ? m : { ...m, reactions: { ...m.reactions, [d.emoji]: (m.reactions?.[d.emoji] || []).includes(d.userName) ? m.reactions[d.emoji].filter((u: string) => u !== d.userName) : [...(m.reactions?.[d.emoji] || []), d.userName] } }));
    else if (d.eventType === 'CLEAR_CHAT') { setMessages([]); setPinnedMessage(null); sessionStorage.removeItem(MSGS_KEY); localStorage.removeItem(MSGS_KEY); }
    else if (d.eventType === 'DELETE_MSG') setMessages(p => p.filter(m => m.id !== d.msgId));
    else if (d.eventType === 'PIN_MSG') setPinnedMessage(d.msg);
    else if (d.eventType === 'ROOM_LOCK') setLocked(Boolean(d.locked));
    else if (d.eventType === 'THEME_CHANGE' && d.theme) { setTheme(d.theme); localStorage.setItem('whatapp_theme', d.theme); setBgColor(''); }
    else if (d.eventType === 'BG_CHANGE') setBgColor(d.color || '');
    else if (d.eventType === 'TITLE_CHANGE' && d.title) setSiteTitle(d.title);
    else if (d.eventType === 'FONT_CHANGE' && d.size) setFontSize(d.size);
    else if (d.eventType === 'RING_ALL') { if (soundOn) AI.playAppSound?.('mention'); setAlertText(`🔔 طنة تنبيه للجميع من ${d.sender || 'الأونر'}!`); setTimeout(() => setAlertText(null), 5000); }
    else if (d.eventType === 'GLOBAL_ALERT') { setAlertText(d.text); if (soundOn) AI.playAppSound?.('alert'); setTimeout(() => setAlertText(null), 6000); }
    else if (d.eventType === 'EMOJI_RAIN') { if (soundOn) AI.playAppSound?.('celebrate'); setRain(Array.from({ length: 22 }).map((_, i) => ({ id: Date.now() + i, emoji: d.emoji || '🎉', left: Math.random() * 90 + 5 }))); setTimeout(() => setRain([]), 3200); }
  }, [addMsg, userName, deviceId, soundOn]);

  useEffect(() => {
    if (!isRegistered || !deviceId) return;
    const c = mqtt.connect(MQTT_URL, { clientId: `wa_${deviceId}_${Math.random().toString(16).slice(2, 6)}` });
    c.on('connect', () => { setMqttOk(true); c.subscribe(ROOM_TOPIC); });
    c.on('message', (t, p) => { if (t === ROOM_TOPIC) try { onEvent(JSON.parse(p.toString())); } catch {} });
    mqttRef.current = c;
    return () => { try { c.end(true); } catch {} };
  }, [isRegistered, deviceId, onEvent]);

  const emit = useCallback((ev: any) => {
    onEvent(ev);
    if (mqttRef.current?.connected) mqttRef.current.publish(ROOM_TOPIC, JSON.stringify(ev));
    if (ev.eventType === 'CHAT_MSG') fetch('/api/users', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'broadcast_msg', message: ev.payload }) }).catch(() => {});
  }, [onEvent]);

  const botSay = useCallback((text: string) => {
    emit({ eventType: 'CHAT_MSG', payload: { id: 'ai_' + Date.now() + Math.random(), senderId: 'bot', senderName: '🤖 ذكاء واتاب الخارق', isAI: true, text, reactions: {}, timestamp: Date.now() } });
  }, [emit]);

  useEffect(() => {
    if (!isRegistered || !deviceId || !userName) return;
    const sync = async () => {
      try {
        const r = await fetch('/api/users', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'heartbeat', deviceId, name: userName, online: true, isOwner }) });
        if (r.ok) { const d = await r.json(); if (d.users) setUsers(d.users); d.messages?.forEach((m: any) => addMsg(m, userName, deviceId)); }
      } catch {}
    };
    sync(); const iv = setInterval(sync, 4500);
    return () => clearInterval(iv);
  }, [isRegistered, deviceId, userName, isOwner, addMsg]);

  const executeDirectSiteControl = async (rawText: string) => {
    const q = rawText.replace(/^[!$#]+/, '').trim();
    const parts = q.split(' ');
    const cmd = parts[0];
    const arg = parts.slice(1).join(' ').trim();

    const thDirect: Record<string, any> = { 'ثيم_اخضر': 'emerald', 'ثيم_ذهبي': 'gold', 'ثيم_مظلم': 'dark', 'ثيم_بنفسجي': 'purple', 'ثيم_احمر': 'red', 'ثيم_ازرق': 'blue' };
    if (thDirect[cmd]) { emit({ eventType: 'THEME_CHANGE', theme: thDirect[cmd] }); return botSay(`🎨 تم تغيير ثيم الموقع فعلياً إلى (${cmd.replace('ثيم_', '')})!`); }

    const rainDirect: Record<string, string> = { 'مطر': arg || '🎉', 'قلوب': '❤️', 'نار': '🔥', 'تاج': '👑', 'فلوس': '💸', 'ورد': '🌹', 'نجوم': '✨', 'ضحك': '😂', 'تصفيق': '👏', 'برق': '⚡', 'الماس': '💎', 'صواريخ': '🚀', 'فراشات': '🦋' };
    if (rainDirect[cmd]) { emit({ eventType: 'EMOJI_RAIN', emoji: rainDirect[cmd] }); return; }

    if (cmd === 'مسح' || cmd === 'clear') { emit({ eventType: 'CLEAR_CHAT' }); return; }
    if (cmd === 'قفل' || cmd === 'lock') { emit({ eventType: 'ROOM_LOCK', locked: true }); return botSay('🔒 تم قفل الدردشة فعلياً.'); }
    if (cmd === 'فتح' || cmd === 'unlock') { emit({ eventType: 'ROOM_LOCK', locked: false }); return botSay('🔓 تم فتح الدردشة للجميع.'); }
    if (cmd === 'طنة' || cmd === 'تنبيه_الكل') { emit({ eventType: 'RING_ALL', sender: userName }); return; }
    if (cmd === 'خط_كبير') { emit({ eventType: 'FONT_CHANGE', size: 'large' }); return botSay('🔠 تم تكبير خط المحادثة.'); }
    if (cmd === 'خط_صغير') { emit({ eventType: 'FONT_CHANGE', size: 'small' }); return botSay('🔡 تم تصغير خط المحادثة.'); }
    if (cmd === 'خط_عادي') { emit({ eventType: 'FONT_CHANGE', size: 'normal' }); return botSay('🔤 تم إرجاع حجم الخط للطبيعي.'); }
    if (cmd === 'اعلان') { emit({ eventType: 'GLOBAL_ALERT', text: arg || 'تنبيه هام من الإدارة 👑' }); return; }
    if (cmd === 'تثبيت') { emit({ eventType: 'PIN_MSG', msg: { id: 'p_' + Date.now(), senderName: userName, text: arg || 'رسالة مثبتة 📌' } }); return botSay('📌 تم تثبيت الرسالة أعلى الشات.'); }
    if (cmd === 'الغاء_تثبيت') { emit({ eventType: 'PIN_MSG', msg: null }); return; }
    if (cmd === 'الوقت') return botSay(`🕒 الوقت الآن: ${new Date().toLocaleString('ar-SA')}`);
    if (cmd === 'احصائيات' || cmd === 'المتصلين') return botSay(`📊 المتصلون الآن: ${users.filter(u => u.online).length || 1} | إجمالي المسجلين: ${users.length} | الرسائل: ${messages.length}`);
    if (cmd === 'حظي') return botSay(`🍀 نسبة حظك اليوم يا ${userName} هي: ${Math.floor(Math.random() * 101)}% 🔥`);
    if (cmd === 'نرد') return botSay(`🎲 رميت النرد يا ${userName} والنتيجة: [ ${Math.floor(Math.random() * 6) + 1} ]`);
    if (cmd === 'عملة') return botSay(`🪙 رميت العملة والنتيجة: ${Math.random() > 0.5 ? 'ملك (صورة)' : 'كتابة (نقش)'}`);
    if (cmd === 'ترحيب') { emit({ eventType: 'EMOJI_RAIN', emoji: '🌹' }); return botSay(`✨ يا هلا ومسهلا بـ (${arg || 'الجميع'}) في شات واتاب Pro Max! 🌹`); }
    if (cmd === 'قهوة') return botSay(`☕ أحلى فنجان قهوة عربية مهيلة من ${userName} للجميع!`);

    if (/(ثيم|لون الموقع|ستايل|وضع|الوضع|خلفية|خلفيه|للاسود|للاحمر|للاخضر|للذهبي|للبنفسجي|للازرق)/.test(q)) {
      if (/(اسود|أسود|مظلم|داكن|ليلي|دارك)/.test(q)) { emit({ eventType: 'THEME_CHANGE', theme: 'dark' }); return botSay('🌑 تم تحويل ثيم موقع واتاب إلى الأسود المظلم فعلياً!'); }
      if (/(ذهب|ذهبي|اصفر|أصفر)/.test(q)) { emit({ eventType: 'THEME_CHANGE', theme: 'gold' }); return botSay('👑 تم تحويل ثيم الموقع إلى الذهبي الملكي فعلياً!'); }
      if (/(اخضر|أخضر|زمرد)/.test(q)) { emit({ eventType: 'THEME_CHANGE', theme: 'emerald' }); return botSay('💚 تم تحويل ثيم الموقع إلى الأخضر الزمردي فعلياً!'); }
      if (/(بنفسج|موف|نيون)/.test(q)) { emit({ eventType: 'THEME_CHANGE', theme: 'purple' }); return botSay('💜 تم تحويل ثيم الموقع إلى البنفسجي فعلياً!'); }
      if (/(احمر|أحمر|وردي|عنابي)/.test(q)) { emit({ eventType: 'THEME_CHANGE', theme: 'red' }); return botSay('❤️ تم تحويل ثيم الموقع إلى الأحمر الياقوتي فعلياً!'); }
      if (/(ازرق|أزرق|سماوي|كحلي)/.test(q)) { emit({ eventType: 'THEME_CHANGE', theme: 'blue' }); return botSay('💙 تم تحويل ثيم الموقع إلى الأزرق السيبراني فعلياً!'); }
    }
    if (/(امسح|نظف|فرغ).*(شات|محادث|رسائل)/.test(q)) { emit({ eventType: 'CLEAR_CHAT' }); return; }
    if (/(اقفل|قفل|سكر).*(شات|غرف|روم)/.test(q)) { emit({ eventType: 'ROOM_LOCK', locked: true }); return botSay('🔒 تم قفل الغرفة فعلياً!'); }
    if (/(افتح|فك).*(شات|غرف|روم)/.test(q)) { emit({ eventType: 'ROOM_LOCK', locked: false }); return botSay('🔓 تم فتح الغرفة للجميع!'); }
    if (/(غير|سمي|خلي).*(اسم الموقع|عنوان الموقع)/.test(q)) {
      const newTitle = q.replace(/.*(اسم الموقع|عنوان الموقع)\s*(الى|إلى|لـ|ل)?\s*/, '').trim() || 'واتاب VIP';
      emit({ eventType: 'TITLE_CHANGE', title: newTitle });
      return botSay(`🏷️ تم تغيير اسم الموقع في الأعلى إلى: (${newTitle})!`);
    }

    setAiLoading(true);
    const enrichedPrompt = `${q}\n[تعليمات النظام: أنت ذكاء موقع "واتاب" (whatapp). إذا طلب المستخدم تعديل الموقع أضف في نهاية ردك أحد هذه الأكواد لتنفيذها برمجياً: [[THEME:dark]] أو [[THEME:gold]] أو [[THEME:emerald]] أو [[THEME:purple]] أو [[THEME:red]] أو [[THEME:blue]] أو [[CLEAR]] أو [[LOCK:true]] أو [[LOCK:false]] أو [[RAIN:❤️]] أو [[TITLE:اسم جديد]] أو أجب على سؤاله مباشرة].`;
    const raw = await AI.askModernAI(enrichedPrompt, orKey, { siteTitle, currentTheme: theme, onlineCount: users.length, userName, isOwner });
    let clean = raw;
    const tagRegex = /\[\[(THEME|BG|TITLE|FONT|CLEAR|LOCK|RAIN|ALERT):?([^\]]*)\]\]/gi;
    let m: RegExpExecArray | null;
    while ((m = tagRegex.exec(raw)) !== null) {
      const act = m[1].toUpperCase(); const val = m[2].trim();
      if (act === 'THEME') emit({ eventType: 'THEME_CHANGE', theme: val as any });
      else if (act === 'BG') emit({ eventType: 'BG_CHANGE', color: val });
      else if (act === 'TITLE') emit({ eventType: 'TITLE_CHANGE', title: val });
      else if (act === 'FONT') emit({ eventType: 'FONT_CHANGE', size: val });
      else if (act === 'CLEAR') emit({ eventType: 'CLEAR_CHAT' });
      else if (act === 'LOCK') emit({ eventType: 'ROOM_LOCK', locked: val === 'true' });
      else if (act === 'RAIN') emit({ eventType: 'EMOJI_RAIN', emoji: val || '🎉' });
      else if (act === 'ALERT') emit({ eventType: 'GLOBAL_ALERT', text: val });
      clean = clean.replace(m[0], '').trim();
    }
    setAiLoading(false);
    botSay(clean || '✅ تم تنفيذ طلبك على الموقع فعلياً!');
  };

  const sendMsg = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const text = inputText.trim(); if (!text) return;
    AI.unlockAudioEngine?.();
    if (text === '/owner 9999') { setIsOwner(true); localStorage.setItem('whatapp_is_owner', 'true'); setInputText(''); return; }
    if (locked && !isOwner) return;
    setInputText(''); setReplyingTo(null); setShowEmoji(false); setShowMentions(false);
    if (soundOn) AI.playAppSound?.('send');
    emit({ eventType: 'CHAT_MSG', payload: { id: 'm_' + Date.now(), senderId: deviceId, senderName: userName, isOwner, text, replyTo: replyingTo, reactions: {}, timestamp: Date.now() } });
    if (text.startsWith(aiPrefix) && text.length > aiPrefix.length) await executeDirectSiteControl(text.slice(aiPrefix.length));
    else if (text.startsWith('!') && text.length > 1) await executeDirectSiteControl(text.slice(1));
  };

  const toggleMicRec = async () => {
    if (recAudio) { recRef.current?.stop(); setRecAudio(false); return; }
    try {
      const s = await navigator.mediaDevices.getUserMedia({ audio: true });
      const r = new MediaRecorder(s); chunksRef.current = [];
      r.ondataavailable = e => { if (e.data.size > 0) chunksRef.current.push(e.data); };
      r.onstop = () => {
        const fr = new FileReader();
        fr.onload = () => emit({ eventType: 'CHAT_MSG', payload: { id: 'a_' + Date.now(), senderId: deviceId, senderName: userName, isOwner, text: '🎤 رسالة صوتية', mediaUrl: fr.result, mediaType: 'audio', reactions: {}, timestamp: Date.now() } });
        fr.readAsDataURL(new Blob(chunksRef.current, { type: 'audio/webm' }));
        s.getTracks().forEach(t => t.stop());
      };
      r.start(); recRef.current = r; setRecAudio(true);
    } catch { alert('يرجى السماح للمايكروفون من علامة القفل 🔒 أعلى المتصفح.'); }
  };

  const thMap: Record<string, { bg: string; bubble: string; glow: string }> = {
    emerald: { bg: 'bg-[#030b08]', bubble: 'from-emerald-600 to-teal-900 border-emerald-400/30', glow: 'bg-emerald-500/15' },
    gold: { bg: 'bg-[#0b0803]', bubble: 'from-amber-600 to-yellow-900 border-amber-400/40', glow: 'bg-amber-500/15' },
    dark: { bg: 'bg-[#020408]', bubble: 'from-slate-700 to-zinc-950 border-slate-500/30', glow: 'bg-blue-500/10' },
    purple: { bg: 'bg-[#07030e]', bubble: 'from-purple-600 to-fuchsia-950 border-purple-400/40', glow: 'bg-purple-500/15' },
    red: { bg: 'bg-[#0c0304]', bubble: 'from-rose-600 to-rose-950 border-rose-400/40', glow: 'bg-rose-500/15' },
    blue: { bg: 'bg-[#020710]', bubble: 'from-sky-600 to-indigo-950 border-sky-400/40', glow: 'bg-sky-500/15' }
  };
  const curTh = thMap[theme] || thMap.emerald;

  if (!isRegistered) return (
    <div className="h-[100dvh] w-screen overflow-hidden bg-[#020806] text-white flex items-center justify-center p-4 relative">
      <div className="absolute -top-32 -right-32 w-96 h-96 bg-emerald-500/20 rounded-full blur-[130px] pointer-events-none" />
      <form onSubmit={e => { e.preventDefault(); if (!tempName.trim()) return; localStorage.setItem('whatapp_user_name', tempName.trim()); setUserName(tempName.trim()); setIsRegistered(true); }} className="w-full max-w-md bg-white/[0.04] backdrop-blur-2xl border border-white/10 rounded-[32px] p-8 space-y-5 text-center shadow-2xl relative z-10">
        <div className="w-16 h-16 rounded-2xl bg-gradient-to-tr from-emerald-500 to-teal-300 flex items-center justify-center mx-auto shadow-lg"><MessageSquare className="w-8 h-8 text-slate-950" /></div>
        <h1 className="text-3xl font-black bg-gradient-to-r from-white via-emerald-200 to-emerald-400 bg-clip-text text-transparent">واتاب • whatapp</h1>
        <p className="text-xs text-emerald-300/80 font-semibold">UI/UX Pro Max × Interactive Slides Edition ⚡</p>
        <input type="text" required value={tempName} onChange={e => setTempName(e.target.value)} placeholder="اكتب اسمك فقط للدخول الفوري..." className="w-full px-4 py-3.5 rounded-2xl bg-black/50 border border-emerald-500/30 text-white text-center font-bold focus:outline-none focus:border-emerald-400" />
        <button type="submit" className="w-full py-3.5 rounded-2xl bg-gradient-to-r from-emerald-500 to-teal-400 text-slate-950 font-black shadow-lg cursor-pointer">دخول الدردشة الآن 🚀</button>
      </form>
    </div>
  );

  const allCommands = [...BUILTIN_COMMANDS, ...(AI.COMMANDS_CATALOG || []).filter((c: any) => !BUILTIN_COMMANDS.some(b => b.trigger === c.trigger))];

  return (
    <div style={bgColor ? { backgroundColor: bgColor } : undefined} className={`h-[100dvh] w-screen overflow-hidden flex flex-col ${bgColor ? '' : curTh.bg} text-white relative select-none`}>
      <div className={`fixed -top-36 -right-36 w-96 h-96 rounded-full blur-[140px] pointer-events-none ${curTh.glow}`} />
      {rain.map(r => <div key={r.id} style={{ left: `${r.left}%`, top: '12%' }} className="fixed text-4xl z-50 animate-bounce pointer-events-none">{r.emoji}</div>)}
      {alertText && <div className="bg-gradient-to-r from-amber-500 via-yellow-400 to-amber-500 text-slate-950 font-black px-4 py-2 text-center text-xs flex justify-center items-center gap-2 z-40"><Sparkles className="w-4 h-4" />{alertText}<button onClick={() => setAlertText(null)}><X className="w-4 h-4" /></button></div>}

      <header className="bg-black/45 backdrop-blur-2xl border-b border-white/10 px-4 py-2.5 flex items-center justify-between z-30">
        <div className="flex items-center gap-2.5">
          <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-emerald-500 to-teal-400 flex items-center justify-center shadow-md"><MessageSquare className="w-5 h-5 text-slate-950" /></div>
          <div>
            <h1 className="font-black text-sm md:text-base flex items-center gap-1.5">{siteTitle} {isOwner && <span className="px-2 py-0.5 text-[10px] rounded-full bg-amber-400 text-slate-950 font-black">👑 أونر</span>}</h1>
            <p className="text-[11px] text-emerald-400 font-semibold"><Radio className="w-3 h-3 inline animate-pulse" /> {mqttOk ? 'بث فوري' : 'متصل'} • {users.filter(u => u.online).length || 1} متصل الآن</p>
          </div>
        </div>
        <div className="flex items-center gap-1.5">
          <button onClick={() => setSoundOn(!soundOn)} className="p-2 rounded-xl bg-white/5 border border-white/10 cursor-pointer">{soundOn ? <Volume2 className="w-4 h-4 text-emerald-300" /> : <VolumeX className="w-4 h-4 text-red-400" />}</button>
          <button onClick={() => setShowUsers(!showUsers)} className="px-3 py-1.5 rounded-xl bg-white/5 border border-white/10 text-xs font-bold flex items-center gap-1 cursor-pointer"><Users className="w-4 h-4 text-emerald-400" />{users.length}</button>
          <button onClick={() => setShowOwner(true)} className="px-3 py-1.5 rounded-xl bg-amber-400/20 border border-amber-400/40 text-amber-300 text-xs font-black flex items-center gap-1 cursor-pointer"><Crown className="w-4 h-4" /> الأوامر</button>
        </div>
      </header>

      <LiveCallStage deviceId={deviceId} userName={userName} mqttClient={mqttRef.current} soundOn={soundOn} />

      {pinnedMessage && (
        <div className="bg-amber-500/10 border-b border-amber-500/30 px-4 py-1.5 flex items-center justify-between text-xs z-20">
          <div className="truncate"><Pin className="w-3.5 h-3.5 inline text-amber-400 ml-1" /> <b>{pinnedMessage.senderName}:</b> {pinnedMessage.text}</div>
          {isOwner && <button onClick={() => emit({ eventType: 'PIN_MSG', msg: null })}><X className="w-3.5 h-3.5" /></button>}
        </div>
      )}

      <div className="flex-1 flex overflow-hidden relative">
        <main className="flex-1 overflow-y-auto px-3 md:px-7 py-4 space-y-3" style={{ backgroundImage: 'radial-gradient(rgba(255,255,255,0.04) 1px, transparent 1px)', backgroundSize: '26px 26px' }}>
          {messages.map(m => {
            const me = m.senderId === deviceId;
            return (
              <div key={m.id} className={`flex items-end gap-2 ${me ? 'flex-row-reverse' : 'flex-row'} group`}>
                <div onClick={() => !me && setInputText(p => `${p} @${m.senderName} `)} className="w-8 h-8 rounded-2xl bg-white/10 border border-white/10 flex items-center justify-center font-black text-xs shrink-0 cursor-pointer">{m.isAI ? '🤖' : m.senderName?.charAt(0)}</div>
                <div className={`max-w-[82%] md:max-w-[66%] rounded-3xl p-3.5 border ${m.isAI ? 'bg-gradient-to-br from-indigo-950/95 to-purple-950/90 border-amber-400/40' : me ? `bg-gradient-to-br ${curTh.bubble}` : 'bg-white/[0.06] backdrop-blur-xl border-white/10'}`}>
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <span className="text-xs font-extrabold text-emerald-300">{m.senderName}</span>
                    <div className="flex gap-1 opacity-70 group-hover:opacity-100">
                      <button onClick={() => setReactMsgId(reactMsgId === m.id ? null : m.id)} className="cursor-pointer"><Smile className="w-3.5 h-3.5" /></button>
                      <button onClick={() => setReplyingTo(m)} className="cursor-pointer"><Reply className="w-3.5 h-3.5" /></button>
                      {isOwner && <button onClick={() => emit({ eventType: 'DELETE_MSG', msgId: m.id })} className="text-red-300 cursor-pointer"><Trash2 className="w-3.5 h-3.5" /></button>}
                    </div>
                  </div>
                  {m.replyTo && <div className="mb-1.5 p-2 rounded-xl bg-black/30 border-r-2 border-emerald-400 text-[11px]"><b>{m.replyTo.senderName}:</b> {m.replyTo.text}</div>}
                  {m.mediaUrl && m.mediaType === 'image' && <img src={m.mediaUrl} alt="" onClick={() => setLightbox(m.mediaUrl)} className="rounded-2xl max-h-64 mb-1.5 cursor-zoom-in" />}
                  {m.mediaUrl && m.mediaType === 'video' && <video src={m.mediaUrl} controls className="rounded-2xl max-h-64 w-full mb-1.5" />}
                  {m.mediaUrl && m.mediaType === 'audio' && <audio src={m.mediaUrl} controls className="w-56 h-10 my-1" />}
                  {m.text && <p className={`${fontSize === 'large' ? 'text-base md:text-lg' : fontSize === 'small' ? 'text-xs' : 'text-sm'} whitespace-pre-wrap break-words select-text`}>{m.text}</p>}
                  {reactMsgId === m.id && <div className="flex gap-1 mt-1.5 p-1 rounded-xl bg-black/80 w-fit">{REACTIONS.map(em => <button key={em} onClick={() => { emit({ eventType: 'REACTION', msgId: m.id, emoji: em, userName }); setReactMsgId(null); }} className="px-1 cursor-pointer">{em}</button>)}</div>}
                  {m.reactions && Object.keys(m.reactions).length > 0 && <div className="flex flex-wrap gap-1 mt-1.5">{Object.entries(m.reactions).map(([em, list]: any) => list?.length ? <span key={em} className="px-2 py-0.5 rounded-full bg-black/35 text-[11px]">{em} {list.length}</span> : null)}</div>}
                </div>
              </div>
            );
          })}
          {aiLoading && <div className="text-xs text-emerald-300 animate-pulse font-bold">🤖 ذكاء واتاب ينفذ طلبك الآن...</div>}
          <div ref={endRef} />
        </main>

        {showUsers && (
          <aside className="w-64 bg-[#06110d]/95 backdrop-blur-2xl border-r border-white/10 p-3 overflow-y-auto z-30 absolute md:static inset-y-0 left-0 space-y-2">
            <div className="flex justify-between border-b border-white/10 pb-2 text-xs font-black text-emerald-300"><span>الأعضاء ({users.length})</span><button onClick={() => setShowUsers(false)}><X className="w-4 h-4" /></button></div>
            {users.map(u => <div key={u.deviceId} className="p-2.5 rounded-2xl bg-white/5 flex justify-between items-center text-xs"><span>{u.online ? '🟢' : '⚪'} {u.name}</span><button onClick={() => { setInputText(p => `${p} @${u.name} `); setShowUsers(false); }} className="px-2 py-0.5 rounded-lg bg-emerald-500/20 text-emerald-300 text-[10px]">@منشن</button></div>)}
          </aside>
        )}
      </div>

      {showMentions && <div className="bg-[#071510] p-2 flex gap-1.5 flex-wrap border-t border-white/10"><button onClick={() => { setInputText(p => `${p} @الكل `); setShowMentions(false); }} className="px-2.5 py-1 rounded-xl bg-amber-400/20 text-amber-300 text-xs font-bold">@الكل</button>{users.map(u => <button key={u.deviceId} onClick={() => { setInputText(p => `${p} @${u.name} `); setShowMentions(false); }} className="px-2.5 py-1 rounded-xl bg-white/10 text-xs">@{u.name}</button>)}</div>}
      {showEmoji && <div className="bg-[#071410] p-2 max-h-40 overflow-y-auto grid grid-cols-9 sm:grid-cols-16 gap-1 border-t border-white/10">{EMOJIS.map((em, i) => <button key={i} onClick={() => setInputText(p => p + em)} className="text-lg p-1 hover:bg-white/10 rounded">{em}</button>)}</div>}

      <footer className="bg-black/45 backdrop-blur-2xl border-t border-white/10 px-3 py-2.5">
        <form onSubmit={sendMsg} className="max-w-6xl mx-auto flex items-center gap-1.5">
          <input ref={fileRef} type="file" accept="image/*,video/*" onChange={e => { const f = e.target.files?.[0]; if (!f) return; const r = new FileReader(); r.onload = () => emit({ eventType: 'CHAT_MSG', payload: { id: 'f_' + Date.now(), senderId: deviceId, senderName: userName, isOwner, mediaUrl: r.result, mediaType: f.type.startsWith('video/') ? 'video' : 'image', text: '', reactions: {}, timestamp: Date.now() } }); r.readAsDataURL(f); }} className="hidden" />
          <button type="button" onClick={() => setShowEmoji(!showEmoji)} className="p-2 rounded-xl bg-white/5 text-amber-300 cursor-pointer"><Smile className="w-5 h-5" /></button>
          <button type="button" onClick={() => setShowMentions(!showMentions)} className="p-2 rounded-xl bg-white/5 text-amber-400 cursor-pointer"><AtSign className="w-5 h-5" /></button>
          <button type="button" onClick={() => fileRef.current?.click()} className="p-2 rounded-xl bg-white/5 text-emerald-300 cursor-pointer"><Paperclip className="w-5 h-5" /></button>
          <button type="button" onClick={() => setInputText(p => p.startsWith(aiPrefix) ? p : `${aiPrefix}${p}`)} className="hidden sm:flex px-2.5 py-2 rounded-xl bg-purple-500/20 border border-purple-400/30 text-purple-300 text-xs font-bold items-center gap-1 cursor-pointer"><Zap className="w-3.5 h-3.5" />AI</button>
          <input type="text" value={inputText} onChange={e => setInputText(e.target.value)} placeholder={recAudio ? '🎤 جاري تسجيل الصوت...' : `اكتب رسالتك، أو @ للمنشن، أو ${aiPrefix} لتعديل الموقع والذكاء...`} className="flex-1 px-4 py-2.5 rounded-2xl bg-black/50 border border-white/15 text-sm text-white focus:outline-none focus:border-emerald-400" />
          {inputText.trim() ? <button type="submit" className="p-3 rounded-2xl bg-gradient-to-r from-emerald-500 to-teal-400 text-slate-950 font-black cursor-pointer"><Send className="w-5 h-5" /></button> : <button type="button" onClick={toggleMicRec} className={`p-3 rounded-2xl cursor-pointer ${recAudio ? 'bg-red-500 text-white animate-pulse' : 'bg-white/10 text-emerald-400'}`}>{recAudio ? <StopCircle className="w-5 h-5" /> : <Mic className="w-5 h-5" />}</button>}
        </form>
      </footer>

      {lightbox && <div onClick={() => setLightbox(null)} className="fixed inset-0 bg-black/90 z-50 flex items-center justify-center p-4"><img src={lightbox} alt="" className="max-h-[85vh] rounded-3xl" /></div>}

      {showOwner && (
        <div className="fixed inset-0 bg-black/85 backdrop-blur-2xl flex items-center justify-center p-4 z-50">
          <div className="bg-[#081510] border border-emerald-500/35 rounded-[28px] p-5 w-full max-w-2xl max-h-[88vh] flex flex-col space-y-4 shadow-2xl">
            <div className="flex justify-between items-center border-b border-white/10 pb-3">
              <h3 className="font-black text-amber-300 flex items-center gap-2 text-base"><Layers className="w-5 h-5" /> استوديو شرائح التحكم والأوامر ({allCommands.length} أمر فوري)</h3>
              <button onClick={() => setShowOwner(false)} className="p-1 rounded-xl bg-white/5 hover:bg-white/10 cursor-pointer"><X className="w-5 h-5" /></button>
            </div>

            <div className="grid grid-cols-4 gap-1.5 bg-black/40 p-1.5 rounded-2xl border border-white/10 text-xs font-bold">
              {(['01 الأوامر الفورية', '02 الثيمات والألوان', '03 إدارة الغرفة', '04 البوت والملكية'] as const).map((label, idx) => (
                <button key={idx} onClick={() => setActiveSlide(idx as any)} className={`py-2 rounded-xl transition-all cursor-pointer ${activeSlide === idx ? 'bg-emerald-500 text-slate-950 font-black shadow-md' : 'text-gray-300 hover:bg-white/5'}`}>{label}</button>
              ))}
            </div>

            <div className="flex-1 overflow-y-auto pr-1">
              {activeSlide === 0 && (
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {allCommands.map((c: any, i: number) => (
                    <button key={i} onClick={() => { setShowOwner(false); executeDirectSiteControl(c.trigger); }} className="p-3 rounded-2xl bg-white/[0.04] hover:bg-emerald-500/20 border border-white/10 hover:border-emerald-400/50 text-right transition-all cursor-pointer group">
                      <div className="text-xs font-black text-amber-300 group-hover:text-emerald-300">{c.trigger}</div>
                      <div className="text-[10px] text-gray-400 mt-0.5 line-clamp-1">{c.desc}</div>
                    </button>
                  ))}
                </div>
              )}

              {activeSlide === 1 && (
                <div className="space-y-4">
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                    {[
                      { id: 'emerald', name: 'الزمردي الأخضر 💚', cls: 'from-emerald-600 to-teal-900' },
                      { id: 'gold', name: 'الذهبي الملكي 👑', cls: 'from-amber-500 to-yellow-900' },
                      { id: 'dark', name: 'الأسود المظلم 🌑', cls: 'from-slate-700 to-zinc-950' },
                      { id: 'purple', name: 'البنفسجي النيون 💜', cls: 'from-purple-600 to-fuchsia-950' },
                      { id: 'red', name: 'الياقوتي الأحمر ❤️', cls: 'from-rose-600 to-rose-950' },
                      { id: 'blue', name: 'الأزرق السيبراني 💙', cls: 'from-sky-600 to-indigo-950' }
                    ].map(t => (
                      <button key={t.id} onClick={() => { emit({ eventType: 'THEME_CHANGE', theme: t.id }); setShowOwner(false); }} className={`p-4 rounded-2xl bg-gradient-to-br ${t.cls} border border-white/20 font-black text-xs text-white shadow-lg cursor-pointer`}>{t.name}</button>
                    ))}
                  </div>
                  <div className="flex gap-2">
                    <button onClick={() => { emit({ eventType: 'FONT_CHANGE', size: 'large' }); setShowOwner(false); }} className="flex-1 py-2.5 rounded-xl bg-white/10 text-xs font-bold cursor-pointer">تكبير الخط 🔠</button>
                    <button onClick={() => { emit({ eventType: 'FONT_CHANGE', size: 'normal' }); setShowOwner(false); }} className="flex-1 py-2.5 rounded-xl bg-white/10 text-xs font-bold cursor-pointer">خط طبيعي 🔤</button>
                    <button onClick={() => { emit({ eventType: 'FONT_CHANGE', size: 'small' }); setShowOwner(false); }} className="flex-1 py-2.5 rounded-xl bg-white/10 text-xs font-bold cursor-pointer">تصغير الخط 🔡</button>
                  </div>
                </div>
              )}

              {activeSlide === 2 && (
                <div className="grid grid-cols-2 gap-2.5">
                  <button onClick={() => { emit({ eventType: 'ROOM_LOCK', locked: !locked }); setShowOwner(false); }} className="p-4 rounded-2xl bg-white/10 hover:bg-white/15 text-xs font-black flex items-center justify-center gap-2 cursor-pointer">{locked ? <Unlock className="w-4 h-4 text-emerald-400" /> : <Lock className="w-4 h-4 text-red-400" />}{locked ? 'فتح الدردشة للجميع' : 'قفل الدردشة مؤقتاً'}</button>
                  <button onClick={() => { emit({ eventType: 'CLEAR_CHAT' }); setShowOwner(false); }} className="p-4 rounded-2xl bg-red-500/20 hover:bg-red-500/30 text-red-300 text-xs font-black flex items-center justify-center gap-2 cursor-pointer"><Trash2 className="w-4 h-4" /> مسح وتنظيف الشات</button>
                  <button onClick={() => { emit({ eventType: 'RING_ALL', sender: userName }); setShowOwner(false); }} className="p-4 rounded-2xl bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 text-xs font-black cursor-pointer">🔔 إرسال طنة صوتية للجميع</button>
                  <button onClick={() => { emit({ eventType: 'EMOJI_RAIN', emoji: '🎉' }); setShowOwner(false); }} className="p-4 rounded-2xl bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-300 text-xs font-black cursor-pointer">🎉 إطلاق مطر احتفالي</button>
                </div>
              )}

              {activeSlide === 3 && (
                <div className="space-y-3 bg-white/5 p-4 rounded-2xl border border-white/10">
                  {!isOwner && (
                    <div className="flex gap-2">
                      <input type="password" value={pinInput} onChange={e => setPinInput(e.target.value)} placeholder="أدخل رمز الأونر السري (9999)" className="flex-1 px-3 py-2 rounded-xl bg-black/50 border border-white/15 text-xs" />
                      <button onClick={() => { if (pinInput === '9999') { setIsOwner(true); localStorage.setItem('whatapp_is_owner', 'true'); } }} className="px-4 py-2 rounded-xl bg-amber-400 text-slate-950 font-black text-xs cursor-pointer">تفعيل الملكية 👑</button>
                    </div>
                  )}
                  <div className="flex gap-2">
                    <input type="text" value={aiPrefix} onChange={e => setAiPrefix(e.target.value)} placeholder="بادئة البوت (! أو $$)" className="w-24 px-3 py-2 rounded-xl bg-black/50 border border-white/15 text-xs text-center font-bold" />
                    <input type="password" value={orKey} onChange={e => setOrKey(e.target.value)} placeholder="مفتاح OpenRouter (اختياري)" className="flex-1 px-3 py-2 rounded-xl bg-black/50 border border-white/15 text-xs" />
                    <button onClick={() => { localStorage.setItem('whatapp_ai_prefix', aiPrefix.trim() || '!'); localStorage.setItem('whatapp_or_key', orKey.trim()); setShowOwner(false); }} className="px-4 py-2 rounded-xl bg-emerald-500 text-slate-950 font-black text-xs cursor-pointer">حفظ</button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
````
