"use client";

import { Cake, Flag, Globe2, HeartPulse, IdCard, Landmark, Languages, Mail, Plane, Plus, X } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { useId, useMemo, useState, type ReactNode } from "react";
import { useTranslations } from "next-intl";
import { useRouter } from "@/i18n/navigation";
import { aircraftTypeName, licenseStatus, searchAircraftTypes, type AircraftType, type License, type Pilot, type Regulator } from "@cielo/core";
import { Badge, Card, type Level } from "@/components/app/ui";
import { useFormatDate } from "@/lib/hooks";

const level = (l: Pick<License, "validUntil" | "alertDays">, today: string): Level => {
  const s = licenseStatus(l, today);
  return s.state === "expired" ? "warning" : s.state === "expiring" ? ((s.daysLeft ?? 99) <= 30 ? "caution" : "info") : "ok";
};

/** One line of the pilot's sheet: an icon, a label, the value (or an invitation to fill it). */
function Item({ icon: Icon, label, children, empty, onEdit, wide }: { icon: typeof Cake; label: string; children?: ReactNode; empty?: boolean; onEdit?: () => void; wide?: boolean }) {
  const t = useTranslations("app.profile");
  return (
    <div className={`flex min-w-0 items-start gap-3 rounded-xl border border-border bg-surface-2/60 px-4 py-3 ${wide ? "sm:col-span-2" : ""}`}>
      <span className="mt-0.5 grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-accent/10 text-accent">
        <Icon size={17} aria-hidden />
      </span>
      <div className="min-w-0 flex-1">
        <dt className="mono-label !text-[10px]">{label}</dt>
        <dd className="mt-1 min-w-0">
          {empty ? (
            <button type="button" onClick={onEdit} className="text-sm font-semibold text-accent hover:underline">
              + {t("addInfo")}
            </button>
          ) : (
            children
          )}
        </dd>
      </div>
    </div>
  );
}

/** The pilot's sheet: identity, licensing and current types, as an operator or an examiner would want them. */
export function PilotDetails({
  pilot,
  age,
  flag,
  country,
  regulator,
  creds,
  types,
  typesAuto,
  known,
  today,
  onEdit,
  email,
}: {
  pilot: Pilot;
  age?: number;
  flag: string;
  country?: string;
  regulator?: Regulator;
  creds: { licence?: License; medical?: License; medicals?: License[]; language?: License; languages?: License[] };
  types: string[];
  typesAuto: boolean;
  /** the aircraft list, for the names behind the codes */
  known: AircraftType[] | undefined;
  today: string;
  onEdit: () => void;
  email?: string;
}) {
  const t = useTranslations("app.profile");
  const fd = useFormatDate();
  const validity = (l: License) =>
    l.validUntil ? <Badge level={level(l, today)}>{l.validUntil < today ? t("expired") : t("validUntil", { date: fd(l.validUntil, { day: "2-digit", month: "short", year: "numeric" }) })}</Badge> : <Badge level="ok">{t("noExpiry")}</Badge>;
  const licenceNumber = pilot.licenceNumber || creds.licence?.number;
  // the medical and the languages are documents: added on the Documents page, not in the profile's form
  const router = useRouter();
  const toDocs = () => router.push("/app/documents");
  const langs = [...(creds.languages ?? [])].sort((a, b) => Number(b === creds.language) - Number(a === creds.language));

  return (
    <Card title={t("details")}>
      <dl className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        <Item icon={Cake} label={t("f.birthDate")} empty={!pilot.birthDate} onEdit={onEdit}>
          <p className="num font-semibold">
            {pilot.birthDate && fd(pilot.birthDate, { day: "2-digit", month: "long", year: "numeric" })}
            {age !== undefined && <span className="ml-2 text-sm font-normal text-muted">{t("age", { n: age })}</span>}
          </p>
        </Item>
        <Item icon={Flag} label={t("f.nationality")} empty={!country} onEdit={onEdit}>
          <p className="font-semibold">
            <span className="mr-1.5 text-lg leading-none" aria-hidden>{flag}</span>
            {country}
          </p>
        </Item>
        <Item icon={Landmark} label={t("f.authority")} empty={!regulator} onEdit={onEdit}>
          <p className="font-semibold">{regulator?.short}</p>
          <p className="truncate text-xs text-muted" title={regulator?.name}>{regulator?.name}</p>
        </Item>
        <Item icon={IdCard} label={t("licence")} empty={!creds.licence && !licenceNumber} onEdit={onEdit}>
          <p className="font-semibold">{creds.licence?.code ?? "—"}</p>
          {licenceNumber && <p className="num truncate text-xs text-muted">{licenceNumber}</p>}
        </Item>
        <Item icon={HeartPulse} label={t("medical")} empty={!creds.medical} onEdit={toDocs}>
          <div className="flex flex-col gap-1">
            {(creds.medicals ?? (creds.medical ? [creds.medical] : [])).map((m) => (
              <div key={m.id} className="flex flex-wrap items-center gap-2">
                <span className="font-semibold">{m.code}</span>
                {validity(m)}
              </div>
            ))}
          </div>
        </Item>
        <Item icon={Languages} label={t("language")} empty={!langs.length} onEdit={toDocs}>
          <div className="flex flex-col gap-1">
            {langs.map((l) => (
              <div key={l.id} className="flex flex-wrap items-center gap-2">
                <span className="font-semibold">{l.code}</span>
                {validity(l)}
              </div>
            ))}
          </div>
        </Item>
        <Item icon={Plane} label={t("f.currentTypes")} empty={!types.length} onEdit={onEdit} wide>
          <div className="flex flex-wrap items-center gap-2">
            {types.map((x) => (
              <span key={x} className="num inline-flex items-center gap-1.5 rounded-full border border-accent/40 bg-accent/10 px-3 py-1 text-sm font-bold tracking-wide text-accent">
                <Plane size={13} aria-hidden /> {x}
                {aircraftTypeName(known, x) && <span className="font-sans text-xs font-medium tracking-normal text-text">{aircraftTypeName(known, x)}</span>}
              </span>
            ))}
            {typesAuto && <span className="text-xs text-muted">{t("typesAuto")}</span>}
          </div>
        </Item>
        <Item icon={Mail} label={t("f.email")} empty={!email} onEdit={onEdit}>
          <p className="truncate font-semibold" title={email}>{email}</p>
          <Link href="/app/parametres" className="text-xs font-semibold text-accent hover:underline">{t("f.emailChange")}</Link>
        </Item>
        <Item icon={Globe2} label={t("f.base")} empty={!pilot.homeBaseIcao} onEdit={onEdit}>
          <p className="num font-semibold">{pilot.homeBaseIcao}</p>
        </Item>
      </dl>
    </Card>
  );
}

/**
 * The aircraft the pilot flies, as chips: searched by name, maker, model or code ("Latitude", "737-800"), the ICAO
 * code follows by itself. A code the list does not know can still be entered.
 */
export function TypesInput({ value, suggestions, known, onChange }: { value: string[]; suggestions: string[]; known: AircraftType[] | undefined; onChange: (v: string[]) => void }) {
  const t = useTranslations("app.profile");
  const id = useId();
  const [text, setText] = useState("");
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const hits = useMemo(() => searchAircraftTypes(known ?? [], text).filter((x) => !value.includes(x.icao)), [known, text, value]);
  const typed = text.trim().toUpperCase();
  const options = hits.length
    ? hits.map((x) => ({ code: x.icao, name: `${x.manufacturer} ${x.model}` }))
    : known && /^[A-Z][A-Z0-9]{1,3}$/.test(typed) && !value.includes(typed)
      ? [{ code: typed, name: t("f.unknownType") }]
      : [];
  const shown = open && !!typed;
  const add = (code: string) => {
    if (!value.includes(code) && value.length < 12) onChange([...value, code]);
    setText("");
    setActive(0);
  };
  const rest = suggestions.filter((s) => !value.includes(s));
  return (
    <div className="space-y-2">
      <div className="relative">
        <div className="input flex min-h-11 flex-wrap focus-within:border-accent items-center gap-1.5 !py-1.5">
          {value.map((x) => (
            <span key={x} className="inline-flex items-center gap-1.5 rounded-full bg-accent/15 px-2.5 py-0.5 text-sm text-accent">
              <b className="num">{x}</b>
              {aircraftTypeName(known, x) && <span className="text-xs text-text">{aircraftTypeName(known, x)}</span>}
              <button type="button" aria-label={t("remove", { x })} onClick={() => onChange(value.filter((v) => v !== x))} className="opacity-70 hover:opacity-100">
                <X size={13} />
              </button>
            </span>
          ))}
          <input
            id="p-types"
            className="min-w-40 flex-1 bg-transparent !outline-none"
            value={text}
            maxLength={40}
            autoComplete="off"
            role="combobox"
            aria-expanded={shown && options.length > 0}
            aria-controls={`${id}-list`}
            aria-activedescendant={shown && options[active] ? `${id}-${active}` : undefined}
            placeholder={value.length ? t("f.addType") : t("f.searchType")}
            onFocus={() => setOpen(true)}
            onChange={(e) => {
              setText(e.target.value);
              setOpen(true);
              setActive(0);
            }}
            onKeyDown={(e) => {
              if (e.key === "ArrowDown") (e.preventDefault(), setActive((i) => Math.max(0, Math.min(i + 1, options.length - 1))));
              else if (e.key === "ArrowUp") (e.preventDefault(), setActive((i) => Math.max(i - 1, 0)));
              else if (e.key === "Enter") {
                e.preventDefault();
                if (options[active]) add(options[active].code);
              } else if (e.key === "Escape") setOpen(false);
              else if (e.key === "Backspace" && !text && value.length) onChange(value.slice(0, -1));
            }}
            onBlur={() => {
              setOpen(false);
              // a complete code typed without picking it is kept
              const exact = hits.find((x) => x.icao === typed);
              if (exact) add(exact.icao);
            }}
          />
        </div>
        {shown && options.length > 0 && (
          <ul id={`${id}-list`} role="listbox" className="absolute z-30 mt-1 max-h-72 w-full overflow-auto rounded-xl border border-border bg-bg p-1 shadow-xl">
            {options.map((o, i) => (
              <li key={o.code} id={`${id}-${i}`} role="option" aria-selected={i === active} onMouseDown={(e) => (e.preventDefault(), add(o.code))} onMouseEnter={() => setActive(i)} className={`flex min-h-11 cursor-pointer items-center gap-3 rounded-lg px-3 py-2 ${i === active ? "bg-surface-2" : ""}`}>
                <b className="num w-12 shrink-0 text-sm">{o.code}</b>
                <span className="min-w-0 truncate text-sm text-muted">{o.name}</span>
              </li>
            ))}
          </ul>
        )}
        {shown && known && !options.length && <p className="mt-1 text-xs text-muted">{t("f.noType")}</p>}
      </div>
      {rest.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-xs text-muted">{t("suggested")}</span>
          {rest.map((x) => (
            <button key={x} type="button" onClick={() => add(x)} className="inline-flex items-center gap-1 rounded-full border border-dashed border-border px-2.5 py-0.5 text-xs font-semibold text-muted transition hover:border-accent hover:text-accent">
              <Plus size={12} /> <span className="num">{x}</span> {aircraftTypeName(known, x)}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
