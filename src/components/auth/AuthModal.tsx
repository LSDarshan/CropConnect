import { useState, type FormEvent } from 'react';
import { X } from 'lucide-react';
import type { UserRole } from '../../../shared/types';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';

export function AuthModal() {
  const { authModalOpen, authModalInitialRole, closeAuthModal, login, register } = useAuth();
  const { t, language } = useLanguage();

  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [role, setRole] = useState<UserRole>(authModalInitialRole);
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [village, setVillage] = useState('');
  const [district, setDistrict] = useState('');
  const [businessName, setBusinessName] = useState('');
  const [businessType, setBusinessType] = useState('Wholesale Buyer');
  const [city, setCity] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!authModalOpen) return null;

  const handleQuickDemo = async (demoEmail: string) => {
    setBusy(true);
    setError(null);
    try {
      await login(demoEmail, 'password123');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to sign in.');
    } finally {
      setBusy(false);
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      if (mode === 'login') {
        await login(identifier, password);
      } else {
        await register({
          fullName,
          phone: phone || undefined,
          email: email || undefined,
          password,
          role,
          preferredLanguage: language,
          village: role === 'farmer' ? village : undefined,
          district,
          businessName: role === 'buyer' ? businessName : undefined,
          businessType: role === 'buyer' ? businessType : undefined,
          city: role === 'buyer' ? city : undefined,
        });
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-modal-title"
    >
      <div className="max-h-[90vh] w-full max-w-md overflow-y-auto rounded-3xl bg-white p-6 shadow-2xl">
        <div className="flex items-center justify-between">
          <h2 id="auth-modal-title" className="text-xl font-bold text-slate-900">
            {mode === 'login' ? t.signIn : t.register} — {t.brandName}
          </h2>
          <button
            type="button"
            onClick={closeAuthModal}
            aria-label="Close sign-in dialog"
            className="flex h-11 w-11 items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 hover:text-slate-900"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-1.5 rounded-xl bg-slate-100 p-1">
          <button
            type="button"
            onClick={() => {
              setMode('login');
              setError(null);
            }}
            className={`min-h-[44px] rounded-lg text-sm font-semibold transition-colors ${
              mode === 'login' ? 'bg-white text-emerald-900 shadow-xs' : 'text-slate-600'
            }`}
          >
            {t.signIn}
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('register');
              setRole(authModalInitialRole);
              setError(null);
            }}
            className={`min-h-[44px] rounded-lg text-sm font-semibold transition-colors ${
              mode === 'register' ? 'bg-white text-emerald-900 shadow-xs' : 'text-slate-600'
            }`}
          >
            {t.register}
          </button>
        </div>

        {error && (
          <div role="alert" className="mt-4 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-900">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-5 space-y-3.5">
          {mode === 'login' ? (
            <>
              <div>
                <label htmlFor="auth-identifier" className="block text-sm font-medium text-slate-700">
                  {t.phoneOrEmail}
                </label>
                <input
                  id="auth-identifier"
                  type="text"
                  required
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  placeholder="9845011111 or farmer@cropconnect.in"
                  className="mt-1 min-h-[48px] w-full rounded-xl border border-slate-300 px-3.5 text-base focus:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-700/20"
                />
              </div>
              <div>
                <label htmlFor="auth-password" className="block text-sm font-medium text-slate-700">
                  {t.password}
                </label>
                <input
                  id="auth-password"
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="mt-1 min-h-[48px] w-full rounded-xl border border-slate-300 px-3.5 text-base focus:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-700/20"
                />
              </div>
            </>
          ) : (
            <>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setRole('farmer')}
                  className={`min-h-[48px] rounded-xl border-2 text-sm font-bold ${
                    role === 'farmer'
                      ? 'border-emerald-700 bg-emerald-50 text-emerald-900'
                      : 'border-slate-200 text-slate-700'
                  }`}
                >
                  {t.farmerRole}
                </button>
                <button
                  type="button"
                  onClick={() => setRole('buyer')}
                  className={`min-h-[48px] rounded-xl border-2 text-sm font-bold ${
                    role === 'buyer'
                      ? 'border-emerald-700 bg-emerald-50 text-emerald-900'
                      : 'border-slate-200 text-slate-700'
                  }`}
                >
                  {t.buyerRole}
                </button>
              </div>

              <div>
                <label htmlFor="reg-name" className="block text-sm font-medium text-slate-700">
                  {t.fullName}
                </label>
                <input
                  id="reg-name"
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="mt-1 min-h-[48px] w-full rounded-xl border border-slate-300 px-3.5 text-base focus:border-emerald-700 focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label htmlFor="reg-phone" className="block text-sm font-medium text-slate-700">
                    {t.phone}
                  </label>
                  <input
                    id="reg-phone"
                    type="tel"
                    required
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    className="mt-1 min-h-[48px] w-full rounded-xl border border-slate-300 px-3.5 text-base focus:border-emerald-700 focus:outline-none"
                  />
                </div>
                <div>
                  <label htmlFor="reg-email" className="block text-sm font-medium text-slate-700">
                    {t.email}
                  </label>
                  <input
                    id="reg-email"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="mt-1 min-h-[48px] w-full rounded-xl border border-slate-300 px-3.5 text-base focus:border-emerald-700 focus:outline-none"
                  />
                </div>
              </div>

              {role === 'farmer' ? (
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="reg-village" className="block text-sm font-medium text-slate-700">
                      {t.village}
                    </label>
                    <input
                      id="reg-village"
                      type="text"
                      value={village}
                      onChange={(e) => setVillage(e.target.value)}
                      className="mt-1 min-h-[48px] w-full rounded-xl border border-slate-300 px-3.5 text-base focus:border-emerald-700 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label htmlFor="reg-district" className="block text-sm font-medium text-slate-700">
                      {t.district}
                    </label>
                    <input
                      id="reg-district"
                      type="text"
                      value={district}
                      onChange={(e) => setDistrict(e.target.value)}
                      className="mt-1 min-h-[48px] w-full rounded-xl border border-slate-300 px-3.5 text-base focus:border-emerald-700 focus:outline-none"
                    />
                  </div>
                </div>
              ) : (
                <div className="space-y-3">
                  <div>
                    <label htmlFor="reg-biz" className="block text-sm font-medium text-slate-700">
                      {t.businessName}
                    </label>
                    <input
                      id="reg-biz"
                      type="text"
                      required
                      value={businessName}
                      onChange={(e) => setBusinessName(e.target.value)}
                      className="mt-1 min-h-[48px] w-full rounded-xl border border-slate-300 px-3.5 text-base focus:border-emerald-700 focus:outline-none"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label htmlFor="reg-btype" className="block text-sm font-medium text-slate-700">
                        {t.businessType}
                      </label>
                      <input
                        id="reg-btype"
                        type="text"
                        value={businessType}
                        onChange={(e) => setBusinessType(e.target.value)}
                        className="mt-1 min-h-[48px] w-full rounded-xl border border-slate-300 px-3.5 text-base focus:border-emerald-700 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label htmlFor="reg-city" className="block text-sm font-medium text-slate-700">
                        {t.city}
                      </label>
                      <input
                        id="reg-city"
                        type="text"
                        value={city}
                        onChange={(e) => setCity(e.target.value)}
                        className="mt-1 min-h-[48px] w-full rounded-xl border border-slate-300 px-3.5 text-base focus:border-emerald-700 focus:outline-none"
                      />
                    </div>
                  </div>
                </div>
              )}

              <div>
                <label htmlFor="reg-password" className="block text-sm font-medium text-slate-700">
                  {t.password}
                </label>
                <input
                  id="reg-password"
                  type="password"
                  required
                  minLength={4}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="mt-1 min-h-[48px] w-full rounded-xl border border-slate-300 px-3.5 text-base focus:border-emerald-700 focus:outline-none"
                />
              </div>
            </>
          )}

          <button
            type="submit"
            disabled={busy}
            className="min-h-[52px] w-full rounded-xl bg-emerald-800 text-base font-bold text-white transition-colors hover:bg-emerald-900 disabled:opacity-60"
          >
            {mode === 'login' ? t.signIn : t.createAccount}
          </button>
        </form>

        <div className="mt-6 border-t border-slate-200 pt-5">
          <p className="text-xs font-semibold text-slate-500">{t.quickDemoAccess}</p>
          <div className="mt-2.5 space-y-2">
            <button
              type="button"
              disabled={busy}
              onClick={() => void handleQuickDemo('farmer@cropconnect.in')}
              className="flex min-h-[44px] w-full items-center justify-between rounded-xl border border-emerald-200 bg-emerald-50/70 px-4 text-sm font-semibold text-emerald-950 hover:bg-emerald-100"
            >
              <span>{t.demoFarmerLabel}</span>
              <span className="text-xs text-emerald-800">{t.farmerRole}</span>
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => void handleQuickDemo('buyer1@cropconnect.in')}
              className="flex min-h-[44px] w-full items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-4 text-sm font-semibold text-slate-800 hover:bg-slate-100"
            >
              <span>{t.demoBuyer1Label}</span>
              <span className="text-xs text-slate-600">{t.buyerRole}</span>
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => void handleQuickDemo('buyer2@cropconnect.in')}
              className="flex min-h-[44px] w-full items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-4 text-sm font-semibold text-slate-800 hover:bg-slate-100"
            >
              <span>{t.demoBuyer2Label}</span>
              <span className="text-xs text-slate-600">{t.buyerRole}</span>
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => void handleQuickDemo('buyer3@cropconnect.in')}
              className="flex min-h-[44px] w-full items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-4 text-sm font-semibold text-slate-800 hover:bg-slate-100"
            >
              <span>{t.demoBuyer3Label}</span>
              <span className="text-xs text-slate-600">{t.buyerRole}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
