"use client";

import React, { useState } from 'react';
import { Crown, X, Lock, Unlock, Trash2, Bot, Sparkles, Terminal } from 'lucide-react';
import { COMMANDS_CATALOG } from './ai-helper';

interface OwnerModalProps {
  isOwner: boolean;
  ownerPinInput: string;
  setOwnerPinInput: (v: string) => void;
  verifyOwnerPin: () => void;
  setShowOwnerModal: (v: boolean) => void;
  chatLocked: boolean;
  slowMode: number;
  appTheme: string;
  bannedUsers: string[];
  mutedUsers: string[];
  broadcastOwnerAction: (action: string, target?: string, value?: string | number | boolean) => void;
  globalAlertInput: string;
  setGlobalAlertInput: (v: string) => void;
  fakeSenderInput: string;
  setFakeSenderInput: (v: string) => void;
  fakeMsgInput: string;
  setFakeMsgInput: (v: string) => void;
  sendAsFakeUser: () => void;
  aiEnabled: boolean;
  setAiEnabled: (v: boolean) => void;
  aiPrefix: string;
  setAiPrefix: (v: string) => void;
  openRouterKey: string;
  setOpenRouterKey: (v: string) => void;
  saveOwnerAiSettings: () => void;
  onQuickCommand: (cmdText: string) => void;
}

export default function OwnerModal({
  isOwner,
  ownerPinInput,
  setOwnerPinInput,
  verifyOwnerPin,
  setShowOwnerModal,
  chatLocked,
  slowMode,
  appTheme,
  bannedUsers,
  mutedUsers,
  broadcastOwnerAction,
  globalAlertInput,
  setGlobalAlertInput,
  fakeSenderInput,
  setFakeSenderInput,
  fakeMsgInput,
  setFakeMsgInput,
  sendAsFakeUser,
  aiEnabled,
  setAiEnabled,
  aiPrefix,
  setAiPrefix,
  openRouterKey,
  setOpenRouterKey,
  saveOwnerAiSettings,
  onQuickCommand
}: OwnerModalProps) {
  const [cmdFilter, setCmdFilter] = useState<'all' | 'admin' | 'visual' | 'room' | 'fun'>('all');

  const filteredCommands = COMMANDS_CATALOG.filter(
    c => cmdFilter === 'all' || c.cat === cmdFilter
  );

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-4">
      <div className="bg-[#063428] border border-amber-500/40 w-full max-w-2xl rounded-3xl p-5 shadow-2xl max-h-[90vh] overflow-y-auto text-white">
        <div className="flex items-center justify-between border-b border-emerald-800/80 pb-3 mb-4">
          <div className="flex items-center gap-2">
            <Crown className="w-6 h-6 text-amber-400" />
            <h2 className="font-bold text-lg text-amber-300">لوحة تحكم المالك + 56 أمر ذكي</h2>
          </div>
          <button onClick={() => setShowOwnerModal(false)} className="p-1.5 rounded-lg bg-emerald-900/60 hover:bg-emerald-800">
            <X className="w-5 h-5" />
          </button>
        </div>

        {!isOwner ? (
          <div className="space-y-4 py-4">
            <p className="text-sm text-emerald-200 text-center">
              أدخل الرمز السري للمالك لتفعيل الصلاحيات الكاملة (الرمز الافتراضي: <span className="text-amber-300 font-bold">9999</span>)
            </p>
            <div className="flex gap-2">
              <input
                type="password"
                value={ownerPinInput}
                onChange={(e) => setOwnerPinInput(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && verifyOwnerPin()}
                placeholder="رمز المالك السري..."
                className="flex-1 bg-emerald-950/90 border border-emerald-700 rounded-xl px-4 py-3 text-center text-lg tracking-widest focus:outline-none focus:border-amber-400"
              />
              <button onClick={verifyOwnerPin} className="bg-amber-500 hover:bg-amber-400 text-emerald-950 font-bold px-6 rounded-xl">
                تفعيل 👑
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-5">
            {/* أزرار التحكم الفوري بالغرفة */}
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
              <button
                onClick={() => broadcastOwnerAction('lock_chat', undefined, !chatLocked)}
                className={`p-3 rounded-xl border flex items-center justify-center gap-2 font-bold text-xs transition ${
                  chatLocked ? 'bg-red-600/30 border-red-400 text-red-200' : 'bg-emerald-900/50 border-emerald-700/60 hover:bg-emerald-800/60'
                }`}
              >
                {chatLocked ? <Unlock className="w-4 h-4" /> : <Lock className="w-4 h-4" />}
                {chatLocked ? 'فتح الشات للجميع' : 'قفل الشات مؤقتاً'}
              </button>

              <button
                onClick={() => broadcastOwnerAction('clear_all')}
                className="p-3 rounded-xl bg-red-600/20 border border-red-500/40 hover:bg-red-600/40 text-red-200 flex items-center justify-center gap-2 font-bold text-xs transition"
              >
                <Trash2 className="w-4 h-4" /> مسح الشات للجميع
              </button>

              <button
                onClick={() => broadcastOwnerAction('ring_all')}
                className="p-3 rounded-xl bg-amber-500/20 border border-amber-400/50 hover:bg-amber-500/30 text-amber-200 flex items-center justify-center gap-2 font-bold text-xs transition"
              >
                🔔 إرسال طنة للجميع
              </button>

              <button
                onClick={() => broadcastOwnerAction('slow_mode', undefined, slowMode === 0 ? 5 : 0)}
                className={`p-3 rounded-xl border flex items-center justify-center gap-2 font-bold text-xs transition ${
                  slowMode > 0 ? 'bg-amber-500/30 border-amber-400 text-amber-200' : 'bg-emerald-900/50 border-emerald-700/60'
                }`}
              >
                🐢 {slowMode > 0 ? `إلغاء البطيء (${slowMode}ث)` : 'تفعيل الوضع البطيء (5ث)'}
              </button>

              <button
                onClick={() => broadcastOwnerAction('rain_effect', undefined, '🎉')}
                className="p-3 rounded-xl bg-purple-600/25 border border-purple-400/40 hover:bg-purple-600/40 text-purple-200 flex items-center justify-center gap-2 font-bold text-xs transition"
              >
                🎉 إطلاق احتفال للجميع
              </button>

              {(bannedUsers.length > 0 || mutedUsers.length > 0) && (
                <button
                  onClick={() => broadcastOwnerAction('unban_all')}
                  className="p-3 rounded-xl bg-emerald-700/40 border border-emerald-500/40 text-emerald-200 font-bold text-xs"
                >
                  فك الحظر والكتم ({bannedUsers.length + mutedUsers.length})
                </button>
              )}
            </div>

            {/* تغيير ثيم الموقع للجميع (6 ثيمات حية) */}
            <div className="bg-emerald-950/60 border border-emerald-800/80 rounded-2xl p-3.5 space-y-2">
              <label className="text-xs font-bold text-emerald-300 block">🎨 تغيير ثيم الموقع لدى الجميع فوراً (6 ثيمات):</label>
              <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
                {[
                  { id: 'emerald', label: 'أخضر واتساب' },
                  { id: 'gold', label: 'ذهبي ملكي' },
                  { id: 'dark', label: 'أسود ليلي' },
                  { id: 'purple', label: 'بنفسجي نيون' },
                  { id: 'red', label: 'أحمر ناري' },
                  { id: 'blue', label: 'أزرق محيطي' }
                ].map((t) => (
                  <button
                    key={t.id}
                    onClick={() => broadcastOwnerAction('set_theme', undefined, t.id)}
                    className={`py-2 px-2 rounded-xl text-[11px] font-bold border transition ${
                      appTheme === t.id ? 'bg-amber-500 text-emerald-950 border-amber-300' : 'bg-emerald-900/40 border-emerald-700 text-emerald-200'
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>
            </div>

            {/* مركز الـ 56 أمر التفاعلي */}
            <div className="bg-emerald-950/80 border border-amber-500/40 rounded-2xl p-3.5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Terminal className="w-4 h-4 text-amber-400" />
                  <span className="text-xs font-bold text-amber-300">كتالوج الأوامر الـ 56 (اضغط على أي أمر لتنفيذه أو تعبئته):</span>
                </div>
                <div className="flex gap-1 text-[10px]">
                  {[
                    { id: 'all', name: 'الكل (56)' },
                    { id: 'admin', name: 'إدارة (15)' },
                    { id: 'visual', name: 'مؤثرات (10)' },
                    { id: 'room', name: 'تفاعل (8)' },
                    { id: 'fun', name: 'ذكاء وألعاب (23)' }
                  ].map(tab => (
                    <button
                      key={tab.id}
                      onClick={() => setCmdFilter(tab.id as 'all' | 'admin' | 'visual' | 'room' | 'fun')}
                      className={`px-2 py-1 rounded-lg font-bold ${
                        cmdFilter === tab.id ? 'bg-amber-500 text-emerald-950' : 'bg-emerald-900/60 text-emerald-200'
                      }`}
                    >
                      {tab.name}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 max-h-48 overflow-y-auto pr-1">
                {filteredCommands.map((item, idx) => (
                  <button
                    key={idx}
                    onClick={() => {
                      onQuickCommand(item.cmd);
                      setShowOwnerModal(false);
                    }}
                    className="flex items-center justify-between bg-emerald-900/40 hover:bg-emerald-800/70 border border-emerald-700/50 rounded-xl px-3 py-2 text-right transition group"
                  >
                    <span className="text-[11px] text-emerald-200 truncate">{item.desc}</span>
                    <span className="text-xs font-mono font-bold text-amber-300 bg-emerald-950/90 px-2 py-0.5 rounded-lg mr-2 shrink-0 group-hover:bg-amber-500 group-hover:text-emerald-950">
                      {item.cmd.trim()}
                    </span>
                  </button>
                ))}
              </div>
            </div>

            {/* إعلان عام في أعلى الشاشة */}
            <div className="bg-emerald-950/60 border border-emerald-800/80 rounded-2xl p-3.5 space-y-2">
              <label className="text-xs font-bold text-amber-300 block">📢 إرسال شريط إعلان عاجل بأعلى الموقع للجميع:</label>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={globalAlertInput}
                  onChange={(e) => setGlobalAlertInput(e.target.value)}
                  placeholder="اكتب نص الإعلان العاجل هنا..."
                  className="flex-1 bg-emerald-900/60 border border-emerald-700 rounded-xl px-3 py-2 text-xs focus:outline-none"
                />
                <button
                  onClick={() => {
                    broadcastOwnerAction('global_alert', undefined, globalAlertInput);
                    setGlobalAlertInput('');
                  }}
                  className="bg-amber-500 hover:bg-amber-400 text-emerald-950 font-bold px-4 rounded-xl text-xs"
                >
                  نشر
                </button>
                <button
                  onClick={() => broadcastOwnerAction('global_alert', undefined, '')}
                  className="bg-red-600/30 text-red-200 px-3 rounded-xl text-xs"
                >
                  إخفاء
                </button>
              </div>
            </div>

            {/* التحدث باسم البوت أو النظام */}
            <div className="bg-emerald-950/60 border border-emerald-800/80 rounded-2xl p-3.5 space-y-2">
              <label className="text-xs font-bold text-emerald-300 block">🎭 إرسال رسالة باسم البوت أو أي اسم مخصص:</label>
              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  type="text"
                  value={fakeSenderInput}
                  onChange={(e) => setFakeSenderInput(e.target.value)}
                  placeholder="الاسم (مثلاً: 🤖 البوت الذكي)"
                  className="sm:w-1/3 bg-emerald-900/60 border border-emerald-700 rounded-xl px-3 py-2 text-xs focus:outline-none"
                />
                <input
                  type="text"
                  value={fakeMsgInput}
                  onChange={(e) => setFakeMsgInput(e.target.value)}
                  placeholder="نص الرسالة..."
                  className="flex-1 bg-emerald-900/60 border border-emerald-700 rounded-xl px-3 py-2 text-xs focus:outline-none"
                />
                <button onClick={sendAsFakeUser} className="bg-emerald-500 hover:bg-emerald-400 text-emerald-950 font-bold px-4 py-2 rounded-xl text-xs">
                  إرسال
                </button>
              </div>
            </div>

            {/* إعدادات البوت والذكاء الاصطناعي */}
            <div className="bg-emerald-950/60 border border-emerald-800/80 rounded-2xl p-3.5 space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Bot className="w-5 h-5 text-amber-400" />
                  <span className="text-xs font-bold text-amber-300">إعدادات الذكاء الاصطناعي الحديث (OpenRouter)</span>
                </div>
                <button
                  onClick={() => setAiEnabled(!aiEnabled)}
                  className={`px-3 py-1 rounded-lg text-xs font-bold ${aiEnabled ? 'bg-emerald-500 text-emerald-950' : 'bg-red-600/30 text-red-200'}`}
                >
                  {aiEnabled ? 'مفعل ✅' : 'معطل ❌'}
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <div>
                  <label className="text-[11px] text-emerald-300 block mb-1">بادئة أوامر البوت:</label>
                  <input
                    type="text"
                    value={aiPrefix}
                    onChange={(e) => setAiPrefix(e.target.value)}
                    className="w-full bg-emerald-900/60 border border-emerald-700 rounded-xl px-3 py-2 text-xs text-center font-bold"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="text-[11px] text-emerald-300 block mb-1">مفتاح OpenRouter (مدمج وجاهز تلقائياً ✅):</label>
                  <input
                    type="password"
                    value={openRouterKey}
                    onChange={(e) => setOpenRouterKey(e.target.value)}
                    placeholder="مفتاحك مدمج تلقائياً (أو ضع مفتاحاً آخر هنا)"
                    className="w-full bg-emerald-900/60 border border-emerald-700 rounded-xl px-3 py-2 text-xs"
                  />
                </div>
              </div>

              <button
                onClick={saveOwnerAiSettings}
                className="w-full bg-amber-500 hover:bg-amber-400 text-emerald-950 font-bold py-2 rounded-xl text-xs flex items-center justify-center gap-1"
              >
                <Sparkles className="w-4 h-4" /> حفظ الإعدادات
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
```

---

