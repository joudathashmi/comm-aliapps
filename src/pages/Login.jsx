import React, { useState } from 'react';
import { useAuth } from '@/lib/AuthContext';
import { useLanguage } from '@/lib/i18n/LanguageContext';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import LanguageToggle from '@/components/settings/LanguageToggle';
import { TooltipProvider } from '@/components/ui/tooltip';

export default function Login() {
  const { login, register, isAuthenticated } = useAuth();
  const { dir, t } = useLanguage();
  const [mode, setMode] = useState('login');
  const [email, setEmail] = useState('admin@local.dev');
  const [password, setPassword] = useState('admin123');
  const [displayName, setDisplayName] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  if (isAuthenticated) {
    window.location.href = '/';
    return null;
  }

  const onSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      if (mode === 'login') {
        await login(email, password);
      } else {
        await register({
          email,
          password,
          display_name: displayName || email,
          full_name: displayName || email,
          phone_number: '966500000000',
          employee_number: `EMP-${Date.now()}`,
        });
      }
      window.location.href = '/';
    } catch (err) {
      setError(err.message || t('login.failed'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className="min-h-screen flex items-center justify-center bg-gradient-to-br from-slate-100 via-teal-50 to-slate-200 p-4"
      dir={dir}
    >
      <div className="absolute top-4 end-4">
        <TooltipProvider>
          <LanguageToggle />
        </TooltipProvider>
      </div>

      <div className="w-full max-w-md bg-white/90 backdrop-blur shadow-xl rounded-2xl border border-slate-200 p-8">
        <div className="mb-8 text-center">
          <h1 className="text-2xl font-bold text-slate-800">{t('login.title')}</h1>
          <p className="text-sm text-slate-500 mt-2">{t('login.subtitle')}</p>
        </div>

        <form onSubmit={onSubmit} className="space-y-4">
          {mode === 'register' && (
            <div className="space-y-2">
              <Label htmlFor="displayName">{t('login.name')}</Label>
              <Input
                id="displayName"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder={t('login.name_placeholder')}
              />
            </div>
          )}
          <div className="space-y-2">
            <Label htmlFor="email">{t('login.email')}</Label>
            <Input
              id="email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              dir="ltr"
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="password">{t('login.password')}</Label>
            <Input
              id="password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              dir="ltr"
            />
          </div>

          {error && (
            <div className="text-sm text-red-600 bg-red-50 border border-red-100 rounded-lg p-3">
              {error}
            </div>
          )}

          <Button type="submit" className="w-full bg-teal-600 hover:bg-teal-700" disabled={loading}>
            {loading ? '...' : mode === 'login' ? t('login.submit') : t('login.register')}
          </Button>
        </form>

        <button
          type="button"
          className="mt-4 w-full text-sm text-teal-700 hover:underline"
          onClick={() => setMode(mode === 'login' ? 'register' : 'login')}
        >
          {mode === 'login' ? t('login.create_account') : t('login.have_account')}
        </button>

        <p className="mt-6 text-xs text-slate-400 text-center" dir="ltr">
          {t('login.default_admin')}
        </p>
      </div>
    </div>
  );
}
