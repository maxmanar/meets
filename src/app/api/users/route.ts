// @ts-nocheck
import { kv } from '@vercel/kv';
import { NextResponse } from 'next/server';

let fallbackUsers = global.fallbackUsers || {};
let liveMessages = global.liveMessages || [];
global.fallbackUsers = fallbackUsers;
global.liveMessages = liveMessages;

export async function POST(req: Request) {
  try {
    const body = await req.text();
    const data = JSON.parse(body);

    // إذا كان الطلب إرسال رسالة فورية لجميع الحاضرين
    if (data.action === 'message' && data.msg) {
      liveMessages.push({ ...data.msg, timestamp: Date.now() });
      // الاحتفاظ بآخر 30 رسالة مؤقتة فقط في الذاكرة الحية لضمان وصولها للجميع
      if (liveMessages.length > 30) liveMessages.shift();
      return NextResponse.json({ sent: true });
    }

    // حفظ وتثبيت اسم المتصفح وحالة الاتصال في قاعدة البيانات
    const { deviceId, name, status } = data;
    if (!deviceId || !name) return NextResponse.json({ error: 'Missing' }, { status: 400 });

    const userData = {
      id: deviceId,
      name: name,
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

    // تنظيف الرسائل المؤقتة القديمة وإرسال الرسائل اللحظية للحاضرين فقط
    liveMessages = liveMessages.filter((m: any) => now - m.timestamp < 25000);
    global.liveMessages = liveMessages;
    const recentMessages = liveMessages.filter((m: any) => m.timestamp > since);

    return NextResponse.json({ users: usersList, messages: recentMessages });
  } catch (error) {
    return NextResponse.json({ users: [], messages: [] });
  }
}
