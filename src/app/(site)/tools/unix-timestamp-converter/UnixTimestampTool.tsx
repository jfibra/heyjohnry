"use client";

import React, { useRef, useState, useSyncExternalStore } from "react";
import type { ToolChromeProps } from "../ToolChrome";
import { CopyButton, ToolFrame, ghostBtn, hint, label, panel, smallInput } from "@/components/seo-tools/ui";
import { UNITS, UNIT_LABEL, ZONES, fieldsIn, isoIn, localZone, offsetMinutes, offsetText, parseTimestamp, readableIn, zonedToMs, type Unit } from "@/lib/tools/timestamp";
import { relativeTime } from "@/lib/tools/jwt";
import { toolUse } from "@/lib/analytics/toolUse";
import { OptionalEmailResult } from "@/components/tools/OptionalEmailResult";
import type { ToolGateClientConfig } from "@/lib/gate/config";

const TOOL = "unix-timestamp-converter";
const LOCAL = "local";

// The current time, shared by every subscriber and refreshed four times a second.
let clock = 0;
function subscribeClock(onChange: () => void) {
  clock = Date.now();
  const t = setInterval(() => {
    clock = Date.now();
    onChange();
  }, 250);
  return () => clearInterval(t);
}
const useNow = () => useSyncExternalStore(subscribeClock, () => clock, () => null);
const noop = () => () => {};
/** The visitor's time zone; null while the page is rendered on the server. */
const useLocalZone = () => useSyncExternalStore(noop, localZone, () => null);

const pad = (n: number) => String(n).padStart(2, "0");

function ZoneSelect({ id, value, onChange, local }: { id: string; value: string; onChange: (v: string) => void; local: string | null }) {
  return (
    <select id={id} value={value} onChange={(e) => onChange(e.target.value)} className={`${smallInput} pr-8`}>
      <option value={LOCAL}>Your time zone{local ? ` (${local})` : ""}</option>
      {ZONES.map((z) => (
        <option key={z.id} value={z.id}>
          {z.label}
        </option>
      ))}
    </select>
  );
}

function Row({ name, value, sub, copy }: { name: string; value: string; sub?: string; copy?: string }) {
  return (
    // Phones: the label and value stacked, with Copy beside them. Wider: three columns.
    <div className="grid grid-cols-[minmax(0,1fr)_auto] sm:grid-cols-[11rem_minmax(0,1fr)_auto] gap-x-4 gap-y-1 items-start py-3 border-t border-white/5 first:border-0">
      <dt className="col-start-1 row-start-1 text-sm text-[#878c8f]">{name}</dt>
      <dd className="col-start-1 row-start-2 sm:col-start-2 sm:row-start-1 min-w-0">
        <span className="block font-mono text-[13px] sm:text-sm text-white [overflow-wrap:anywhere]">{value}</span>
        {sub && <span className="block text-xs text-[#b4b8bb] mt-0.5">{sub}</span>}
      </dd>
      {copy !== undefined && (
        <dd className="col-start-2 row-start-1 row-span-2 self-center sm:col-start-3 sm:row-span-1 sm:self-start">
          <CopyButton text={copy} label="Copy" />
        </dd>
      )}
    </div>
  );
}

export default function UnixTimestampTool({ breadcrumb, heading, gate }: ToolChromeProps & { gate?: ToolGateClientConfig }) {
  const now = useNow();
  const local = useLocalZone();
  const [input, setInput] = useState("");
  const [unit, setUnit] = useState<Unit | "auto">("auto");
  const [zone, setZone] = useState("Asia/Manila");
  const [date, setDate] = useState("");
  const [time, setTime] = useState("");
  const [dateZone, setDateZone] = useState(LOCAL);
  const tracked = useRef(false);
  const track = (option: string) => {
    if (tracked.current) return;
    tracked.current = true;
    toolUse(TOOL, option);
  };
  const tz = (v: string) => (v === LOCAL ? local ?? "UTC" : v);

  const parsed = input.trim() ? parseTimestamp(input, unit) : null;
  const seconds = parsed?.ok ? Math.floor(parsed.ms / 1000) : null;

  const dm = /^(\d{4,6})-(\d{2})-(\d{2})$/.exec(date);
  const tm = /^(\d{2}):(\d{2})(?::(\d{2}))?/.exec(time);
  const zoned =
    dm && local !== null
      ? zonedToMs(
          { year: Number(dm[1]), month: Number(dm[2]), day: Number(dm[3]), hour: tm ? Number(tm[1]) : 0, minute: tm ? Number(tm[2]) : 0, second: tm?.[3] ? Number(tm[3]) : 0 },
          tz(dateZone)
        )
      : null;

  const fillNow = () => {
    if (now === null) return;
    const f = fieldsIn(now, tz(dateZone));
    setDate(`${String(f.year).padStart(4, "0")}-${pad(f.month)}-${pad(f.day)}`);
    setTime(`${pad(f.hour)}:${pad(f.minute)}:${pad(f.second)}`);
    track(`to-timestamp:${dateZone}`);
  };

  return (
    <ToolFrame breadcrumb={breadcrumb} heading={heading}>
      <section className={panel} aria-labelledby="ts-now-label">
        <h2 id="ts-now-label" className="text-sm font-semibold text-[#b4b8bb]">
          The current Unix time
        </h2>
        <div className="mt-2 flex flex-wrap items-center justify-between gap-4">
          <p className="font-mono text-4xl sm:text-5xl font-bold text-white tabular-nums" data-testid="ts-now">
            {now === null ? "\u00a0" : Math.floor(now / 1000)}
          </p>
          <div className="flex flex-wrap gap-2">
            <CopyButton text={now === null ? "" : String(Math.floor(now / 1000))} label="Copy seconds" onCopy={() => track("copy-now")} />
            <CopyButton text={now === null ? "" : String(now)} label="Copy milliseconds" onCopy={() => track("copy-now")} />
          </div>
        </div>
        <p className={hint}>Seconds since 1 January 1970, 00:00:00 UTC. It&apos;s the same number in every time zone.</p>
      </section>

      <section className={`${panel} mt-6`} aria-labelledby="ts-to-date-label">
        <h2 id="ts-to-date-label" className="text-lg font-bold text-white">
          Timestamp to date
        </h2>
        <div className="mt-4 grid gap-4 sm:grid-cols-[1fr_12rem]">
          <div>
            <div className="flex items-end justify-between gap-3 mb-2">
              <label htmlFor="ts-input" className={`${label} mb-0`}>
                Unix timestamp
              </label>
              <button
                type="button"
                className="text-sm font-semibold text-[#d2d5d7] underline underline-offset-2 hover:text-white"
                onClick={() => {
                  if (now === null) return;
                  setInput(String(Math.floor(now / 1000)));
                  setUnit("auto");
                }}
              >
                Use now
              </button>
            </div>
            <input
              id="ts-input"
              value={input}
              onChange={(e) => {
                setInput(e.target.value);
                const p = parseTimestamp(e.target.value, unit);
                if (p.ok) track(`to-date:${UNIT_LABEL[p.unit]}`);
              }}
              inputMode="numeric"
              autoComplete="off"
              spellCheck={false}
              placeholder="1767225600"
              aria-describedby="ts-input-hint"
              className="w-full min-h-12 rounded-xl bg-black/40 border border-white/15 px-4 font-mono text-base text-white placeholder:text-[#6b7073] focus:border-[#e40a2d] focus:outline-none"
            />
            <p id="ts-input-hint" className={hint}>
              Seconds, milliseconds, microseconds or nanoseconds. The unit is guessed from the number of digits.
            </p>
          </div>
          <div>
            <label htmlFor="ts-unit" className={label}>
              Unit
            </label>
            <select id="ts-unit" value={unit} onChange={(e) => setUnit(e.target.value as Unit | "auto")} className={`${smallInput} min-h-12`}>
              <option value="auto">Detect automatically</option>
              {UNITS.map((u) => (
                <option key={u} value={u}>
                  {UNIT_LABEL[u][0].toUpperCase() + UNIT_LABEL[u].slice(1)}
                </option>
              ))}
            </select>
          </div>
        </div>

        {parsed && !parsed.ok && (
          <p className="mt-3 text-sm text-red-300" role="alert" data-testid="ts-error">
            {parsed.error}
          </p>
        )}
        {parsed?.ok && seconds !== null && local !== null && (
          <>
            <p className="mt-4 text-sm text-[#d2d5d7]" data-testid="ts-unit-note">
              Read as {UNIT_LABEL[parsed.unit]}
              {parsed.detected ? ", from the number of digits" : ""}.{parsed.dropped ? " Digits smaller than a millisecond are left out of the dates below." : ""}
            </p>
            <dl className="mt-3" data-testid="ts-results">
              <Row name="UTC" value={isoIn(parsed.ms, "UTC")} sub={readableIn(parsed.ms, "UTC")} copy={isoIn(parsed.ms, "UTC")} />
              <Row
                name={`Your time zone (${offsetText(offsetMinutes(parsed.ms, local), false)})`}
                value={readableIn(parsed.ms, local)}
                sub={`${isoIn(parsed.ms, local)} · ${local}`}
                copy={isoIn(parsed.ms, local)}
              />
              <div className="py-3 border-t border-white/5">
                <dt>
                  <label htmlFor="ts-zone" className="text-sm text-[#878c8f]">
                    In another time zone
                  </label>
                </dt>
                <dd className="mt-2 grid gap-3 sm:grid-cols-[16rem_1fr_auto] items-start">
                  <ZoneSelect id="ts-zone" value={zone} onChange={setZone} local={local} />
                  <span className="min-w-0" data-testid="ts-zone-result">
                    <span className="block font-mono text-[13px] sm:text-sm text-white [overflow-wrap:anywhere]">{readableIn(parsed.ms, tz(zone))}</span>
                    <span className="block text-xs text-[#b4b8bb] mt-0.5">
                      {isoIn(parsed.ms, tz(zone))} · {offsetText(offsetMinutes(parsed.ms, tz(zone)), false)}
                    </span>
                  </span>
                  <span className="justify-self-start">
                    <CopyButton text={isoIn(parsed.ms, tz(zone))} label="Copy" />
                  </span>
                </dd>
              </div>
              <Row name="Relative" value={now === null ? "" : relativeTime(seconds, now)} />
              <Row name="Seconds" value={String(seconds)} copy={String(seconds)} />
              <Row name="Milliseconds" value={String(parsed.ms)} copy={String(parsed.ms)} />
              {Math.abs(parsed.ms) < 253402300800000 && parsed.ms >= -62135596800000 && (
                <Row name="HTTP date" value={new Date(parsed.ms).toUTCString()} sub="As used in HTTP headers such as Expires and Last-Modified" copy={new Date(parsed.ms).toUTCString()} />
              )}
            </dl>
          </>
        )}
      </section>

      <section className={`${panel} mt-6`} aria-labelledby="ts-to-stamp-label">
        <h2 id="ts-to-stamp-label" className="text-lg font-bold text-white">
          Date to timestamp
        </h2>
        <div className="mt-4 grid gap-4 sm:grid-cols-3">
          <div>
            <label htmlFor="ts-date" className={label}>
              Date
            </label>
            <input
              id="ts-date"
              type="date"
              value={date}
              onChange={(e) => {
                setDate(e.target.value);
                track(`to-timestamp:${dateZone}`);
              }}
              className={`${smallInput} min-h-12 [color-scheme:dark]`}
            />
          </div>
          <div>
            <label htmlFor="ts-time" className={label}>
              Time
            </label>
            <input id="ts-time" type="time" step={1} value={time} onChange={(e) => setTime(e.target.value)} className={`${smallInput} min-h-12 [color-scheme:dark]`} />
          </div>
          <div>
            <label htmlFor="ts-date-zone" className={label}>
              Time zone
            </label>
            <ZoneSelect id="ts-date-zone" value={dateZone} onChange={setDateZone} local={local} />
          </div>
        </div>
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <button type="button" className={ghostBtn} onClick={fillNow}>
            Use the current time
          </button>
          <p className="text-xs text-[#878c8f]">A date with no time means midnight at the start of that day.</p>
        </div>
        {zoned && !zoned.ok && (
          <p className="mt-3 text-sm text-red-300" role="alert">
            {zoned.error}
          </p>
        )}
        {zoned?.ok && (
          <>
            {zoned.note && (
              <p className="mt-4 rounded-xl border border-amber-400/30 bg-amber-400/10 px-4 py-3 text-sm text-amber-100" data-testid="ts-zone-note">
                {zoned.note}
              </p>
            )}
            <dl className="mt-3" data-testid="ts-stamp-results">
              <Row name="Unix timestamp" value={String(Math.floor(zoned.ms / 1000))} sub="Seconds" copy={String(Math.floor(zoned.ms / 1000))} />
              <Row name="Milliseconds" value={String(zoned.ms)} copy={String(zoned.ms)} />
              <Row name="ISO 8601 (UTC)" value={isoIn(zoned.ms, "UTC")} copy={isoIn(zoned.ms, "UTC")} />
              <Row name="With its offset" value={isoIn(zoned.ms, tz(dateZone))} copy={isoIn(zoned.ms, tz(dateZone))} />
            </dl>
          </>
        )}
      </section>
      <OptionalEmailResult
        gate={gate}
        getPayload={() => {
          const lines = [
            zoned?.ok ? `Unix timestamp: ${Math.floor(zoned.ms / 1000)}\nMilliseconds: ${zoned.ms}\nISO 8601 (UTC): ${isoIn(zoned.ms, "UTC")}` : null,
            input.trim() ? `Input: ${input.trim()}` : null,
          ].filter(Boolean);
          return {
            summaryNote: "Here is your Unix timestamp conversion.",
            resultText: lines.join("\n") || `Current UTC: ${new Date().toISOString()}`,
            resultFingerprint: `ts:${input.trim()}:${zoned?.ok ? zoned.ms : "now"}`,
          };
        }}
      />
    </ToolFrame>
  );
}
