import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { ArrowLeft, Award, CheckCircle2, Lock, ShoppingBag, Volume2 } from 'lucide-react';
import type { RewardsSummary } from '../../../shared/types';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import { useVoiceIO } from '../../hooks/useVoiceIO';
import { AGRIMART_TRANSLATIONS } from '../../i18n/agrimartTranslations';
import { formatInr } from '../../utils/formatters';

interface RewardsViewProps {
  onBack: () => void;
  onRewardUpdated: () => void;
  onOpenAgriMart?: () => void;
}

export function RewardsView({ onBack, onRewardUpdated, onOpenAgriMart }: RewardsViewProps) {
  const { user, authFetch, openAuthModal } = useAuth();
  const { t, language } = useLanguage();
  const mart = AGRIMART_TRANSLATIONS[language];

  const [summary, setSummary] = useState<RewardsSummary | null>(null);
  const [feedback, setFeedback] = useState('');
  const [feedbackSaved, setFeedbackSaved] = useState(false);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadRewards = useCallback(async () => {
    if (!user || user.role !== 'farmer') {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const res = await authFetch('/api/rewards');
      const data = (await res.json()) as RewardsSummary & { error?: string };
      if (!res.ok) throw new Error(data.error || 'Could not load rewards.');
      setSummary(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load rewards.');
    } finally {
      setLoading(false);
    }
  }, [authFetch, user]);

  useEffect(() => {
    void loadRewards();
  }, [loadRewards]);

  const handleFeedbackSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!feedback.trim()) return;
    setSubmitting(true);
    setError(null);
    try {
      const res = await authFetch('/api/feedback', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: feedback }),
      });
      const data = (await res.json()) as { summary?: RewardsSummary; error?: string };
      if (!res.ok) throw new Error(data.error || 'Could not submit feedback.');
      if (data.summary) setSummary(data.summary);
      setFeedback('');
      setFeedbackSaved(true);
      onRewardUpdated();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to submit feedback.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-4xl px-4 py-6 sm:px-6 sm:py-8">
      <button
        type="button"
        onClick={onBack}
        className="inline-flex min-h-[44px] items-center gap-2 rounded-xl px-2 text-base font-semibold text-emerald-900 hover:bg-emerald-50"
      >
        <ArrowLeft className="h-5 w-5" aria-hidden="true" />
        <span>{t.backHome}</span>
      </button>

      <h1 className="mt-4 text-2xl font-bold text-slate-900 sm:text-3xl">{t.rewardsTitle}</h1>

      {!user || user.role !== 'farmer' ? (
        <div className="mt-6 rounded-2xl border border-slate-200 bg-slate-50 p-8 text-center">
          <p className="text-base font-semibold text-slate-800">{t.signInPromptFarmer}</p>
          <button
            type="button"
            onClick={() => openAuthModal('farmer')}
            className="mt-4 min-h-[48px] rounded-xl bg-emerald-800 px-6 text-sm font-bold text-white"
          >
            {t.signIn}
          </button>
        </div>
      ) : loading ? (
        <div className="mt-6 h-48 animate-pulse rounded-2xl bg-slate-100" />
      ) : (
        <div className="mt-6 space-y-8">
          {error && (
            <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-900">
              {error}
            </div>
          )}

          {/* Total Points Banner with AgriMart Wallet Value & CTA */}
          <div className="rounded-3xl bg-emerald-800 p-6 text-white sm:p-7">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <p className="text-sm font-medium text-emerald-100">{t.totalPointsLabel}</p>
                <div className="mt-1 flex flex-wrap items-baseline gap-3">
                  <p className="font-numeric text-5xl font-bold">{summary?.totalPoints ?? 0}</p>
                  <span className="font-numeric text-base font-semibold text-emerald-100">
                    ({mart.equivalentValueLabel}: {formatInr(summary?.equivalentDiscountInr ?? 0)})
                  </span>
                </div>
              </div>
              <Award className="h-14 w-14 text-emerald-200" aria-hidden="true" />
            </div>

            <div className="mt-5 grid grid-cols-3 gap-3 border-t border-emerald-700/80 pt-4 text-sm">
              <div>
                <p className="text-xs text-emerald-200">{mart.earnedPointsLabel}</p>
                <p className="font-numeric mt-0.5 text-lg font-bold">
                  {summary?.earnedPoints ?? summary?.totalPoints ?? 0}
                </p>
              </div>
              <div>
                <p className="text-xs text-emerald-200">{mart.redeemedPointsLabel}</p>
                <p className="font-numeric mt-0.5 text-lg font-bold">
                  {summary?.redeemedPoints ?? 0}
                </p>
              </div>
              <div>
                <p className="text-xs text-emerald-200">{mart.refundedPointsLabel}</p>
                <p className="font-numeric mt-0.5 text-lg font-bold">
                  {summary?.refundedPoints ?? 0}
                </p>
              </div>
            </div>

            {onOpenAgriMart && (
              <div className="mt-5">
                <button
                  type="button"
                  onClick={onOpenAgriMart}
                  className="inline-flex min-h-[48px] items-center gap-2 rounded-xl bg-white px-5 text-sm font-bold text-emerald-950 shadow-xs transition-colors hover:bg-emerald-50"
                >
                  <ShoppingBag className="h-5 w-5 text-emerald-800" aria-hidden="true" />
                  <span>{mart.shopWithRewardsCta}</span>
                </button>
              </div>
            )}
          </div>

          {/* Achievement Badges */}
          <section>
            <h2 className="text-lg font-bold text-slate-900">{t.badgesTitle}</h2>
            <div className="mt-3 grid grid-cols-1 gap-3.5 sm:grid-cols-2">
              {(summary?.badges ?? []).map((badge) => {
                const info = t.badgeNames[badge.code] ?? { title: badge.code, desc: '' };
                return (
                  <div
                    key={badge.code}
                    className={`flex items-start gap-3.5 rounded-2xl border p-4 ${
                      badge.unlocked
                        ? 'border-emerald-300 bg-emerald-50/60'
                        : 'border-slate-200 bg-slate-50/70 opacity-75'
                    }`}
                  >
                    <div
                      className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${
                        badge.unlocked
                          ? 'bg-emerald-800 text-white'
                          : 'bg-slate-200 text-slate-500'
                      }`}
                    >
                      {badge.unlocked ? (
                        <CheckCircle2 className="h-6 w-6" aria-hidden="true" />
                      ) : (
                        <Lock className="h-5 w-5" aria-hidden="true" />
                      )}
                    </div>
                    <div>
                      <p className="font-bold text-slate-900">{info.title}</p>
                      <p className="mt-0.5 text-sm text-slate-600">{info.desc}</p>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Share Feedback to Earn +20 Points */}
          <section className="rounded-2xl border border-slate-200 bg-white p-6">
            <h2 className="text-lg font-bold text-slate-900">{t.shareFeedbackTitle}</h2>
            {feedbackSaved && (
              <p className="mt-2 text-sm font-semibold text-emerald-800">{t.feedbackThanks}</p>
            )}
            <form onSubmit={handleFeedbackSubmit} className="mt-3 flex flex-col gap-3 sm:flex-row">
              <label htmlFor="farmer-feedback" className="sr-only">
                {t.feedbackPlaceholder}
              </label>
              <input
                id="farmer-feedback"
                type="text"
                required
                minLength={3}
                value={feedback}
                onChange={(e) => {
                  setFeedback(e.target.value);
                  setFeedbackSaved(false);
                }}
                placeholder={t.feedbackPlaceholder}
                className="min-h-[48px] flex-1 rounded-xl border border-slate-300 px-4 text-base focus:border-emerald-700 focus:outline-none"
              />
              <button
                type="submit"
                disabled={submitting}
                className="min-h-[48px] rounded-xl bg-emerald-800 px-6 text-sm font-bold text-white hover:bg-emerald-900 disabled:opacity-60"
              >
                {t.submitFeedbackBtn}
              </button>
            </form>
          </section>

          {/* Unified Recent Rewards & AgriMart Wallet Ledger */}
          <section>
            <h2 className="text-lg font-bold text-slate-900">{t.recentRewardsTitle}</h2>
            <ul className="mt-3 divide-y divide-slate-200 rounded-2xl border border-slate-200 bg-white">
              {summary?.recentWalletTransactions && summary.recentWalletTransactions.length > 0 ? (
                summary.recentWalletTransactions.map((tx) => (
                  <li key={tx.id} className="flex items-center justify-between gap-4 p-4">
                    <div>
                      <p className="text-sm font-semibold text-slate-900">{tx.description}</p>
                      <p className="font-numeric mt-0.5 text-xs text-slate-500">
                        {tx.createdAt.slice(0, 10)} · {tx.referenceCode}
                        {tx.orderNumber ? ` · ${tx.orderNumber}` : ''}
                      </p>
                    </div>
                    <div className="text-right whitespace-nowrap">
                      <span
                        className={`font-numeric text-base font-bold ${
                          tx.pointsDelta >= 0 ? 'text-emerald-800' : 'text-amber-800'
                        }`}
                      >
                        {tx.pointsDelta >= 0 ? `+${tx.pointsDelta}` : tx.pointsDelta} pts
                      </span>
                      {tx.discountInr > 0 && (
                        <p className="font-numeric text-xs text-slate-500">
                          {formatInr(tx.discountInr)}
                        </p>
                      )}
                    </div>
                  </li>
                ))
              ) : (
                (summary?.recentRewards ?? []).map((entry) => (
                  <li key={entry.id} className="flex items-center justify-between gap-4 p-4">
                    <div>
                      <p className="text-sm font-semibold text-slate-900">{entry.description}</p>
                      <p className="font-numeric text-xs text-slate-500">
                        {entry.createdAt.slice(0, 10)}
                      </p>
                    </div>
                    <span className="font-numeric text-base font-bold text-emerald-800 whitespace-nowrap">
                      +{entry.points} pts
                    </span>
                  </li>
                ))
              )}
            </ul>
          </section>
        </div>
      )}
    </div>
  );
}

export function HelpView({ onBack }: { onBack: () => void }) {
  const { t, language } = useLanguage();
  const voice = useVoiceIO(language);

  const speakGuide = () => {
    const fullText = `${t.helpSubtitle}. ${t.helpSteps
      .map((s) => `${s.title}. ${s.body}`)
      .join(' ')}`;
    void voice.speakText(fullText);
  };

  return (
    <div className="mx-auto max-w-3xl px-4 py-6 sm:px-6 sm:py-8">
      <button
        type="button"
        onClick={() => {
          voice.stopAudio();
          onBack();
        }}
        className="inline-flex min-h-[44px] items-center gap-2 rounded-xl px-2 text-base font-semibold text-emerald-900 hover:bg-emerald-50"
      >
        <ArrowLeft className="h-5 w-5" aria-hidden="true" />
        <span>{t.backHome}</span>
      </button>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 sm:text-3xl">{t.helpTitle}</h1>
          <p className="mt-1 text-base text-slate-600">{t.helpSubtitle}</p>
        </div>

        <button
          type="button"
          onClick={speakGuide}
          className="inline-flex min-h-[48px] items-center gap-2 rounded-xl bg-emerald-800 px-5 text-sm font-bold text-white hover:bg-emerald-900"
        >
          <Volume2 className="h-5 w-5" aria-hidden="true" />
          <span>{t.listenGuideBtn}</span>
        </button>
      </div>

      <div className="mt-6 space-y-4">
        {t.helpSteps.map((step) => (
          <article
            key={step.title}
            className="rounded-2xl border border-slate-200 bg-white p-6"
          >
            <h2 className="text-xl font-bold text-emerald-950">{step.title}</h2>
            <p className="mt-2 text-base leading-relaxed text-slate-700">{step.body}</p>
          </article>
        ))}
      </div>
    </div>
  );
}
