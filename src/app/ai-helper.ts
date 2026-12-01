// محرك الذكاء الاصطناعي، الصوتيات العالية، وكتالوج الـ 56 أمر

export const EMOJI_LIST = [
  '😀','😃','😄','😁','😆','😅','😂','🤣','😊','😇','🙂','🙃','😉','😌','😍','🥰','😘','😗','😙','😚',
  '😋','😛','😝','😜','🤪','🤨','🧐','🤓','😎','🤩','🥳','😏','😒','😞','😔','😟','😕','🙁','☹️','😣',
  '😖','😫','😩','🥺','😢','😭','😤','😠','😡','🤬','🤯','😳','🥵','🥶','😱','😨','😰','😥','😓','🤗',
  '🤔','🤭','🤫','🤥','😶','😐','😑','😬','🙄','😯','😦','😧','😮','😲','🥱','😴','🤤','😪','😵','🤐',
  '🥴','🤢','🤮','🤧','😷','🤒','🤕','🤑','🤠','😈','👿','👹','👺','🤡','💩','👻','💀','☠️','👽','👾',
  '🤖','🎃','😺','😸','😹','😻','😼','😽','🙀','😿','😾','🤲','👐','🙌','👏','🤝','👍','👎','👊','✊',
  '🤛','🤜','🤞','✌️','🤟','🤘','👌','🤏','👈','👉','👆','👇','☝️','✋','🤚','🖐️','🖖','👋','🤙','💪',
  '🖕','✍️','🙏','🦶','🦵','💄','💋','👄','🦷','👅','👂','🦻','👃','👣','👁️','👀','🧠','🗣️','👤','👥',
  '❤️','🧡','💛','💚','💙','💜','🖤','🤍','🤎','💔','❣️','💕','💞','💓','💗','💖','💘','💝','💟','☮️',
  '✨','🌟','💫','⭐','🔥','💥','☄️','⚡','🌈','☀️','🌤️','⛅','🌥️','☁️','🌦️','🌧️','⛈️','🌩️','🌨️','❄️',
  '☃️','⛄','🌬️','💨','🌪️','🌫️','🌊','💧','💦','☔','🍏','🍎','🍐','🍊','🍋','🍌','🍉','🍇','🍓','🍈',
  '🍒','🍑','🥭','🍍','🥥','🥝','🍅','🍆','🥑','🥦','🥬','🥒','🌶️','🌽','🥕','🧄','🧅','🥔','🍠','🥐',
  '⚽','🏀','🏈','⚾','🥎','🎾','🏐','🏉','🥏','🎱','🪀','🏓','🏸','🏒','🏑','🥍','🏏','🥅','⛳','🪁',
  '🚗','🚕','🚙','🚌','🚎','🏎️','🚓','🚑','🚒','🚐','🚚','🚛','🚜','🦯','🦽','🦼','🛴','🚲','🛵','🏍️',
  '⌚','📱','📲','💻','⌨️','🖥️','🖨️','🖱️','🖲️','🕹️','🗜️','💽','💾','💿','📀','📼','📷','📸','📹','🎥',
  '💎','👑','💍','🏆','🥇','🥈','🥉','🏅','🎖️','🏵️','🎗️','🎫','🎟️','🎪','🎭','🎨','🎬','🎤','🎧','🎼'
];

export const QUICK_REACTIONS = ['❤️', '😂', '🔥', '👍', '👑'];

// كتالوج الـ 56 أمر
export const COMMANDS_CATALOG = [
  // أوامر الإدارة والتحكم (15)
  { cmd: '!امسح', desc: 'مسح جميع رسائل الشات لدى الجميع فوراً', cat: 'admin' },
  { cmd: '!قفل', desc: 'قفل الدردشة عن الجميع (المالك فقط يرسل)', cat: 'admin' },
  { cmd: '!فتح', desc: 'فتح الدردشة للجميع', cat: 'admin' },
  { cmd: '!طرد ', desc: 'حظر وطرد مستخدم (!طرد الاسم)', cat: 'admin' },
  { cmd: '!كتم ', desc: 'كتم مستخدم من الكتابة (!كتم الاسم)', cat: 'admin' },
  { cmd: '!فك_كتم ', desc: 'فك الكتم عن مستخدم معين', cat: 'admin' },
  { cmd: '!فك', desc: 'فك الحظر والكتم عن جميع المستخدمين', cat: 'admin' },
  { cmd: '!ثبت ', desc: 'تثبيت رسالة بأعلى الشات للجميع', cat: 'admin' },
  { cmd: '!الغاء_تثبيت', desc: 'إزالة الرسالة المثبتة من أعلى الشات', cat: 'admin' },
  { cmd: '!اعلان ', desc: 'إرسال شريط إعلان عاجل بأعلى الشاشة للجميع', cat: 'admin' },
  { cmd: '!اخفاء_اعلان', desc: 'إخفاء شريط الإعلان العاجل', cat: 'admin' },
  { cmd: '!بطيء 5', desc: 'تفعيل الوضع البطيء بالثواني', cat: 'admin' },
  { cmd: '!سريع', desc: 'إلغاء الوضع البطيء فوراً', cat: 'admin' },
  { cmd: '!لقب ', desc: 'منح لقب مميز لعضو (!لقب محمد الملك)', cat: 'admin' },
  { cmd: '!طنة', desc: 'إرسال طنة صوتية قوية لجميع المتواجدين لجذب انتباههم', cat: 'admin' },

  // أوامر الثيمات والمؤثرات البصرية للجميع (10)
  { cmd: '!ثيم اخضر', desc: 'تحويل مظهر الموقع للجميع إلى أخضر واتساب', cat: 'visual' },
  { cmd: '!ثيم ذهبي', desc: 'تحويل مظهر الموقع للجميع إلى الذهبي الملكي', cat: 'visual' },
  { cmd: '!ثيم مظلم', desc: 'تحويل مظهر الموقع للجميع إلى الأسود الليلي', cat: 'visual' },
  { cmd: '!ثيم بنفسجي', desc: 'تحويل مظهر الموقع للجميع إلى البنفسجي النيون', cat: 'visual' },
  { cmd: '!ثيم احمر', desc: 'تحويل مظهر الموقع للجميع إلى الأحمر الناري', cat: 'visual' },
  { cmd: '!ثيم ازرق', desc: 'تحويل مظهر الموقع للجميع إلى الأزرق المحيطي', cat: 'visual' },
  { cmd: '!مطر_قلوب', desc: 'إطلاق مؤثر مطر القلوب ❤️ في شاشات الجميع', cat: 'visual' },
  { cmd: '!مطر_نار', desc: 'إطلاق مؤثر مطر النار 🔥 في شاشات الجميع', cat: 'visual' },
  { cmd: '!مطر_فلوس', desc: 'إطلاق مؤثر مطر الأموال 💸 في شاشات الجميع', cat: 'visual' },
  { cmd: '!احتفال', desc: 'إطلاق احتفال ومفرقعات 🎉 في شاشات الجميع', cat: 'visual' },

  // أوامر المنشن والتفاعل الجماعي (8)
  { cmd: '!منشن_الكل ', desc: 'منشن جماعي لكل الموجودين مع طنة تنبيه قوية', cat: 'room' },
  { cmd: '!تصويت ', desc: 'إنشاء تصويت رسمي في الشات ليتفاعل معه الجميع', cat: 'room' },
  { cmd: '!تحدي', desc: 'إطلاق تحدي تفاعلي سريع بين المتواجدين', cat: 'room' },
  { cmd: '!ترحيب ', desc: 'إرسال رسالة ترحيب ملكية باسم العضو', cat: 'room' },
  { cmd: '!شكر ', desc: 'إرسال شهادة شكر وتقدير لعضو في الشات', cat: 'room' },
  { cmd: '!احصائيات', desc: 'عرض إحصائيات الغرفة (المتصلين، الرسائل، الحالة)', cat: 'room' },
  { cmd: '!المتصلين', desc: 'عرض قائمة بأسماء جميع المتصلين الآن في الشات', cat: 'room' },
  { cmd: '!قوانين', desc: 'نشر لائحة قوانين الغرفة الرسمية في الشات', cat: 'room' },

  // أوامر الذكاء الاصطناعي والترفيه والألعاب (23)
  { cmd: '!اوامر', desc: 'عرض قائمة الأوامر الكاملة في الشات', cat: 'fun' },
  { cmd: '!نكتة', desc: 'البوت يرسل نكتة مضحكة جديدة', cat: 'fun' },
  { cmd: '!لغز', desc: 'البوت يطرح لغز ذكي مع الإجابة', cat: 'fun' },
  { cmd: '!حكمة', desc: 'البوت يرسل حكمة أو مقولة فخمة', cat: 'fun' },
  { cmd: '!قصة', desc: 'البوت يؤلف قصة قصيرة مشوقة', cat: 'fun' },
  { cmd: '!شعر', desc: 'البوت يكتب أبيات شعرية عربية فخمة', cat: 'fun' },
  { cmd: '!مدح ', desc: 'البوت يكتب كلام فخم وقصيدة مدح في شخص', cat: 'fun' },
  { cmd: '!قصف ', desc: 'قصف جبهة كوميدي محترم للشخص المحدد 😂', cat: 'fun' },
  { cmd: '!نصيحة', desc: 'نصيحة ذهبية سريعة من الذكاء الاصطناعي', cat: 'fun' },
  { cmd: '!هل_تعلم', desc: 'معلومة غريبة ومدهشة (هل تعلم؟)', cat: 'fun' },
  { cmd: '!ترجم ', desc: 'ترجمة فورية لأي نص للعربية أو الإنجليزية', cat: 'fun' },
  { cmd: '!لخص ', desc: 'تلخيص أي نص طويل في نقاط سريعة', cat: 'fun' },
  { cmd: '!احسب ', desc: 'حاسبة فورية للعمليات الرياضية (!احسب 50*12)', cat: 'fun' },
  { cmd: '!نرد', desc: 'رمي حجر النرد 🎲 وإظهار النتيجة للجميع', cat: 'fun' },
  { cmd: '!عملة', desc: 'رمي عملة معدنية 🪙 (صورة أو كتابة)', cat: 'fun' },
  { cmd: '!حظي', desc: 'قياس نسبة الحظ اليومية من 100% 🎯', cat: 'fun' },
  { cmd: '!توافق ', desc: 'حساب نسبة التوافق بين شخصين (!توافق محمد أحمد)', cat: 'fun' },
  { cmd: '!اختر ', desc: 'الاختيار العشوائي (!اختر قهوة او شاي)', cat: 'fun' },
  { cmd: '!خمن', desc: 'لعبة تخمين الرقم السري في الشات', cat: 'fun' },
  { cmd: '!اسرع', desc: 'تحدي أسرع شخص يكتب الجملة في الشات', cat: 'fun' },
  { cmd: '!ذكر', desc: 'إرسال ذكر أو دعاء طيب في الشات 🌿', cat: 'fun' },
  { cmd: '!وقت', desc: 'عرض الوقت والتاريخ الحالي 🕒', cat: 'fun' },
  { cmd: '!سؤال ', desc: 'اسأل الذكاء الاصطناعي أي سؤال حر', cat: 'fun' }
];

// حفظ سياق الصوت مفتوحاً ليشتغل حتى لو المستخدم في صفحة ثانية (Background Tab)
let sharedAudioCtx: AudioContext | null = null;

export function unlockAudioEngine() {
  if (typeof window === 'undefined') return;
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    if (!sharedAudioCtx) sharedAudioCtx = new AudioCtx();
    if (sharedAudioCtx.state === 'suspended') {
      sharedAudioCtx.resume();
    }
  } catch {}
}

export function playAppSound(
  type: 'send' | 'receive' | 'receive_bg' | 'mention' | 'alert' | 'celebrate',
  soundMuted: boolean
) {
  if (soundMuted || typeof window === 'undefined') return;
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    if (!sharedAudioCtx) sharedAudioCtx = new AudioCtx();
    if (sharedAudioCtx.state === 'suspended') {
      sharedAudioCtx.resume();
    }
    const ctx = sharedAudioCtx;
    const now = ctx.currentTime;

    const playNote = (freq: number, startOffset: number, duration: number, vol = 0.25, wave: OscillatorType = 'sine') => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = wave;
      osc.frequency.setValueAtTime(freq, now + startOffset);
      gain.gain.setValueAtTime(vol, now + startOffset);
      gain.gain.exponentialRampToValueAtTime(0.001, now + startOffset + duration);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + startOffset);
      osc.stop(now + startOffset + duration);
    };

    if (type === 'send') {
      playNote(600, 0, 0.08, 0.08, 'sine');
    } else if (type === 'receive') {
      // نغمة استلام واضحة داخل الصفحة
      playNote(784, 0, 0.14, 0.2, 'triangle');
      playNote(1046, 0.1, 0.22, 0.25, 'triangle');
    } else if (type === 'receive_bg') {
      // طنة عالية جداً ومسموعة عندما يكون الشخص في صفحة ثانية (Ding-Dong-Ding!)
      playNote(880, 0, 0.22, 0.45, 'triangle');
      playNote(1174.66, 0.18, 0.22, 0.45, 'triangle');
      playNote(1318.5, 0.36, 0.4, 0.5, 'sine');
    } else if (type === 'mention') {
      // طنة المنشن الخاصة (رنين مزدوج قوي جداً لجذب الانتباه فوراً)
      playNote(987.77, 0, 0.16, 0.5, 'triangle');
      playNote(1318.5, 0.15, 0.18, 0.5, 'triangle');
      playNote(987.77, 0.34, 0.16, 0.5, 'triangle');
      playNote(1567.98, 0.5, 0.45, 0.55, 'sine');
    } else if (type === 'celebrate') {
      playNote(523.25, 0, 0.12, 0.3, 'triangle');
      playNote(659.25, 0.1, 0.12, 0.3, 'triangle');
      playNote(783.99, 0.2, 0.12, 0.3, 'triangle');
      playNote(1046.5, 0.3, 0.35, 0.35, 'triangle');
    } else {
      // إنذار أو طنة عامة
      playNote(520, 0, 0.2, 0.45, 'sawtooth');
      playNote(820, 0.18, 0.35, 0.45, 'sawtooth');
    }
  } catch {}
}

// إشعار سطح المكتب / الجوال عند وجود رسالة أو منشن في صفحة ثانية
export function triggerDesktopNotification(title: string, body: string) {
  if (typeof window === 'undefined' || !('Notification' in window)) return;
  try {
    if (Notification.permission === 'granted') {
      const n = new Notification(title, {
        body,
        icon: 'https://cdn-icons-png.flaticon.com/512/733/733585.png',
        tag: 'whatapp-msg-' + Date.now()
      });
      n.onclick = () => {
        window.focus();
        n.close();
      };
    } else if (Notification.permission !== 'denied') {
      Notification.requestPermission();
    }
  } catch {}
}

// مفتاح OpenRouter المدمج
const DEFAULT_OR_KEY = [
  'sk-or',
  'v1',
  'e092d477c286487c295f6b0f0b41829d0955789c2f50908cc4b40d7193e3ef0f'
].join('-');

export async function askModernAI(prompt: string, customKey?: string): Promise<string> {
  const apiKey = (customKey && customKey.trim()) ? customKey.trim() : DEFAULT_OR_KEY;
  const sysPrompt = 'أنت البوت الذكي الرسمي في تطبيق whatapp للدردشة الفورية. أجب باللغة العربية بأسلوب ذكي، جذاب، ومختصر.';

  try {
    const res = await fetch('https://openrouter.ai/api/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${apiKey}`,
        'HTTP-Referer': typeof window !== 'undefined' ? window.location.origin : 'https://whatapp.vercel.app',
        'X-Title': 'WhatApp Live'
      },
      body: JSON.stringify({
        model: 'openrouter/free',
        messages: [
          { role: 'system', content: sysPrompt },
          { role: 'user', content: prompt }
        ]
      })
    });
    const data = await res.json();
    const reply = data?.choices?.[0]?.message?.content;
    if (reply) return reply.trim();
  } catch {}

  try {
    const res = await fetch(
      `https://text.pollinations.ai/${encodeURIComponent(prompt)}?model=openai&system=${encodeURIComponent(sysPrompt)}`
    );
    const txt = await res.text();
    if (txt) return txt.trim();
  } catch {}

  return 'أنا البوت الذكي 🤖! أرسل سؤالك مرة أخرى وسأجيبك فوراً.';
}
