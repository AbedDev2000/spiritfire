import React, { useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Eye,
  EyeOff,
  Globe,
  KeyRound,
  Loader2,
  LogIn,
  Mail,
  UserPlus,
} from 'lucide-react';
import { LEVITE_ROLES } from '../types';
import {
  getFirebaseAuthErrorMessage,
  resetPassword,
  signInWithEmail,
  signUpWithEmail,
} from '../lib/firebase';
import { inputCls, labelCls } from './admin/AdminShared';

type AuthMode = 'login' | 'signup' | 'reset';

interface LeviteAuthPanelProps {
  onGoogleSignIn: () => void;
  onRegisterMember: (payload: {
    name: string;
    email: string;
    role: string;
    pupitre?: string;
    department?: string;
    phone?: string;
    bio?: string;
  }) => Promise<void>;
  onAuthSynced: () => Promise<void>;
  onNotify: (type: 'success' | 'error', title: string, message?: string) => void;
}

export const LeviteAuthPanel: React.FC<LeviteAuthPanelProps> = ({
  onGoogleSignIn,
  onRegisterMember,
  onAuthSynced,
  onNotify,
}) => {
  const [mode, setMode] = useState<AuthMode>('login');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);
  const [showPassword, setShowPassword] = useState(false);

  // Login fields
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');

  // Manual signup fields
  const [fullName, setFullName] = useState('');
  const [signupEmail, setSignupEmail] = useState('');
  const [signupPassword, setSignupPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [role, setRole] = useState<string>(LEVITE_ROLES[0]);
  const [pupitre, setPupitre] = useState('');
  const [phone, setPhone] = useState('');

  // Password reset
  const [resetEmail, setResetEmail] = useState('');

  const switchMode = (next: AuthMode) => {
    setMode(next);
    setErrorMsg(null);
    setInfoMsg(null);
  };

  const handleEmailLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setInfoMsg(null);
    setLoading(true);
    try {
      await signInWithEmail(loginEmail, loginPassword);
      await onAuthSynced();
      onNotify('success', 'Connexion réussie', 'Bienvenue dans l’Espace Lévite.');
    } catch (err) {
      setErrorMsg(getFirebaseAuthErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  const handleManualSignup = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setInfoMsg(null);

    if (signupPassword.length < 6) {
      setErrorMsg('Le mot de passe doit contenir au moins 6 caractères.');
      return;
    }
    if (signupPassword !== confirmPassword) {
      setErrorMsg('Les deux mots de passe ne correspondent pas.');
      return;
    }

    setLoading(true);
    try {
      await signUpWithEmail(signupEmail, signupPassword, fullName);

      // Register the linked pending Levite profile in PostgreSQL
      const department =
        role === 'Ingé son' || role === 'Chargé de matériel'
          ? 'Technique'
          : role === 'Photographe' ||
              role === 'Vidéaste' ||
              role === 'Designer' ||
              role === 'Community manager'
            ? 'Communication'
            : role === 'Secrétaire' || role === 'Trésorière'
              ? 'Administration'
              : 'Louange';

      try {
        await onRegisterMember({
          name: fullName.trim(),
          email: signupEmail.trim().toLowerCase(),
          role,
          pupitre: pupitre.trim(),
          department,
          phone: phone.trim(),
        });
      } catch {
        // Account is created; if member email already existed it will be handled by admin verification
      }

      await onAuthSynced();
      onNotify(
        'success',
        'Compte créé avec succès',
        'Vérifiez votre boîte mail et attendez la validation de votre rôle par la direction.'
      );
    } catch (err) {
      setErrorMsg(getFirebaseAuthErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setInfoMsg(null);
    setLoading(true);
    try {
      await resetPassword(resetEmail);
      setInfoMsg(
        'Un lien de réinitialisation a été envoyé si un compte correspond à cette adresse e-mail.'
      );
    } catch (err) {
      setErrorMsg(getFirebaseAuthErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      id="levite-auth-panel"
      className="max-w-xl mx-auto rounded-2xl bg-white dark:bg-[#171412] border border-[#e6ddd2] dark:border-[#26201c] p-6 sm:p-8 space-y-6 shadow-sm"
    >
      <div className="text-center space-y-1.5">
        <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#c62828] dark:text-[#f2be22]">
          Accès Membres
        </p>
        <h2 className="font-headline text-2xl font-bold text-[#1f1916] dark:text-[#f7f2ec]">
          {mode === 'login'
            ? 'Options de connexion'
            : mode === 'signup'
              ? 'Créer un compte Lévite'
              : 'Réinitialiser le mot de passe'}
        </h2>
        <p className="text-xs sm:text-sm text-[#5c4f47] dark:text-[#b8aaa0]">
          {mode === 'login'
            ? 'Connectez-vous avec Google ou avec votre adresse e-mail et mot de passe.'
            : mode === 'signup'
              ? 'Créez votre compte manuellement puis patientez la validation de votre rôle par la direction.'
              : 'Saisissez votre adresse e-mail pour recevoir un lien de réinitialisation.'}
        </p>
      </div>

      {/* Mode Switch Tabs */}
      {mode !== 'reset' && (
        <div className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-[#f3ede4] dark:bg-[#110f0e]">
          <button
            type="button"
            onClick={() => switchMode('login')}
            className={`inline-flex items-center justify-center gap-2 py-2.5 rounded-lg text-sm font-bold transition-colors ${
              mode === 'login'
                ? 'bg-[#c62828] text-white'
                : 'text-[#4f433b] dark:text-[#c7bab0] hover:bg-[#e7ddd0] dark:hover:bg-[#1d1815]'
            }`}
          >
            <LogIn className="w-4 h-4" />
            <span>Se connecter</span>
          </button>
          <button
            type="button"
            onClick={() => switchMode('signup')}
            className={`inline-flex items-center justify-center gap-2 py-2.5 rounded-lg text-sm font-bold transition-colors ${
              mode === 'signup'
                ? 'bg-[#c62828] text-white'
                : 'text-[#4f433b] dark:text-[#c7bab0] hover:bg-[#e7ddd0] dark:hover:bg-[#1d1815]'
            }`}
          >
            <UserPlus className="w-4 h-4" />
            <span>Créer un compte</span>
          </button>
        </div>
      )}

      {/* Alerts */}
      {errorMsg && (
        <div className="p-3.5 rounded-xl bg-[#c62828]/10 border border-[#c62828]/25 text-xs sm:text-sm text-[#b71c1c] dark:text-[#ff8a80] flex items-start gap-2.5">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{errorMsg}</span>
        </div>
      )}
      {infoMsg && (
        <div className="p-3.5 rounded-xl bg-[#e8f5ee] dark:bg-[#15291e] text-xs sm:text-sm text-[#14532d] dark:text-[#86efac] flex items-start gap-2.5">
          <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{infoMsg}</span>
        </div>
      )}

      {/* Quick Google Sign-In option */}
      {mode !== 'reset' && (
        <>
          <button
            type="button"
            onClick={onGoogleSignIn}
            disabled={loading}
            className="w-full inline-flex items-center justify-center gap-2.5 py-3 rounded-xl border border-[#d8ccc0] dark:border-[#342c26] bg-[#faf7f2] dark:bg-[#110f0e] hover:bg-[#f0e8dd] dark:hover:bg-[#1d1815] text-sm font-bold text-[#1f1916] dark:text-[#f7f2ec] transition-colors disabled:opacity-60"
          >
            <Globe className="w-4 h-4 text-[#c62828] dark:text-[#f2be22]" />
            <span>Continuer avec Google</span>
          </button>

          <div className="relative flex items-center">
            <div className="flex-1 border-t border-[#e6ddd2] dark:border-[#2a231f]" />
            <span className="px-3 text-[11px] font-semibold uppercase tracking-wider text-[#7a6b61] dark:text-[#9c8d82]">
              {mode === 'login' ? 'ou avec votre e-mail' : 'ou inscription manuelle'}
            </span>
            <div className="flex-1 border-t border-[#e6ddd2] dark:border-[#2a231f]" />
          </div>
        </>
      )}

      {/* LOGIN FORM */}
      {mode === 'login' && (
        <form onSubmit={handleEmailLogin} className="space-y-4">
          <div>
            <label className={labelCls}>Adresse e-mail</label>
            <input
              type="email"
              required
              autoComplete="email"
              value={loginEmail}
              onChange={(e) => setLoginEmail(e.target.value)}
              placeholder="exemple@email.com"
              className={inputCls}
            />
          </div>
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="text-xs font-bold uppercase tracking-wider text-[#5c4f47] dark:text-[#a8988d]">
                Mot de passe
              </label>
              <button
                type="button"
                onClick={() => {
                  setResetEmail(loginEmail);
                  switchMode('reset');
                }}
                className="text-xs font-semibold text-[#c62828] dark:text-[#f2be22] hover:underline"
              >
                Mot de passe oublié ?
              </button>
            </div>
            <div className="relative">
              <input
                type={showPassword ? 'text' : 'password'}
                required
                autoComplete="current-password"
                value={loginPassword}
                onChange={(e) => setLoginPassword(e.target.value)}
                placeholder="Votre mot de passe"
                className={`${inputCls} pr-10`}
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                aria-label={showPassword ? 'Masquer' : 'Afficher'}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-[#6e5f56] dark:text-[#9c8d82]"
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full inline-flex items-center justify-center gap-2 py-3 rounded-xl bg-[#c62828] hover:bg-[#ad1f1f] text-white text-sm font-bold disabled:opacity-60"
          >
            {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Mail className="w-4 h-4" />}
            <span>{loading ? 'Connexion...' : 'Se connecter par e-mail'}</span>
          </button>
        </form>
      )}

      {/* MANUAL SIGNUP FORM */}
      {mode === 'signup' && (
        <form onSubmit={handleManualSignup} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <label className={labelCls}>Nom complet *</label>
              <input
                type="text"
                required
                autoComplete="name"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Ex: David Malonga"
                className={inputCls}
              />
            </div>
            <div className="sm:col-span-2">
              <label className={labelCls}>Adresse e-mail *</label>
              <input
                type="email"
                required
                autoComplete="email"
                value={signupEmail}
                onChange={(e) => setSignupEmail(e.target.value)}
                placeholder="exemple@email.com"
                className={inputCls}
              />
            </div>
            <div>
              <label className={labelCls}>Mot de passe * (min. 6)</label>
              <div className="relative">
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  minLength={6}
                  autoComplete="new-password"
                  value={signupPassword}
                  onChange={(e) => setSignupPassword(e.target.value)}
                  placeholder="••••••••"
                  className={`${inputCls} pr-10`}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? 'Masquer' : 'Afficher'}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-[#6e5f56] dark:text-[#9c8d82]"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>
            <div>
              <label className={labelCls}>Confirmer le mot de passe *</label>
              <input
                type={showPassword ? 'text' : 'password'}
                required
                minLength={6}
                autoComplete="new-password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="••••••••"
                className={inputCls}
              />
            </div>
            <div>
              <label className={labelCls}>Rôle dans le collectif *</label>
              <select
                value={role}
                onChange={(e) => setRole(e.target.value)}
                className={inputCls}
              >
                {LEVITE_ROLES.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className={labelCls}>Pupitre / Instrument</label>
              <input
                type="text"
                value={pupitre}
                onChange={(e) => setPupitre(e.target.value)}
                placeholder="Ex: Soprano, Piano, Basse"
                className={inputCls}
              />
            </div>
            <div className="sm:col-span-2">
              <label className={labelCls}>Téléphone (optionnel)</label>
              <input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+242 ..."
                className={inputCls}
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full inline-flex items-center justify-center gap-2 py-3 rounded-xl bg-[#c62828] hover:bg-[#ad1f1f] text-white text-sm font-bold disabled:opacity-60"
          >
            {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <UserPlus className="w-4 h-4" />}
            <span>{loading ? 'Création du compte...' : 'Créer mon compte Lévite'}</span>
          </button>
        </form>
      )}

      {/* PASSWORD RESET FORM */}
      {mode === 'reset' && (
        <form onSubmit={handleResetPassword} className="space-y-4">
          <div>
            <label className={labelCls}>Adresse e-mail</label>
            <input
              type="email"
              required
              autoComplete="email"
              value={resetEmail}
              onChange={(e) => setResetEmail(e.target.value)}
              placeholder="exemple@email.com"
              className={inputCls}
            />
          </div>
          <button
            type="submit"
            disabled={loading}
            className="w-full inline-flex items-center justify-center gap-2 py-3 rounded-xl bg-[#c62828] hover:bg-[#ad1f1f] text-white text-sm font-bold disabled:opacity-60"
          >
            {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <KeyRound className="w-4 h-4" />}
            <span>{loading ? 'Envoi...' : 'Envoyer le lien de réinitialisation'}</span>
          </button>
          <button
            type="button"
            onClick={() => switchMode('login')}
            className="w-full text-center text-xs font-semibold text-[#5c4f47] dark:text-[#b8aaa0] hover:underline"
          >
            Retour à la connexion
          </button>
        </form>
      )}
    </div>
  );
};
