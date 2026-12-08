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

let isHydratingFromCloud = false;
let prefSyncTimerId: number | null = null;
let authInitialized = false;
let activeSyncUserId: string | null = null;

interface AuthState {
  user: User | null;
  profile: UserProfile | null;
  isLoading: boolean;
  syncStatus: SyncStatus;
  authModalOpen: boolean;
  authError: string | null;

  openAuthModal: () => void;
  closeAuthModal: () => void;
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

  openAuthModal: () => set({ authModalOpen: true, authError: null }),
  closeAuthModal: () => set({ authModalOpen: false, authError: null }),

  initAuth: () => {
    if (authInitialized) return;
    authInitialized = true;

    if (!isSupabaseConfigured || !supabase) {
      set({ isLoading: false, syncStatus: 'idle' });
      return;
    }

    const hydrateUserSession = async (user: User) => {
      // Avoid redundant concurrent hydrations for the same user
      if (activeSyncUserId === user.id && get().syncStatus === 'syncing') {
        return;
      }
      activeSyncUserId = user.id;
      isHydratingFromCloud = true;

      const fallbackProfile = buildFallbackProfile(user);
      set({
        user,
        profile: get().profile?.id === user.id ? get().profile : fallbackProfile,
        isLoading: false,
        syncStatus: 'syncing',
        authModalOpen: false,
      });

      // If returning from Google OAuth started inside Studio, enter Studio directly
      try {
        if (window.sessionStorage.getItem(RETURN_TO_STUDIO_SESSION_KEY) === 'true') {
          window.sessionStorage.removeItem(RETURN_TO_STUDIO_SESSION_KEY);
          usePackagingStore.getState().jumpToStudioDirect();
        }
      } catch {
        // Ignore sessionStorage restrictions
      }

      try {
        // 1. Fetch profile & cloud preferences
        const { data: profileRow } = await supabase!
          .from('profiles')
          .select('id, email, full_name, avatar_url, plan, preferences')
          .eq('id', user.id)
          .maybeSingle();

        const mergedProfile: UserProfile = {
          id: user.id,
          email: (profileRow?.email as string | undefined) || fallbackProfile.email,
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

        // 2. Fetch existing cloud presets
        const { data: presetRows, error: fetchErr } = await supabase!
          .from('user_presets')
          .select('id, user_id, name, format_id, dimensions, material, finish, created_at')
          .eq('user_id', user.id)
          .order('created_at', { ascending: false });

        if (fetchErr) throw fetchErr;

        let cloudPresets: CustomPreset[] = ((presetRows ?? []) as DbPresetRow[]).map(
          mapRowToPreset
        );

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
              const migrated = (insertedRows as DbPresetRow[]).map(mapRowToPreset);
              cloudPresets = [...migrated, ...cloudPresets].sort(
                (a, b) => b.createdAt - a.createdAt
              );
              clearLocalCustomPresets();
            }
          } else {
            // All local presets already existed in cloud; safe to clear local queue
            clearLocalCustomPresets();
          }
        }

        usePackagingStore.getState().setCustomPresetsFromCloud(cloudPresets);
        set({ syncStatus: 'synced' });
      } catch {
        set({ syncStatus: 'error' });
      } finally {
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

    // Initial session check
    void supabase.auth
      .getSession()
      .then(({ data }) => {
        const sessionUser = data.session?.user ?? null;
        if (sessionUser) {
          void hydrateUserSession(sessionUser);
        } else {
          set({ user: null, profile: null, isLoading: false, syncStatus: 'idle' });
        }
      })
      .catch(() => {
        set({ isLoading: false, syncStatus: 'error' });
      });

    // Listen for auth state changes (OAuth callback, token refresh, sign out)
    supabase.auth.onAuthStateChange((event, session) => {
      const sessionUser = session?.user ?? null;
      if (sessionUser) {
        if (event === 'SIGNED_IN' || event === 'INITIAL_SESSION') {
          void hydrateUserSession(sessionUser);
        } else {
          set({ user: sessionUser });
        }
      } else {
        activeSyncUserId = null;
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
        if (event === 'SIGNED_OUT') {
          usePackagingStore
            .getState()
            .setCustomPresetsFromCloud(readLocalCustomPresets());
        }
      }
    });
  },

  signInWithGoogle: async () => {
    if (!isSupabaseConfigured || !supabase) {
      set({
        authError:
          'La sincronización en la nube no está configurada en este entorno.',
      });
      return;
    }

    set({ authError: null });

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

    const redirectTo = new URL(
      import.meta.env.BASE_URL,
      window.location.origin
    ).toString();

    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo,
      },
    });

    if (error) {
      set({ authError: error.message });
    }
  },

  signOut: async () => {
    if (prefSyncTimerId !== null) {
      window.clearTimeout(prefSyncTimerId);
      prefSyncTimerId = null;
    }
    activeSyncUserId = null;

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
    } catch {
      set({ syncStatus: 'error' });
    }
  },

  syncDeletePreset: async (presetId) => {
    const user = get().user;
    if (!user || !supabase) return;
    // Skip remote delete if it's an unsaved temporary local ID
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
    } catch {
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
      } catch {
        set({ syncStatus: 'error' });
      }
    }, 1500);
  },
}));
