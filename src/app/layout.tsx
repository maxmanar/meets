// @ts-nocheck
import "./globals.css";

export const metadata = {
  title: 'whatapp - الدردشة الذكية السريعة',
  description: 'تطبيق دردشة فوري مع نظام إصلاح تلقائي',
};

export default function RootLayout({ children }) {
  return (
    <html lang="ar" dir="rtl">
      <head>
        <script src="https://cdn.tailwindcss.com"></script>
      </head>
      <body className="bg-emerald-950 text-white antialiased overflow-hidden">
        {children}
      </body>
    </html>
  );
}
