"h-[100dvh] w-screen bg-gradient-to-br from-[#065f46] via-[#059669] to-[#10b981] flex items-center justify-center p-4">
        <div className="w-full max-w-sm bg-white rounded-3xl shadow-2xl p-6 space-y-4 text-center">
          <div className="w-16 h-16 mx-auto rounded-2xl bg-emerald-100 text-emerald-700 flex items-center justify-center text-3xl font-black shadow">
            💬
          </div>
          <h1 className="text-2xl font-black text-emerald-900">{roomTitle}</h1>
          <p className="text-xs text-slate-500">أدخل اسمك للانضمام للدردشة والمكالمات المباشرة</p>
          <input
            type="text"
            value={inputName}
            onChange={(e) => setInputName(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && inputName.trim()) {
                const clean = inputName.trim();
                localStorage.setItem('whatapp_username', clean);
                setUsername(clean);
              }
            }}
            placeholder="اكتب اسمك هنا..."
            className="w-full px-4 py-3 rounded-2xl bg-emerald-50 border border-emerald-200 text-slate-900 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
          />
          <button
            onClick={() => {
              if (!inputName.trim()) return;
              const clean = inputName.trim();
              localStorage.setItem('whatapp_username', clean);
              setUsername(clean);
            }}
            className="w-full py-3 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white font-black text-sm shadow-lg transition cursor-pointer"
          >
            دخول الغرفة 🚀
          </button>
        </div>
      </div>
    );
  }

  // صفحة المكالمة المستقلة (60 FPS + تحكم كامل)
  if (activePage === 'call') {
    return (
      <div dir="rtl" className="h-[100dvh] w-screen bg-slate-950 text-white flex flex-col justify-between overflow-hidden">
        <header className="px-4 py-3 bg-slate-900/90 border-b border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-pulse" />
            <span className="font-black text-sm">غرفة المكالمة المباشرة ({callPeers.length || 1})</span>
          </div>
          <button
            onClick={() => setActivePage('chat')}
            className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold cursor-pointer"
          >
            العودة للشات 💬
          </button>
        </header>

        <main className="flex-1 p-4 grid grid-cols-1 sm:grid-cols-2 gap-3 overflow-y-auto">
          <div className="relative min-h-[200px] rounded-2xl bg-slate-900 border border-emerald-500/30 flex items-center justify-center overflow-hidden">
            <video
              ref={localVideoRef}
              autoPlay
              playsInline
              muted
              className={`w-full h-full object-cover ${isCamOn ? 'block' : 'hidden'}`}
            />
            {!isCamOn && (
              <div className="flex flex-col items-center gap-2">
                <div className="w-16 h-16 rounded-full bg-emerald-600/20 border border-emerald-400/40 flex items-center justify-center text-2xl font-black text-emerald-300">
                  {username.charAt(0)}
                </div>
                <span className="text-xs font-bold text-slate-300">{username} (أنت)</span>
              </div>
            )}
            <span className="absolute bottom-2 right-2 px-2.5 py-0.5 rounded-lg bg-black/60 text-[11px] font-bold">
              {username} {isMuted ? '🔇' : '🎙️'}
            </span>
          </div>

          {callPeers
            .filter((p) => p !== username)
            .map((peer) => {
              const isZoomed = zoomedPeer === peer;
              return (
                <div
                  key={peer}
                  onClick={() => setZoomedPeer(isZoomed ? null : peer)}
                  className={`relative min-h-[200px] rounded-2xl bg-slate-900 border border-slate-700 flex items-center justify-center overflow-hidden cursor-pointer ${
                    isZoomed ? 'sm:col-span-2 min-h-[340px]' : ''
                  }`}
                >
                  <video
                    ref={(el) => {
                      remoteVideoRefs.current[peer] = el;
                      if (el && remoteStreamsRef.current[peer]) {
                        el.srcObject = remoteStreamsRef.current[peer];
                      }
                    }}
                    autoPlay
                    playsInline
                    muted={isSpeakerOff}
                    className={`w-full h-full object-cover ${remoteVideoReady[peer] ? 'block' : 'hidden'}`}
                  />
                  {!remoteVideoReady[peer] && remoteFrames[peer] && (
                    <img src={remoteFrames[peer]} alt={peer} className="w-full h-full object-cover" />
                  )}
                  {!remoteVideoReady[peer] && !remoteFrames[peer] && (
                    <div className="flex flex-col items-center gap-2">
                      <div className="w-16 h-16 rounded-full bg-sky-600/20 border border-sky-400/40 flex items-center justify-center text-2xl font-black text-sky-300">
                        {peer.charAt(0)}
                      </div>
                      <span className="text-xs font-bold text-slate-300">{peer}</span>
                    </div>
                  )}
                  <span className="absolute bottom-2 right-2 px-2.5 py-0.5 rounded-lg bg-black/60 text-[11px] font-bold">
                    {peer}
                  </span>
                </div>
              );
            })}
        </main>

        <footer className="p-4 bg-slate-900/95 border-t border-slate-800 flex items-center justify-center gap-3">
          <button
            onClick={() => {
              const next = !isMuted;
              localStreamRef.current?.getAudioTracks().forEach((t) => {
                t.enabled = !next;
              });
              setIsMuted(next);
            }}
            className={`px-4 py-2.5 rounded-2xl text-xs font-black cursor-pointer ${
              isMuted ? 'bg-amber-500 text-slate-950' : 'bg-slate-800 hover:bg-slate-700 text-white'
            }`}
          >
            {isMuted ? 'فك الكتم 🎙️' : 'كتم المايك 🔇'}
          </button>

          <button
            onClick={toggleCallCamera}
            className={`px-4 py-2.5 rounded-2xl text-xs font-black cursor-pointer ${
              isCamOn ? 'bg-emerald-500 text-slate-950' : 'bg-slate-800 hover:bg-slate-700 text-white'
            }`}
          >
            {isCamOn ? 'إيقاف الكاميرا 📷' : 'تشغيل الكاميرا 📹'}
          </button>

          <button
            onClick={() => setIsSpeakerOff(!isSpeakerOff)}
            className={`px-4 py-2.5 rounded-2xl text-xs font-black cursor-pointer ${
              isSpeakerOff ? 'bg-amber-500 text-slate-950' : 'bg-slate-800 hover:bg-slate-700 text-white'
            }`}
          >
            {isSpeakerOff ? 'تشغيل الصوت 🔊' : 'كتم السماعة 🔈'}
          </button>

          <button
            onClick={() => {
              setInCall(false);
              setActivePage('chat');
            }}
            className="px-5 py-2.5 rounded-2xl bg-red-600 hover:bg-red-500 text-white text-xs font-black cursor-pointer"
          >
            إنهاء المكالمة 📞
          </button>
        </footer>
      </div>
    );
  }

  // الصفحة الرئيسية للدردشة
  return (
    <div
      dir="rtl"
      style={customBg ? { backgroundColor: customBg } : undefined}
      className={`h-[100dvh] w-screen flex flex-col overflow-hidden ${currentTheme.pageBg}`}
    >
      {mentionAlert && (
        <div className="fixed top-14 left-1/2 -translate-x-1/2 z-50 px-4 py-2 rounded-2xl bg-emerald-600 text-white text-xs font-black shadow-xl">
          {mentionAlert}
        </div>
      )}

      {emojiRain && (
        <div className="fixed inset-0 pointer-events-none z-40 flex items-center justify-center text-6xl animate-bounce">
          {emojiRain} {emojiRain} {emojiRain}
        </div>
      )}

      <header className={`px-3 sm:px-5 py-2.5 flex items-center justify-between gap-2 z-20 ${currentTheme.headerBg}`}>
        <div className="flex items-center gap-2 min-w-0">
          <span className={`w-2.5 h-2.5 rounded-full shrink-0 ${isConnected ? 'bg-lime-300' : 'bg-amber-300'}`} />
          <h1 className="font-black text-sm sm:text-base truncate">{roomTitle}</h1>
          <span className="hidden sm:inline-block text-[11px] bg-white/15 px-2 py-0.5 rounded-full">
            {onlineUsers.length || 1} متصل
          </span>
          {isAiTyping && <span className="text-[11px] bg-white/20 px-2 py-0.5 rounded-full animate-pulse">🤖 يفكر...</span>}
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            onClick={() => {
              setInCall(true);
              setActivePage('call');
            }}
            className="px-3 py-1.5 rounded-xl bg-white text-emerald-800 hover:bg-emerald-50 font-black text-xs shadow cursor-pointer"
          >
            مكالمة 📞
          </button>

          <button
            onClick={() => setShowPermsModal(true)}
            className="px-3 py-1.5 rounded-xl bg-white/15 hover:bg-white/25 font-bold text-xs cursor-pointer"
          >
            🛡️ الأذونات
          </button>

          <button
            onClick={() => setShowOwnerModal(true)}
            className="px-3 py-1.5 rounded-xl bg-white/15 hover:bg-white/25 font-bold text-xs cursor-pointer"
          >
            👑 {isOwner ? 'الأونر' : 'إدارة'}
          </button>
        </div>
      </header>

      {pinnedMessage && (
        <div className="px-4 py-1.5 bg-emerald-100 border-b border-emerald-300 text-emerald-950 text-xs font-bold flex items-center justify-between">
          <span className="truncate">📌 مثبت: {pinnedMessage}</span>
          {isOwner && (
            <button onClick={() => emit({ type: 'PIN', value: '' })} className="text-emerald-700 hover:underline mr-2 cursor-pointer">
              إزالة
            </button>
          )}
        </div>
      )}

      <main className={`flex-1 overflow-y-auto p-3 sm:p-5 space-y-3 ${currentTheme.chatBg}`}>
        {messages.map((m) => {
          const mine = m.sender === username;
          return (
            <div key={m.id} className={`flex flex-col ${mine ? 'items-start' : 'items-end'}`}>
              <div
                className={`max-w-[82%] sm:max-w-[62%] rounded-2xl px-3.5 py-2.5 border shadow-sm ${
                  mine ? currentTheme.myMsg : currentTheme.otherMsg
                }`}
              >
                <div className="flex items-center justify-between gap-3 mb-1 text-[11px] opacity-85 font-bold">
                  <span>{m.sender}</span>
                  <span>{m.time}</span>
                </div>

                {m.mediaType === 'image' && m.mediaUrl && (
                  <img
                    src={m.mediaUrl}
                    alt={m.text || 'صورة'}
                    onClick={() => setPreviewMedia({ url: m.mediaUrl, type: 'image' })}
                    className="rounded-xl max-h-60 object-cover mb-1.5 cursor-pointer"
                  />
                )}

                {m.mediaType === 'video' && m.mediaUrl && (
                  <video src={m.mediaUrl} controls className="rounded-xl max-h-60 mb-1.5" />
                )}

                {m.mediaType === 'audio' && m.mediaUrl && (
                  <audio src={m.mediaUrl} controls className="w-56 mb-1.5" />
                )}

                {m.text && <p className={`${fontClass} whitespace-pre-wrap break-words leading-relaxed`}>{m.text}</p>}

                <div className="flex items-center justify-between gap-2 mt-1.5 pt-1 border-t border-current/10 text-xs">
                  <div className="flex items-center gap-1">
                    {['👍', '❤️', '😂', '🔥'].map((emo) => (
                      <button
                        key={emo}
                        onClick={() => emit({ type: 'REACTION', msgId: m.id, user: username, emoji: emo })}
                        className="hover:scale-125 transition cursor-pointer"
                      >
                        {emo}
                      </button>
                    ))}
                  </div>
                  {m.reactions && Object.keys(m.reactions).length > 0 && (
                    <div className="flex items-center gap-1 text-[11px]">
                      {Object.values(m.reactions).map((emo: any, idx: number) => (
                        <span key={idx}>{emo}</span>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          );
        })}
        <div ref={messagesEndRef} />
      </main>

      <footer className={`px-2.5 sm:px-4 py-2.5 flex items-center gap-1.5 z-20 ${currentTheme.barBg}`}>
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*,video/*,audio/*"
          onChange={handleFileUpload}
          className="hidden"
        />

        <button
          onClick={() => fileInputRef.current?.click()}
          className="p-2.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 text-sm cursor-pointer"
          title="إرفاق ملف"
        >
          📎
        </button>

        <button
          onClick={() => setShowSnapModal(true)}
          className="p-2.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 text-sm cursor-pointer"
          title="التقاط صورة بالكاميرا"
        >
          📷
        </button>

        <button
          onClick={toggleVoiceRecording}
          className={`p-2.5 rounded-xl border text-sm cursor-pointer ${
            isRecording
              ? 'bg-red-600 text-white border-red-700 animate-pulse'
              : 'bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border-emerald-200'
          }`}
          title="تسجيل صوتي"
        >
          {isRecording ? '⏹️' : '🎤'}
        </button>

        <input
          type="text"
          value={inputText}
          onChange={(e) => setInputText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
              e.preventDefault();
              sendMessage();
            }
          }}
          disabled={isChatLocked && !isOwner}
          placeholder={
            isChatLocked && !isOwner
              ? '🔒 الدردشة مقفلة حالياً'
              : `اكتب رسالة أو ابدأ بـ ${botPrefix} للذكاء الاصطناعي...`
          }
          className={`flex-1 px-3.5 py-2.5 rounded-2xl text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500 ${currentTheme.inputBg}`}
        />

        <button
          onClick={() => sendMessage()}
          className={`px-4 py-2.5 rounded-2xl text-xs sm:text-sm font-black shadow cursor-pointer ${currentTheme.accent}`}
        >
          إرسال ➤
        </button>
      </footer>

      {showSnapModal && (
        <div className="fixed inset-0 bg-black/80 z-50 flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-white text-slate-900 rounded-3xl p-4 space-y-3 shadow-2xl">
            <div className="flex items-center justify-between">
              <span className="font-black text-sm text-emerald-800">📷 التقاط صورة فورية</span>
              <button onClick={() => setShowSnapModal(false)} className="text-slate-500 hover:text-slate-800 font-bold cursor-pointer">
                ✕
              </button>
            </div>
            <video
              ref={snapVideoRef}
              autoPlay
              playsInline
              muted
              className="w-full h-64 object-cover rounded-2xl bg-slate-900"
            />
            <div className="flex items-center justify-between gap-2">
              <button
                onClick={() => setSnapFacing((f) => (f === 'user' ? 'environment' : 'user'))}
                className="px-3 py-2 rounded-xl bg-emerald-50 text-emerald-800 border border-emerald-200 text-xs font-bold cursor-pointer"
              >
                🔄 تبديل العدسة
              </button>
              <button
                onClick={captureAndSendPhoto}
                className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black cursor-pointer"
              >
                التقاط وإرسال 📸
              </button>
            </div>
          </div>
        </div>
      )}

      {showPermsModal && (
        <div className="fixed inset-0 bg-black/70 z-50 flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-white text-slate-900 rounded-3xl p-5 space-y-3 shadow-2xl">
            <div className="flex items-center justify-between border-b border-emerald-100 pb-2">
              <span className="font-black text-sm text-emerald-800">🛡️ إدارة أذونات المتصفح</span>
              <button onClick={() => setShowPermsModal(false)} className="text-slate-500 hover:text-slate-800 font-bold cursor-pointer">
                ✕
              </button>
            </div>

            <div className="space-y-2 text-xs">
              <div className="flex items-center justify-between p-2.5 rounded-2xl bg-emerald-50">
                <span>📷 الكاميرا ({permsStatus.camera})</span>
                <button onClick={requestCameraPerm} className="px-3 py-1 rounded-xl bg-emerald-600 text-white font-bold cursor-pointer">
                  تفعيل
                </button>
              </div>
              <div className="flex items-center justify-between p-2.5 rounded-2xl bg-emerald-50">
                <span>🎤 المايكروفون ({permsStatus.mic})</span>
                <button onClick={requestMicPerm} className="px-3 py-1 rounded-xl bg-emerald-600 text-white font-bold cursor-pointer">
                  تفعيل
                </button>
              </div>
              <div className="flex items-center justify-between p-2.5 rounded-2xl bg-emerald-50">
                <span>🔔 الإشعارات ({permsStatus.notify})</span>
                <button onClick={requestNotifyPerm} className="px-3 py-1 rounded-xl bg-emerald-600 text-white font-bold cursor-pointer">
                  تفعيل
                </button>
              </div>
              <div className="flex items-center justify-between p-2.5 rounded-2xl bg-emerald-50">
                <span>📁 الملفات والاستوديو ({permsStatus.files})</span>
                <button onClick={requestFilesPerm} className="px-3 py-1 rounded-xl bg-emerald-600 text-white font-bold cursor-pointer">
                  فتح
                </button>
              </div>
              <div className="flex items-center justify-between p-2.5 rounded-2xl bg-emerald-50">
                <span>🔊 الصوت ({permsStatus.audio})</span>
                <button onClick={requestAudioPerm} className="px-3 py-1 rounded-xl bg-emerald-600 text-white font-bold cursor-pointer">
                  اختبار
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {showOwnerModal && (
        <div className="fixed inset-0 bg-black/75 z-50 flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-white text-slate-900 rounded-3xl p-5 space-y-4 shadow-2xl max-h-[88vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-emerald-100 pb-2">
              <span className="font-black text-sm text-emerald-800">👑 لوحة التحكم والمظهر</span>
              <button onClick={() => setShowOwnerModal(false)} className="text-slate-500 hover:text-slate-800 font-bold cursor-pointer">
                ✕
              </button>
            </div>

            {!isOwner ? (
              <div className="space-y-2">
                <label className="block text-xs font-bold text-slate-700">أدخل رمز الأونر لتفعيل الصلاحيات الكاملة:</label>
                <div className="flex gap-2">
                  <input
                    type="password"
                    value={ownerPassInput}
                    onChange={(e) => setOwnerPassInput(e.target.value)}
                    placeholder="الرمز السري..."
                    className="flex-1 px-3 py-2 rounded-xl bg-emerald-50 border border-emerald-200 text-xs"
                  />
                  <button
                    onClick={() => {
                      if (ownerPassInput.trim() === '9999') {
                        setIsOwner(true);
                        localStorage.setItem('whatapp_is_owner', 'true');
                        setOwnerPassInput('');
                      } else {
                        alert('الرمز غير صحيح');
                      }
                    }}
                    className="px-4 py-2 rounded-xl bg-emerald-600 text-white font-black text-xs cursor-pointer"
                  >
                    دخول
                  </button>
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-2 text-xs">
                <button
                  onClick={() => emit({ type: 'LOCK', value: !isChatLocked })}
                  className="p-2.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-900 font-bold cursor-pointer"
                >
                  {isChatLocked ? '🔓 فتح الدردشة' : '🔒 قفل الدردشة'}
                </button>
                <button
                  onClick={() => emit({ type: 'CLEAR' })}
                  className="p-2.5 rounded-xl bg-red-50 hover:bg-red-100 text-red-700 font-bold cursor-pointer"
                >
                  🧹 مسح الشات للجميع
                </button>
              </div>
            )}

            <div className="space-y-2">
              <span className="block text-xs font-bold text-slate-700">اختر ثيم الغرفة:</span>
              <div className="grid grid-cols-2 gap-2">
                {Object.entries(THEMES).map(([key, t]) => (
                  <button
                    key={key}
                    onClick={() => emit({ type: 'THEME', value: key })}
                    className={`p-2 rounded-xl text-xs font-bold border cursor-pointer ${
                      theme === key
                        ? 'bg-emerald-600 text-white border-emerald-700'
                        : 'bg-emerald-50 text-emerald-900 border-emerald-200 hover:bg-emerald-100'
                    }`}
                  >
                    {t.name}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2 text-xs">
              <div className="flex items-center justify-between">
                <span className="font-bold text-slate-700">حجم الخط:</span>
                <div className="flex gap-1">
                  {(['small', 'normal', 'large'] as const).map((sz) => (
                    <button
                      key={sz}
                      onClick={() => emit({ type: 'FONT', value: sz })}
                      className={`px-2.5 py-1 rounded-lg font-bold cursor-pointer ${
                        fontSize === sz ? 'bg-emerald-600 text-white' : 'bg-emerald-50 text-emerald-800'
                      }`}
                    >
                      {sz === 'small' ? 'صغير' : sz === 'normal' ? 'عادي' : 'كبير'}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex items-center justify-between gap-2">
                <span className="font-bold text-slate-700">بادئة البوت:</span>
                <input
                  type="text"
                  value={botPrefix}
                  onChange={(e) => {
                    const v = e.target.value || '!';
                    setBotPrefix(v);
                    localStorage.setItem('whatapp_bot_prefix', v);
                  }}
                  className="w-20 px-2.5 py-1 rounded-lg bg-emerald-50 border border-emerald-200 text-center font-bold"
                />
              </div>
            </div>
          </div>
        </div>
      )}

      {previewMedia && (
        <div
          onClick={() => setPreviewMedia(null)}
          className="fixed inset-0 bg-black/85 z-50 flex items-center justify-center p-4 cursor-pointer"
        >
          <img src={previewMedia.url} alt="معاينة" className="max-h-[85vh] max-w-full rounded-2xl shadow-2xl" />
        </div>
      )}
    </div>
  );
}
