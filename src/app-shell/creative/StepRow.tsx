interface Step {
  title: string;
  text: string;
}

/** Numbered steps on one line: big signal numerals joined by a rule, no boxes. */
export function StepRow({ steps, label }: { steps: readonly Step[]; label: string }) {
  return (
    <ol aria-label={label} className="relative grid gap-7 sm:grid-cols-3 sm:gap-6">
      <span aria-hidden="true" className="absolute left-6 right-6 top-6 hidden h-px bg-gradient-to-r from-signal via-signal/40 to-transparent sm:block" />
      {steps.map((step, i) => (
        <li key={step.title} className="relative grid content-start gap-3">
          <span className="grid size-12 place-items-center rounded-full bg-signal font-mono text-[18px] font-bold text-signal-ink shadow-[0_0_0_6px_var(--color-paper),0_8px_24px_-6px_color-mix(in_oklch,var(--color-signal)_55%,transparent)]">
            {String(i + 1).padStart(2, "0")}
          </span>
          <p className="text-[19px] font-bold leading-tight tracking-tight">{step.title}</p>
          <p className="max-w-[30ch] text-[14px] leading-relaxed text-ink-3">{step.text}</p>
        </li>
      ))}
    </ol>
  );
}
