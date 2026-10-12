/** ชิ้นส่วนฟอร์มสไตล์ "Mercury" ใช้ร่วมหน้า login และ register (พื้นเข้ม) */

export function MercuryField({
  id,
  name,
  type = 'text',
  label,
  placeholder,
  autoComplete,
  minLength,
  disabled,
}: {
  id: string;
  name: string;
  type?: string;
  label: string;
  placeholder?: string;
  autoComplete?: string;
  minLength?: number;
  disabled?: boolean;
}) {
  return (
    <div className="relative transition-transform duration-500 ease-[cubic-bezier(0.2,1,0.3,1)] focus-within:translate-x-2.5">
      <label htmlFor={id} className="mb-2 block text-xs font-semibold text-white/55">
        {label}
      </label>
      <input
        id={id}
        name={name}
        type={type}
        required
        minLength={minLength}
        autoComplete={autoComplete}
        disabled={disabled}
        placeholder={placeholder}
        className="peer w-full border-0 border-b border-white/15 bg-transparent py-2.5 text-lg text-white outline-none placeholder:text-white/30 disabled:opacity-50"
      />
      <span
        aria-hidden
        className="absolute bottom-0 left-0 h-0.5 w-0 bg-[#60a5fa] shadow-[0_0_15px_#60a5fa] transition-[width] duration-700 ease-[cubic-bezier(0.2,1,0.3,1)] peer-focus:w-full"
      />
    </div>
  );
}

/** ปุ่มหยดปรอท: ก้อนสีฟ้าหลังปุ่มยืดออกเมื่อชี้/โฟกัส (ใช้ gooey filter #tn-goo จาก MercuryBackdrop) */
export function MercurySubmit({ label, disabled }: { label: string; disabled?: boolean }) {
  return (
    <div className="group relative [filter:url(#tn-goo)]">
      <span
        aria-hidden
        className="absolute inset-0 rounded-full bg-[#60a5fa] transition-transform duration-500 ease-[cubic-bezier(0.175,0.885,0.32,1.275)] group-focus-within:scale-x-105 group-focus-within:scale-y-125 group-hover:scale-x-105 group-hover:scale-y-125"
      />
      <button
        type="submit"
        disabled={disabled}
        className="relative z-10 inline-flex min-h-14 w-full items-center justify-center gap-3 rounded-full bg-white px-8 font-bold text-navy focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white disabled:cursor-not-allowed disabled:opacity-60"
      >
        {label}
        <span aria-hidden className="transition-transform duration-300 group-hover:translate-x-1">
          →
        </span>
      </button>
    </div>
  );
}

/** ปุ่ม Google — ลิงก์ไป route handler ที่เริ่ม OAuth (ต้องเป็น <a> ไม่ใช่ Link เพราะจะไปหน้า Google) */
export function GoogleButton({ href, label }: { href: string; label: string }) {
  return (
    <a
      href={href}
      className="inline-flex min-h-12 w-full items-center justify-center gap-3 rounded-full border border-white/20 bg-white/[0.06] px-6 text-sm font-semibold text-white transition-colors hover:border-white hover:bg-white hover:text-navy focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
    >
      <svg aria-hidden viewBox="0 0 48 48" className="size-5 shrink-0">
        <path
          fill="#FFC107"
          d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.9 1.2 8 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z"
        />
        <path
          fill="#FF3D00"
          d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.9 1.2 8 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"
        />
        <path
          fill="#4CAF50"
          d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z"
        />
        <path
          fill="#1976D2"
          d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z"
        />
      </svg>
      {label}
    </a>
  );
}

export function OrDivider({ label }: { label: string }) {
  return (
    <div className="flex items-center gap-3 text-xs text-white/40">
      <span aria-hidden className="h-px flex-1 bg-white/15" />
      {label}
      <span aria-hidden className="h-px flex-1 bg-white/15" />
    </div>
  );
}
