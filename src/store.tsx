import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { Asset, BrandKit, ExportRecord, Project, Settings } from './types';
import { uid } from './lib';

const K = {
  projects: 'ds_projects_v1',
  assets: 'ds_assets_v1',
  brand: 'ds_brand_v1',
  exports: 'ds_exports_v1',
  favourites: 'ds_favourites_v1',
  settings: 'ds_settings_v1',
};

function load<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch { return fallback; }
}

function save(key: string, value: unknown): boolean {
  try { localStorage.setItem(key, JSON.stringify(value)); return true; }
  catch { return false; }
}

export const DEFAULT_BRAND: BrandKit = {
  orgName: 'Northstar Organisation',
  logoAssetId: null,
  primary: '#102a43', secondary: '#2563eb', accent: '#237a80',
  background: '#f3f6f8', fontFamily: 'system-ui, sans-serif',
};

export const DEFAULT_SETTINGS: Settings = {
  displayName: 'Jordan', defaultExportScale: 3, units: 'mm', reduceMotion: false,
};

interface Store {
  projects: Project[];
  assets: Asset[];
  brand: BrandKit;
  exports: ExportRecord[];
  favourites: string[];
  settings: Settings;
  saveState: 'saved' | 'saving' | 'error';
  upsertProject: (p: Project) => void;
  deleteProject: (id: string) => void;
  duplicateProject: (id: string) => Project | null;
  addAsset: (a: Asset) => void;
  updateAsset: (id: string, patch: Partial<Asset>) => void;
  deleteAsset: (id: string) => void;
  setBrand: (b: BrandKit) => void;
  addExport: (e: ExportRecord) => void;
  deleteExport: (id: string) => void;
  toggleFavourite: (templateId: string) => void;
  setSettings: (s: Settings) => void;
  clearAllData: () => void;
  exportWorkspace: () => string;
  importWorkspace: (json: string) => { ok: boolean; message: string };
}

const Ctx = createContext<Store | null>(null);

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [projects, setProjects] = useState<Project[]>(() => load(K.projects, []));
  const [assets, setAssets] = useState<Asset[]>(() => load(K.assets, []));
  const [brand, setBrandState] = useState<BrandKit>(() => load(K.brand, DEFAULT_BRAND));
  const [exports, setExports] = useState<ExportRecord[]>(() => load(K.exports, []));
  const [favourites, setFavourites] = useState<string[]>(() => load(K.favourites, []));
  const [settings, setSettingsState] = useState<Settings>(() => load(K.settings, DEFAULT_SETTINGS));
  const [saveState, setSaveState] = useState<'saved' | 'saving' | 'error'>('saved');
  const timers = useRef<Record<string, ReturnType<typeof setTimeout>>>({});

  const persist = useCallback((key: string, value: unknown) => {
    setSaveState('saving');
    clearTimeout(timers.current[key]);
    timers.current[key] = setTimeout(() => {
      setSaveState(save(key, value) ? 'saved' : 'error');
    }, 120);
  }, []);

  useEffect(() => { persist(K.projects, projects); }, [projects, persist]);
  useEffect(() => { persist(K.assets, assets); }, [assets, persist]);
  useEffect(() => { persist(K.brand, brand); }, [brand, persist]);
  useEffect(() => { persist(K.exports, exports); }, [exports, persist]);
  useEffect(() => { persist(K.favourites, favourites); }, [favourites, persist]);
  useEffect(() => { persist(K.settings, settings); }, [settings, persist]);

  const upsertProject = useCallback((p: Project) => {
    setProjects((prev) => {
      const i = prev.findIndex((x) => x.id === p.id);
      if (i >= 0) { const copy = [...prev]; copy[i] = { ...p, updatedAt: Date.now() }; return copy; }
      return [{ ...p, createdAt: Date.now(), updatedAt: Date.now() }, ...prev];
    });
  }, []);

  const deleteProject = useCallback((id: string) => setProjects((p) => p.filter((x) => x.id !== id)), []);
  const duplicateProject = useCallback((id: string): Project | null => {
    const src = projects.find((p) => p.id === id);
    if (!src) return null;
    const copy: Project = JSON.parse(JSON.stringify(src));
    copy.id = uid(); copy.title = `${src.title} copy`; copy.archived = false;
    copy.pages.forEach((pg) => { pg.id = uid(); pg.objects.forEach((o) => { o.id = uid(); }); });
    setProjects((p) => [copy, ...p]);
    return copy;
  }, [projects]);

  const addAsset = useCallback((a: Asset) => setAssets((p) => [a, ...p]), []);
  const updateAsset = useCallback((id: string, patch: Partial<Asset>) =>
    setAssets((p) => p.map((a) => (a.id === id ? { ...a, ...patch } : a))), []);
  const deleteAsset = useCallback((id: string) => setAssets((p) => p.filter((a) => a.id !== id)), []);
  const setBrand = useCallback((b: BrandKit) => setBrandState(b), []);
  const addExport = useCallback((e: ExportRecord) => setExports((p) => [e, ...p].slice(0, 60)), []);
  const deleteExport = useCallback((id: string) => setExports((p) => p.filter((e) => e.id !== id)), []);
  const toggleFavourite = useCallback((templateId: string) =>
    setFavourites((p) => (p.includes(templateId) ? p.filter((x) => x !== templateId) : [...p, templateId])), []);
  const setSettings = useCallback((s: Settings) => setSettingsState(s), []);

  const clearAllData = useCallback(() => {
    Object.values(K).forEach((k) => localStorage.removeItem(k));
    setProjects([]); setAssets([]); setBrandState(DEFAULT_BRAND);
    setExports([]); setFavourites([]); setSettingsState(DEFAULT_SETTINGS);
  }, []);

  const exportWorkspace = useCallback(() => JSON.stringify({
    projects, assets, brand, exports, favourites, settings,
  }, null, 2), [projects, assets, brand, exports, favourites, settings]);

  const importWorkspace = useCallback((json: string) => {
    try {
      const data = JSON.parse(json);
      if (!data || typeof data !== 'object') return { ok: false, message: 'File is not a Document Studio workspace.' };
      if (Array.isArray(data.projects)) setProjects(data.projects);
      if (Array.isArray(data.assets)) setAssets(data.assets);
      if (data.brand) setBrandState({ ...DEFAULT_BRAND, ...data.brand });
      if (Array.isArray(data.exports)) setExports(data.exports);
      if (Array.isArray(data.favourites)) setFavourites(data.favourites);
      if (data.settings) setSettingsState({ ...DEFAULT_SETTINGS, ...data.settings });
      return { ok: true, message: 'Workspace imported.' };
    } catch { return { ok: false, message: 'Could not parse the workspace file.' }; }
  }, []);

  const value = useMemo<Store>(() => ({
    projects, assets, brand, exports, favourites, settings, saveState,
    upsertProject, deleteProject, duplicateProject, addAsset, updateAsset, deleteAsset,
    setBrand, addExport, deleteExport, toggleFavourite, setSettings, clearAllData,
    exportWorkspace, importWorkspace,
  }), [projects, assets, brand, exports, favourites, settings, saveState, upsertProject, deleteProject, duplicateProject, addAsset, updateAsset, deleteAsset, setBrand, addExport, deleteExport, toggleFavourite, setSettings, clearAllData, exportWorkspace, importWorkspace]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useStore() {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error('useStore outside provider');
  return ctx;
}
