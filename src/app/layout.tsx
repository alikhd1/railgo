import type { Metadata } from 'next';
import localFont from 'next/font/local';
import './globals.css';

const vazirmatn = localFont({
  src: './fonts/Vazirmatn-FD-Medium.ttf',
  variable: '--font-vazir',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'ریل‌گو — حمل بار ریلی چین به ایران',
  description: 'پلتفرم لجستیک حمل بار ریلی برای ارسال از چین به ایران.',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fa" dir="rtl" className={vazirmatn.variable}>
      <body className="font-sans">{children}</body>
    </html>
  );
}
