'use client';

import * as SelectPrimitive from '@radix-ui/react-select';
import * as React from 'react';

import { cn } from '../cn';

export interface DropdownOption {
  value: string;
  label: React.ReactNode;
  /** ข้อความล้วนสำหรับพิมพ์ค้นหา (typeahead) — ต้องใส่เมื่อ label ไม่ใช่ string */
  textValue?: string;
  /** ข้อความรองชิดขวาในรายการ (เช่น จำนวน) — ไม่แสดงในช่องที่เลือก */
  hint?: React.ReactNode;
  disabled?: boolean;
}

export interface DropdownProps {
  options: DropdownOption[];
  value?: string;
  defaultValue?: string;
  onValueChange?: (value: string) => void;
  /** ส่งค่าไปกับ <form> ผ่าน hidden input (ฟอร์ม GET/POST ปกติ) */
  name?: string;
  placeholder?: string;
  /** field = ช่องกรอกในฟอร์ม · pill = ตัวกรองทรงแคปซูล */
  variant?: 'field' | 'pill';
  /** pill: เน้นสีเมื่อเลือกค่าที่ไม่ใช่ "ทั้งหมด" */
  highlight?: boolean;
  /** pill: path ของไอคอนนำหน้า (viewBox 24) แสดงตั้งแต่ sm */
  icon?: React.ReactNode;
  id?: string;
  className?: string;
  disabled?: boolean;
  required?: boolean;
  'aria-label'?: string;
  'aria-invalid'?: boolean;
  onBlur?: () => void;
}

// Radix ห้ามตัวเลือกที่ value เป็น '' — ใช้ค่าแทนภายในแล้วแปลงกลับเป็น '' ตอนส่งออก
const EMPTY = '__tn_empty__';

function Chevron({ className }: { className?: string }) {
  return (
    <svg
      aria-hidden
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
    >
      <path d="m6 9 6 6 6-6" />
    </svg>
  );
}

/**
 * Dropdown ของทั้งระบบ (แทน native <select> ที่หน้าตาต่างกันไปตาม OS) — Radix Select:
 * คีย์บอร์ด/พิมพ์ค้นหา/screen reader/touch ครบ, รายการสูง ≥ 44px, กล่องตัวเลือกกว้างเท่าช่องและเลื่อนได้เมื่อยาว
 */
export const Dropdown = React.forwardRef<HTMLButtonElement, DropdownProps>(
  (
    {
      options,
      value,
      defaultValue,
      onValueChange,
      name,
      placeholder,
      variant = 'field',
      highlight = false,
      icon,
      id,
      className,
      disabled,
      required,
      'aria-label': ariaLabel,
      'aria-invalid': ariaInvalid,
      onBlur,
    },
    ref,
  ) => {
    const [uncontrolled, setUncontrolled] = React.useState(defaultValue ?? '');
    const current = value ?? uncontrolled;
    const hasEmpty = options.some((o) => o.value === '');
    const toInner = (v: string) => (v === '' && hasEmpty ? EMPTY : v);

    return (
      <>
        <SelectPrimitive.Root
          value={toInner(current)}
          onValueChange={(v) => {
            const out = v === EMPTY ? '' : v;
            if (value === undefined) setUncontrolled(out);
            onValueChange?.(out);
          }}
          onOpenChange={(open) => {
            if (!open) onBlur?.();
          }}
          disabled={disabled}
          required={required}
        >
          <SelectPrimitive.Trigger
            ref={ref}
            id={id}
            aria-label={ariaLabel}
            aria-invalid={ariaInvalid}
            className={cn(
              'group flex min-h-11 w-full min-w-0 cursor-pointer items-center gap-2 text-left text-sm transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:cursor-not-allowed disabled:opacity-50 data-[placeholder]:text-muted',
              variant === 'field'
                ? 'rounded-md border border-line bg-surface px-3 text-ink hover:border-primary/60 aria-[invalid=true]:border-danger data-[state=open]:border-primary data-[state=open]:ring-2 data-[state=open]:ring-primary/20'
                : cn(
                    'rounded-full border py-2 pl-4 pr-3 font-semibold sm:w-auto',
                    highlight
                      ? 'border-primary bg-primary-soft text-primary'
                      : 'border-line bg-surface text-ink hover:bg-surface-2 data-[state=open]:border-primary',
                  ),
              className,
            )}
          >
            {icon ? (
              <svg
                aria-hidden
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="hidden size-4 shrink-0 text-muted sm:block"
              >
                {icon}
              </svg>
            ) : null}
            <span className="min-w-0 flex-1 truncate">
              <SelectPrimitive.Value placeholder={placeholder} />
            </span>
            <SelectPrimitive.Icon asChild>
              <Chevron
                className={cn(
                  'size-4 shrink-0 transition-transform duration-200 group-data-[state=open]:rotate-180',
                  highlight ? 'text-primary' : 'text-muted',
                )}
              />
            </SelectPrimitive.Icon>
          </SelectPrimitive.Trigger>

          <SelectPrimitive.Portal>
            <SelectPrimitive.Content
              position="popper"
              sideOffset={6}
              collisionPadding={12}
              className="relative z-50 max-h-[min(20rem,var(--radix-select-content-available-height))] min-w-[var(--radix-select-trigger-width)] max-w-[calc(100vw-1.5rem)] origin-[var(--radix-select-content-transform-origin)] overflow-hidden rounded-lg border border-line bg-surface text-ink shadow-[0_18px_40px_-16px_rgba(15,23,42,0.35)] motion-safe:animate-[tn-dropdown-in_160ms_cubic-bezier(0.2,1,0.3,1)]"
            >
              <SelectPrimitive.ScrollUpButton className="flex h-7 items-center justify-center text-muted">
                <Chevron className="size-4 rotate-180" />
              </SelectPrimitive.ScrollUpButton>
              <SelectPrimitive.Viewport className="h-[var(--radix-select-trigger-height)] w-full min-w-[var(--radix-select-trigger-width)] scroll-my-1.5 p-1.5">
                {options.map((o) => (
                  <SelectPrimitive.Item
                    key={o.value}
                    value={toInner(o.value)}
                    textValue={o.textValue}
                    disabled={o.disabled}
                    className="relative flex min-h-11 cursor-pointer select-none items-center rounded-md py-2 pl-3 pr-9 text-sm outline-none transition-colors data-[disabled]:pointer-events-none data-[highlighted]:bg-primary-soft data-[state=checked]:font-semibold data-[highlighted]:text-primary data-[state=checked]:text-primary data-[disabled]:opacity-50"
                  >
                    <SelectPrimitive.ItemText>{o.label}</SelectPrimitive.ItemText>
                    {o.hint != null ? (
                      <span className="ml-auto pl-4 font-normal tabular-nums text-muted">{o.hint}</span>
                    ) : null}
                    <SelectPrimitive.ItemIndicator className="absolute right-3 inline-flex">
                      <svg
                        aria-hidden
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2.5"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        className="size-4"
                      >
                        <path d="M5 12.5l4.5 4.5L19 7.5" />
                      </svg>
                    </SelectPrimitive.ItemIndicator>
                  </SelectPrimitive.Item>
                ))}
              </SelectPrimitive.Viewport>
              <SelectPrimitive.ScrollDownButton className="flex h-7 items-center justify-center text-muted">
                <Chevron className="size-4" />
              </SelectPrimitive.ScrollDownButton>
            </SelectPrimitive.Content>
          </SelectPrimitive.Portal>
        </SelectPrimitive.Root>
        {name ? <input type="hidden" name={name} value={current} /> : null}
      </>
    );
  },
);
Dropdown.displayName = 'Dropdown';
