// @ts-nocheck
"use client";
import React, { useState, useEffect, useRef } from 'react';
import mqtt from 'mqtt';
import { Send, Mic, Camera, Video, Smile, ShieldCheck, StopCircle, Trash2, Users, Circle, Zap } from 'lucide-react';

// توليد أكثر من 240 إيموجي بسرعة فائقة
const generateEmojis = () => {
  const ranges = [
    [0x1F600, 0x1F64F],
    [0x1F910, 0x1F92F],
    [0x1F440, 0x1F480],
    [0x1F330, 0x1F37F],
  ];
  const emojis = [];
  ranges.forEach(([start, end]) => {
    for (let i = start; i <= end; i++) {
      emojis.push(String.fromCodePoint(i));
    }
  });
  return emojis;
};
const EMOJI_LIST = generateEmojis();
const CHAT_TOPIC = "whatapp_vercel_turbo_room_v4";
const MAX_MESSAGES_IN_RAM = 60; // حماية المتصفح من التعليق عند الضغط العالي

export default function WhatApp() {
  const [deviceId, setDeviceId] = useState('');
  const [userName, setUserName] = useState('');
  const [tempName, setTempName] = useState('');
  const [isRegistered, setIsRegistered] = useState(false);

  const [messages, setMessages] = useState([]);
  const [inputText, setInputText] = useState('');
  const [users, setUsers] = useState([]);
  const [showEmojis, setShowEmojis] = useState(false);

  const [isRecordingAudio, setIsRecordingAudio] = useState(false);
  const [cameraMode, setCameraMode] = useState(null);
  const [isRecordingVideo, setIsRecordingVideo] = useState(false);

  const [systemStatus, setSystemStatus] = useState('نشط - سرعة قصوى ⚡');
  const [healedCount, setHealedCount] = useState(0);

  const mqttClient = useRef(null);
  const messagesEndRef = useRef(null);
  const mediaRecorderRef = useRef(null);
  const videoStreamRef = useRef(null);
  const videoPreviewRef = useRef(null);
  const chunksRef = useRef([]);
  const lastSyncRef = useRef(Date.now());
  const seenIdsRef = useRef(new Set());

  // 1. نظام الإصلاح الذكي التلقائي وحماية الرام من التعليق
  useEffect(() => {
    const selfHeal = (errorMsg) => {
      console.warn("Self-Healing Triggered:", errorMsg);
      setSystemStatus('جاري معالجة الضغط وإصلاح النظام...');
      setHealedCount((prev) => prev + 1);

      if (videoStreamRef.current) {
        videoStreamRef.current.getTracks().forEach((t) => t.stop());
      }
      setCameraMode(null);
      setIsRecordingAudio(false);
      setIsRecordingVideo(false);

      if (mqttClient.current && !mqttClient.current.connected) {
        mqttClient.current.reconnect();
      }

      setTimeout(() => setSystemStatus('نشط - سرعة قصوى ⚡'), 1200);
    };

    window.onerror = (msg) => { selfHeal(msg); return true; };
    window.onunhandledrejection = (ev) => { selfHeal(ev.reason); return true; };

    return () => {
      window.onerror = null;
      window.onunhandledrejection = null;
    };
  }, []);

  // 2. قراءة اسم المتصفح المحفوظ
  useEffect(() => {
    let id = localStorage.getItem('whatapp_device_id');
    if (!id) {
      id = 'dev_' + Math.random().toString(36).substring(2, 10) + '_' + Date.now();
      localStorage.setItem('whatapp_device_id', id);
    }
    setDeviceId(id);

    const savedName = localStorage.getItem('whatapp_user_name');
    if (savedName) {
      setUserName(savedName);
      setIsRegistered(true);
    }
  }, []);

  // 3. محرك الاتصال المزدوج المضاد للضغط واللاق
  useEffect(() => {
    if (!isRegistered || !deviceId || !userName) return;
    lastSyncRef.current = Date.now();

    const addIncomingMessage = (msg) => {
      if (!msg || !msg.id || seenIdsRef.current.has(msg.id)) return;
      seenIdsRef.current.add(msg.id);

      // تنظيف ذاكرة الـ IDs إذا كبرت جداً
      if (seenIdsRef.current.size > 200) {
        const arr = Array.from(seenIdsRef.current).slice(-100);
        seenIdsRef.current = new Set(arr);
      }

      setMessages((prev) => {
        const updated = [...prev, msg];
        // حماية الرام: حذف أقدم الرسائل إذا تجاوزت الحد المسموح لمنع أي تعليق
        return updated.length > MAX_MESSAGES_IN_RAM
          ? updated.slice(-MAX_MESSAGES_IN_RAM)
          : updated;
      });
    };

    const client = mqtt.connect('wss://broker.emqx.io:8084/mqtt', {
      clientId: deviceId + '_' + Math.random().toString(16).slice(2, 6),
      clean: true,
      reconnectPeriod: 1500,
      connectTimeout: 5000,
    });

    client.on('connect', () => {
      client.subscribe(CHAT_TOPIC, { qos: 0 });
    });

    client.on('message', (topic, payload) => {
      if (topic === CHAT_TOPIC) {
        try {
          const msg = JSON.parse(payload.toString());
          addIncomingMessage(msg);
        } catch (e) {}
      }
    });

    mqttClient.current = client;

    let isFetching = false;
    const syncWithServer = async (status = 'online') => {
      if (isFetching) return; // منع تراكم الطلبات عند بطء الإنترنت
      isFetching = true;
      try {
        await fetch('/api/users', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ deviceId, name: userName, status }),
          keepalive: true,
        });
        const res = await fetch('/api/users?since=' + lastSyncRef.current);
        const data = await res.json();
        lastSyncRef.current = Date.now() - 1000;

        if (data.users) setUsers(data.users);
        if (data.messages && data.messages.length > 0) {
          data.messages.forEach((m) => addIncomingMessage(m));
        }
      } catch (e) {
      } finally {
        isFetching = false;
      }
    };

    syncWithServer('online');
    const interval = setInterval(() => syncWithServer('online'), 3000);

    // مسح الرسائل فوراً وتحويل الحالة لغير متصل عند إغلاق المتصفح
    const handleUnload = () => {
      setMessages([]);
      seenIdsRef.current.clear();
      navigator.sendBeacon(
        '/api/users',
        JSON.stringify({ deviceId, name: userName, status: 'offline' })
      );
    };
    window.addEventListener('beforeunload', handleUnload);

    return () => {
      clearInterval(interval);
      window.removeEventListener('beforeunload', handleUnload);
      client.end();
    };
  }, [isRegistered, deviceId, userName]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const handleRegister = (e) => {
    e.preventDefault();
    if (!tempName.trim()) return;
    localStorage.setItem('whatapp_user_name', tempName.trim());
    setUserName(tempName.trim());
    setIsRegistered(true);
  };

  // إرسال فوري بدون انتظار السيرفر (Zero-Lag)
  const broadcastMessage = async (type, content) => {
    const newMsg = {
      id: Date.now() + '_' + Math.random().toString(36).slice(2, 7),
      senderId: deviceId,
      senderName: userName,
      type,
      content,
      time: new Date().toLocaleTimeString('ar-SA', { hour: '2-digit', minute: '2-digit' }),
    };

    seenIdsRef.current.add(newMsg.id);
    setMessages((prev) => {
      const updated = [...prev, newMsg];
      return updated.length > MAX_MESSAGES_IN_RAM ? updated.slice(-MAX_MESSAGES_IN_RAM) : updated;
    });

    if (mqttClient.current && mqttClient.current.connected) {
      mqttClient.current.publish(CHAT_TOPIC, JSON.stringify(newMsg), { qos: 0 });
    }

    try {
      fetch('/api/users', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'message', msg: newMsg }),
      });
    } catch (e) {}
  };

  const handleSendText = (e) => {
    e.preventDefault();
    if (!inputText.trim()) return;
    broadcastMessage('text', inputText);
    setInputText('');
    setShowEmojis(false);
  };

  // تسجيل صوتي مضغوط خفيف جداً على الشبكة
  const toggleAudioRecording = async () => {
    if (isRecordingAudio) {
      mediaRecorderRef.current?.stop();
      setIsRecordingAudio(false);
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream, { audioBitsPerSecond: 32000 });
      chunksRef.current = [];
      recorder.ondataavailable = (e) => chunksRef.current.push(e.data);
      recorder.onstop = () => {
        const blob = new Blob(chunksRef.current, { type: 'audio/webm' });
        const reader = new FileReader();
        reader.onloadend = () => broadcastMessage('audio', reader.result);
        reader.readAsDataURL(blob);
        stream.getTracks().forEach((t) => t.stop());
      };
      recorder.start();
      mediaRecorderRef.current = recorder;
      setIsRecordingAudio(true);
    } catch (err) {
      alert('يرجى السماح بصلاحية المايكروفون.');
    }
  };

  // كاميرا صور وفيديو مضغوطة لعدم تعليق المتصفح
  const openCamera = async (mode) => {
    try {
      setCameraMode(mode);
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { width: 360, height: 270, frameRate: 15 },
        audio: mode === 'video',
      });
      videoStreamRef.current = stream;
      setTimeout(() => {
        if (videoPreviewRef.current) {
          videoPreviewRef.current.srcObject = stream;
        }
      }, 100);
    } catch (err) {
      setCameraMode(null);
      alert('يرجى السماح بصلاحية الكاميرا.');
    }
  };

  const closeCamera = () => {
    if (videoStreamRef.current) {
      videoStreamRef.current.getTracks().forEach((t) => t.stop());
    }
    setCameraMode(null);
    setIsRecordingVideo(false);
  };

  const capturePhoto = () => {
    if (!videoPreviewRef.current) return;
    const canvas = document.createElement('canvas');
    canvas.width = 360;
    canvas.height = 270;
    canvas.getContext('2d').drawImage(videoPreviewRef.current, 0, 0, canvas.width, canvas.height);
    const dataUrl = canvas.toDataURL('image/jpeg', 0.5);
    broadcastMessage('image', dataUrl);
    closeCamera();
  };

  const toggleVideoRecording = () => {
    if (isRecordingVideo) {
      mediaRecorderRef.current?.stop();
      setIsRecordingVideo(false);
      return;
    }
    if (!videoStreamRef.current) return;
    chunksRef.current = [];
    const recorder = new MediaRecorder(videoStreamRef.current, { videoBitsPerSecond: 150000 });
    recorder.ondataavailable = (e) => {
      if (e.data.size > 0) chunksRef.current.push(e.data);
    };
    recorder.onstop = () => {
      const blob = new Blob(chunksRef.current, { type: 'video/webm' });
      const reader = new FileReader();
      reader.onloadend = () => {
        broadcastMessage('video', reader.result);
        closeCamera();
      };
      reader.readAsDataURL(blob);
    };
    recorder.start();
    mediaRecorderRef.current = recorder;
    setIsRecordingVideo(true);
    // إيقاف تلقائي بعد 10 ثوانٍ لمنع تضخم حجم الفيديو وتعليق المتصفح
    setTimeout(() => {
      if (mediaRecorderRef.current && mediaRecorderRef.current.state === 'recording') {
        mediaRecorderRef.current.stop();
        setIsRecordingVideo(false);
      }
    }, 10000);
  };

  if (!isRegistered) {
    return (
      <div className="h-screen w-screen flex items-center justify-center bg-gradient-to-br from-emerald-950 via-emerald-900 to-green-950 p-4">
        <form
          onSubmit={handleRegister}
          className="bg-emerald-900/80 backdrop-blur-md border border-emerald-600/40 p-8 rounded-3xl shadow-2xl max-w-md w-full text-center space-y-6"
        >
          <div className="w-20 h-20 bg-emerald-500 rounded-full flex items-center justify-center mx-auto shadow-lg shadow-emerald-500/30">
            <span className="text-4xl font-black text-emerald-950">W</span>
          </div>
          <h1 className="text-3xl font-extrabold text-emerald-400 tracking-wider">whatapp</h1>
          <p className="text-emerald-200 text-sm">
            اكتب اسمك فقط للدخول الفوري (سيتم حفظه وتثبيته على متصفحك تلقائياً)
          </p>
          <input
            type="text"
            placeholder="اكتب اسمك هنا (مثال: محمد)..."
            value={tempName}
            onChange={(e) => setTempName(e.target.value)}
            className="w-full px-5 py-4 rounded-2xl bg-emerald-950/90 border border-emerald-500/50 text-white placeholder-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-400 text-lg text-center"
            required
            autoFocus
          />
          <button
            type="submit"
            className="w-full py-4 bg-emerald-500 hover:bg-emerald-400 text-emerald-950 font-bold rounded-2xl transition-all shadow-lg shadow-emerald-500/20 text-lg"
          >
            دخول للدردشة 🚀
          </button>
        </form>
      </div>
    );
  }

  return (
    <div className="h-screen w-screen flex flex-col md:flex-row bg-emerald-950 overflow-hidden">
      {/* القائمة الجانبية للمتصلين */}
      <div className="w-full md:w-80 bg-emerald-900/60 border-b md:border-b-0 md:border-l border-emerald-800 flex flex-col h-44 md:h-full shrink-0">
        <div className="p-3.5 bg-emerald-900 flex items-center justify-between border-b border-emerald-800">
          <div className="flex items-center gap-2">
            <div className="w-3 h-3 rounded-full bg-emerald-400 animate-ping" />
            <h1 className="text-xl font-black text-emerald-400 tracking-wide">whatapp</h1>
          </div>
          <span className="text-xs bg-emerald-800 text-emerald-200 px-3 py-1 rounded-full font-semibold">
            أنت: {userName}
          </span>
        </div>

        <div className="px-4 py-1.5 bg-emerald-950/60 border-b border-emerald-800/60 flex items-center justify-between text-[11px] text-emerald-300">
          <span className="flex items-center gap-1">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
            النظام الذكي: {systemStatus}
          </span>
          {healedCount > 0 && (
            <span className="bg-emerald-700 px-1.5 py-0.5 rounded text-[10px]">
              أصلح {healedCount}
            </span>
          )}
        </div>

        <div className="p-2.5 text-xs font-bold text-emerald-400 flex items-center gap-1.5">
          <Users className="w-4 h-4" />
          المستخدمين ({users.length})
        </div>
        <div className="flex-1 overflow-y-auto px-3 pb-2 space-y-1.5">
          {users.map((u) => (
            <div
              key={u.id}
              className="flex items-center justify-between p-2 rounded-xl bg-emerald-950/50 border border-emerald-800/40"
            >
              <div className="flex items-center gap-2">
                <div className="w-7 h-7 rounded-full bg-emerald-700 flex items-center justify-center font-bold text-xs">
                  {u.name ? u.name.charAt(0) : 'م'}
                </div>
                <span className="font-medium text-sm text-emerald-100">{u.name}</span>
              </div>
              <span
                className={`flex items-center gap-1 text-[11px] px-2 py-0.5 rounded-full font-semibold ${
                  u.isOnline
                    ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                    : 'bg-gray-800 text-gray-400'
                }`}
              >
                <Circle
                  className={`w-2 h-2 fill-current ${
                    u.isOnline ? 'text-emerald-400' : 'text-gray-500'
                  }`}
                />
                {u.isOnline ? 'متصل الآن' : 'مغلق المتصفح'}
              </span>
            </div>
          ))}
        </div>
      </div>

      {/* منطقة الدردشة */}
      <div className="flex-1 flex flex-col h-full bg-[#062c21] relative overflow-hidden">
        <div className="bg-emerald-900/80 backdrop-blur px-4 py-2 text-center text-xs text-emerald-200 border-b border-emerald-800 flex items-center justify-center gap-2">
          <Zap className="w-3.5 h-3.5 text-emerald-400" />
          <span>الرسائل فورية للجميع بدون لاق وتختفي تلقائياً عند إغلاق المتصفح</span>
          <button
            onClick={() => setMessages([])}
            className="text-emerald-400 hover:text-red-400 flex items-center gap-1 mr-3"
          >
            <Trash2 className="w-3.5 h-3.5" /> مسح
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-3">
          {messages.length === 0 && (
            <div className="h-full flex flex-col items-center justify-center text-emerald-600/60 text-center">
              <p className="text-lg font-bold">الدردشة جاهزة لتحمل الضغط العالي بدون تعليق</p>
              <p className="text-xs">أرسل نصاً، صوتاً، صورة، أو فيديو ليصل لجميع الحاضرين فوراً</p>
            </div>
          )}

          {messages.map((msg) => {
            const isMe = msg.senderId === deviceId;
            return (
              <div
                key={msg.id}
                className={`flex flex-col max-w-[82%] md:max-w-[60%] ${
                  isMe ? 'mr-auto items-end' : 'ml-auto items-start'
                }`}
              >
                <div
                  className={`p-3 rounded-2xl shadow-md ${
                    isMe
                      ? 'bg-emerald-600 text-white rounded-br-none'
                      : 'bg-emerald-900 border border-emerald-700 text-emerald-50 rounded-bl-none'
                  }`}
                >
                  <div className="text-[11px] font-bold text-emerald-300 mb-1">
                    {isMe ? 'أنت' : msg.senderName}
                  </div>

                  {msg.type === 'text' && (
                    <p className="text-base leading-relaxed break-words select-text">{msg.content}</p>
                  )}

                  {msg.type === 'image' && (
                    <img
                      src={msg.content}
                      alt="صورة"
                      className="rounded-xl max-h-60 object-cover mt-1"
                    />
                  )}

                  {msg.type === 'video' && (
                    <video
                      src={msg.content}
                      controls
                      playsInline
                      className="rounded-xl max-h-60 mt-1 bg-black"
                    />
                  )}

                  {msg.type === 'audio' && (
                    <audio src={msg.content} controls className="mt-1 w-52 md:w-64 h-10" />
                  )}

                  <div className="text-[10px] text-emerald-200/70 text-left mt-1">
                    {msg.time}
                  </div>
                </div>
              </div>
            );
          })}
          <div ref={messagesEndRef} />
        </div>

        {cameraMode && (
          <div className="absolute inset-0 bg-black/80 backdrop-blur-sm flex flex-col items-center justify-center p-4 z-50">
            <div className="bg-emerald-900 border border-emerald-600 p-4 rounded-3xl max-w-md w-full flex flex-col items-center gap-4">
              <h3 className="font-bold text-emerald-300">
                {cameraMode === 'photo' ? 'التقاط صورة سريعة 📷' : 'تسجيل فيديو سريع 🎥'}
              </h3>
              <video
                ref={videoPreviewRef}
                autoPlay
                muted
                playsInline
                className="w-full rounded-2xl bg-black aspect-video object-cover"
              />
              <div className="flex items-center gap-3 w-full">
                {cameraMode === 'photo' ? (
                  <button
                    type="button"
                    onClick={capturePhoto}
                    className="flex-1 py-3 bg-emerald-500 hover:bg-emerald-400 text-emerald-950 font-bold rounded-xl"
                  >
                    التقاط وإرسال 📸
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={toggleVideoRecording}
                    className={`flex-1 py-3 font-bold rounded-xl ${
                      isRecordingVideo
                        ? 'bg-red-500 text-white animate-pulse'
                        : 'bg-emerald-500 text-emerald-950'
                    }`}
                  >
                    {isRecordingVideo ? 'إيقاف وإرسال الفيديو ⏹️' : 'بدء تسجيل الفيديو 🔴'}
                  </button>
                )}
                <button
                  type="button"
                  onClick={closeCamera}
                  className="px-5 py-3 bg-emerald-950 text-emerald-300 rounded-xl"
                >
                  إلغاء
                </button>
              </div>
            </div>
          </div>
        )}

        {showEmojis && (
          <div className="h-52 bg-emerald-900/95 border-t border-emerald-700 p-3 overflow-y-auto grid grid-cols-8 md:grid-cols-12 gap-2 text-2xl">
            {EMOJI_LIST.map((emoji, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => setInputText((prev) => prev + emoji)}
                className="hover:bg-emerald-700/50 rounded-lg p-1 transition transform hover:scale-125"
              >
                {emoji}
              </button>
            ))}
          </div>
        )}

        <form
          onSubmit={handleSendText}
          className="p-2.5 bg-emerald-900 border-t border-emerald-800 flex items-center gap-1.5"
        >
          <button
            type="button"
            onClick={() => setShowEmojis(!showEmojis)}
            className="p-2.5 rounded-full bg-emerald-800 hover:bg-emerald-700 text-emerald-300 transition"
          >
            <Smile className="w-5 h-5" />
          </button>

          <button
            type="button"
            onClick={() => openCamera('photo')}
            className="p-2.5 rounded-full bg-emerald-800 hover:bg-emerald-700 text-emerald-300 transition"
          >
            <Camera className="w-5 h-5" />
          </button>

          <button
            type="button"
            onClick={() => openCamera('video')}
            className="p-2.5 rounded-full bg-emerald-800 hover:bg-emerald-700 text-emerald-300 transition"
          >
            <Video className="w-5 h-5" />
          </button>

          <button
            type="button"
            onClick={toggleAudioRecording}
            className={`p-2.5 rounded-full transition ${
              isRecordingAudio
                ? 'bg-red-500 text-white animate-pulse'
                : 'bg-emerald-800 hover:bg-emerald-700 text-emerald-300'
            }`}
          >
            {isRecordingAudio ? <StopCircle className="w-5 h-5" /> : <Mic className="w-5 h-5" />}
          </button>

          <input
            type="text"
            placeholder={isRecordingAudio ? 'جاري تسجيل الصوت...' : 'اكتب رسالتك هنا...'}
            value={inputText}
            onChange={(e) => setInputText(e.target.value)}
            className="flex-1 px-4 py-2.5 rounded-full bg-emerald-950 border border-emerald-700 text-white placeholder-emerald-500 focus:outline-none focus:border-emerald-400 text-sm md:text-base"
          />

          <button
            type="submit"
            className="p-2.5 px-4 rounded-full bg-emerald-500 hover:bg-emerald-400 text-emerald-950 font-bold transition flex items-center gap-1 shadow-lg shadow-emerald-500/20"
          >
            <Send className="w-5 h-5" />
          </button>
        </form>
      </div>
    </div>
  );
}
