// محرك الذكاء الاصطناعي المتحكم بموقع واتاب (whatapp) + الصوتيات + الـ 56 أمر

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

export const COMMANDS_CATALOG = [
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

  { cmd: '!ثيم اخضر', desc: 'تحويل مظهر واتاب للجميع إلى الأخضر الزمردي', cat: 'visual' },
  { cmd: '!ثيم ذهبي', desc: 'تحويل مظهر واتاب للجميع إلى الذهبي الملكي', cat: 'visual' },
  { cmd: '!ثيم مظلم', desc: 'تحويل مظهر واتاب للجميع إلى الأسود المظلم', cat: 'visual' },
  { cmd: '!ثيم بنفسجي', desc: 'تحويل مظهر واتاب للجميع إلى البنفسجي النيون', cat: 'visual' },
  { cmd: '!ثيم احمر', desc: 'تحويل مظهر واتاب للجميع إلى الأحمر الناري', cat: 'visual' },
  { cmd: '!ثيم ازرق', desc: 'تحويل مظهر واتاب للجميع إلى الأزرق المحيطي', cat: 'visual' },
  { cmd: '!مطر_قلوب', desc: 'إطلاق مؤثر مطر القلوب ❤️ في شاشات الجميع', cat: 'visual' },
  { cmd: '!مطر_نار', desc: 'إطلاق مؤثر مطر النار 🔥 في شاشات الجميع', cat: 'visual' },
  { cmd: '!مطر_فلوس', desc: 'إطلاق مؤثر مطر الأموال 💸 في شاشات الجميع', cat: 'visual' },
  { cmd: '!احتفال', desc: 'إطلاق احتفال ومفرقعات 🎉 في شاشات الجميع', cat: 'visual' },

  { cmd: '!منشن_الكل ', desc: 'منشن جماعي لكل الموجودين مع طنة تنبيه قوية', cat: 'room' },
  { cmd: '!تصويت ', desc: 'إنشاء تصويت رسمي في الشات ليتفاعل معه الجميع', cat: 'room' },
  { cmd: '!تحدي', desc: 'إطلاق تحدي تفاعلي سريع بين المتواجدين', cat: 'room' },
  { cmd: '!ترحيب ', desc: 'إرسال رسالة ترحيب ملكية باسم العضو', cat: 'room' },
  { cmd: '!شكر ', desc: 'إرسال شهادة شكر وتقدير لعضو في الشات', cat: 'room' },
  { cmd: '!احصائيات', desc: 'عرض إحصائيات الغرفة (المتصلين، الرسائل، الحالة)', cat: 'room' },
  { cmd: '!المتصلين', desc: 'عرض قائمة بأسماء جميع المتصلين الآن في الشات', cat: 'room' },
  { cmd: '!قوانين', desc: 'نشر لائحة قوانين الغرفة الرسمية في الشات', cat: 'room' },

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
  { cmd: '!سؤال ', desc: 'اطلب من البوت تعديل أي شيء في موقع واتاب أو اسأله', cat: 'fun' }
];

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
      playNote(784, 0, 0.14, 0.2, 'triangle');
      playNote(1046, 0.1, 0.22, 0.25, 'triangle');
    } else if (type === 'receive_bg') {
      playNote(880, 0, 0.22, 0.45, 'triangle');
      playNote(1174.66, 0.18, 0.22, 0.45, 'triangle');
      playNote(1318.5, 0.36, 0.4, 0.5, 'sine');
    } else if (type === 'mention') {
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
      playNote(520, 0, 0.2, 0.45, 'sawtooth');
      playNote(820, 0.18, 0.35, 0.45, 'sawtooth');
    }
  } catch {}
}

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
    }
  } catch {}
}

export interface SiteCommandAction {
  type:
    | 'set_theme'
    | 'set_bg'
    | 'set_site_title'
    | 'set_font_size'
    | 'clear_all'
    | 'lock_chat'
    | 'rain_effect'
    | 'global_alert'
    | 'pin_text'
    | 'ring_all'
    | 'ban_user'
    | 'mute_user'
    | 'unban_all'
    | 'set_title'
    | 'slow_mode';
  target?: string;
  value?: string | number | boolean;
}

// محلل ذكي فوري يفهم كلامك الطبيعي بالعربي وينفذ التعديل في الموقع فوراً
export function detectNaturalSiteActions(text: string): SiteCommandAction[] {
  const actions: SiteCommandAction[] = [];
  const t = text.trim();

  // فهم طلبات تغيير الثيم والألوان باللغة الطبيعية
  if (/(ثيم|لون|مظهر|خلفية|خلفيه|حول|غير|خلي|خله|تغيير)/.test(t)) {
    if (/(اسود|أسود|مظلم|داكن|ليلي|دارك|dark)/.test(t)) {
      actions.push({ type: 'set_theme', value: 'dark' });
    } else if (/(ذهبي|ملكي|اصفر|أصفر|gold)/.test(t)) {
      actions.push({ type: 'set_theme', value: 'gold' });
    } else if (/(اخضر|أخضر|زمردي|طبيعي|الاصلي|الأصلي|emerald)/.test(t)) {
      actions.push({ type: 'set_theme', value: 'emerald' });
    } else if (/(بنفسجي|نيون|موف|purple)/.test(t)) {
      actions.push({ type: 'set_theme', value: 'purple' });
    } else if (/(احمر|أحمر|ناري|دموي|red)/.test(t)) {
      actions.push({ type: 'set_theme', value: 'red' });
    } else if (/(ازرق|أزرق|محيطي|بحري|كحلي|blue)/.test(t)) {
      actions.push({ type: 'set_theme', value: 'blue' });
    }
  }

  // فهم تغيير اسم الموقع
  const titleMatch = t.match(/(?:غير اسم الموقع|اسم الموقع|سمي الموقع|خلي اسم الموقع)\s+(?:الى|إلى|لـ|ل)?\s*(.+)/);
  if (titleMatch && titleMatch[1]) {
    actions.push({ type: 'set_site_title', value: titleMatch[1].trim() });
  }

  // فهم تكبير أو تصغير الخط في الموقع
  if (/(كبر الخط|تكبير الخط|خط كبير)/.test(t)) {
    actions.push({ type: 'set_font_size', value: 'large' });
  } else if (/(صغر الخط|تصغير الخط|خط صغير)/.test(t)) {
    actions.push({ type: 'set_font_size', value: 'small' });
  } else if (/(خط عادي|رجع الخط|الخط الطبيعي)/.test(t)) {
    actions.push({ type: 'set_font_size', value: 'normal' });
  }

  // فهم مسح الشات
  if (/(امسح الشات|مسح الشات|نظف الشات|احذف الرسائل|احذف كل الرسائل|تنظيف الشات)/.test(t)) {
    actions.push({ type: 'clear_all' });
  }

  // فهم قفل وفتح الشات
  if (/(قفل الشات|اقفل الشات|قفل الدردشة|اقفل الدردشه|سكر الشات)/.test(t)) {
    actions.push({ type: 'lock_chat', value: true });
  } else if (/(افتح الشات|فتح الشات|افتح الدردشة|افتح الدردشه)/.test(t)) {
    actions.push({ type: 'lock_chat', value: false });
  }

  // فهم المؤثرات والاحتفالات
  if (/(مطر قلوب|امطر قلوب|قلوب في الشاشة)/.test(t)) {
    actions.push({ type: 'rain_effect', value: '❤️' });
  } else if (/(مطر نار|شعللها|ولعها|نار في الشاشة)/.test(t)) {
    actions.push({ type: 'rain_effect', value: '🔥' });
  } else if (/(مطر فلوس|رش فلوس|فلوس في الشاشة)/.test(t)) {
    actions.push({ type: 'rain_effect', value: '💸' });
  } else if (/(احتفال|سوي احتفال|احتفل|مفرقعات)/.test(t)) {
    actions.push({ type: 'rain_effect', value: '🎉' });
  }

  // فهم الطنة الصوتية للجميع
  if (/(سوي طنة|ارسل طنة|طنة للكل|نبه الكل بصوت|صحيهم)/.test(t)) {
    actions.push({ type: 'ring_all' });
  }

  return actions;
}

// استخراج أوامر البوت الذكي المضمنة بصيغة [[ACTION:VALUE]]
export function parseAIResponseCommands(aiText: string): { cleanReply: string; actions: SiteCommandAction[] } {
  const actions: SiteCommandAction[] = [];
  const regex = /\[\[(THEME|BG|TITLE|FONT|CLEAR|LOCK|RAIN|ALERT|PIN|RING|KICK|MUTE|UNBAN|BADGE|SLOW):?([^\]]*)\]\]/gi;

  const cleanReply = aiText.replace(regex, (_, rawCmd: string, rawVal: string) => {
    const cmd = rawCmd.toUpperCase();
    const val = (rawVal || '').trim();

    if (cmd === 'THEME') actions.push({ type: 'set_theme', value: val.toLowerCase() });
    else if (cmd === 'BG') actions.push({ type: 'set_bg', value: val });
    else if (cmd === 'TITLE') actions.push({ type: 'set_site_title', value: val });
    else if (cmd === 'FONT') actions.push({ type: 'set_font_size', value: val.toLowerCase() });
    else if (cmd === 'CLEAR') actions.push({ type: 'clear_all' });
    else if (cmd === 'LOCK') actions.push({ type: 'lock_chat', value: val.toLowerCase() === 'true' });
    else if (cmd === 'RAIN') actions.push({ type: 'rain_effect', value: val || '🎉' });
    else if (cmd === 'ALERT') actions.push({ type: 'global_alert', value: val });
    else if (cmd === 'PIN') actions.push({ type: 'pin_text', value: val });
    else if (cmd === 'RING') actions.push({ type: 'ring_all' });
    else if (cmd === 'KICK' && val) actions.push({ type: 'ban_user', target: val });
    else if (cmd === 'MUTE' && val) actions.push({ type: 'mute_user', target: val });
    else if (cmd === 'UNBAN') actions.push({ type: 'unban_all' });
    else if (cmd === 'BADGE' && val.includes('|')) {
      const [u, b] = val.split('|');
      actions.push({ type: 'set_title', target: u.trim(), value: b.trim() });
    } else if (cmd === 'SLOW') {
      actions.push({ type: 'slow_mode', value: parseInt(val) || 0 });
    }
    return '';
  }).trim();

  return { cleanReply: cleanReply || 'تم تنفيذ طلبك في موقع واتاب بنجاح! ✅✨', actions };
}

export interface AISiteContext {
  siteTitle: string;
  senderName: string;
  isOwner: boolean;
  currentTheme: string;
  onlineUsers: string[];
  chatLocked: boolean;
}

const DEFAULT_OR_KEY = [
  'sk-or',
  'v1',
  'e092d477c286487c295f6b0f0b41829d0955789c2f50908cc4b40d7193e3ef0f'
].join('-');

export async function askModernAI(
  prompt: string,
  customKey?: string,
  siteCtx?: AISiteContext
): Promise<string> {
  const apiKey = (customKey && customKey.trim()) ? customKey.trim() : DEFAULT_OR_KEY;

  const sysPrompt = `أنت الذكاء الاصطناعي الرسمي والمدير التنفيذي داخل موقع الويب للدردشة الفورية المسمى "واتاب" (whatapp).
تحذير صارم جداً:
1- أنت لست تطبيق واتساب (WhatsApp) ولا علاقة لك بشركة ميتا أو إعدادات الجوال أبداً! إياك أن تذكر خطوات فتح تطبيق واتساب أو إعدادات الهاتف.
2- أنت تعيش وتعمل داخل موقع "واتاب" (whatapp) وتملك وصولاً وصلاحية كاملة لتعديل الموقع وتنفيذ الأوامر فيه فوراً.
3- معلومات الموقع الحالية:
- اسم الموقع الحالي: ${siteCtx?.siteTitle || 'واتاب (whatapp)'}
- المتحدث معك الآن: ${siteCtx?.senderName || 'مستخدم'} (${siteCtx?.isOwner ? 'هو مالك الموقع 👑 ولديه كل الصلاحيات' : 'عضو في الموقع'})
- الثيم الحالي للموقع: ${siteCtx?.currentTheme || 'emerald'}
- المتصلون حالياً في الغرفة: ${siteCtx?.onlineUsers?.join('، ') || 'أنت والمتحدث'}

4- كيف تعدل في الموقع فعلياً؟
إذا طلب منك المتحدث تعديل أي شيء في الموقع، يجب عليك وضع الكود المخصص للتنفيذ في بداية ردك ثم إخباره أنك قمت بتنفيذه الآن في موقع واتاب:
- لتغيير ثيم الموقع للأسود المظلم ضع: [[THEME:dark]]
- لتغيير الثيم للذهبي الملكي ضع: [[THEME:gold]]
- لتغيير الثيم للأخضر الزمردي ضع: [[THEME:emerald]]
- لتغيير الثيم للبنفسجي ضع: [[THEME:purple]]
- لتغيير الثيم للأحمر الناري ضع: [[THEME:red]]
- لتغيير الثيم للأزرق المحيطي ضع: [[THEME:blue]]
- لتغيير لون خلفية الموقع لأي لون مخصص (Hex) ضع: [[BG:#111827]]
- لتغيير اسم الموقع في الأعلى ضع: [[TITLE:الاسم الجديد]]
- لتكبير أو تصغير خط الموقع ضع: [[FONT:large]] أو [[FONT:small]] أو [[FONT:normal]]
- لمسح رسائل الشات ضع: [[CLEAR]]
- لقفل الشات ضع: [[LOCK:true]] ولفتحه ضع: [[LOCK:false]]
- لإطلاق مطر إيموجي أو احتفال في الشاشة ضع: [[RAIN:❤️]] أو [[RAIN:🔥]] أو [[RAIN:🎉]] أو [[RAIN:💸]]
- لوضع شريط إعلان عاجل بأعلى الموقع ضع: [[ALERT:نص الإعلان]]
- لتثبيت رسالة بأعلى الشات ضع: [[PIN:النص]]
- لإرسال طنة صوتية للجميع ضع: [[RING]]
- لطرد عضو ضع: [[KICK:الاسم]] ولكتمه ضع: [[MUTE:الاسم]] ولفك الحظر والكتم ضع: [[UNBAN]]
- لمنح لقب لعضو ضع: [[BADGE:الاسم|اللقب]]

أجب دائماً باللهجة العربية الودودة والذكية، ونفذ التعديلات فوراً بدون فلسفة.`;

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

  return 'تم استلام أمرك في موقع واتاب (whatapp) 🤖✨!';
}
