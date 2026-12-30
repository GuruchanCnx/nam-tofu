import { createContext, useCallback, useContext, useState, type ReactNode } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { BellRing } from 'lucide-react';

interface Toast { id: number; title: string; body?: string }
interface ToastCtx { push: (title: string, body?: string) => void }
const Ctx = createContext<ToastCtx>({ push: () => {} });
export const useToast = () => useContext(Ctx);

let nextId = 1;

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const push = useCallback((title: string, body?: string) => {
    const id = nextId++;
    setToasts((t) => [...t.slice(-2), { id, title, body }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 4500);
  }, []);
  return (
    <Ctx.Provider value={{ push }}>
      {children}
      <div className="pointer-events-none fixed inset-x-0 bottom-36 z-[70] flex flex-col items-center gap-2 px-4 sm:bottom-24" aria-live="polite">
        <AnimatePresence>
          {toasts.map((t) => (
            <motion.div
              key={t.id}
              initial={{ opacity: 0, y: 16, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 8, scale: 0.98 }}
              className="pointer-events-auto flex w-full max-w-md items-center gap-3 rounded-2xl border border-cocoa-700/20 bg-cream-50 p-4 shadow-2xl dark:bg-night-900"
            >
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-cocoa-700 text-cream-50">
                <BellRing size={20} />
              </span>
              <span>
                <span className="block font-bold">{t.title}</span>
                {t.body && <span className="block text-sm opacity-75">{t.body}</span>}
              </span>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </Ctx.Provider>
  );
}
