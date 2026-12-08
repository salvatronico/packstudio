import { create } from 'zustand';
import type { User } from '@supabase/supabase-js';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import {
  clearLocalCustomPresets,
  ONBOARDING_STORAGE_KEY,
  readLocalCustomPresets,
  registerCloudPresetBridge,
  usePackagingStore,
  type CloudUserPreferences,
  type CustomPreset,
  type FinishType,
  type MaterialType,
  type PackagingDimensions,
  type PackagingFormatId,
} from './usePackagingStore';

export type SyncStatus = 'idle' | 'syncing' | 'synced' | 'error';

export interface UserProfile {
  id: string;
  email: string;
  fullName: string;
  avatarUrl: string | null;
  plan: string;
  preferences?: CloudUserPreferences;
}

export interface OAuthErrorBanner {
  title: string;
  message: string;
}

interface DbPresetRow {
  id: string;
  user_id: string;
  name: string;
  format_id: string;
  dimensions: PackagingDimensions;
  material: string;
  finish: string;
  created_at: string;
}

const RETURN_TO_STUDIO_SESSION_KEY = 'packstudio:oauth-return-studio';

function presetSignature(p: {
  name: string;
  formatId: string;
  dimensions: PackagingDimensions;
  material: string;
  finish: string;
}): string {
  return [
    p.name.trim().toLowerCase(),
    p.formatId,
    `${p.dimensions.width}x${p.dimensions.height}x${p.dimensions.depth}x${p.dimensions.thickness}`,
    p.material,
    p.finish,
  ].join('|');
}

function mapRowToPreset(row: DbPresetRow): CustomPreset {
  return {
    id: row.id,
    name: row.name,
    formatId: row.format_id as PackagingFormatId,
    dimensions: row.dimensions,
    material: (row.material as MaterialType) || 'white-cardboard',
    finish: (row.finish as FinishType) || 'matte',
    createdAt: row.created_at ? Date.parse(row.created_at) : Date.now(),
  };
}

function buildFallbackProfile(user: User): UserProfile {
  const meta = user.user_metadata ?? {};
  return {
    id: user.id,
    email: user.email ?? '',
    fullName:
      (meta.full_name as string | undefined) ||
      (meta.name as string | undefined) ||
      (user.email ? user.email.split('@')[0] : 'Usuario'),
    avatarUrl:
      (meta.avatar_url as string | undefined) ||
      (meta.picture as string | undefined) ||
      null,
    plan: 'Free',
  };
}

/**
 * Extracts any OAuth error parameters from either query string (?error=...)
 * or URL hash (#error=...) before anything modifies window.location.
 */
function extractOAuthUrlError(): {
  error: string;
  errorCode: string | null;
  errorDescription: string | null;
} | null {
  try {
    const searchParams = new URLSearchParams(window.location.search);
    const hashRaw = window.location.hash.startsWith('#')
      ? window.location.hash.slice(1)
      : window.location.hash;
    const hashParams = new URLSearchParams(hashRaw);

    const error = searchParams.get('error') || hashParams.get('error');
    const errorDescription =
      searchParams.get('error_description') ||
      hashParams.get('error_description');
    const errorCode =
      searchParams.get('error_code') || hashParams.get('error_code');

    if (!error && !errorDescription) return null;
    return {
      error: error || 'oauth_error',
      errorCode,
      errorDescription,
    };
  } catch {
    return null;
  }
}

/**
 * Removes OAuth callback params (?code=, ?error=, #access_token=, etc.) cleanly
 * from the browser URL bar using history.replaceState without reloading the page.
 */
function cleanOAuthParamsFromUrl() {
  try {
    const url = new URL(window.location.href);
    const oauthQueryKeys = [
      'code',
      'state',
      'error',
      'error_code',
      'error_description',
    ];
    let mutated = false;
    for (const key of oauthQueryKeys) {
      if (url.searchParams.has(key)) {
        url.searchParams.delete(key);
        mutated = true;
      }
    }

    const hashRaw = url.hash.startsWith('#') ? url.hash.slice(1) : url.hash;
    if (
      hashRaw &&
      /(?:^|&)(?:access_token|refresh_token|provider_token|expires_in|token_type|error|error_description)=/.test(
        hashRaw
      )
    ) {
      url.hash = '';
      mutated = true;
    }

    if (mutated) {
      const nextUrl = `${url.pathname}${url.search}${url.hash}`;
      window.history.replaceState(window.history.state, document.title, nextUrl);
    }
  } catch {
    // Ignore history API restrictions
  }
}

let isHydratingFromCloud = false;
let prefSyncTimerId: number | null = null;
let authInitialized = false;
let hydratedUserId: string | null = null;
let hydratingUserId: string | null = null;

interface AuthState {
  user: User | null;
  profile: UserProfile | null;
  isLoading: boolean;
  syncStatus: SyncStatus;
  authModalOpen: boolean;
  authError: string | null;
  oauthErrorBanner: OAuthErrorBanner | null;

  openAuthModal: () => void;
  closeAuthModal: () => void;
  dismissOAuthErrorBanner: () => void;
  initAuth: () => void;
  signInWithGoogle: () => Promise<void>;
  signOut: () => Promise<void>;
  syncCreatePreset: (preset: CustomPreset) => Promise<void>;
  syncDeletePreset: (presetId: string) => Promise<void>;
  schedulePreferencesSync: () => void;
}

export const useAuthStore = create<AuthState>((set, get) => ({
  user: null,
  profile: null,
  isLoading: isSupabaseConfigured,
  syncStatus: 'idle',
  authModalOpen: false,
  authError: null,
  oauthErrorBanner: null,

  openAuthModal: () => set({ authModalOpen: true, authError: null }),
  closeAuthModal: () => set({ authModalOpen: false, authError: null }),
  dismissOAuthErrorBanner: () => set({ oauthErrorBanner: null }),

  initAuth: () => {
    // StrictMode-safe module singleton guard: runs exactly once per page load
    if (authInitialized) return;
    authInitialized = true;

    // 1. Inspect URL for ?error= or #error= BEFORE anything touches window.location
    const urlError = extractOAuthUrlError();
    if (urlError) {
      console.error('[PackStudio Auth] OAuth callback error:', urlError);
      const readableMessage = urlError.errorDescription
        ? urlError.errorDescription.replace(/\+/g, ' ')
        : `Error de autenticación (${urlError.error}).`;
      set({
        oauthErrorBanner: {
          title: 'No se pudo completar el inicio de sesión con Google',
          message: readableMessage,
        },
        authError: readableMessage,
      });
      cleanOAuthParamsFromUrl();
    }

    if (!isSupabaseConfigured || !supabase) {
      set({ isLoading: false, syncStatus: 'idle' });
      return;
    }

    const consumeStudioReturnFlag = () => {
      try {
        if (
          window.sessionStorage.getItem(RETURN_TO_STUDIO_SESSION_KEY) === 'true'
        ) {
          window.sessionStorage.removeItem(RETURN_TO_STUDIO_SESSION_KEY);
          usePackagingStore.getState().jumpToStudioDirect();
        }
      } catch {
        // Ignore sessionStorage restrictions
      }
    };

    const hydrateUserSession = async (user: User) => {
      // Immediately surface authenticated session using user_metadata so UI never blocks
      const fallbackProfile = buildFallbackProfile(user);
      set((s) => ({
        user,
        profile: s.profile?.id === user.id ? s.profile : fallbackProfile,
        isLoading: false,
        authModalOpen: false,
        oauthErrorBanner: null,
      }));

      // If returning from OAuth started in Studio, enter Studio immediately
      consumeStudioReturnFlag();

      // Skip redundant concurrent or already-completed hydration for the same user
      if (hydratingUserId === user.id || hydratedUserId === user.id) {
        return;
      }

      hydratingUserId = user.id;
      isHydratingFromCloud = true;
      set({ syncStatus: 'syncing' });

      try {
        // 1. Fetch profile & cloud preferences (never blocks login if trigger hasn't inserted row yet)
        try {
          const { data: profileRow, error: profileErr } = await supabase!
            .from('profiles')
            .select('id, email, full_name, avatar_url, plan, preferences')
            .eq('id', user.id)
            .maybeSingle();

          if (profileErr) {
            console.warn(
              '[PackStudio Auth] Could not read profiles row (using Google metadata):',
              profileErr.message
            );
          }

          const mergedProfile: UserProfile = {
            id: user.id,
            email:
              (profileRow?.email as string | undefined) || fallbackProfile.email,
            fullName:
              (profileRow?.full_name as string | undefined) ||
              fallbackProfile.fullName,
            avatarUrl:
              (profileRow?.avatar_url as string | undefined) ||
              fallbackProfile.avatarUrl,
            plan: (profileRow?.plan as string | undefined) || 'Free',
            preferences:
              (profileRow?.preferences as CloudUserPreferences | undefined) ??
              undefined,
          };

          set({ profile: mergedProfile });

          if (mergedProfile.preferences) {
            usePackagingStore
              .getState()
              .applyCloudPreferences(mergedProfile.preferences);
          }
        } catch (profileException) {
          console.warn(
            '[PackStudio Auth] Profile fetch exception (fallback to Google metadata):',
            profileException
          );
        }

        // 2. Fetch existing cloud presets
        const { data: presetRows, error: fetchErr } = await supabase!
          .from('user_presets')
          .select(
            'id, user_id, name, format_id, dimensions, material, finish, created_at'
          )
          .eq('user_id', user.id)
          .order('created_at', { ascending: false });

        if (fetchErr) throw fetchErr;

        let cloudPresets: CustomPreset[] = (
          (presetRows ?? []) as DbPresetRow[]
        ).map(mapRowToPreset);

        // 3. Automatic Guest -> Account migration (deduplicated)
        const localPresets = readLocalCustomPresets();
        if (localPresets.length > 0) {
          const existingSigs = new Set(cloudPresets.map(presetSignature));
          const toUpload = localPresets.filter(
            (lp) => !existingSigs.has(presetSignature(lp))
          );

          if (toUpload.length > 0) {
            const payload = toUpload.map((lp) => ({
              user_id: user.id,
              name: lp.name,
              format_id: lp.formatId,
              dimensions: lp.dimensions,
              material: lp.material,
              finish: lp.finish,
            }));

            const { data: insertedRows, error: insertErr } = await supabase!
              .from('user_presets')
              .insert(payload)
              .select(
                'id, user_id, name, format_id, dimensions, material, finish, created_at'
              );

            if (!insertErr && insertedRows) {
              const migrated = (insertedRows as DbPresetRow[]).map(
                mapRowToPreset
              );
              cloudPresets = [...migrated, ...cloudPresets].sort(
                (a, b) => b.createdAt - a.createdAt
              );
              clearLocalCustomPresets();
            }
          } else {
            clearLocalCustomPresets();
          }
        }

        usePackagingStore.getState().setCustomPresetsFromCloud(cloudPresets);
        hydratedUserId = user.id;
        set({ syncStatus: 'synced' });
      } catch (err) {
        console.error('[PackStudio Auth] Cloud sync error:', err);
        set({ syncStatus: 'error' });
      } finally {
        hydratingUserId = null;
        window.setTimeout(() => {
          isHydratingFromCloud = false;
        }, 120);
      }
    };

    // Register bridge so usePackagingStore delegates create/delete when logged in
    registerCloudPresetBridge({
      isAuthenticated: () => Boolean(get().user && supabase),
      onCreatePreset: (preset) => {
        void get().syncCreatePreset(preset);
      },
      onDeletePreset: (presetId) => {
        void get().syncDeletePreset(presetId);
      },
    });

    // Subscribe to packaging store changes to debounce-sync user preferences
    let prevPrefKey = '';
    usePackagingStore.subscribe((state) => {
      if (isHydratingFromCloud || !get().user) return;
      const onboardingDone =
        typeof window !== 'undefined' &&
        window.localStorage.getItem(ONBOARDING_STORAGE_KEY) === 'true';

      const nextKey = JSON.stringify({
        studioBg: state.studioBg,
        showFloorGrid: state.showFloorGrid,
        showDimensionGuides: state.showDimensionGuides,
        lastFormatId: state.formatId,
        lastDimensions: state.dimensions,
        onboardingCompleted: onboardingDone,
      });

      if (nextKey !== prevPrefKey) {
        prevPrefKey = nextKey;
        get().schedulePreferencesSync();
      }
    });

    // 2. Subscribe to auth state changes FIRST (deferring DB queries out of GoTrue lock)
    supabase.auth.onAuthStateChange((event, session) => {
      const sessionUser = session?.user ?? null;

      if (sessionUser) {
        if (event === 'SIGNED_IN' || event === 'INITIAL_SESSION') {
          // Set immediate user/fallback profile synchronously, then hydrate DB outside lock
          const fallbackProfile = buildFallbackProfile(sessionUser);
          set((s) => ({
            user: sessionUser,
            profile:
              s.profile?.id === sessionUser.id ? s.profile : fallbackProfile,
            isLoading: false,
            authModalOpen: false,
          }));
          window.setTimeout(() => {
            void hydrateUserSession(sessionUser);
          }, 0);
        } else {
          set({ user: sessionUser, isLoading: false });
        }
        return;
      }

      if (event === 'SIGNED_OUT') {
        hydratedUserId = null;
        hydratingUserId = null;
        if (prefSyncTimerId !== null) {
          window.clearTimeout(prefSyncTimerId);
          prefSyncTimerId = null;
        }
        set({
          user: null,
          profile: null,
          isLoading: false,
          syncStatus: 'idle',
        });
        usePackagingStore
          .getState()
          .setCustomPresetsFromCloud(readLocalCustomPresets());
      }
    });

    // 3. Complete PKCE ?code= exchange / session restoration BEFORE cleaning URL params
    const initialSearchParams = new URLSearchParams(window.location.search);
    const oauthCode = initialSearchParams.get('code');

    const bootstrapSession = async () => {
      try {
        // getSession() awaits Supabase's internal detectSessionInUrl PKCE exchange
        const { data, error } = await supabase!.auth.getSession();

        if (error) {
          console.error('[PackStudio Auth] getSession error:', error);
          set({
            isLoading: false,
            syncStatus: 'error',
            oauthErrorBanner: {
              title: 'Error al validar la sesión',
              message: error.message,
            },
          });
          cleanOAuthParamsFromUrl();
          return;
        }

        let sessionUser = data.session?.user ?? null;

        // Fallback: if ?code= is present and detectSessionInUrl did not exchange it yet, exchange explicitly
        if (!sessionUser && oauthCode) {
          const { data: exchanged, error: exchangeError } =
            await supabase!.auth.exchangeCodeForSession(oauthCode);
          if (exchangeError) {
            console.error(
              '[PackStudio Auth] PKCE exchangeCodeForSession error:',
              exchangeError
            );
            set({
              isLoading: false,
              syncStatus: 'error',
              oauthErrorBanner: {
                title: 'No se pudo completar el inicio de sesión con Google',
                message: exchangeError.message,
              },
            });
            cleanOAuthParamsFromUrl();
            return;
          }
          sessionUser = exchanged.session?.user ?? null;
        }

        if (sessionUser) {
          await hydrateUserSession(sessionUser);
        } else {
          set({
            user: null,
            profile: null,
            isLoading: false,
            syncStatus: 'idle',
          });
        }

        // Only clean ?code= / OAuth hash AFTER Supabase has finished exchanging & persisting session
        cleanOAuthParamsFromUrl();
      } catch (err) {
        console.error('[PackStudio Auth] Session bootstrap exception:', err);
        set({
          isLoading: false,
          syncStatus: 'error',
          oauthErrorBanner: {
            title: 'Error inesperado al iniciar sesión',
            message:
              err instanceof Error
                ? err.message
                : 'Intenta iniciar sesión nuevamente.',
          },
        });
        cleanOAuthParamsFromUrl();
      }
    };

    void bootstrapSession();
  },

  signInWithGoogle: async () => {
    if (!isSupabaseConfigured || !supabase) {
      set({
        authError:
          'La sincronización en la nube no está configurada en este entorno.',
      });
      return;
    }

    set({ authError: null, oauthErrorBanner: null });

    // Preserve Studio return intent across the OAuth redirect
    try {
      const screen = usePackagingStore.getState().appScreen;
      if (screen === 'studio' || screen === 'transitioning') {
        window.sessionStorage.setItem(RETURN_TO_STUDIO_SESSION_KEY, 'true');
      } else {
        window.sessionStorage.removeItem(RETURN_TO_STUDIO_SESSION_KEY);
      }
    } catch {
      // Ignore sessionStorage restrictions
    }

    const redirectTo = window.location.origin + window.location.pathname;

    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo,
      },
    });

    if (error) {
      console.error('[PackStudio Auth] signInWithOAuth error:', error);
      set({
        authError: error.message,
        oauthErrorBanner: {
          title: 'Error al conectar con Google',
          message: error.message,
        },
      });
    }
  },

  signOut: async () => {
    if (prefSyncTimerId !== null) {
      window.clearTimeout(prefSyncTimerId);
      prefSyncTimerId = null;
    }
    hydratedUserId = null;
    hydratingUserId = null;

    if (supabase) {
      await supabase.auth.signOut();
    }

    set({
      user: null,
      profile: null,
      syncStatus: 'idle',
      authModalOpen: false,
    });
    usePackagingStore
      .getState()
      .setCustomPresetsFromCloud(readLocalCustomPresets());
  },

  syncCreatePreset: async (preset) => {
    const user = get().user;
    if (!user || !supabase) return;
    set({ syncStatus: 'syncing' });

    try {
      const { data, error } = await supabase
        .from('user_presets')
        .insert({
          user_id: user.id,
          name: preset.name,
          format_id: preset.formatId,
          dimensions: preset.dimensions,
          material: preset.material,
          finish: preset.finish,
        })
        .select('id')
        .single();

      if (error) throw error;
      if (data?.id) {
        usePackagingStore
          .getState()
          .replaceCustomPresetId(preset.id, data.id as string);
      }
      set({ syncStatus: 'synced' });
    } catch (err) {
      console.error('[PackStudio Auth] syncCreatePreset error:', err);
      set({ syncStatus: 'error' });
    }
  },

  syncDeletePreset: async (presetId) => {
    const user = get().user;
    if (!user || !supabase) return;
    if (presetId.startsWith('custom-')) return;

    set({ syncStatus: 'syncing' });
    try {
      const { error } = await supabase
        .from('user_presets')
        .delete()
        .eq('id', presetId)
        .eq('user_id', user.id);

      if (error) throw error;
      set({ syncStatus: 'synced' });
    } catch (err) {
      console.error('[PackStudio Auth] syncDeletePreset error:', err);
      set({ syncStatus: 'error' });
    }
  },

  schedulePreferencesSync: () => {
    const user = get().user;
    if (!user || !supabase || isHydratingFromCloud) return;

    if (prefSyncTimerId !== null) {
      window.clearTimeout(prefSyncTimerId);
    }

    prefSyncTimerId = window.setTimeout(async () => {
      prefSyncTimerId = null;
      const currentUser = get().user;
      if (!currentUser || !supabase) return;

      const ps = usePackagingStore.getState();
      let onboardingCompleted = false;
      try {
        onboardingCompleted =
          window.localStorage.getItem(ONBOARDING_STORAGE_KEY) === 'true';
      } catch {
        onboardingCompleted = false;
      }

      const preferences: CloudUserPreferences = {
        studioBg: ps.studioBg,
        showFloorGrid: ps.showFloorGrid,
        showDimensionGuides: ps.showDimensionGuides,
        lastFormatId: ps.formatId,
        lastDimensions: ps.dimensions,
        onboardingCompleted,
      };

      set({ syncStatus: 'syncing' });
      try {
        const { error } = await supabase
          .from('profiles')
          .update({ preferences })
          .eq('id', currentUser.id);

        if (error) throw error;
        set((s) => ({
          syncStatus: 'synced',
          profile: s.profile ? { ...s.profile, preferences } : s.profile,
        }));
      } catch (err) {
        console.error('[PackStudio Auth] schedulePreferencesSync error:', err);
        set({ syncStatus: 'error' });
      }
    }, 1500);
  },
}));
