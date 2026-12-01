import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import type { AppNotification, AuthUser, LanguageCode, UserRole } from '../../shared/types';
import { readJsonSafe } from '../utils/api';
import { useLanguage } from './LanguageContext';

interface RegisterPayload {
  fullName: string;
  phone?: string;
  email?: string;
  password: string;
  role: UserRole;
  preferredLanguage: LanguageCode;
  village?: string;
  district?: string;
  businessName?: string;
  businessType?: string;
  city?: string;
}

interface AuthContextValue {
  user: AuthUser | null;
  token: string | null;
  notifications: AppNotification[];
  unreadCount: number;
  authModalOpen: boolean;
  authModalInitialRole: UserRole;
  openAuthModal: (role?: UserRole) => void;
  closeAuthModal: () => void;
  login: (identifier: string, password: string) => Promise<AuthUser>;
  register: (payload: RegisterPayload) => Promise<AuthUser>;
  logout: () => Promise<void>;
  authFetch: (input: string, init?: RequestInit) => Promise<Response>;
  refreshCurrentUser: () => Promise<AuthUser | null>;
  refreshNotifications: () => Promise<void>;
  markNotificationAsRead: (id: number) => Promise<void>;
  markAllNotificationsAsRead: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  // Keep auth token strictly in React memory (never localStorage or sessionStorage)
  const [user, setUser] = useState<AuthUser | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authModalInitialRole, setAuthModalInitialRole] = useState<UserRole>('farmer');
  const { language } = useLanguage();

  const authFetch = useCallback(
    (input: string, init: RequestInit = {}) => {
      const headers = new Headers(init.headers);
      if (token) {
        headers.set('Authorization', `Bearer ${token}`);
      }
      return fetch(input, { ...init, headers });
    },
    [token]
  );

  const refreshCurrentUser = useCallback(async (): Promise<AuthUser | null> => {
    if (!token) return null;
    try {
      const res = await fetch('/api/auth/me', {
        headers: { Authorization: `Bearer ${token}` },
      });
      const parsed = await readJsonSafe<{ user?: AuthUser }>(res);
      if (parsed.ok && parsed.data.user) {
        setUser(parsed.data.user);
        return parsed.data.user;
      }
    } catch {
      // Non-blocking refresh
    }
    return null;
  }, [token]);

  const refreshNotifications = useCallback(async () => {
    if (!token) {
      setNotifications([]);
      return;
    }
    try {
      const res = await fetch('/api/notifications', {
        headers: { Authorization: `Bearer ${token}` },
      });
      const parsed = await readJsonSafe<{ notifications?: AppNotification[] }>(res);
      if (parsed.ok && parsed.data.notifications) {
        setNotifications(parsed.data.notifications);
      }
    } catch {
      // Non-blocking notification poll
    }
  }, [token]);

  useEffect(() => {
    if (!token) return;
    void refreshNotifications();
    const timer = window.setInterval(() => {
      void refreshNotifications();
    }, 15000);
    return () => window.clearInterval(timer);
  }, [token, refreshNotifications]);

  // Sync preferred language changes to backend profile when signed in
  useEffect(() => {
    if (!token || !user || user.preferredLanguage === language) return;
    void fetch('/api/auth/language', {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ language }),
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { user?: AuthUser } | null) => {
        if (data?.user) setUser(data.user);
      })
      .catch(() => undefined);
  }, [language, token, user]);

  const login = useCallback(async (identifier: string, password: string): Promise<AuthUser> => {
    const res = await fetch('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ identifier, password }),
    });
    const parsed = await readJsonSafe<{ user?: AuthUser; token?: string; error?: string }>(
      res,
      'Unable to sign in right now. Please try again.'
    );
    if (!parsed.ok || !parsed.data.user || !parsed.data.token) {
      throw new Error(parsed.error || 'Unable to sign in.');
    }
    setUser(parsed.data.user);
    setToken(parsed.data.token);
    setAuthModalOpen(false);
    return parsed.data.user;
  }, []);

  const register = useCallback(async (payload: RegisterPayload): Promise<AuthUser> => {
    const res = await fetch('/api/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const parsed = await readJsonSafe<{ user?: AuthUser; token?: string; error?: string }>(
      res,
      'Unable to register account right now. Please try again.'
    );
    if (!parsed.ok || !parsed.data.user || !parsed.data.token) {
      throw new Error(parsed.error || 'Unable to register account.');
    }
    setUser(parsed.data.user);
    setToken(parsed.data.token);
    setAuthModalOpen(false);
    return parsed.data.user;
  }, []);

  const logout = useCallback(async () => {
    if (token) {
      await fetch('/api/auth/logout', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      }).catch(() => undefined);
    }
    setUser(null);
    setToken(null);
    setNotifications([]);
  }, [token]);

  const markNotificationAsRead = useCallback(
    async (id: number) => {
      if (!token) return;
      await fetch(`/api/notifications/${id}/read`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      }).catch(() => undefined);
      setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, isRead: true } : n)));
    },
    [token]
  );

  const markAllNotificationsAsRead = useCallback(async () => {
    if (!token) return;
    await fetch('/api/notifications/read-all', {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
    }).catch(() => undefined);
    setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
  }, [token]);

  const openAuthModal = useCallback((role: UserRole = 'farmer') => {
    setAuthModalInitialRole(role);
    setAuthModalOpen(true);
  }, []);

  const closeAuthModal = useCallback(() => {
    setAuthModalOpen(false);
  }, []);

  const unreadCount = useMemo(
    () => notifications.filter((n) => !n.isRead).length,
    [notifications]
  );

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      token,
      notifications,
      unreadCount,
      authModalOpen,
      authModalInitialRole,
      openAuthModal,
      closeAuthModal,
      login,
      register,
      logout,
      authFetch,
      refreshCurrentUser,
      refreshNotifications,
      markNotificationAsRead,
      markAllNotificationsAsRead,
    }),
    [
      user,
      token,
      notifications,
      unreadCount,
      authModalOpen,
      authModalInitialRole,
      openAuthModal,
      closeAuthModal,
      login,
      register,
      logout,
      authFetch,
      refreshCurrentUser,
      refreshNotifications,
      markNotificationAsRead,
      markAllNotificationsAsRead,
    ]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
