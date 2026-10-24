'use client';

import { useActionState, useEffect, useMemo, useState, useTransition } from 'react';

import { createTeam, deleteTeam, saveTeam, type TeamActionState } from '@/lib/actions';
import { dateTime } from '@/lib/format';

export interface TeamModule {
  key: string;
  label: string;
  desc: string;
  group: string;
}

export interface TeamDto {
  id: string;
  name: string;
  description: string | null;
  modules: string[];
  adminIds: string[];
  lastChange: { at: string; by: string | null } | null;
}

export interface TeamAdmin {
  id: string;
  name: string;
  email: string;
  teamIds: string[];
}

const NEW = '__new__';
const idle: TeamActionState = { ok: null, message: '' };
const sameSet = (a: Set<string>, b: Set<string>) =>
  a.size === b.size && [...a].every((k) => b.has(k));

/**
 * แก้ทีมหลังบ้านทีละแท็บ (CRM | ACC | … | + ทีมใหม่) — หน้า "สิทธิ์การมองเห็น" ของ Super Admin
 * แต่ละทีม: ชื่อ คำอธิบาย สมาชิก (บัญชี ADMIN) และสวิตช์เมนูที่เห็น — บันทึกแล้วมีผลกับสมาชิกทันที
 */
export function TeamsEditor({
  teams,
  modules,
  admins,
}: {
  teams: TeamDto[];
  modules: TeamModule[];
  admins: TeamAdmin[];
}) {
  const [active, setActive] = useState<string>(teams[0]?.id ?? NEW);
  // ทีมที่เลือกถูกลบ (หรือยังไม่มีทีม) → กลับแท็บแรก
  const current =
    teams.some((t) => t.id === active) || active === NEW ? active : (teams[0]?.id ?? NEW);
  const team = teams.find((t) => t.id === current);

  return (
    <div className="flex flex-col gap-4">
      <div role="tablist" aria-label="ทีม" className="-mx-1 flex gap-1 overflow-x-auto px-1 pb-1">
        {teams.map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            aria-selected={current === t.id}
            onClick={() => setActive(t.id)}
            className={`inline-flex min-h-11 shrink-0 items-center gap-2 rounded-full px-4 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-primary ${
              current === t.id
                ? 'bg-primary text-primary-ink'
                : 'bg-surface-2 text-ink hover:bg-primary-soft'
            }`}
          >
            {t.name}
            <span
              className={`text-xs tabular-nums ${current === t.id ? 'text-primary-ink/80' : 'text-muted'}`}
            >
              {t.adminIds.length} คน · {t.modules.length} เมนู
            </span>
          </button>
        ))}
        <button
          type="button"
          role="tab"
          aria-selected={current === NEW}
          onClick={() => setActive(NEW)}
          className={`inline-flex min-h-11 shrink-0 items-center rounded-full border border-dashed px-4 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-primary ${
            current === NEW
              ? 'border-primary bg-primary-soft text-primary'
              : 'border-line text-primary hover:bg-primary-soft'
          }`}
        >
          + ทีมใหม่
        </button>
      </div>

      <div role="tabpanel">
        {team ? (
          <TeamForm key={team.id} team={team} modules={modules} admins={admins} teams={teams} />
        ) : (
          <CreateTeamForm onCreated={(id) => setActive(id)} />
        )}
      </div>
    </div>
  );
}

function CreateTeamForm({ onCreated }: { onCreated: (teamId: string) => void }) {
  const [state, action, pending] = useActionState(createTeam, idle);
  useEffect(() => {
    if (state.ok && state.teamId) onCreated(state.teamId);
  }, [state.at]); // เปิดแท็บทีมที่เพิ่งสร้างครั้งเดียวตอนสร้างสำเร็จ

  return (
    <form action={action} className="flex max-w-xl flex-col gap-4">
      <p className="text-sm text-muted">
        สร้างทีมแล้วค่อยเลือกสมาชิกและเมนูที่ทีมเห็นในแท็บของทีมนั้น —
        ทีมใหม่ยังไม่เห็นเมนูใดจนกว่าจะเปิดให้
      </p>
      <label className="flex flex-col gap-1 text-sm font-semibold">
        ชื่อทีม
        <input
          name="name"
          required
          maxLength={40}
          placeholder="เช่น OPS, Marketing"
          className="min-h-11 rounded-xl border border-line bg-surface px-3 font-normal focus-visible:outline-2 focus-visible:outline-primary"
        />
      </label>
      <label className="flex flex-col gap-1 text-sm font-semibold">
        คำอธิบาย <span className="font-normal text-muted">(ไม่บังคับ)</span>
        <input
          name="description"
          maxLength={200}
          className="min-h-11 rounded-xl border border-line bg-surface px-3 font-normal focus-visible:outline-2 focus-visible:outline-primary"
        />
      </label>
      <div className="flex flex-wrap items-center gap-3">
        <button
          type="submit"
          disabled={pending}
          className="inline-flex min-h-11 items-center rounded-full bg-primary px-6 text-sm font-semibold text-primary-ink hover:bg-primary/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:opacity-50"
        >
          {pending ? 'กำลังสร้าง…' : 'สร้างทีม'}
        </button>
        {state.message ? (
          <span
            aria-live="polite"
            className={`text-sm ${state.ok ? 'text-success' : 'text-danger'}`}
          >
            {state.message}
          </span>
        ) : null}
      </div>
    </form>
  );
}

function TeamForm({
  team,
  modules,
  admins,
  teams,
}: {
  team: TeamDto;
  modules: TeamModule[];
  admins: TeamAdmin[];
  teams: TeamDto[];
}) {
  const initial = useMemo(
    () => ({
      name: team.name,
      description: team.description ?? '',
      modules: new Set(team.modules),
      members: new Set(team.adminIds),
    }),
    [team],
  );
  const [name, setName] = useState(initial.name);
  const [description, setDescription] = useState(initial.description);
  const [on, setOn] = useState(initial.modules);
  const [members, setMembers] = useState(initial.members);
  const [baseline, setBaseline] = useState(initial);
  const [state, action, pending] = useActionState(saveTeam.bind(null, team.id), idle);
  const [deleting, startDelete] = useTransition();
  const [deleteError, setDeleteError] = useState('');

  // บันทึกสำเร็จ → ค่าปัจจุบันเป็นจุดเริ่มใหม่ (ไม่ขึ้น "ยังไม่บันทึก")
  useEffect(() => {
    if (state.ok && state.at) setBaseline({ name, description, modules: on, members });
  }, [state.at]); // รีเซ็ตเฉพาะตอนบันทึกเสร็จ ไม่ใช่ทุกครั้งที่แก้

  const groups = useMemo(
    () =>
      modules.reduce<Record<string, TeamModule[]>>(
        (acc, m) => ((acc[m.group] ??= []).push(m), acc),
        {},
      ),
    [modules],
  );
  const dirty =
    name !== baseline.name ||
    description !== baseline.description ||
    !sameSet(on, baseline.modules) ||
    !sameSet(members, baseline.members);
  const toggle = (setter: typeof setOn, keys: string[], value: boolean) =>
    setter((prev) => {
      const next = new Set(prev);
      for (const k of keys) {
        if (value) next.add(k);
        else next.delete(k);
      }
      return next;
    });
  const teamName = (id: string) => teams.find((t) => t.id === id)?.name ?? '';

  const remove = () => {
    if (!window.confirm(`ลบทีม ${team.name}? สมาชิกที่ไม่มีทีมอื่นจะไม่เห็นเมนูหลังบ้าน`)) return;
    startDelete(async () => {
      const res = await deleteTeam(team.id);
      setDeleteError(res.ok ? '' : res.message);
    });
  };

  return (
    <form action={action} className="flex flex-col gap-8">
      <div className="grid gap-4 sm:grid-cols-[minmax(0,14rem)_minmax(0,1fr)]">
        <label className="flex flex-col gap-1 text-sm font-semibold">
          ชื่อทีม
          <input
            name="name"
            required
            maxLength={40}
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="min-h-11 rounded-xl border border-line bg-surface px-3 font-normal focus-visible:outline-2 focus-visible:outline-primary"
          />
        </label>
        <label className="flex flex-col gap-1 text-sm font-semibold">
          คำอธิบาย
          <input
            name="description"
            maxLength={200}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className="min-h-11 rounded-xl border border-line bg-surface px-3 font-normal focus-visible:outline-2 focus-visible:outline-primary"
          />
        </label>
      </div>

      <fieldset className="flex flex-col gap-2">
        <legend className="pb-2 text-sm font-bold text-primary">
          สมาชิก <span className="font-normal text-muted">({members.size} คน)</span>
        </legend>
        {admins.length ? (
          <ul className="flex flex-col divide-y divide-line border-y border-line">
            {admins.map((a) => {
              const checked = members.has(a.id);
              const others = a.teamIds
                .filter((id) => id !== team.id)
                .map(teamName)
                .filter(Boolean);
              return (
                <li key={a.id}>
                  <label className="flex min-h-14 cursor-pointer items-center gap-3 py-2">
                    <input
                      type="checkbox"
                      name="adminIds"
                      value={a.id}
                      checked={checked}
                      onChange={(e) => toggle(setMembers, [a.id], e.target.checked)}
                      className="size-5 shrink-0 accent-[var(--tn-primary)]"
                    />
                    <span className="flex min-w-0 flex-1 flex-col">
                      <span className="font-medium">{a.name}</span>
                      <span className="break-all text-xs text-muted">{a.email}</span>
                    </span>
                    {others.length ? (
                      <span className="shrink-0 text-xs text-muted">
                        อยู่ทีม {others.join(', ')} ด้วย
                      </span>
                    ) : null}
                  </label>
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="text-sm text-muted">ยังไม่มีบัญชี Admin ที่ใช้งานอยู่</p>
        )}
      </fieldset>

      <fieldset className="flex flex-col">
        <legend className="pb-2 text-sm font-bold text-primary">
          เมนูที่ทีมเห็น{' '}
          <span className="font-normal text-muted">
            ({on.size}/{modules.length})
          </span>
        </legend>
        {Object.entries(groups).map(([group, mods]) => {
          const keys = mods.map((m) => m.key);
          const allOn = keys.every((k) => on.has(k));
          return (
            <div key={group} className="flex flex-col border-t border-line py-2">
              <div className="flex items-center justify-between gap-2 pb-1 pt-3">
                <span className="text-sm font-bold text-ink">{group}</span>
                <button
                  type="button"
                  onClick={() => toggle(setOn, keys, !allOn)}
                  className="min-h-11 rounded-full px-3 text-xs font-semibold text-primary hover:bg-primary-soft focus-visible:outline-2 focus-visible:outline-primary"
                >
                  {allOn ? 'ปิดทั้งกลุ่ม' : 'เปิดทั้งกลุ่ม'}
                </button>
              </div>
              <ul className="flex flex-col divide-y divide-line">
                {mods.map((m) => {
                  const checked = on.has(m.key);
                  return (
                    <li key={m.key}>
                      <label className="flex min-h-16 cursor-pointer items-center justify-between gap-4 py-3">
                        <span className="flex min-w-0 flex-col gap-0.5">
                          <span
                            className={`font-medium ${checked ? '' : 'text-muted line-through'}`}
                          >
                            {m.label}
                          </span>
                          <span className="text-xs text-muted">{m.desc}</span>
                        </span>
                        <span className="flex shrink-0 items-center gap-2">
                          <span
                            className={`w-7 text-right text-xs font-semibold ${checked ? 'text-success' : 'text-muted'}`}
                          >
                            {checked ? 'เห็น' : 'ปิด'}
                          </span>
                          <span className="relative inline-flex items-center">
                            <input
                              type="checkbox"
                              role="switch"
                              name="modules"
                              value={m.key}
                              checked={checked}
                              onChange={(e) => toggle(setOn, [m.key], e.target.checked)}
                              aria-label={`${m.label}: ทีม ${team.name} ${checked ? 'เห็น' : 'ไม่เห็น'}`}
                              className="peer sr-only"
                            />
                            <span
                              aria-hidden
                              className="h-7 w-12 rounded-full bg-line transition-colors peer-checked:bg-primary peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-primary"
                            />
                            <span
                              aria-hidden
                              className="pointer-events-none absolute left-1 size-5 rounded-full bg-white shadow transition-transform motion-reduce:transition-none peer-checked:translate-x-5"
                            />
                          </span>
                        </span>
                      </label>
                    </li>
                  );
                })}
              </ul>
            </div>
          );
        })}
      </fieldset>

      {/* แถบบันทึกติดล่างจอ — รายการยาว เลื่อนดูแล้วกดบันทึกได้เลย */}
      <div className="sticky bottom-0 -mx-1 flex flex-wrap items-center justify-between gap-3 border-t border-line bg-surface/95 px-1 py-3 backdrop-blur">
        <span className="text-sm" aria-live="polite">
          <span className="font-semibold tabular-nums">
            {members.size} คน · เห็น {on.size}/{modules.length} เมนู
          </span>
          {dirty ? (
            <span className="ml-2 text-warning">· ยังไม่บันทึก</span>
          ) : state.message ? (
            <span className={`ml-2 ${state.ok ? 'text-success' : 'text-danger'}`}>
              · {state.message}
            </span>
          ) : deleteError ? (
            <span className="ml-2 text-danger">· {deleteError}</span>
          ) : null}
        </span>
        <span className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={remove}
            disabled={deleting || pending}
            className="inline-flex min-h-11 items-center rounded-full px-4 text-sm font-semibold text-danger hover:bg-marquee-soft focus-visible:outline-2 focus-visible:outline-danger disabled:opacity-50"
          >
            {deleting ? 'กำลังลบ…' : 'ลบทีม'}
          </button>
          <button
            type="submit"
            disabled={pending || deleting || !dirty}
            className="inline-flex min-h-11 items-center rounded-full bg-primary px-6 text-sm font-semibold text-primary-ink hover:bg-primary/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:cursor-not-allowed disabled:opacity-50"
          >
            {pending ? 'กำลังบันทึก…' : 'บันทึก'}
          </button>
        </span>
      </div>
      {team.lastChange ? (
        <p className="-mt-6 text-xs text-muted">
          แก้ล่าสุด {dateTime(team.lastChange.at)}
          {team.lastChange.by ? ` โดย ${team.lastChange.by}` : ''}
        </p>
      ) : null}
    </form>
  );
}
