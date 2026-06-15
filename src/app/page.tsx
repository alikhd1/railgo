import Link from 'next/link';
import { getSession } from '@/lib/auth';
import { Logo } from '@/components/ui/Logo';
import { OrderCalculator } from '@/components/orders/OrderCalculator';

export default async function HomePage() {
  const session = await getSession();

  return (
    <div className="min-h-screen bg-gradient-to-b from-brand-900 via-brand-700 to-brand text-white">
      <header className="mx-auto flex max-w-6xl items-center justify-between px-6 py-6">
        <div className="rounded-lg bg-white px-3 py-2">
          <Logo className="h-8 w-auto" />
        </div>
        <nav className="flex items-center gap-3">
          {session ? (
            <Link
              href="/dashboard"
              className="rounded-lg bg-white px-4 py-2 text-sm font-medium text-brand"
            >
              ورود به داشبورد
            </Link>
          ) : (
            <>
              <Link href="/login" className="px-4 py-2 text-sm font-medium text-white/90 hover:text-white">
                ورود
              </Link>
              <Link
                href="/register"
                className="rounded-lg bg-white px-4 py-2 text-sm font-medium text-brand"
              >
                شروع کنید
              </Link>
            </>
          )}
        </nav>
      </header>

      <main className="mx-auto max-w-6xl px-6 pb-24 pt-12">
        <div className="grid items-center gap-12 lg:grid-cols-2">
          <div>
            <p className="mb-3 text-sm font-medium text-brand-200">حمل بار ریلی چین به ایران</p>
            <h1 className="text-3xl font-bold leading-tight sm:text-4xl">
              از شیان و شنژن به هر شهری در ایران، بار ریلی بفرستید.
            </h1>
            <p className="mt-5 text-lg text-brand-100">
              حمل به‌صورت LCL و FCL، در سرویس اکسپرس (۱۵ تا ۲۰ روز) یا عادی (۴۵ روز). پیش‌فاکتور و
              لیست بسته‌بندی خود را بارگذاری کنید — ریل‌گو اطلاعات بار را با هوش مصنوعی استخراج می‌کند،
              قیمت را بر اساس مترمکعب فوراً محاسبه می‌کند و سفارش را برای تأیید به کارشناس می‌سپارد.
            </p>
            <div className="mt-8 flex gap-3">
              <Link
                href={session ? '/orders/new' : '/register'}
                className="rounded-lg bg-white px-6 py-3 font-semibold text-brand shadow hover:bg-brand-50"
              >
                ثبت سفارش
              </Link>
              <Link
                href={session ? '/dashboard' : '/login'}
                className="rounded-lg border border-white/40 px-6 py-3 font-semibold text-white hover:bg-white/10"
              >
                {session ? 'داشبورد' : 'ورود'}
              </Link>
            </div>
          </div>

          {/* Order estimate calculator */}
          <OrderCalculator />
        </div>

        <div className="mt-20 grid gap-6 sm:grid-cols-3">
          {[
            { t: 'استخراج هوشمند مدارک', d: 'مدل GPT-4o پیش‌فاکتور و لیست بسته‌بندی شما را به‌صورت خودکار می‌خواند.' },
            { t: 'قیمت‌گذاری بر اساس مترمکعب', d: 'نرخ‌های شفاف به ازای هر مترمکعب، بر اساس مسیر و سرویس.' },
            { t: 'تأیید توسط کارشناس', d: 'هر محموله پیش از پرداخت و ارسال توسط کارشناس بررسی می‌شود.' },
          ].map((f) => (
            <div key={f.t} className="rounded-xl bg-white/10 p-5 backdrop-blur">
              <h3 className="font-semibold">{f.t}</h3>
              <p className="mt-1 text-sm text-brand-100">{f.d}</p>
            </div>
          ))}
        </div>
      </main>
    </div>
  );
}
