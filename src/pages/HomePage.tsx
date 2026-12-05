import { Link } from 'react-router-dom';
import { Gift, Lock, ShieldCheck, Sparkles } from 'lucide-react';
import { ThemeToggle } from '../components/ThemeToggle.tsx';

export function HomePage() {
  return (
    <div className="min-h-screen bg-gradient-to-b from-rose-50/70 via-slate-50 to-slate-50 dark:from-slate-950 dark:via-slate-950 dark:to-slate-900">
      <header className="mx-auto flex max-w-3xl items-center justify-between px-4 py-5">
        <div className="flex items-center gap-2.5">
          <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-rose-600 text-white shadow-md shadow-rose-600/20">
            <Gift className="h-5 w-5" />
          </span>
          <span className="text-lg font-bold tracking-tight text-slate-900 dark:text-white">
            Amigo Secreto
          </span>
        </div>
        <ThemeToggle />
      </header>

      <main className="mx-auto max-w-3xl px-4 pb-16 pt-8 sm:pt-14">
        <div className="rounded-3xl border border-slate-200/80 bg-white p-6 shadow-sm sm:p-10 dark:border-slate-800 dark:bg-slate-900">
          <div className="inline-flex items-center gap-2 rounded-full bg-rose-100 px-3 py-1 text-xs font-semibold text-rose-700 dark:bg-rose-950/70 dark:text-rose-300">
            <Sparkles className="h-3.5 w-3.5" />
            Privado, justo y sin spoilers
          </div>

          <h1 className="mt-4 text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl dark:text-white">
            Organiza tu Amigo Secreto en segundos
          </h1>

          <p className="mt-3 text-base leading-relaxed text-slate-600 dark:text-slate-300">
            Cada participante recibe un enlace personal e intransferible para descubrir a quién le
            toca regalar y anotar el regalo que desea. Ni siquiera quien organiza puede ver los
            resultados.
          </p>

          <div className="mt-8 grid gap-4 sm:grid-cols-2">
            <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-800/50">
              <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-slate-100">
                <ShieldCheck className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                ¿Eres participante?
              </div>
              <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-300">
                Abre el enlace personal que te compartió el organizador (por WhatsApp o mensaje)
                para ver tu amigo secreto y escribir tu deseo.
              </p>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-800/50">
              <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-slate-100">
                <Lock className="h-4 w-4 text-rose-600 dark:text-rose-400" />
                ¿Organizas el sorteo?
              </div>
              <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-300">
                Administra participantes, exclusiones, presupuesto y comparte los enlaces desde el
                panel de administración.
              </p>
            </div>
          </div>

          <div className="mt-8">
            <Link
              to="/admin"
              className="inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-rose-600 px-6 py-3.5 text-sm font-semibold text-white shadow-md shadow-rose-600/20 transition hover:bg-rose-700 sm:w-auto"
            >
              <Lock className="h-4 w-4" />
              Ir al panel de administración
            </Link>
          </div>
        </div>
      </main>
    </div>
  );
}
