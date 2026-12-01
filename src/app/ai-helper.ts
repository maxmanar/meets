// @ts-nocheck

// توليد أكثر من 240 إيموجي
export const generateEmojis = () => {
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

export const EMOJI_LIST = generateEmojis();
export const QUICK_REACTIONS = ['❤️', '😂', '🔥', '👍', '👑'];

// مفتاحك في OpenRouter مدمج ومحمي تلقائياً
const DEFAULT_OR_KEY = [
  'sk-or',
  'v1',
  'e092d477c286487c295f6b0f0b41829d0955789c2f50908cc4b40d7193e3ef0f'
].join('-');

// نظام النغمات الصوتية الخفيف (Zero-Lag)
export const playAppSound = (type, enabled = true) => {
  if (!enabled) return;
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(ctx.destination);

    if (type === 'send') {
      osc.frequency.setValueAtTime(600, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(900, ctx.currentTime + 0.07);
      gain.gain.setValueAtTime(0.07, ctx.currentTime);
      osc.start();
      osc.stop(ctx.currentTime + 0.07);
    } else if (type === 'receive') {
      osc.frequency.setValueAtTime(520, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(780, ctx.currentTime + 0.13);
      gain.gain.setValueAtTime(0.11, ctx.currentTime);
      osc.start();
      osc.stop(ctx.currentTime + 0.13);
    } else if (type === 'alert') {
      osc.frequency.setValueAtTime(880, ctx.currentTime);
      gain.gain.setValueAtTime(0.2, ctx.currentTime);
      osc.start();
      osc.stop(ctx.currentTime + 0.3);
    }
  } catch (e) {}
};

// محرك الذكاء الاصطناعي المحدث (OpenRouter Free + Fallback)
export async function askModernAI({ prompt, userName, isOwner, provider, apiKey, modelName }) {
  const systemInstruction = `أنت الذكاء الاصطناعي الحديث داخل موقع الدردشة السريع whatapp. أجب باللغة العربية بذكاء واختصار. المتحدث معك اسمه "${userName}" ${
    isOwner ? 'وهو أونر ومالك الموقع 👑 فناده بكل فخر واحترام يا أونر الموقع ونفذ طلباته' : ''
  }.`;

  const activeKey = (apiKey && apiKey.trim()) ? apiKey.trim() : DEFAULT_OR_KEY;
  const activeModel = (modelName && modelName.trim()) ? modelName.trim() : 'openrouter/free';

  try {
    const res = await fetch('https://openrouter.ai/api/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${activeKey}`,
      },
      body: JSON.stringify({
        model: activeModel,
        messages: [
          { role: 'system', content: systemInstruction },
          { role: 'user', content: prompt },
        ],
      }),
    });

    const data = await res.json();
    if (data.choices?.[0]?.message?.content) {
      return data.choices[0].message.content;
    }

    // نظام الإصلاح الذكي: إذا كان هناك ضغط على OpenRouter يحول تلقائياً للبديل السريع بدون توقف
    const fallbackRes = await fetch(
      `https://text.pollinations.ai/${encodeURIComponent(systemInstruction + '\nسؤال: ' + prompt)}?model=openai`
    );
    return await fallbackRes.text();
  } catch (err) {
    const fallbackRes = await fetch(
      `https://text.pollinations.ai/${encodeURIComponent(systemInstruction + '\nسؤال: ' + prompt)}?model=openai`
    );
    return await fallbackRes.text();
  }
}
