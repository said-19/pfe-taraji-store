"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import {
  ClientAccountPageShell,
  clientAccountFullScreenLoadingClass,
  clientAccountGuestCardClass,
  clientAccountGuestLeadClass,
  clientAccountGuestTitleClass,
  clientAccountPageOuterClass,
  clientAccountSectionClass,
  clientPrimaryButtonClass,
} from "../../components/client-account-page-shell";
import { useAuth } from "../../contexts/auth-context";

export default function ComptePage() {
  const { user, loading, updateProfile } = useAuth();
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [phone, setPhone] = useState("");
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [savingProfile, setSavingProfile] = useState(false);
  const [savingPwd, setSavingPwd] = useState(false);
  const [profileMsg, setProfileMsg] = useState<string | null>(null);
  const [pwdMsg, setPwdMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!user) return;
    setFirstName(user.firstName ?? "");
    setLastName(user.lastName ?? "");
    setPhone(user.phone ?? "");
  }, [user]);

  if (loading) {
    return <div className={clientAccountFullScreenLoadingClass}>Chargement…</div>;
  }

  if (!user) {
    return (
      <div className={clientAccountPageOuterClass}>
        <div className={clientAccountGuestCardClass}>
          <h1 className={clientAccountGuestTitleClass}>Mon espace</h1>
          <p className={clientAccountGuestLeadClass}>Connectez-vous pour accéder à votre espace.</p>
          <Link href="/login?redirect=%2Fcompte" className={clientPrimaryButtonClass}>
            Connexion
          </Link>
        </div>
      </div>
    );
  }

  return (
    <ClientAccountPageShell
      title="Mon espace"
      subtitle={user.email}
      showQuickLinks={user.role !== "ADMIN"}
      currentPath="/compte"
    >
      <section className={clientAccountSectionClass}>
        <h2 className="text-lg font-semibold text-zinc-900 dark:text-white">Profil</h2>
        <form
          className="mt-4 space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            setSavingProfile(true);
            setProfileMsg(null);
            void updateProfile({
              firstName: firstName.trim(),
              lastName: lastName.trim(),
              phone: phone.trim(),
            })
              .then(() => setProfileMsg("Profil enregistré."))
              .catch(() => setProfileMsg("Enregistrement impossible."))
              .finally(() => setSavingProfile(false));
          }}
        >
          <label className="block">
            <span className="text-xs font-semibold uppercase text-zinc-500">Prénom</span>
            <input
              value={firstName}
              onChange={(e) => setFirstName(e.target.value)}
              className="mt-1 w-full rounded-xl border border-zinc-200 px-4 py-2 text-sm dark:border-zinc-600 dark:bg-zinc-950"
            />
          </label>
          <label className="block">
            <span className="text-xs font-semibold uppercase text-zinc-500">Nom</span>
            <input
              value={lastName}
              onChange={(e) => setLastName(e.target.value)}
              className="mt-1 w-full rounded-xl border border-zinc-200 px-4 py-2 text-sm dark:border-zinc-600 dark:bg-zinc-950"
            />
          </label>
          <label className="block">
            <span className="text-xs font-semibold uppercase text-zinc-500">Téléphone</span>
            <input
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className="mt-1 w-full rounded-xl border border-zinc-200 px-4 py-2 text-sm dark:border-zinc-600 dark:bg-zinc-950"
            />
          </label>
          {profileMsg ? (
            <p className="text-sm text-emerald-600 dark:text-emerald-400">{profileMsg}</p>
          ) : null}
          <button type="submit" disabled={savingProfile} className={clientPrimaryButtonClass}>
            {savingProfile ? "Enregistrement…" : "Enregistrer le profil"}
          </button>
        </form>
      </section>

      <section className={`mt-8 md:mt-10 ${clientAccountSectionClass}`}>
        <h2 className="text-lg font-semibold text-zinc-900 dark:text-white">Mot de passe</h2>
        <p className="mt-1 text-xs text-zinc-500">
          Compte classique : indiquez votre mot de passe actuel. Compte Google sans mot de passe :
          saisissez seulement le nouveau mot de passe (8 caractères minimum).
        </p>
        <form
          className="mt-4 space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            setPwdMsg(null);
            const np = newPassword.trim();
            if (np && np !== confirmPassword.trim()) {
              setPwdMsg("La confirmation ne correspond pas au nouveau mot de passe.");
              return;
            }
            if (!np) {
              setPwdMsg("Saisissez un nouveau mot de passe.");
              return;
            }
            setSavingPwd(true);
            void updateProfile({
              currentPassword: currentPassword.trim() || undefined,
              newPassword: np,
            })
              .then(() => {
                setPwdMsg("Mot de passe mis à jour.");
                setCurrentPassword("");
                setNewPassword("");
                setConfirmPassword("");
              })
              .catch((err) =>
                setPwdMsg(err instanceof Error ? err.message : "Modification impossible."),
              )
              .finally(() => setSavingPwd(false));
          }}
        >
          <label className="block">
            <span className="text-xs font-semibold uppercase text-zinc-500">
              Mot de passe actuel (si déjà défini)
            </span>
            <input
              type="password"
              autoComplete="current-password"
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              className="mt-1 w-full rounded-xl border border-zinc-200 px-4 py-2 text-sm dark:border-zinc-600 dark:bg-zinc-950"
            />
          </label>
          <label className="block">
            <span className="text-xs font-semibold uppercase text-zinc-500">Nouveau mot de passe</span>
            <input
              required
              type="password"
              autoComplete="new-password"
              minLength={8}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              className="mt-1 w-full rounded-xl border border-zinc-200 px-4 py-2 text-sm dark:border-zinc-600 dark:bg-zinc-950"
            />
          </label>
          <label className="block">
            <span className="text-xs font-semibold uppercase text-zinc-500">Confirmer le nouveau mot de passe</span>
            <input
              required
              type="password"
              autoComplete="new-password"
              minLength={8}
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              className="mt-1 w-full rounded-xl border border-zinc-200 px-4 py-2 text-sm dark:border-zinc-600 dark:bg-zinc-950"
            />
          </label>
          {pwdMsg ? (
            <p
              className={`text-sm ${
                pwdMsg.includes("mis à jour") || pwdMsg.includes("enregistré")
                  ? "text-emerald-600 dark:text-emerald-400"
                  : "text-red-600 dark:text-red-400"
              }`}
            >
              {pwdMsg}
            </p>
          ) : null}
          <button type="submit" disabled={savingPwd} className={clientPrimaryButtonClass}>
            {savingPwd ? "Enregistrement…" : "Mettre à jour le mot de passe"}
          </button>
        </form>
      </section>
    </ClientAccountPageShell>
  );
}
