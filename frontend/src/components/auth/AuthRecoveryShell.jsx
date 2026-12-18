import universityLogo from '@/assets/Injibara_University_Logo_Transparent.png';

/**
 * Shared branded shell for the password-recovery pages. Mirrors the login
 * page's green identity without altering it.
 */
export function AuthRecoveryShell({ title, subtitle, children, footer }) {
  return (
    <div className="relative flex min-h-screen flex-col bg-[#f4f8f6] text-[#0f233a]">
      <header className="border-b border-[#e0ebe5] bg-white/85 backdrop-blur">
        <div className="mx-auto flex w-full max-w-5xl items-center gap-3 px-4 py-4 sm:px-8">
          <img
            src={universityLogo}
            alt="Injibara University official seal"
            className="h-10 w-10 shrink-0 object-contain"
          />
          <div>
            <p className="text-sm font-extrabold tracking-tight text-[#0b4f39]">INU CampServe</p>
            <p className="text-xs font-medium text-[#3b554a]">Campus Services Portal</p>
          </div>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center px-4 py-10">
        <section
          aria-labelledby="recovery-title"
          className="rounded-[20px] border border-[#e0ebe5] bg-white p-6 shadow-[0_22px_50px_-12px_rgba(15,35,58,0.12)] transition-shadow duration-200 motion-reduce:transition-none sm:p-8"
        >
          <h1 id="recovery-title" className="text-2xl font-bold tracking-tight text-[#0f233a]">
            {title}
          </h1>
          {subtitle ? <p className="mt-2 text-sm leading-6 text-[#4b5e6f]">{subtitle}</p> : null}
          <div
            aria-hidden="true"
            className="mt-3 h-[2px] w-24 rounded-full bg-gradient-to-r from-[#0b533b] to-[#0b533b]/15"
          />
          <div className="mt-6">{children}</div>
        </section>
        {footer ?? null}
      </main>

      <footer className="border-t border-[#e0ebe5] bg-[#084733] px-4 py-3 text-center text-xs text-emerald-50/95">
        © 2026 Injibara University · INU CampServe
      </footer>
    </div>
  );
}
