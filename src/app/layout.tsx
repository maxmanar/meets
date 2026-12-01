// @ts-nocheck
export const metadata = {
  title: 'whatapp - الدردشة السريعة',
  description: 'تطبيق دردشة فوري ذكي يتحمل الضغط العالي',
};

export default function RootLayout({ children }) {
  return (
    <html lang="ar" dir="rtl">
      <head>
        <script src="https://cdn.tailwindcss.com"></script>
      </head>
      <body className="bg-emerald-950 text-white antialiased overflow-hidden m-0 p-0 select-none">
        {children}
      </body>
    </html>
  );
}
