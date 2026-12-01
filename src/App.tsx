import { useCallback, useEffect, useState } from 'react';
import { Bell, LogOut, Sprout, User } from 'lucide-react';
import type { BuyerOffer, LanguageCode, RewardsSummary } from '../shared/types';
import { LanguageProvider, useLanguage } from './context/LanguageContext';
import { AuthProvider, useAuth } from './context/AuthContext';
import { LanguageWelcome } from './components/onboarding/LanguageWelcome';
import { AuthModal } from './components/auth/AuthModal';
import { NotificationsDrawer } from './components/shared/NotificationsDrawer';
import { FarmerHome, type FarmerSection } from './components/farmer/FarmerHome';
import { VoiceAssistantView } from './components/farmer/VoiceAssistantView';
import { MarketPricesView } from './components/farmer/MarketPricesView';
import { ConversationalListingView } from './components/farmer/ConversationalListingView';
import {
  BuyerOffersView,
  CompletedSalesView,
  MyCropsView,
} from './components/farmer/FarmerMarketplaceViews';
import { OfferComparisonView } from './components/farmer/OfferComparisonView';
import { NegotiatorAIView } from './components/farmer/NegotiatorAIView';
import {
  InvoicesView,
  TransactionHistoryView,
  TransactionReportsView,
} from './components/shared/InvoicesAndReportsViews';
import { HelpView, RewardsView } from './components/farmer/RewardsAndHelpViews';
import { AgriMartView } from './components/agrimart/AgriMartView';
import { BuyerDashboard } from './components/buyer/BuyerDashboard';
import { readJsonSafe } from './utils/api';

const LANG_BUTTONS: Array<{ code: LanguageCode; short: string; label: string }> = [
  { code: 'kn-IN', short: 'ಕನ್ನಡ', label: 'Switch to Kannada' },
  { code: 'hi-IN', short: 'हिन्दी', label: 'Switch to Hindi' },
  { code: 'en-IN', short: 'EN', label: 'Switch to English' },
];

function CropConnectShell() {
  const { language, setLanguage, t, needsLanguageSelection, confirmLanguageSelection } =
    useLanguage();
  const { user, unreadCount, openAuthModal, logout, authFetch, refreshNotifications } = useAuth();

  const [portalMode, setPortalMode] = useState<'farmer' | 'buyer'>('farmer');
  const [farmerSection, setFarmerSection] = useState<FarmerSection>('home');
  const [focusedListingId, setFocusedListingId] = useState<number | null>(null);
  const [focusedOfferId, setFocusedOfferId] = useState<number | null>(null);
  const [notificationsOpen, setNotificationsOpen] = useState(false);

  const navigateFarmer = useCallback(
    (section: FarmerSection, listingId?: number, offerId?: number) => {
      setFocusedListingId(listingId ?? null);
      setFocusedOfferId(offerId ?? null);
      setFarmerSection(section);
    },
    []
  );

  const [pendingOfferCount, setPendingOfferCount] = useState(0);
  const [rewardPoints, setRewardPoints] = useState<number | null>(null);

  // Sync portal mode automatically when user logs in as a buyer or farmer
  useEffect(() => {
    if (user?.role === 'buyer') {
      setPortalMode('buyer');
    } else if (user?.role === 'farmer') {
      setPortalMode('farmer');
    }
  }, [user?.role]);

  const refreshFarmerOverview = useCallback(async () => {
    if (!user || user.role !== 'farmer') {
      setPendingOfferCount(0);
      setRewardPoints(null);
      return;
    }
    try {
      const [offersRes, rewardsRes] = await Promise.all([
        authFetch('/api/farmer/offers'),
        authFetch('/api/rewards'),
      ]);
      const [offersParsed, rewardsParsed] = await Promise.all([
        readJsonSafe<{ offers?: BuyerOffer[] }>(offersRes),
        readJsonSafe<RewardsSummary>(rewardsRes),
      ]);
      if (offersParsed.ok) {
        setPendingOfferCount(
          (offersParsed.data.offers ?? []).filter((o) => o.status === 'pending').length
        );
      }
      if (rewardsParsed.ok && typeof rewardsParsed.data.totalPoints === 'number') {
        setRewardPoints(rewardsParsed.data.totalPoints);
      }
    } catch {
      // Non-blocking overview refresh
    }
  }, [authFetch, user]);

  useEffect(() => {
    void refreshFarmerOverview();
  }, [refreshFarmerOverview]);

  if (needsLanguageSelection) {
    return (
      <LanguageWelcome
        initialLanguage={language}
        onConfirm={(lang) => confirmLanguageSelection(lang)}
      />
    );
  }

  return (
    <div className="flex min-h-screen flex-col bg-white text-slate-900">
      {/* Clean 3-Zone Header */}
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur-xs">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-2 px-3 py-2.5 sm:gap-6 sm:px-6 sm:py-3">
          {/* Zone 1: Single-element Brand Wordmark */}
          <button
            type="button"
            onClick={() => {
              if (user?.role === 'buyer') {
                setPortalMode('buyer');
              } else {
                setPortalMode('farmer');
                setFarmerSection('home');
              }
            }}
            className="inline-flex min-h-[40px] items-center gap-1.5 text-lg font-bold tracking-tight text-emerald-900 whitespace-nowrap shrink-0 sm:min-h-[44px] sm:gap-2 sm:text-xl"
          >
            <Sprout className="h-5 w-5 text-emerald-700 sm:h-6 sm:w-6" aria-hidden="true" />
            <span>{t.brandName}</span>
          </button>

          {/* Zone 2: Concise Navigation Links + Language Switcher */}
          <nav
            aria-label="Main navigation"
            className="flex items-center gap-1.5 sm:gap-5"
          >
            <button
              type="button"
              onClick={() => {
                setPortalMode('farmer');
                setFarmerSection('home');
              }}
              className={`hidden min-h-[40px] items-center text-sm font-semibold transition-colors whitespace-nowrap shrink-0 md:inline-flex ${
                portalMode === 'farmer'
                  ? 'text-emerald-900 underline decoration-emerald-700 decoration-2 underline-offset-8'
                  : 'text-slate-600 hover:text-emerald-900'
              }`}
            >
              {t.farmerHome}
            </button>

            <button
              type="button"
              onClick={() => setPortalMode('buyer')}
              className={`hidden min-h-[40px] items-center text-sm font-semibold transition-colors whitespace-nowrap shrink-0 md:inline-flex ${
                portalMode === 'buyer'
                  ? 'text-emerald-900 underline decoration-emerald-700 decoration-2 underline-offset-8'
                  : 'text-slate-600 hover:text-emerald-900'
              }`}
            >
              {t.buyerPortal}
            </button>

            <div
              role="group"
              aria-label={t.switchLanguage}
              className="flex items-center gap-0.5 rounded-xl bg-slate-100 p-0.5 sm:p-1"
            >
              {LANG_BUTTONS.map((btn) => (
                <button
                  key={btn.code}
                  type="button"
                  aria-label={btn.label}
                  aria-pressed={language === btn.code}
                  onClick={() => setLanguage(btn.code)}
                  className={`min-h-[34px] rounded-lg px-2 text-[11px] font-bold transition-colors whitespace-nowrap shrink-0 sm:min-h-[36px] sm:px-2.5 sm:text-xs ${
                    language === btn.code
                      ? 'bg-emerald-800 text-white'
                      : 'text-slate-700 hover:bg-white'
                  }`}
                >
                  {btn.short}
                </button>
              ))}
            </div>
          </nav>

          {/* Zone 3: Single Primary Account / Sign-in Control */}
          <div className="flex items-center gap-1.5 shrink-0 sm:gap-2">
            {user ? (
              <>
                <button
                  type="button"
                  onClick={() => {
                    void refreshNotifications();
                    setNotificationsOpen(true);
                  }}
                  aria-label={`${t.notificationsTitle}${unreadCount > 0 ? ` (${unreadCount})` : ''}`}
                  className="relative flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 text-slate-700 hover:bg-slate-50 sm:h-11 sm:w-11"
                >
                  <Bell className="h-4 w-4 sm:h-5 sm:w-5" aria-hidden="true" />
                  {unreadCount > 0 && (
                    <span className="font-numeric absolute -right-1 -top-1 flex h-5 min-w-[20px] items-center justify-center rounded-full bg-emerald-700 px-1 text-[11px] font-bold text-white">
                      {unreadCount}
                    </span>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => void logout()}
                  aria-label={t.signOut}
                  className="inline-flex h-10 w-10 items-center justify-center gap-1.5 rounded-xl border border-slate-200 text-xs font-bold text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0 sm:h-11 sm:w-auto sm:px-3"
                >
                  <LogOut className="h-4 w-4" aria-hidden="true" />
                  <span className="hidden sm:inline">{t.signOut}</span>
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={() => openAuthModal(portalMode)}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-emerald-800 px-3 text-xs font-bold text-white transition-colors hover:bg-emerald-900 whitespace-nowrap shrink-0 sm:min-h-[44px] sm:px-4 sm:text-sm"
              >
                <User className="h-4 w-4" aria-hidden="true" />
                <span>{t.signIn}</span>
              </button>
            )}
          </div>
        </div>

        {/* Simple 2-tab Mobile Mode Switch so Farmer / Buyer access is effortless on phones */}
        <div className="border-t border-slate-100 bg-slate-50/80 px-4 py-2 md:hidden">
          <div className="mx-auto grid max-w-md grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => {
                setPortalMode('farmer');
                setFarmerSection('home');
              }}
              className={`min-h-[40px] rounded-xl text-sm font-bold transition-colors ${
                portalMode === 'farmer'
                  ? 'bg-emerald-800 text-white'
                  : 'bg-white text-slate-700 ring-1 ring-slate-200'
              }`}
            >
              {t.farmerHome}
            </button>
            <button
              type="button"
              onClick={() => setPortalMode('buyer')}
              className={`min-h-[40px] rounded-xl text-sm font-bold transition-colors ${
                portalMode === 'buyer'
                  ? 'bg-emerald-800 text-white'
                  : 'bg-white text-slate-700 ring-1 ring-slate-200'
              }`}
            >
              {t.buyerPortal}
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1">
        {portalMode === 'buyer' ? (
          <BuyerDashboard />
        ) : farmerSection === 'home' ? (
          <FarmerHome
            onNavigate={setFarmerSection}
            pendingOfferCount={pendingOfferCount}
            rewardPoints={rewardPoints}
          />
        ) : farmerSection === 'voice' ? (
          <VoiceAssistantView
            onBack={() => setFarmerSection('home')}
            onNavigate={setFarmerSection}
          />
        ) : farmerSection === 'prices' ? (
          <MarketPricesView onBack={() => setFarmerSection('home')} />
        ) : farmerSection === 'sell' ? (
          <ConversationalListingView
            onBack={() => setFarmerSection('home')}
            onNavigate={setFarmerSection}
            onPublished={() => {
              void refreshFarmerOverview();
              void refreshNotifications();
            }}
          />
        ) : farmerSection === 'my-crops' ? (
          <MyCropsView
            onBack={() => setFarmerSection('home')}
            onNavigate={setFarmerSection}
            onDataChanged={() => {
              void refreshFarmerOverview();
              void refreshNotifications();
            }}
          />
        ) : farmerSection === 'offers' ? (
          <BuyerOffersView
            onBack={() => navigateFarmer('home')}
            onNavigate={navigateFarmer}
            onDataChanged={() => {
              void refreshFarmerOverview();
              void refreshNotifications();
            }}
          />
        ) : farmerSection === 'compare' ? (
          <OfferComparisonView
            onBack={() => navigateFarmer('home')}
            onNavigate={navigateFarmer}
            initialListingId={focusedListingId}
            onDataChanged={() => {
              void refreshFarmerOverview();
              void refreshNotifications();
            }}
          />
        ) : farmerSection === 'negotiator' ? (
          <NegotiatorAIView
            onBack={() => navigateFarmer('home')}
            onNavigate={navigateFarmer}
            initialListingId={focusedListingId}
            initialOfferId={focusedOfferId}
            onDataChanged={() => {
              void refreshFarmerOverview();
              void refreshNotifications();
            }}
          />
        ) : farmerSection === 'invoices' ? (
          <InvoicesView
            onBack={() => navigateFarmer('home')}
            onDataChanged={() => {
              void refreshFarmerOverview();
              void refreshNotifications();
            }}
          />
        ) : farmerSection === 'transactions' ? (
          <TransactionHistoryView
            onBack={() => navigateFarmer('home')}
            onDataChanged={() => {
              void refreshFarmerOverview();
              void refreshNotifications();
            }}
          />
        ) : farmerSection === 'reports' ? (
          <TransactionReportsView onBack={() => navigateFarmer('home')} />
        ) : farmerSection === 'sales' ? (
          <CompletedSalesView
            onBack={() => navigateFarmer('home')}
            onNavigate={navigateFarmer}
            onDataChanged={() => {
              void refreshFarmerOverview();
              void refreshNotifications();
            }}
          />
        ) : farmerSection === 'rewards' ? (
          <RewardsView
            onBack={() => navigateFarmer('home')}
            onOpenAgriMart={() => navigateFarmer('agrimart')}
            onRewardUpdated={() => {
              void refreshFarmerOverview();
              void refreshNotifications();
            }}
          />
        ) : farmerSection === 'agrimart' ? (
          <AgriMartView
            onBack={() => navigateFarmer('home')}
            onDataChanged={() => {
              void refreshFarmerOverview();
              void refreshNotifications();
            }}
          />
        ) : (
          <HelpView onBack={() => navigateFarmer('home')} />
        )}
      </main>

      {/* Clean Minimal Footer with Mobile Portal Switch */}
      <footer className="mt-12 border-t border-slate-200 py-6">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-3 px-4 text-xs text-slate-500 sm:flex-row sm:px-6">
          <p className="font-semibold text-slate-700">
            {t.brandName} · {t.tagline}
          </p>
          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={() => {
                setPortalMode('farmer');
                setFarmerSection('home');
              }}
              className="min-h-[40px] font-semibold text-emerald-800 hover:underline"
            >
              {t.farmerHome}
            </button>
            <button
              type="button"
              onClick={() => setPortalMode('buyer')}
              className="min-h-[40px] font-semibold text-emerald-800 hover:underline"
            >
              {t.buyerPortal}
            </button>
          </div>
        </div>
      </footer>

      <AuthModal />
      <NotificationsDrawer
        open={notificationsOpen}
        onClose={() => setNotificationsOpen(false)}
      />
    </div>
  );
}

export default function App() {
  return (
    <LanguageProvider>
      <AuthProvider>
        <CropConnectShell />
      </AuthProvider>
    </LanguageProvider>
  );
}
