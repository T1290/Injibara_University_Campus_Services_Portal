import campusGate from '@/assets/Injibara_University_Campus_Gate.jpg';

export default function WelcomeBanner({ eyebrow, title, description, actions }) {
  return (
    <section className="relative min-h-[190px] overflow-hidden rounded-3xl bg-[#084733] text-white shadow-panel">
      <img
        src={campusGate}
        alt=""
        className="absolute inset-0 h-full w-full object-cover opacity-20"
      />
      <div className="absolute inset-0 bg-[#084733]/75" />
      <div className="relative flex min-h-[190px] flex-col justify-between gap-5 p-6 sm:flex-row sm:items-end sm:p-8">
        <div className="max-w-2xl">
          {eyebrow ? (
            <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-gold-300">{eyebrow}</p>
          ) : null}
          <h2 className="mt-2 text-2xl font-extrabold tracking-tight sm:text-3xl">{title}</h2>
          {description ? <p className="mt-2 max-w-xl text-sm leading-6 text-emerald-50/85">{description}</p> : null}
        </div>
        {actions ? <div className="flex flex-wrap gap-2">{actions}</div> : null}
      </div>
    </section>
  );
}
