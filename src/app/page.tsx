"use client";

import React, { useState, useEffect, useRef, useCallback } from 'react';
import mqtt from 'mqtt';
import {
  Send, Mic, MicOff, Video, VideoOff, Camera, Paperclip, Smile, Users,
  Crown, Trash2, Lock, Unlock, Pin, Reply, X, CheckCheck, Sparkles,
  Volume2, VolumeX, StopCircle, Radio, MessageSquare, AtSign,
  Copy, Check, PhoneCall, PhoneOff, Minimize2, Maximize2, Terminal
} from 'lucide-react';
import * as AI from './ai-helper';

const MQTT_URL = 'wss://broker.emqx.io:8084/mqtt';
const ROOM_TOPIC = 'whatapp_vercel_turbo_room_v6';
const CALL_TOPIC = 'whatapp_vercel_turbo_call_v6';
const SESSION_KEY = 'whatapp_browser_alive_v1';
const MSGS_KEY = 'whatapp_active_session_msgs_v1';
const RTC_CFG = { iceServers: [{ urls: 'stun:stun.l.google.com:19302' }] };

const EMOJIS: string[] = AI.EMOJI_LIST || ['😀','😂','🥹','😍','🔥','❤️','👑','✨','🎉','🌹','👍','🙏'];
const REACTIONS: string[] = AI.QUICK_REACTIONS || ['❤️','😂','🔥','👍','👑'];
const CATALOG: any[] = AI.COMMANDS_CATALOG || [];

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

function InlineCallBar({ deviceId, userName, mqttClient, soundEnabled }: any) {
  const [inCall, setInCall] = useState(false);
  const [mini, setMini] = useState(false);
  const [micMuted, setMicMuted] = useState(false);
  const [camOn, setCamOn] = useState(false);
  const [spkMuted, setSpkMuted] = useState(false);
  const [peers, setPeers] = useState<Record<string, any>>({});
  const [caller, setCaller] = useState<string | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const pcsRef = useRef<Record<string, RTCPeerConnection>>({});

  const signal = useCallback((p: any) => {
    if (mqttClient?.connected) mqttClient.publish(CALL_TOPIC, JSON.stringify({ ...p, senderId: deviceId, senderName: userName }));
  }, [mqttClient, deviceId, userName]);

  const makePc = useCallback((tid: string, tname: string, init: boolean) => {
    if (pcsRef.current[tid]) return pcsRef.current[tid];
    const pc = new RTCPeerConnection(RTC_CFG);
    pcsRef.current[tid] = pc;
    streamRef.current?.getTracks().forEach(t => pc.addTrack(t, streamRef.current!));
    pc.onicecandidate = e => { if (e.candidate) signal({ type: 'ICE', targetId: tid, candidate: e.candidate }); };
    pc.ontrack = e => {
      if (e.streams[0]) setPeers(p => ({ ...p, [tid]: { ...(p[tid] || { peerId: tid, name: tname }), stream: e.streams[0] } }));
    };
    if (init) pc.createOffer().then(o => pc.setLocalDescription(o).then(() => signal({ type: 'OFFER', targetId: tid, sdp: o }))).catch(() => {});
    return pc;
  }, [signal]);

  useEffect(() => {
    if (!mqttClient) return;
    try { mqttClient.subscribe(CALL_TOPIC); } catch {}
    const fn = async (topic: string, buf: Buffer) => {
      if (topic !== CALL_TOPIC) return;
      try {
        const d = JSON.parse(buf.toString());
        if (!d || d.senderId === deviceId) return;
        if (d.type === 'JOIN' && !inCall) { setCaller(d.senderName); if (soundEnabled) AI.playAppSound?.('mention'); }
        else if (d.type === 'JOIN' && inCall) { setPeers(p => ({ ...p, [d.senderId]: { peerId: d.senderId, name: d.senderName, camOn: d.camOn } })); makePc(d.senderId, d.senderName, true); }
        else if (d.type === 'LEAVE') { pcsRef.current[d.senderId]?.close(); delete pcsRef.current[d.senderId]; setPeers(p => { const c = { ...p }; delete c[d.senderId]; return c; }); }
        else if (d.type === 'STATE' && inCall) setPeers(p => p[d.senderId] ? { ...p, [d.senderId]: { ...p[d.senderId], camOn: d.camOn } } : p);
        else if (d.type === 'OFFER' && inCall && d.targetId === deviceId) {
          const pc = makePc(d.senderId, d.senderName, false);
          await pc.setRemoteDescription(new RTCSessionDescription(d.sdp));
          const ans = await pc.createAnswer(); await pc.setLocalDescription(ans);
          signal({ type: 'ANSWER', targetId: d.senderId, sdp: ans });
        } else if (d.type === 'ANSWER' && inCall && d.targetId === deviceId) await pcsRef.current[d.senderId]?.setRemoteDescription(new RTCSessionDescription(d.sdp));
        else if (d.type === 'ICE' && inCall && d.targetId === deviceId && d.candidate) await pcsRef.current[d.senderId]?.addIceCandidate(new RTCIceCandidate(d.candidate));
      } catch {}
    };
    mqttClient.on('message', fn);
    return () => { mqttClient.removeListener('message', fn); };
  }, [mqttClient, deviceId, inCall, soundEnabled, makePc, signal]);

  const join = async () => {
    try {
      AI.unlockAudioEngine?.();
      streamRef.current = await navigator.mediaDevices.getUserMedia({ audio: true, video: false });
      setInCall(true); setCaller(null); signal({ type: 'JOIN', camOn: false });
    } catch { alert('يرجى السماح للمايكروفون من علامة القفل 🔒 أعلى المتصفح.'); }
  };

  const leave = () => {
    signal({ type: 'LEAVE' });
    Object.values(pcsRef.current).forEach(pc => pc.close()); pcsRef.current = {};
    streamRef.current?.getTracks().forEach(t => t.stop()); streamRef.current = null;
    setPeers({}); setInCall(false); setCamOn(false); setMicMuted(false);
  };

  const toggleCam = async () => {
    if (!streamRef.current) return;
    if (!camOn) {
      try {
        const vs = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user', width: 480, height: 360 } });
        const vt = vs.getVideoTracks()[0];
        streamRef.current.addTrack(vt);
        Object.values(pcsRef.current).forEach(pc => { pc.addTrack(vt, streamRef.current!); pc.createOffer().then(o => pc.setLocalDescription(o)).catch(() => {}); });
        setCamOn(true); setTimeout(() => { if (videoRef.current) videoRef.current.srcObject = streamRef.current; }, 80);
        signal({ type: 'STATE', camOn: true });
      } catch { alert('يرجى السماح للكاميرا من علامة القفل 🔒 أعلى المتصفح.'); }
    } else {
      streamRef.current.getVideoTracks().forEach(t => { t.stop(); streamRef.current?.removeTrack(t); });
      setCamOn(false); signal({ type: 'STATE', camOn: false });
    }
  };

  return (
    <div className="bg-black/40 border-b border-white/10 px-4 py-1.5 z-20">
      <div className="flex items-center justify-between text-xs">
        <div className="flex items-center gap-2">
          <PhoneCall className="w-3.5 h-3.5 text-emerald-400" />
          <span className="font-bold text-gray-200">المكالمات الصوتية والكاميرا</span>
          {caller && !inCall && <span className="px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300 font-bold animate-pulse">🔔 {caller} في المكالمة!</span>}
        </div>
        {!inCall ? (
          <button onClick={join} className="px-3 py-1 rounded-xl bg-emerald-500 text-slate-950 font-black text-xs flex items-center gap-1 cursor-pointer"><PhoneCall className="w-3 h-3" /> انضمام</button>
        ) : (
          <div className="flex items-center gap-1.5">
            <button onClick={() => { const n = !micMuted; streamRef.current?.getAudioTracks().forEach(t => { t.enabled = !n; }); setMicMuted(n); }} className={`px-2 py-1 rounded-lg text-[11px] font-bold cursor-pointer ${micMuted ? 'bg-red-500 text-white' : 'bg-white/10 text-emerald-300'}`}>{micMuted ? <MicOff className="w-3 h-3 inline" /> : <Mic className="w-3 h-3 inline" />} المايك</button>
            <button onClick={toggleCam} className={`px-2 py-1 rounded-lg text-[11px] font-bold cursor-pointer ${camOn ? 'bg-amber-400 text-slate-950' : 'bg-white/10 text-sky-300'}`}>{camOn ? <Video className="w-3 h-3 inline" /> : <VideoOff className="w-3 h-3 inline" />} {camOn ? 'إغلاق الكاميرا' : 'فتح الكاميرا 📷'}</button>
            <button onClick={() => setSpkMuted(!spkMuted)} className="p-1 rounded-lg bg-white/10 cursor-pointer">{spkMuted ? <VolumeX className="w-3.5 h-3.5 text-red-400" /> : <Volume2 className="w-3.5 h-3.5 text-emerald-300" />}</button>
            <button onClick={() => setMini(!mini)} className="p-1 rounded-lg bg-white/10 cursor-pointer">{mini ? <Maximize2 className="w-3.5 h-3.5" /> : <Minimize2 className="w-3.5 h-3.5" />}</button>
            <button onClick={leave} className="px-2.5 py-1 rounded-lg bg-red-500 text-white font-bold text-[11px] cursor-pointer"><PhoneOff className="w-3 h-3 inline" /> خروج</button>
          </div>
        )}
      </div>
      {inCall && !mini && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 mt-2">
          <div className="relative h-24 rounded-xl bg-black/60 border border-emerald-500/30 flex items-center justify-center overflow-hidden">
            {camOn ? <video ref={videoRef} autoPlay muted playsInline className="w-full h-full object-cover" /> : <span className="font-black text-emerald-300">{userName.charAt(0)}</span>}
            <span className="absolute bottom-1 right-2 text-[10px] bg-black/60 px-1.5 rounded">{userName} (أنت)</span>
          </div>
          {Object.values(peers).map((p: any) => (
            <div key={p.peerId} className="relative h-24 rounded-xl bg-black/60 border border-white/10 flex items-center justify-center overflow-hidden">
              {p.stream && <video autoPlay playsInline muted={spkMuted} ref={el => { if (el && el.srcObject !== p.stream) el.srcObject = p.stream; }} className={`w-full h-full object-cover ${p.camOn ? 'block' : 'hidden'}`} />}
              {!p.camOn && <span className="font-black text-teal-300">{p.name?.charAt(0)}</span>}
              <span className="absolute bottom-1 right-2 text-[10px] bg-black/60 px-1.5 rounded">{p.name}</span>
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
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [lightbox, setLightbox] = useState<string | null>(null);
  const [showMentions, setShowMentions] = useState(false);
  const [soundOn, setSoundOn] = useState(true);
  const [isOwner, setIsOwner] = useState(false);
  const [showOwner, setShowOwner] = useState(false);
  const [pinInput, setPinInput] = useState('');
  const [locked, setLocked] = useState(false);
  const [theme, setTheme] = useState<'emerald'|'gold'|'dark'|'purple'|'red'|'blue'>('emerald');
  const [bgColor, setBgColor] = useState('');
  const [siteTitle, setSiteTitle] = useState('whatapp');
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
    else if (d.eventType === 'GLOBAL_ALERT') { setAlertText(d.text); if (soundOn) AI.playAppSound?.('alert'); setTimeout(() => setAlertText(null), 6000); }
    else if (d.eventType === 'EMOJI_RAIN') { setRain(Array.from({ length: 18 }).map((_, i) => ({ id: Date.now() + i, emoji: d.emoji || '🎉', left: Math.random() * 90 + 5 }))); setTimeout(() => setRain([]), 3200); }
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

  const runActions = (actions: any[]) => {
    actions?.forEach(a => {
      if (a.type === 'THEME') emit({ eventType: 'THEME_CHANGE', theme: a.value });
      else if (a.type === 'BG') emit({ eventType: 'BG_CHANGE', color: a.value });
      else if (a.type === 'TITLE') emit({ eventType: 'TITLE_CHANGE', title: a.value });
      else if (a.type === 'CLEAR') emit({ eventType: 'CLEAR_CHAT' });
      else if (a.type === 'LOCK') emit({ eventType: 'ROOM_LOCK', locked: a.value === 'true' });
      else if (a.type === 'RAIN') emit({ eventType: 'EMOJI_RAIN', emoji: a.value || '🎉' });
      else if (a.type === 'ALERT') emit({ eventType: 'GLOBAL_ALERT', text: a.value });
    });
  };

  const handleCmd = async (body: string) => {
    const q = body.trim();
    const nat = AI.detectNaturalSiteActions?.(q);
    if (nat?.matched) { runActions(nat.actions); emit({ eventType: 'CHAT_MSG', payload: { id: 'ai_' + Date.now(), senderId: 'bot', senderName: '🤖 ذكاء واتاب', isAI: true, text: nat.reply, reactions: {}, timestamp: Date.now() } }); return; }
    setAiLoading(true);
    const raw = await AI.askModernAI(q, orKey, { siteTitle, currentTheme: theme, onlineCount: users.length, userName, isOwner });
    const parsed = AI.parseAIResponseCommands ? AI.parseAIResponseCommands(raw) : { cleanText: raw, actions: [] };
    runActions(parsed.actions); setAiLoading(false);
    emit({ eventType: 'CHAT_MSG', payload: { id: 'ai_' + Date.now(), senderId: 'bot', senderName: '🤖 ذكاء واتاب', isAI: true, text: parsed.cleanText || raw, reactions: {}, timestamp: Date.now() } });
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
    if (text.startsWith(aiPrefix) && text.length > aiPrefix.length) await handleCmd(text.slice(aiPrefix.length));
    else if (text.startsWith('!') && text.length > 1) await handleCmd(text.slice(1));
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

  const thMap: any = {
    emerald: 'bg-[#040d0a] from-emerald-600 to-teal-900', gold: 'bg-[#0c0904] from-amber-600 to-yellow-900',
    dark: 'bg-[#030509] from-slate-700 to-zinc-900', purple: 'bg-[#08040f] from-purple-600 to-fuchsia-950',
    red: 'bg-[#0d0405] from-rose-600 to-rose-950', blue: 'bg-[#030812] from-sky-600 to-indigo-950'
  };

  if (!isRegistered) return (
    <div className="min-h-screen bg-[#030907] text-white flex items-center justify-center p-4">
      <form onSubmit={e => { e.preventDefault(); if (!tempName.trim()) return; localStorage.setItem('whatapp_user_name', tempName.trim()); setUserName(tempName.trim()); setIsRegistered(true); }} className="w-full max-w-md bg-white/5 backdrop-blur-2xl border border-white/10 rounded-3xl p-8 space-y-4 text-center">
        <h1 className="text-2xl font-black text-emerald-400">واتاب • whatapp Pro Max</h1>
        <input type="text" required value={tempName} onChange={e => setTempName(e.target.value)} placeholder="اكتب اسمك فقط للدخول الفوري..." className="w-full px-4 py-3.5 rounded-2xl bg-black/50 border border-emerald-500/30 text-white text-center font-bold" />
        <button type="submit" className="w-full py-3.5 rounded-2xl bg-emerald-500 text-slate-950 font-black cursor-pointer">دخول الدردشة 🚀</button>
      </form>
    </div>
  );

  return (
    <div style={bgColor ? { backgroundColor: bgColor } : undefined} className={`h-screen w-screen overflow-hidden flex flex-col ${(thMap[theme] || thMap.emerald).split(' ')[0]} text-white`}>
      {rain.map(r => <div key={r.id} style={{ left: `${r.left}%`, top: '12%' }} className="fixed text-4xl z-50 animate-bounce pointer-events-none">{r.emoji}</div>)}
      {alertText && <div className="bg-amber-400 text-slate-950 font-black px-4 py-2 text-center text-xs flex justify-center gap-2"><Sparkles className="w-4 h-4" />{alertText}<button onClick={() => setAlertText(null)}><X className="w-4 h-4" /></button></div>}

      <header className="bg-black/40 backdrop-blur-xl border-b border-white/10 px-4 py-2.5 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <MessageSquare className="w-6 h-6 text-emerald-400" />
          <div>
            <h1 className="font-black text-sm">{siteTitle} {isOwner && <span className="text-amber-400 text-xs">👑</span>}</h1>
            <p className="text-[10px] text-emerald-400"><Radio className="w-3 h-3 inline animate-pulse" /> {mqttOk ? 'بث فوري' : 'متصل'} • {users.filter(u => u.online).length || 1} متصل</p>
          </div>
        </div>
        <div className="flex items-center gap-1.5">
          <button onClick={() => setSoundOn(!soundOn)} className="p-2 rounded-xl bg-white/5 cursor-pointer">{soundOn ? <Volume2 className="w-4 h-4 text-emerald-300" /> : <VolumeX className="w-4 h-4 text-red-400" />}</button>
          <button onClick={() => setShowUsers(!showUsers)} className="px-3 py-1.5 rounded-xl bg-white/5 text-xs font-bold flex items-center gap-1 cursor-pointer"><Users className="w-4 h-4 text-emerald-400" />{users.length}</button>
          <button onClick={() => setShowOwner(true)} className="p-2 rounded-xl bg-amber-400/20 text-amber-300 cursor-pointer"><Crown className="w-4 h-4" /></button>
        </div>
      </header>

      <InlineCallBar deviceId={deviceId} userName={userName} mqttClient={mqttRef.current} soundEnabled={soundOn} />

      <div className="flex-1 flex overflow-hidden relative">
        <main className="flex-1 overflow-y-auto px-3 md:px-6 py-4 space-y-3">
          {messages.map(m => {
            const me = m.senderId === deviceId;
            return (
              <div key={m.id} className={`flex items-end gap-2 ${me ? 'flex-row-reverse' : 'flex-row'} group`}>
                <div className="w-8 h-8 rounded-2xl bg-white/10 flex items-center justify-center font-black text-xs shrink-0">{m.isAI ? '🤖' : m.senderName?.charAt(0)}</div>
                <div className={`max-w-[80%] rounded-3xl p-3 border border-white/10 ${m.isAI ? 'bg-indigo-950/90' : me ? `bg-gradient-to-br ${(thMap[theme] || thMap.emerald).split(' ').slice(1).join(' ')}` : 'bg-white/5'}`}>
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <span className="text-xs font-bold text-emerald-300">{m.senderName}</span>
                    <div className="flex gap-1 opacity-70">
                      <button onClick={() => setReactMsgId(reactMsgId === m.id ? null : m.id)} className="cursor-pointer"><Smile className="w-3.5 h-3.5" /></button>
                      <button onClick={() => setReplyingTo(m)} className="cursor-pointer"><Reply className="w-3.5 h-3.5" /></button>
                      {isOwner && <button onClick={() => emit({ eventType: 'DELETE_MSG', msgId: m.id })} className="text-red-300 cursor-pointer"><Trash2 className="w-3.5 h-3.5" /></button>}
                    </div>
                  </div>
                  {m.replyTo && <div className="mb-1 p-1.5 rounded-xl bg-black/30 text-[11px]"><b>{m.replyTo.senderName}:</b> {m.replyTo.text}</div>}
                  {m.mediaUrl && m.mediaType === 'image' && <img src={m.mediaUrl} alt="" onClick={() => setLightbox(m.mediaUrl)} className="rounded-2xl max-h-60 mb-1 cursor-zoom-in" />}
                  {m.mediaUrl && m.mediaType === 'video' && <video src={m.mediaUrl} controls className="rounded-2xl max-h-60 w-full mb-1" />}
                  {m.mediaUrl && m.mediaType === 'audio' && <audio src={m.mediaUrl} controls className="w-56 h-10 my-1" />}
                  {m.text && <p className="text-sm whitespace-pre-wrap break-words">{m.text}</p>}
                  {reactMsgId === m.id && <div className="flex gap-1 mt-1 p-1 rounded-xl bg-black/80 w-fit">{REACTIONS.map(em => <button key={em} onClick={() => { emit({ eventType: 'REACTION', msgId: m.id, emoji: em, userName }); setReactMsgId(null); }} className="px-1 cursor-pointer">{em}</button>)}</div>}
                </div>
              </div>
            );
          })}
          {aiLoading && <div className="text-xs text-emerald-300 animate-pulse">🤖 ذكاء واتاب ينفذ طلبك...</div>}
          <div ref={endRef} />
        </main>

        {showUsers && (
          <aside className="w-64 bg-[#06110d] border-r border-white/10 p-3 overflow-y-auto z-30 absolute md:static inset-y-0 left-0 space-y-2">
            <div className="flex justify-between border-b border-white/10 pb-2 text-xs font-bold text-emerald-300"><span>المتواجدين ({users.length})</span><button onClick={() => setShowUsers(false)}><X className="w-4 h-4" /></button></div>
            {users.map(u => <div key={u.deviceId} className="p-2 rounded-xl bg-white/5 flex justify-between items-center text-xs"><span>{u.online ? '🟢' : '⚪'} {u.name}</span><button onClick={() => { setInputText(p => `${p} @${u.name} `); setShowUsers(false); }} className="text-emerald-300 text-[10px]">@منشن</button></div>)}
          </aside>
        )}
      </div>

      {showMentions && <div className="bg-[#071510] p-2 flex gap-1.5 flex-wrap border-t border-white/10"><button onClick={() => { setInputText(p => `${p} @الكل `); setShowMentions(false); }} className="px-2 py-1 rounded-lg bg-amber-400/20 text-amber-300 text-xs">@الكل</button>{users.map(u => <button key={u.deviceId} onClick={() => { setInputText(p => `${p} @${u.name} `); setShowMentions(false); }} className="px-2 py-1 rounded-lg bg-white/10 text-xs">@{u.name}</button>)}</div>}
      {showEmoji && <div className="bg-[#071410] p-2 max-h-40 overflow-y-auto grid grid-cols-10 gap-1 border-t border-white/10">{EMOJIS.map((em, i) => <button key={i} onClick={() => setInputText(p => p + em)} className="text-lg">{em}</button>)}</div>}

      <footer className="bg-black/40 border-t border-white/10 px-3 py-2">
        <form onSubmit={sendMsg} className="max-w-6xl mx-auto flex items-center gap-1.5">
          <input ref={fileRef} type="file" accept="image/*,video/*" onChange={e => { const f = e.target.files?.[0]; if (!f) return; const r = new FileReader(); r.onload = () => emit({ eventType: 'CHAT_MSG', payload: { id: 'f_' + Date.now(), senderId: deviceId, senderName: userName, isOwner, mediaUrl: r.result, mediaType: f.type.startsWith('video/') ? 'video' : 'image', text: '', reactions: {}, timestamp: Date.now() } }); r.readAsDataURL(f); }} className="hidden" />
          <button type="button" onClick={() => setShowEmoji(!showEmoji)} className="p-2 rounded-xl bg-white/5 text-amber-300 cursor-pointer"><Smile className="w-5 h-5" /></button>
          <button type="button" onClick={() => setShowMentions(!showMentions)} className="p-2 rounded-xl bg-white/5 text-amber-400 cursor-pointer"><AtSign className="w-5 h-5" /></button>
          <button type="button" onClick={() => fileRef.current?.click()} className="p-2 rounded-xl bg-white/5 text-emerald-300 cursor-pointer"><Paperclip className="w-5 h-5" /></button>
          <input type="text" value={inputText} onChange={e => setInputText(e.target.value)} placeholder={recAudio ? '🎤 جاري تسجيل الصوت...' : `اكتب رسالتك أو @ للمنشن أو ${aiPrefix} للأوامر والذكاء...`} className="flex-1 px-4 py-2.5 rounded-2xl bg-black/50 border border-white/15 text-sm text-white" />
          {inputText.trim() ? <button type="submit" className="p-3 rounded-2xl bg-emerald-500 text-slate-950 font-black cursor-pointer"><Send className="w-5 h-5" /></button> : <button type="button" onClick={toggleMicRec} className={`p-3 rounded-2xl cursor-pointer ${recAudio ? 'bg-red-500 text-white animate-pulse' : 'bg-white/10 text-emerald-400'}`}>{recAudio ? <StopCircle className="w-5 h-5" /> : <Mic className="w-5 h-5" />}</button>}
        </form>
      </footer>

      {lightbox && <div onClick={() => setLightbox(null)} className="fixed inset-0 bg-black/90 z-50 flex items-center justify-center p-4"><img src={lightbox} alt="" className="max-h-[85vh] rounded-2xl" /></div>}

      {showOwner && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-xl flex items-center justify-center p-4 z-50">
          <div className="bg-[#091813] border border-emerald-500/35 rounded-3xl p-5 w-full max-w-lg max-h-[85vh] overflow-y-auto space-y-3">
            <div className="flex justify-between items-center"><h3 className="font-black text-amber-300 flex items-center gap-1"><Crown className="w-5 h-5" /> لوحة الأونر والأوامر</h3><button onClick={() => setShowOwner(false)}><X className="w-5 h-5" /></button></div>
            {!isOwner ? (
              <div className="flex gap-2"><input type="password" value={pinInput} onChange={e => setPinInput(e.target.value)} placeholder="رمز الأونر (9999)" className="flex-1 px-3 py-2 rounded-xl bg-black/50 border border-white/15 text-sm" /><button onClick={() => { if (pinInput === '9999') { setIsOwner(true); localStorage.setItem('whatapp_is_owner', 'true'); } }} className="px-4 py-2 rounded-xl bg-amber-400 text-slate-950 font-black text-xs">تفعيل</button></div>
            ) : (
              <div className="space-y-2">
                <div className="grid grid-cols-3 gap-2">
                  <button onClick={() => emit({ eventType: 'ROOM_LOCK', locked: !locked })} className="p-2 rounded-xl bg-white/10 text-xs font-bold">{locked ? 'فتح الشات' : 'قفل الشات'}</button>
                  <button onClick={() => emit({ eventType: 'CLEAR_CHAT' })} className="p-2 rounded-xl bg-red-500/20 text-red-300 text-xs font-bold">مسح الشات</button>
                  <button onClick={() => emit({ eventType: 'EMOJI_RAIN', emoji: '🎉' })} className="p-2 rounded-xl bg-amber-500/20 text-amber-300 text-xs font-bold">مطر 🎉</button>
                </div>
                <div className="grid grid-cols-6 gap-1">{(['emerald','gold','dark','purple','red','blue'] as const).map(t => <button key={t} onClick={() => emit({ eventType: 'THEME_CHANGE', theme: t })} className="py-1 rounded-lg bg-white/10 text-[10px] font-bold">{t}</button>)}</div>
              </div>
            )}
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5 max-h-48 overflow-y-auto pt-2 border-t border-white/10">
              {CATALOG.map((c: any, i: number) => <button key={i} onClick={() => { handleCmd(c.trigger.replace(/^!/, '')); setShowOwner(false); }} className="p-2 rounded-xl bg-white/5 hover:bg-emerald-500/20 text-right"><div className="text-xs font-bold text-amber-300">{c.trigger}</div><div className="text-[10px] text-gray-400 truncate">{c.desc}</div></button>)}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
