// @ts-nocheck
import { kv } from '@vercel/kv';
import { NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';

let fallbackUsers = global.fallbackUsers || {};
let liveMessages = global.liveMessages || [];
global.fallbackUsers = fallbackUsers;
global.liveMessages = liveMessages;

export async function POST(req: Request) {
  try {
    const body = await req.text();
    if (!body) return NextResponse.json({ ok: true });
    const data = JSON.parse(body);

    // معالجة الرسائل الفورية مع حماية السيرفر من الضغط
    if (data.action === 'message' && data.msg) {
      liveMessages.push({ ...data.msg, timestamp: Date.now() });
      // الاحتفاظ بآخر 25 رسالة نشطة فقط في الرام لمنع أي تعليق تحت الضغط العالي
      if (liveMessages.length > 25) {
        liveMessages = liveMessages.slice(-25);
        global.liveMessages = liveMessages;
      }
      return NextResponse.json({ sent: true });
    }

    // حفظ وتثبيت اسم المتصفح وحالة الاتصال
    const { deviceId, name, status } = data;
    if (!deviceId || !name) return NextResponse.json({ ok: false });

    const userData = {
      id: deviceId,
      name: String(name).slice(0, 25),
      status: status || 'online',
      lastSeen: Date.now(),
    };

    fallbackUsers[deviceId] = userData;
    try {
      await kv.hset('whatapp_users', { [deviceId]: userData });
    } catch (e) {}

    return NextResponse.json({ success: true, user: userData });
  } catch (error) {
    return NextResponse.json({ autoHealed: true });
  }
}

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const since = Number(searchParams.get('since') || 0);

    let usersMap = { ...fallbackUsers };
    try {
      const kvUsers = await kv.hgetall('whatapp_users');
      if (kvUsers) usersMap = { ...kvUsers, ...fallbackUsers };
    } catch (e) {}

    const now = Date.now();
    const usersList = Object.values(usersMap).map((u: any) => ({
      ...u,
      isOnline: u.status === 'online' && now - u.lastSeen < 12000,
    }));

    // تفريغ الرسائل الأقدم من 20 ثانية تلقائياً لتحمل الضغط العالي
    liveMessages = liveMessages.filter((m: any) => now - m.timestamp < 20000);
    global.liveMessages = liveMessages;
    const recentMessages = liveMessages.filter((m: any) => m.timestamp > since);

    return NextResponse.json({ users: usersList, messages: recentMessages });
  } catch (error) {
    return NextResponse.json({ users: [], messages: [] });
  }
}
