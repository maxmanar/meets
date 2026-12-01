; break;
      case 'GLOBAL_ALERT':
        setGlobalAlert(data.text);
        if (soundEnabledRef.current) playAppSound('alert');
        setTimeout(() => setGlobalAlert(null), 5000);
        break;
      case 'EMOJI_RAIN': triggerEmojiRain(data.emoji || '🎉'); break;
      case 'USER_BADGE': setUserBadges(prev => ({ ...prev, [data.targetName]: data.badge })); break;
      case 'MUTE_USER': setMutedIds(prev => prev.includes(data.targetName) ? prev : [...prev, data.targetName]); break;
      case 'UNMUTE_USER': setMutedIds(prev => prev.filter(n => n !== data.targetName)); break;
      case 'KICK_USER':
        if (data.targetName === userName && !isOwner) {
          setKickedIds(prev => [...prev, data.targetName]);
          alert('تم طردك من الغرفة بواسطة الأونر.');
        }
        break;
      case 'PRESENCE':
        if (data.user?.deviceId) {
          setUsers(prev => {
            const others = prev.filter(u => u.deviceId !== data.user.deviceId);
            return [...others, { ...data.user, online: true, lastSeen: Date.now() }];
          });
        }
        break;
      case 'TYPING':
        if (data.senderId !== deviceId) {
          setTypingUsers(prev => ({
            ...prev,
            [data.senderId]: { name: data.senderName, action: data.action || 'يكتب...', time: Date.now() }
          }));
        }
        break;
    }
  }, [appendMessageSafely, userName, deviceId, isOwner, triggerEmojiRain]);

  const publishEvent = useCallback((eventType: string, payload: Record<string, any> = {}) => {
    const client = mqttClientRef.current;
    if (!client || !client.connected) return;
    try {
      client.publish(ROOM_TOPIC, JSON.stringify({ eventType, ...payload }), { qos: 0 });
    } catch (_) {}
  }, []);

  useEffect(() => {
    if (!isRegistered || !deviceId || !userName) return;
    let cancelled = false;
    let idx = 0;

    const connectBroker = () => {
      if (cancelled) return;
      const url = MQTT_BROKERS[idx % MQTT_BROKERS.length];
      idx += 1;
      const client = mqtt.connect(url, {
        clientId: `${deviceId}_${Math.random().toString(36).slice(2, 7)}`,
        clean: true,
        reconnectPeriod: 4000,
        connectTimeout: 8000,
      });
      mqttClientRef.current = client;

      client.on('connect', () => {
        if (cancelled) return;
        setMqttConnected(true);
        client.subscribe(ROOM_TOPIC, { qos: 0 });
        publishEvent('PRESENCE', {
          user: { deviceId, name: userName, online: true, lastSeen: Date.now(), isOwner, badge: userBadges[userName] }
        });
      });

      client.on('message', (topic, buf) => {
        if (topic !== ROOM_TOPIC) return;
        try {
          handleIncomingRealtimeEvent(JSON.parse(buf.toString()));
        } catch (_) {}
      });

      client.on('close', () => { if (!cancelled) setMqttConnected(false); });
      client.on('error', () => { if (!cancelled) setMqttConnected(false); });
    };

    connectBroker();

    const heartbeat = setInterval(() => {
      publishEvent('PRESENCE', {
        user: { deviceId, name: userName, online: true, lastSeen: Date.now(), isOwner, badge: userBadges[userName] }
      });
      setTypingUsers(prev => {
        const now = Date.now();
        const next: typeof prev = {};
        Object.entries(prev).forEach(([k, v]) => { if (now - v.time < 3500) next[k] = v; });
        return next;
      });
    }, 3000);

    return () => {
      cancelled = true;
      clearInterval(heartbeat);
      try { mqttClientRef.current?.end(true); } catch (_) {}
    };
  }, [isRegistered, deviceId, userName, isOwner, userBadges, handleIncomingRealtimeEvent, publishEvent]);

  const handleRegister = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = tempName.trim();
    if (!clean) return;
    unlockAudioEngine();
    localStorage.setItem('whatapp_user_name', clean);
    setUserName(clean);
    setIsRegistered(true);
  };

  const executeCommand = async (rawText: string) => {
    const trimmed = rawText.trim();
    if (!trimmed) return;

    const localAction: SiteAction | null = detectNaturalSiteActions(trimmed);
    if (localAction) {
      if (localAction.type === 'theme' && localAction.value) {
        publishEvent('THEME_CHANGE', { theme: localAction.value });
        handleIncomingRealtimeEvent({ eventType: 'THEME_CHANGE', theme: localAction.value });
        return;
      }
      if (localAction.type === 'rain') {
        const em = localAction.value || '🎉';
        publishEvent('EMOJI_RAIN', { emoji: em });
        triggerEmojiRain(em);
        return;
      }
      if (localAction.type === 'alert' && localAction.value) {
        publishEvent('GLOBAL_ALERT', { text: localAction.value });
        handleIncomingRealtimeEvent({ eventType: 'GLOBAL_ALERT', text: localAction.value });
        return;
      }
      if (localAction.type === 'clear' && isOwner) {
        publishEvent('CLEAR_CHAT');
        handleIncomingRealtimeEvent({ eventType: 'CLEAR_CHAT' });
        return;
      }
    }

    const msg: ChatMsg = {
      id: `${deviceId}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      senderId: deviceId,
      senderName: userName,
      senderBadge: userBadges[userName],
      isOwner,
      text: trimmed,
      replyTo: replyingTo ? { id: replyingTo.id, senderName: replyingTo.senderName, text: replyingTo.text } : undefined,
      reactions: {},
      timestamp: Date.now(),
    };

    setReplyingTo(null);
    appendMessageSafely(msg, userName, deviceId);
    publishEvent('CHAT_MSG', { payload: msg });
    if (soundEnabledRef.current) playAppSound('send');

    if (aiEnabled && trimmed.startsWith(aiPrefix)) {
      const prompt = trimmed.slice(aiPrefix.length).trim();
      if (!prompt) return;
      setAiLoading(true);
      try {
        const reply = await askModernAI(prompt, openRouterKey);
        const parsed = parseAIResponseCommands(reply);
        if (parsed.action) {
          handleIncomingRealtimeEvent({ eventType: 'GLOBAL_ALERT', text: parsed.action });
        }
        const aiMsg: ChatMsg = {
          id: `ai_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          senderId: 'ai_bot',
          senderName: 'مساعد whatapp الذكي',
          senderBadge: 'AI',
          isAI: true,
          text: parsed.cleanText || reply,
          reactions: {},
          timestamp: Date.now(),
        };
        appendMessageSafely(aiMsg, userName, deviceId);
        publishEvent('CHAT_MSG', { payload: aiMsg });
      } catch (_) {
      } finally {
        setAiLoading(false);
      }
    }
  };

  const handleSendMessage = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!inputText.trim()) return;
    if (roomLocked && !isOwner) return alert('الدردشة مقفلة حالياً من قِبل الأونر.');
    if (mutedIds.includes(userName) && !isOwner) return alert('أنت مكتوم حالياً.');
    if (slowModeSeconds > 0 && !isOwner) {
      const diff = Math.ceil((slowModeSeconds * 1000 - (Date.now() - lastSentTime)) / 1000);
      if (diff > 0) return alert(`الوضع البطيء مفعّل، انتظر ${diff} ثانية.`);
    }
    const textToSend = inputText;
    setInputText('');
    setLastSentTime(Date.now());
    await executeCommand(textToSend);
  };

  const handleInputChange = (val: string) => {
    setInputText(val);
    publishEvent('TYPING', { senderId: deviceId, senderName: userName, action: 'يكتب...' });
    const atIdx = val.lastIndexOf('@');
    if (atIdx !== -1 && (atIdx === 0 || val[atIdx - 1] === ' ')) {
      setMentionFilter(val.slice(atIdx + 1));
      setShowMentionPopup(true);
    } else {
      setShowMentionPopup(false);
    }
  };

  const toggleReaction = (msgId: string, emoji: string) => {
    publishEvent('REACTION', { msgId, emoji, userName });
    handleIncomingRealtimeEvent({ eventType: 'REACTION', msgId, emoji, userName });
    setActiveReactionMsgId(null);
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const mediaUrl = String(reader.result || '');
      const mediaType: ChatMsg['mediaType'] = file.type.startsWith('video/')
        ? 'video'
        : file.type.startsWith('audio/')
        ? 'audio'
        : 'image';
      const msg: ChatMsg = {
        id: `${deviceId}_${Date.now()}`,
        senderId: deviceId,
        senderName: userName,
        senderBadge: userBadges[userName],
        isOwner,
        text: file.name,
        mediaUrl,
        mediaType,
        reactions: {},
        timestamp: Date.now(),
      };
      appendMessageSafely(msg, userName, deviceId);
      publishEvent('CHAT_MSG', { payload: msg });
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const toggleVoiceRecording = async () => {
    if (!isRecordingAudio) {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        mediaStreamRef.current = stream;
        mediaChunksRef.current = [];
        const rec = new MediaRecorder(stream);
        rec.ondataavailable = (ev) => { if (ev.data.size > 0) mediaChunksRef.current.push(ev.data); };
        rec.onstop = () => {
          const blob = new Blob(mediaChunksRef.current, { type: 'audio/webm' });
          const reader = new FileReader();
          reader.onload = () => {
            const msg: ChatMsg = {
              id: `${deviceId}_${Date.now()}`,
              senderId: deviceId,
              senderName: userName,
              senderBadge: userBadges[userName],
              isOwner,
              text: `رسالة صوتية (${recordingSeconds} ث)`,
              mediaUrl: String(reader.result || ''),
              mediaType: 'audio',
              reactions: {},
              timestamp: Date.now(),
            };
            appendMessageSafely(msg, userName, deviceId);
            publishEvent('CHAT_MSG', { payload: msg });
          };
          reader.readAsDataURL(blob);
          stream.getTracks().forEach(t => t.stop());
        };
        mediaRecorderRef.current = rec;
        rec.start();
        setIsRecordingAudio(true);
      } catch (_) {
        setPermissionModal({ open: true, type: 'mic', status: 'denied' });
      }
    } else {
      mediaRecorderRef.current?.stop();
      setIsRecordingAudio(false);
    }
  };

  const openCameraModal = async (mode: 'photo' | 'video') => {
    setCameraMode(mode);
    setShowCameraModal(true);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user' }, audio: mode === 'video' });
      mediaStreamRef.current = stream;
      setTimeout(() => { if (videoPreviewRef.current) videoPreviewRef.current.srcObject = stream; }, 80);
    } catch (_) {
      setShowCameraModal(false);
      setPermissionModal({ open: true, type: 'camera', status: 'denied' });
    }
  };

  const closeCameraModal = () => {
    try { mediaRecorderRef.current?.stop(); } catch (_) {}
    mediaStreamRef.current?.getTracks().forEach(t => t.stop());
    mediaStreamRef.current = null;
    setIsRecordingVideo(false);
    setShowCameraModal(false);
  };

  const capturePhoto = () => {
    if (!videoPreviewRef.current) return;
    const canvas = document.createElement('canvas');
    canvas.width = videoPreviewRef.current.videoWidth || 640;
    canvas.height = videoPreviewRef.current.videoHeight || 480;
    const ctx = canvas.getContext('2d');
    ctx?.drawImage(videoPreviewRef.current, 0, 0, canvas.width, canvas.height);
    const dataUrl = canvas.toDataURL('image/jpeg', 0.85);
    const msg: ChatMsg = {
      id: `${deviceId}_${Date.now()}`,
      senderId: deviceId,
      senderName: userName,
      senderBadge: userBadges[userName],
      isOwner,
      text: 'صورة من الكاميرا',
      mediaUrl: dataUrl,
      mediaType: 'image',
      reactions: {},
      timestamp: Date.now(),
    };
    appendMessageSafely(msg, userName, deviceId);
    publishEvent('CHAT_MSG', { payload: msg });
    closeCameraModal();
  };

  const toggleVideoRecording = () => {
    if (!mediaStreamRef.current) return;
    if (!isRecordingVideo) {
      mediaChunksRef.current = [];
      const rec = new MediaRecorder(mediaStreamRef.current);
      rec.ondataavailable = (ev) => { if (ev.data.size > 0) mediaChunksRef.current.push(ev.data); };
      rec.onstop = () => {
        const blob = new Blob(mediaChunksRef.current, { type: 'video/webm' });
        const reader = new FileReader();
        reader.onload = () => {
          const msg: ChatMsg = {
            id: `${deviceId}_${Date.now()}`,
            senderId: deviceId,
            senderName: userName,
            senderBadge: userBadges[userName],
            isOwner,
            text: 'مقطع فيديو من الكاميرا',
            mediaUrl: String(reader.result || ''),
            mediaType: 'video',
            reactions: {},
            timestamp: Date.now(),
          };
          appendMessageSafely(msg, userName, deviceId);
          publishEvent('CHAT_MSG', { payload: msg });
          closeCameraModal();
        };
        reader.readAsDataURL(blob);
      };
      mediaRecorderRef.current = rec;
      rec.start();
      setIsRecordingVideo(true);
    } else {
      mediaRecorderRef.current?.stop();
      setIsRecordingVideo(false);
    }
  };

  const themeClasses: Record<typeof appTheme, string> = {
    emerald: 'from-[#05140f] via-[#071c16] to-[#040f0c]',
    gold: 'from-[#171204] via-[#241b06] to-[#110d03]',
    dark: 'from-[#09090b] via-[#111115] to-[#070709]',
    purple: 'from-[#12071f] via-[#1d0b33] to-[#0c0416]',
    red: 'from-[#1c0608] via-[#2b090d] to-[#120305]',
    blue: 'from-[#05101f] via-[#091b33] to-[#030a14]',
  };

  const fontSizeClass = chatFontSize === 'large' ? 'text-base' : chatFontSize === 'small' ? 'text-xs' : 'text-sm';

  if (!isRegistered) {
    return (
      <div dir="rtl" className={`min-h-screen bg-gradient-to-br ${themeClasses[appTheme]} text-white flex items-center justify-center p-4`}>
        <form onSubmit={handleRegister} className="w-full max-w-md bg-white/5 backdrop-blur-xl border border-white/10 rounded-3xl p-6 space-y-4 shadow-2xl">
          <div className="text-center space-y-1">
            <h1 className="text-2xl font-black text-emerald-400">{siteTitle}</h1>
            <p className="text-xs text-gray-400">اكتب اسمك للدخول إلى الغرفة المباشرة والمكالمات</p>
          </div>
          <input
            type="text"
            value={tempName}
            onChange={e => setTempName(e.target.value)}
            placeholder="اسمك في الدردشة..."
            className="w-full px-4 py-3 rounded-2xl bg-black/40 border border-white/15 text-sm focus:outline-none focus:border-emerald-400"
          />
          <button type="submit" className="w-full py-3 rounded-2xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-sm cursor-pointer">
            دخول الغرفة
          </button>
        </form>
      </div>
    );
  }

  const onlineUsers = users.filter(u => Date.now() - u.lastSeen < 12000);
  const filteredMentions = onlineUsers.filter(u => u.name.toLowerCase().includes(mentionFilter.toLowerCase()));

  return (
    <div
      dir="rtl"
      style={customBgColor ? { backgroundColor: customBgColor } : undefined}
      className={`h-screen flex flex-col bg-gradient-to-br ${themeClasses[appTheme]} text-white overflow-hidden select-none`}
    >
      {/* تنبيه منبثق عام */}
      {globalAlert && (
        <div className="fixed top-4 left-1/2 -translate-x-1/2 z-50 bg-amber-400 text-slate-950 px-5 py-2.5 rounded-2xl font-black text-xs shadow-2xl flex items-center gap-2">
          <ShieldAlert className="w-4 h-4" />
          <span>{globalAlert}</span>
        </div>
      )}

      {/* تنبيه المنشن */}
      {mentionToast && (
        <div className="fixed top-16 left-4 z-50 bg-emerald-500 text-slate-950 px-4 py-2.5 rounded-2xl font-bold text-xs shadow-xl flex items-center gap-2">
          <Bell className="w-4 h-4" />
          <span>@{userName} — {mentionToast.sender}: {mentionToast.text}</span>
        </div>
      )}

      {/* تساقط الإيموجي */}
      {floatingEmojis.map(item => (
        <div
          key={item.id}
          style={{ left: `${item.left}%` }}
          className="fixed top-0 text-3xl pointer-events-none z-40 animate-bounce"
        >
          {item.emoji}
        </div>
      ))}

      {/* الهيدر العلوي */}
      <header className="bg-black/40 backdrop-blur-md border-b border-white/10 px-4 py-2.5 flex items-center justify-between z-20">
        <div className="flex items-center gap-2.5">
          <span className={`w-2.5 h-2.5 rounded-full ${mqttConnected ? 'bg-emerald-400' : 'bg-red-500'}`} />
          <h1 className="font-black text-base text-emerald-300">{siteTitle}</h1>
          {roomLocked && <span className="px-2 py-0.5 rounded-full bg-red-500/20 text-red-300 text-[10px] font-bold">مقفل 🔒</span>}
          {aiLoading && <span className="px-2 py-0.5 rounded-full bg-purple-500/20 text-purple-300 text-[10px] font-bold animate-pulse">AI يكتب...</span>}
        </div>

        <div className="flex items-center gap-1.5">
          <button
            onClick={() => setSoundEnabled(!soundEnabled)}
            className="p-2 rounded-xl bg-white/5 hover:bg-white/10 text-gray-200 cursor-pointer"
            title="الصوت"
          >
            {soundEnabled ? <Volume2 className="w-4 h-4 text-emerald-400" /> : <VolumeX className="w-4 h-4 text-red-400" />}
          </button>
          <button
            onClick={() => setShowUsersSidebar(!showUsersSidebar)}
            className="px-2.5 py-1.5 rounded-xl bg-white/5 hover:bg-white/10 text-xs font-bold flex items-center gap-1 cursor-pointer"
          >
            <Users className="w-4 h-4 text-sky-300" />
            <span>{onlineUsers.length || 1}</span>
          </button>
          <button
            onClick={() => setShowOwnerModal(true)}
            className="px-3 py-1.5 rounded-xl bg-amber-400/20 hover:bg-amber-400/30 border border-amber-400/40 text-amber-300 text-xs font-black flex items-center gap-1 cursor-pointer"
          >
            <Crown className="w-4 h-4" />
            <span>الأونر</span>
          </button>
        </div>
      </header>

      {/* غرفة المكالمات الصوتية والكاميرا */}
      <InlineCallRoom
        deviceId={deviceId}
        userName={userName}
        mqttClient={mqttClientRef.current}
        soundEnabled={soundEnabled}
      />

      {/* رسالة مثبتة */}
      {pinnedMessage && (
        <div className="bg-amber-500/15 border-b border-amber-400/30 px-4 py-1.5 flex items-center justify-between text-xs">
          <div className="flex items-center gap-2 truncate">
            <Pin className="w-3.5 h-3.5 text-amber-300 shrink-0" />
            <span className="font-bold text-amber-200">{pinnedMessage.senderName}:</span>
            <span className="text-gray-200 truncate">{pinnedMessage.text}</span>
          </div>
          {isOwner && (
            <button onClick={() => { publishEvent('PIN_MSG', { msg: null }); setPinnedMessage(null); }} className="text-gray-400 hover:text-white cursor-pointer">
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      )}

      {/* منطقة الرسائل والقائمة الجانبية */}
      <div className="flex-1 flex overflow-hidden relative">
        <main className="flex-1 overflow-y-auto p-4 space-y-3 select-text">
          {messages.map(m => {
            const isMine = m.senderId === deviceId;
            return (
              <div key={m.id} className={`flex flex-col ${isMine ? 'items-start' : 'items-end'}`}>
                <div className={`max-w-[82%] sm:max-w-[65%] rounded-2xl px-3.5 py-2.5 border ${
                  m.isAI
                    ? 'bg-purple-950/60 border-purple-400/30'
                    : isMine
                    ? 'bg-emerald-500/20 border-emerald-400/30'
                    : 'bg-white/10 border-white/10'
                }`}>
                  <div className="flex items-center gap-1.5 mb-1 text-[11px] font-bold">
                    <span className={m.isAI ? 'text-purple-300' : 'text-emerald-300'}>{m.senderName}</span>
                    {m.isOwner && <Crown className="w-3 h-3 text-amber-400" />}
                    {m.senderBadge && (
                      <span className="px-1.5 py-0.2 rounded bg-amber-400/20 text-amber-300 text-[10px]">{m.senderBadge}</span>
                    )}
                  </div>

                  {m.replyTo && (
                    <div className="mb-1.5 px-2.5 py-1 rounded-xl bg-black/30 border-r-2 border-emerald-400 text-[11px] text-gray-300">
                      <span className="font-bold">{m.replyTo.senderName}: </span>
                      <span>{m.replyTo.text}</span>
                    </div>
                  )}

                  {m.mediaType === 'image' && m.mediaUrl && (
                    <img
                      src={m.mediaUrl}
                      alt={m.text}
                      onClick={() => setLightboxImage(m.mediaUrl!)}
                      className="rounded-xl max-h-60 object-cover mb-1.5 cursor-pointer"
                    />
                  )}
                  {m.mediaType === 'video' && m.mediaUrl && (
                    <video src={m.mediaUrl} controls className="rounded-xl max-h-60 mb-1.5" />
                  )}
                  {m.mediaType === 'audio' && m.mediaUrl && (
                    <audio src={m.mediaUrl} controls className="w-56 mb-1.5" />
                  )}

                  {m.text && <p className={`${fontSizeClass} whitespace-pre-wrap break-words leading-relaxed`}>{m.text}</p>}

                  {/* التفاعلات */}
                  {Object.keys(m.reactions || {}).some(k => (m.reactions[k] || []).length > 0) && (
                    <div className="flex flex-wrap gap-1 mt-1.5">
                      {Object.entries(m.reactions).map(([em, list]) =>
                        list.length > 0 ? (
                          <button
                            key={em}
                            onClick={() => toggleReaction(m.id, em)}
                            className="px-1.5 py-0.5 rounded-full bg-black/40 border border-white/10 text-[11px] flex items-center gap-1 cursor-pointer"
                          >
                            <span>{em}</span>
                            <span className="text-gray-300">{list.length}</span>
                          </button>
                        ) : null
                      )}
                    </div>
                  )}

                  {/* أزرار سريعة للرسالة */}
                  <div className="flex items-center gap-2 mt-1.5 text-[10px] text-gray-400">
                    <button onClick={() => setReplyingTo(m)} className="hover:text-white flex items-center gap-0.5 cursor-pointer">
                      <Reply className="w-3 h-3" /> رد
                    </button>
                    <button onClick={() => setActiveReactionMsgId(activeReactionMsgId === m.id ? null : m.id)} className="hover:text-white cursor-pointer">
                      تفاعل
                    </button>
                    <button
                      onClick={() => {
                        navigator.clipboard?.writeText(m.text);
                        setCopiedMsgId(m.id);
                        setTimeout(() => setCopiedMsgId(null), 1500);
                      }}
                      className="hover:text-white flex items-center gap-0.5 cursor-pointer"
                    >
                      {copiedMsgId === m.id ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                    </button>
                    {isOwner && (
                      <>
                        <button
                          onClick={() => { publishEvent('PIN_MSG', { msg: m }); setPinnedMessage(m); }}
                          className="hover:text-amber-300 cursor-pointer"
                        >
                          تثبيت
                        </button>
                        <button
                          onClick={() => { publishEvent('DELETE_MSG', { msgId: m.id }); handleIncomingRealtimeEvent({ eventType: 'DELETE_MSG', msgId: m.id }); }}
                          className="hover:text-red-400 cursor-pointer"
                        >
                          حذف
                        </button>
                      </>
                    )}
                    {isMine && <CheckCheck className="w-3 h-3 text-emerald-400 mr-auto" />}
                  </div>

                  {activeReactionMsgId === m.id && (
                    <div className="flex gap-1 mt-1.5 bg-black/70 p-1.5 rounded-xl border border-white/10">
                      {QUICK_REACTIONS.map(em => (
                        <button key={em} onClick={() => toggleReaction(m.id, em)} className="text-sm hover:scale-125 transition-transform cursor-pointer">
                          {em}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            );
          })}
          <div ref={messagesEndRef} />
        </main>

        {/* قائمة المتواجدين */}
        {showUsersSidebar && (
          <aside className="w-60 bg-black/50 backdrop-blur-md border-r border-white/10 p-3 space-y-2 overflow-y-auto z-20">
            <div className="flex items-center justify-between border-b border-white/10 pb-2">
              <span className="text-xs font-black text-sky-300">المتواجدون ({onlineUsers.length || 1})</span>
              <button onClick={() => setShowUsersSidebar(false)} className="text-gray-400 hover:text-white cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="space-y-1.5">
              <div className="p-2 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-xs flex items-center justify-between">
                <span className="font-bold">{userName} (أنت)</span>
                {isOwner && <Crown className="w-3.5 h-3.5 text-amber-400" />}
              </div>
              {onlineUsers.filter(u => u.deviceId !== deviceId).map(u => (
                <div key={u.deviceId} className="p-2 rounded-xl bg-white/5 text-xs flex items-center justify-between">
                  <span className="font-bold truncate">{u.name}</span>
                  <button
                    onClick={() => { setInputText(prev => `${prev} @${u.name} `); inputFieldRef.current?.focus(); }}
                    className="text-emerald-400 hover:underline text-[10px] cursor-pointer"
                  >
                    منشن
                  </button>
                </div>
              ))}
            </div>
          </aside>
        )}
      </div>

      {/* مؤشر الكتابة */}
      {Object.keys(typingUsers).length > 0 && (
        <div className="px-4 py-1 text-[11px] text-emerald-300 bg-black/30">
          {Object.values(typingUsers).map(t => `${t.name} ${t.action}`).join(' • ')}
        </div>
      )}

      {/* شريط الرد */}
      {replyingTo && (
        <div className="bg-black/50 border-t border-white/10 px-4 py-1.5 flex items-center justify-between text-xs">
          <div className="truncate">
            <span className="text-emerald-400 font-bold">رد على {replyingTo.senderName}: </span>
            <span className="text-gray-300">{replyingTo.text}</span>
          </div>
          <button onClick={() => setReplyingTo(null)} className="text-gray-400 hover:text-white cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* قائمة المنشن السريعة */}
      {showMentionPopup && filteredMentions.length > 0 && (
        <div className="bg-[#0b1f19] border-t border-emerald-500/30 px-4 py-2 flex gap-2 overflow-x-auto">
          {filteredMentions.map(u => (
            <button
              key={u.deviceId}
              onClick={() => {
                const atIdx = inputText.lastIndexOf('@');
                setInputText(`${inputText.slice(0, atIdx)}@${u.name} `);
                setShowMentionPopup(false);
                inputFieldRef.current?.focus();
              }}
              className="px-3 py-1 rounded-xl bg-white/10 hover:bg-emerald-500/20 text-xs font-bold shrink-0 cursor-pointer"
            >
              @{u.name}
            </button>
          ))}
        </div>
      )}

      {/* منتقي الإيموجي */}
      {showEmojiPicker && (
        <div className="bg-[#091813] border-t border-white/10 px-4 py-2.5 flex flex-wrap gap-2 max-h-36 overflow-y-auto">
          {EMOJI_LIST.map((em, i) => (
            <button
              key={i}
              onClick={() => { setInputText(prev => prev + em); inputFieldRef.current?.focus(); }}
              className="text-xl hover:scale-125 transition-transform cursor-pointer"
            >
              {em}
            </button>
          ))}
        </div>
      )}

      {/* شريط الإدخال السفلي */}
      <form onSubmit={handleSendMessage} className="bg-black/45 backdrop-blur-md border-t border-white/10 px-3 py-2.5 flex items-center gap-1.5 z-20">
        <input ref={fileInputRef} type="file" accept="image/*,video/*,audio/*" onChange={handleFileUpload} className="hidden" />
        <button type="button" onClick={() => setShowEmojiPicker(!showEmojiPicker)} className="p-2 rounded-xl bg-white/5 hover:bg-white/10 text-amber-300 cursor-pointer">
          <Smile className="w-4 h-4" />
        </button>
        <button type="button" onClick={() => fileInputRef.current?.click()} className="p-2 rounded-xl bg-white/5 hover:bg-white/10 text-sky-300 cursor-pointer">
          <Paperclip className="w-4 h-4" />
        </button>
        <button type="button" onClick={() => openCameraModal('photo')} className="p-2 rounded-xl bg-white/5 hover:bg-white/10 text-emerald-300 cursor-pointer">
          <Camera className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={toggleVoiceRecording}
          className={`p-2 rounded-xl cursor-pointer ${isRecordingAudio ? 'bg-red-500 text-white animate-pulse' : 'bg-white/5 hover:bg-white/10 text-rose-300'}`}
        >
          {isRecordingAudio ? <StopCircle className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
        </button>

        <input
          ref={inputFieldRef}
          type="text"
          value={inputText}
          onChange={e => handleInputChange(e.target.value)}
          placeholder={isRecordingAudio ? `جاري التسجيل... ${recordingSeconds}s` : `اكتب رسالة أو استخدم ${aiPrefix} للسؤال الذكي...`}
          className="flex-1 px-4 py-2.5 rounded-2xl bg-white/10 border border-white/10 text-sm focus:outline-none focus:border-emerald-400"
        />

        <button type="submit" className="px-4 py-2.5 rounded-2xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-xs flex items-center gap-1 cursor-pointer">
          <Send className="w-4 h-4" />
          <span>إرسال</span>
        </button>
      </form>

      {/* مودال الكاميرا */}
      {showCameraModal && (
        <div className="fixed inset-0 bg-black/85 z-50 flex items-center justify-center p-4">
          <div className="bg-[#091813] border border-white/15 rounded-3xl p-4 w-full max-w-md space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-black text-emerald-300">الكاميرا ({cameraMode === 'photo' ? 'صور' : 'فيديو'})</span>
              <button onClick={closeCameraModal} className="text-gray-400 hover:text-white cursor-pointer"><X className="w-5 h-5" /></button>
            </div>
            <video ref={videoPreviewRef} autoPlay playsInline muted className="w-full h-64 object-cover rounded-2xl bg-black" />
            <div className="flex justify-center gap-2">
              {cameraMode === 'photo' ? (
                <button onClick={capturePhoto} className="px-5 py-2 rounded-2xl bg-emerald-500 text-slate-950 font-black text-xs cursor-pointer">التقاط صورة</button>
              ) : (
                <button onClick={toggleVideoRecording} className={`px-5 py-2 rounded-2xl font-black text-xs cursor-pointer ${isRecordingVideo ? 'bg-red-500 text-white' : 'bg-amber-400 text-slate-950'}`}>
                  {isRecordingVideo ? 'إيقاف وإرسال' : 'بدء تسجيل فيديو'}
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* مودال الأذونات */}
      {permissionModal.open && (
        <div className="fixed inset-0 bg-black/80 z-50 flex items-center justify-center p-4">
          <div className="bg-[#091813] border border-white/15 rounded-3xl p-5 w-full max-w-sm space-y-3 text-center">
            <p className="text-sm font-bold text-amber-300">
              {permissionModal.type === 'mic' ? 'يرجى السماح بالوصول إلى المايكروفون' : 'يرجى السماح بالوصول إلى الكاميرا'}
            </p>
            <p className="text-xs text-gray-300">افتح إعدادات الموقع من شريط العنوان في المتصفح وفعّل الإذن ثم أعد المحاولة.</p>
            <button onClick={() => setPermissionModal({ ...permissionModal, open: false })} className="px-5 py-2 rounded-xl bg-emerald-500 text-slate-950 font-black text-xs cursor-pointer">
              حسناً
            </button>
          </div>
        </div>
      )}

      {/* معاينة الصورة */}
      {lightboxImage && (
        <div onClick={() => setLightboxImage(null)} className="fixed inset-0 bg-black/90 z-50 flex items-center justify-center p-4 cursor-pointer">
          <img src={lightboxImage} alt="معاينة" className="max-h-[88vh] max-w-full rounded-2xl" />
        </div>
      )}

      {/* لوحة الأونر */}
      <InlineOwnerModal
        show={showOwnerModal}
        onClose={() => setShowOwnerModal(false)}
        isOwner={isOwner}
        ownerPinInput={ownerPinInput}
        setOwnerPinInput={setOwnerPinInput}
        onUnlockOwner={() => {
          if (ownerPinInput.trim() === '9999') {
            setIsOwner(true);
            localStorage.setItem('whatapp_is_owner', 'true');
            setOwnerPinInput('');
          } else {
            alert('الرمز غير صحيح');
          }
        }}
        roomLocked={roomLocked}
        onToggleLock={() => {
          const next = !roomLocked;
          setRoomLocked(next);
          publishEvent('ROOM_LOCK', { locked: next });
        }}
        onClearChat={() => {
          publishEvent('CLEAR_CHAT');
          handleIncomingRealtimeEvent({ eventType: 'CLEAR_CHAT' });
        }}
        onEmojiRain={(em) => {
          publishEvent('EMOJI_RAIN', { emoji: em });
          triggerEmojiRain(em);
        }}
        appTheme={appTheme}
        onChangeTheme={(t) => {
          publishEvent('THEME_CHANGE', { theme: t });
          handleIncomingRealtimeEvent({ eventType: 'THEME_CHANGE', theme: t });
        }}
        aiEnabled={aiEnabled}
        setAiEnabled={setAiEnabled}
        aiPrefix={aiPrefix}
        setAiPrefix={setAiPrefix}
        openRouterKey={openRouterKey}
        setOpenRouterKey={setOpenRouterKey}
        onSaveSettings={() => {
          localStorage.setItem('whatapp_ai_prefix', aiPrefix);
          localStorage.setItem('whatapp_or_key', openRouterKey);
        }}
        onExecuteQuickCommand={(cmd) => executeCommand(cmd)}
      />
          </div>
  );
}
