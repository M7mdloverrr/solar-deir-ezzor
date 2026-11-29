"use client";
import Link from "next/link";
import { useActionState } from "react";
import { changePasswordAction, loginAction, registerAction, trackAction, type FormState } from "@/app/actions/auth";
import { useI18n } from "./I18nProvider";

function Err({ s }: { s: FormState }) {
  const { t } = useI18n();
  return s?.error ? <p className="rounded-xl bg-danger/10 p-2 text-sm font-bold text-danger" role="alert">{t(s.error)}</p> : null;
}

export function LoginForm({ next }: { next?: string }) {
  const { t } = useI18n();
  const [s, act, pending] = useActionState(loginAction, undefined);
  return (
    <form action={act} className="space-y-3">
      <input type="hidden" name="next" value={next ?? ""} />
      <label className="block"><span className="label">{t("auth.identifier")}</span><input name="identifier" required className="input" dir="ltr" autoComplete="username" /></label>
      <label className="block"><span className="label">{t("auth.password")}</span><input name="password" type="password" required className="input" autoComplete="current-password" /></label>
      <Err s={s} />
      <button className="btn-primary w-full" disabled={pending}>{t("auth.login")}</button>
      <p className="text-center text-sm">{t("auth.noAccount")} <Link className="font-bold text-accent" href={`/register${next ? `?next=${encodeURIComponent(next)}` : ""}`}>{t("nav.register")}</Link></p>
    </form>
  );
}

export function RegisterForm({ next }: { next?: string }) {
  const { t } = useI18n();
  const [s, act, pending] = useActionState(registerAction, undefined);
  return (
    <form action={act} className="space-y-3">
      <input type="hidden" name="next" value={next ?? ""} />
      <p className="text-sm text-muted">{t("auth.registerHint")}</p>
      <label className="block"><span className="label">{t("c.name")} *</span><input name="name" required className="input" autoComplete="name" /></label>
      <label className="block"><span className="label">{t("c.phone")}</span><input name="phone" className="input" dir="ltr" inputMode="tel" autoComplete="tel" /></label>
      <label className="block"><span className="label">{t("auth.username")}</span><input name="username" className="input" dir="ltr" autoComplete="username" pattern="[A-Za-z0-9_.\-]{3,40}" /></label>
      <label className="block"><span className="label">{t("auth.password")} *</span><input name="password" type="password" minLength={4} required className="input" autoComplete="new-password" /></label>
      <Err s={s} />
      <button className="btn-primary w-full" disabled={pending}>{t("nav.register")}</button>
      <p className="text-center text-sm">{t("auth.haveAccount")} <Link className="font-bold text-accent" href="/login">{t("auth.login")}</Link></p>
    </form>
  );
}

export function PasswordForm({ staff }: { staff: boolean }) {
  const { t } = useI18n();
  const [s, act, pending] = useActionState(changePasswordAction, undefined);
  return (
    <form action={act} className="space-y-3">
      <label className="block"><span className="label">{t("auth.password")}</span><input name="current" type="password" required className="input" autoComplete="current-password" /></label>
      <label className="block"><span className="label">{t("auth.newPassword")}</span><input name="password" type="password" minLength={staff ? 8 : 4} required className="input" autoComplete="new-password" /></label>
      <Err s={s} />
      <button className="btn-primary w-full" disabled={pending}>{t("auth.changePassword")}</button>
    </form>
  );
}

export function TrackForm() {
  const { t } = useI18n();
  const [s, act, pending] = useActionState(trackAction, undefined);
  return (
    <form action={act} className="space-y-3">
      <p className="text-sm text-muted">{t("o.trackHint")}</p>
      <label className="block"><span className="label">{t("o.number")}</span><input name="number" required className="input" dir="ltr" placeholder="SDZ-2026-00001" /></label>
      <label className="block"><span className="label">{t("o.trackCode")}</span><input name="code" required minLength={8} className="input" dir="ltr" autoComplete="off" /></label>
      <Err s={s} />
      <button className="btn-primary w-full" disabled={pending}>{t("nav.trackOrder")}</button>
    </form>
  );
}
