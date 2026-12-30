import { Suspense, lazy, useEffect } from 'react';
import { BrowserRouter, Routes, Route, useLocation, Link } from 'react-router-dom';
import { AuthProvider, LangProvider, OrderProvider, ThemeProvider, TourProvider } from './state';
import { Footer, Header, MobileNav, QuickOrderBar, TourOverlay } from './components/chrome';
import AssistantChat from './components/assistant';
import { ToastProvider } from './components/toast';
import { PageSkeleton } from './components/menu';
import { HomePage, LoginPage, OrderPage, TrackPage } from './pages';

const AdminApp = lazy(() => import('./admin/AdminApp'));
const ProfilePage = lazy(() => import('./pages/profile'));

function AdminLoading() {
  return (
    <div className="mx-auto max-w-4xl px-4 py-10">
      <div className="skeleton h-16 rounded-3xl" />
      <div className="mt-4 grid gap-2">
        <div className="skeleton h-5 w-full rounded-full" />
        <div className="skeleton h-5 w-5/6 rounded-full" />
        <div className="skeleton h-5 w-2/3 rounded-full" />
      </div>
    </div>
  );
}

function ScrollTop() {
  const { pathname } = useLocation();
  useEffect(() => { window.scrollTo({ top: 0 }); }, [pathname]);
  return null;
}

function Shell() {
  const { pathname } = useLocation();
  const isAdmin = pathname.startsWith('/admin');
  const showQuickBar = pathname === '/' || pathname === '/track';

  useEffect(() => {
    const img = new Image();
    img.src = '/images/hero.jpg';
  }, []);

  return (
    <div className="min-h-screen">
      <ScrollTop />
      {!isAdmin && <Header />}
      <Routes>
        <Route path="/" element={<HomePage />} />
        <Route path="/order" element={<OrderPage />} />
        <Route path="/track" element={<TrackPage />} />
        <Route path="/profile" element={<ProfilePage />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/admin/*" element={<Suspense fallback={<AdminLoading />}><AdminApp /></Suspense>} />
        <Route path="*" element={
          <main className="mx-auto max-w-md px-4 py-20 text-center">
            <p className="font-display text-6xl">🍵</p>
            <h1 className="mt-4 font-display text-4xl font-semibold">Lost your bowl?</h1>
            <p className="mt-2 text-lg opacity-75">This page does not exist. Let's go home.</p>
            <Link to="/" className="mt-5 inline-flex min-h-[56px] items-center rounded-2xl bg-cocoa-700 px-8 text-lg font-bold text-cream-50">Back home</Link>
          </main>
        } />
      </Routes>
      {!isAdmin && <Footer />}
      {showQuickBar && <QuickOrderBar />}
      {!isAdmin && <MobileNav />}
      {!isAdmin && <AssistantChat />}
      <TourOverlay />
    </div>
  );
}

export default function App() {
  return (
    <ThemeProvider>
      <LangProvider>
      <AuthProvider>
        <TourProvider>
          <OrderProvider>
            <BrowserRouter>
              <Suspense fallback={<PageSkeleton />}>
                <ToastProvider>
                  <Shell />
                </ToastProvider>
              </Suspense>
            </BrowserRouter>
          </OrderProvider>
        </TourProvider>
      </AuthProvider>
      </LangProvider>
    </ThemeProvider>
  );
}
