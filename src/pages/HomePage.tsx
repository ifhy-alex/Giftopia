import { Link } from 'react-router-dom';
import { ArrowRight, EyeOff, Lock, MessageCircle, ShieldCheck, Sparkles, Users } from 'lucide-react';
import { AmbientBackdrop } from '../components/AmbientBackdrop';
import { BrandMark } from '../components/BrandMark';
import { ThemeToggle } from '../components/ThemeToggle';

export function HomePage() {
  return (
    <div className="relative min-h-screen overflow-hidden">
      <AmbientBackdrop />

      <header className="mx-auto flex max-w-5xl items-center justify-between px-4 py-6 sm:px-6">
        <BrandMark />
        <div className="flex items-center gap-2.5">
          <Link to="/admin" className="btn-secondary hidden sm:inline-flex">
            <Lock className="h-3.5 w-3.5 text-rose-600 dark:text-rose-400" />
            Organizador
          </Link>
          <ThemeToggle />
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-4 pb-20 pt-6 sm:px-6 sm:pt-12">
        {/* Hero principal */}
        <div className="grid items-center gap-10 lg:grid-cols-12">
          <div className="animate-fade-up lg:col-span-7">
            <div className="inline-flex items-center gap-2 rounded-full border border-rose-200/80 bg-rose-50/90 px-3.5 py-1.5 text-xs font-bold text-rose-700 shadow-sm dark:border-rose-500/25 dark:bg-rose-500/10 dark:text-rose-300">
              <Sparkles className="h-3.5 w-3.5 text-amber-500" />
              Sorteo inteligente · 100 % secreto
            </div>

            <h1 className="mt-5 font-display text-4xl font-extrabold leading-[1.08] tracking-tight text-stone-900 sm:text-5xl lg:text-[3.4rem] dark:text-white">
              La magia de regalar,{' '}
              <span className="bg-gradient-to-r from-rose-600 via-pink-600 to-amber-600 bg-clip-text italic text-transparent dark:from-rose-400 dark:via-pink-400 dark:to-amber-300">
                sin spoilers
              </span>{' '}
              ni papeles repetidos.
            </h1>

            <p className="mt-5 max-w-xl text-base leading-relaxed text-stone-600 sm:text-lg dark:text-slate-300">
              Cada persona recibe un sobre digital sellado por WhatsApp para descubrir a su amigo
              secreto y escribir su carta de deseos. Ni siquiera quien organiza puede espiar los
              resultados.
            </p>

            <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:items-center">
              <Link to="/admin" className="btn-festive text-base">
                <Lock className="h-4 w-4" />
                Entrar al panel de organizador
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>

            <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-2 text-xs font-semibold text-stone-500 dark:text-slate-400">
              <span className="inline-flex items-center gap-1.5">
                <EyeOff className="h-4 w-4 text-rose-500" />
                Cero spoilers al admin
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Users className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                Exclusiones por pareja y familia
              </span>
              <span className="inline-flex items-center gap-1.5">
                <MessageCircle className="h-4 w-4 text-amber-500" />
                Envío directo por WhatsApp
              </span>
            </div>
          </div>

          {/* Ilustración interactiva / Tarjeta de sobre flotante */}
          <div
            style={{ animationDelay: '120ms' }}
            className="animate-fade-up relative mx-auto w-full max-w-sm lg:col-span-5"
          >
            <div className="animate-float relative">
              {/* Tarjeta decorativa trasera */}
              <div
                aria-hidden="true"
                className="absolute inset-0 translate-x-3 translate-y-3 rotate-3 rounded-[2rem] bg-gradient-to-br from-amber-200/70 to-rose-200/70 dark:from-rose-900/30 dark:to-amber-900/20"
              />

              {/* Sobre principal */}
              <div className="relative overflow-hidden rounded-[2rem] border border-rose-300/40 bg-gradient-to-br from-rose-700 via-rose-600 to-pink-700 p-7 text-white shadow-[0_25px_60px_-15px_rgba(190,18,60,0.5)]">
                {/* Cintas doradas cruzadas */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-y-0 left-1/2 w-7 -translate-x-1/2 bg-gradient-to-b from-amber-200/35 via-amber-300/45 to-amber-200/35 backdrop-blur-[1px]"
                />
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-0 top-1/2 h-7 -translate-y-1/2 bg-gradient-to-r from-amber-200/30 via-amber-300/45 to-amber-200/30 backdrop-blur-[1px]"
                />

                <div className="relative z-10 flex flex-col items-center py-6 text-center">
                  <span className="rounded-full bg-black/25 px-3 py-1 text-[11px] font-bold uppercase tracking-widest text-amber-200 backdrop-blur-sm">
                    Sobre confidencial
                  </span>

                  <div className="wax-seal mt-6 flex h-20 w-20 items-center justify-center rounded-full border-2 border-amber-200/60 text-amber-950">
                    <Sparkles className="h-8 w-8" />
                  </div>

                  <p className="mt-6 font-display text-2xl font-bold tracking-tight text-white drop-shadow-sm">
                    ¿Quién te tocará este año?
                  </p>
                  <p className="mt-2 max-w-[15rem] text-xs leading-relaxed text-rose-100/90">
                    Si eres participante, abre el enlace personal que te enviaron por WhatsApp.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Cómo funciona */}
        <section className="mt-16 grid gap-5 sm:mt-20 sm:grid-cols-3">
          {[
            {
              step: '01',
              icon: Users,
              accent: 'bg-rose-100 text-rose-700 dark:bg-rose-500/15 dark:text-rose-300',
              title: 'Configura grupos y reglas',
              desc: 'Agrega participantes y define quiénes no pueden regalarse entre sí (parejas o familias enteras).',
            },
            {
              step: '02',
              icon: ShieldCheck,
              accent:
                'bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300',
              title: 'Sorteo exacto a ciegas',
              desc: 'Nuestro algoritmo garantiza una combinación válida respetando cada exclusión sin mostrar asignaciones.',
            },
            {
              step: '03',
              icon: MessageCircle,
              accent: 'bg-amber-100 text-amber-800 dark:bg-amber-500/15 dark:text-amber-300',
              title: 'Desenvuelve y pide tu deseo',
              desc: 'Comparte cada enlace en un toque. Cada quien descubre su amigo secreto y anota qué le gustaría recibir.',
            },
          ].map((item, idx) => {
            const Icon = item.icon;
            return (
              <div
                key={item.step}
                style={{ animationDelay: `${180 + idx * 90}ms` }}
                className="animate-fade-up gift-card gift-card-hover p-6"
              >
                <div className="flex items-center justify-between">
                  <div
                    className={`flex h-11 w-11 items-center justify-center rounded-2xl ${item.accent}`}
                  >
                    <Icon className="h-5 w-5" />
                  </div>
                  <span className="font-display text-2xl font-bold text-stone-300 dark:text-slate-700">
                    {item.step}
                  </span>
                </div>
                <h2 className="mt-4 font-display text-lg font-bold text-stone-900 dark:text-white">
                  {item.title}
                </h2>
                <p className="mt-1.5 text-sm leading-relaxed text-stone-600 dark:text-slate-300">
                  {item.desc}
                </p>
              </div>
            );
          })}
        </section>
      </main>
    </div>
  );
}
