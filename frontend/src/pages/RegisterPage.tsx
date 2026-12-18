import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  Bike,
  Check,
  Edit3,
  Plus,
  Search,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  MANUFACTURERS,
  MOTORCYCLE_CATALOG,
  type FeatureAvailability,
  type FuelType,
  type MotorcycleCatalogEntry,
  type MotorcycleProfile,
  type MotorcycleProfileInput,
  type MotorcycleSilhouetteKey,
  type OverallCondition,
  type TyreBrakeCondition,
} from '@roadguard/shared';
import { api } from '../services/api';
import { useRoadguard } from '../store/RoadguardContext';
import { MotorcycleSilhouetteSvg } from '../components/MotorcycleVisual';

const CONDITIONS: TyreBrakeCondition[] = [
  'Good',
  'Fair',
  'Worn',
  'Needs Replacement',
  'Unknown',
];
const OVERALL_CONDITIONS: OverallCondition[] = [
  'Excellent',
  'Good',
  'Fair',
  'Needs Attention',
  'Unknown',
];
const FUEL_TYPES: FuelType[] = ['Petrol', 'Electric', 'Hybrid', 'Unknown'];
const AVAILABILITY: FeatureAvailability[] = ['Yes', 'No', 'Unknown'];

const EMPTY_FORM: MotorcycleProfileInput = {
  riderName: '',
  manufacturer: '',
  model: '',
  variant: '',
  year: null,
  colorName: 'Cyber Cyan',
  accentHex: '#06B6D4',
  engineCapacityCc: null,
  fuelType: 'Unknown',
  odometerKm: 0,
  frontTyreCondition: 'Unknown',
  rearTyreCondition: 'Unknown',
  brakeCondition: 'Unknown',
  absAvailable: 'Unknown',
  tractionControlAvailable: 'Unknown',
  lastServiceDate: '',
  overallCondition: 'Unknown',
  customPhotoUrl: null,
  silhouetteKey: 'generic',
  isCustomModel: false,
  specSources: {
    engineCapacityCc: 'unavailable',
    fuelType: 'unavailable',
    absAvailable: 'unavailable',
    tractionControlAvailable: 'unavailable',
  },
  isActive: true,
};

export const RegisterPage: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { profiles, refreshProfiles } = useRoadguard();

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedManufacturerFilter, setSelectedManufacturerFilter] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<MotorcycleProfileInput>(EMPTY_FORM);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const filteredCatalog = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return MOTORCYCLE_CATALOG.filter((item) => {
      if (
        selectedManufacturerFilter &&
        item.manufacturer !== selectedManufacturerFilter
      ) {
        return false;
      }
      if (!q) return true;
      return (
        item.manufacturer.toLowerCase().includes(q) ||
        item.model.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q)
      );
    });
  }, [searchQuery, selectedManufacturerFilter]);

  useEffect(() => {
    const editParam = searchParams.get('edit');
    if (editParam && profiles.length > 0 && editingId !== editParam) {
      const target = profiles.find((p) => p.id === editParam);
      if (target) {
        handleEdit(target);
        return;
      }
    }
    if (!editingId && profiles.length === 0) {
      setForm(EMPTY_FORM);
    }
  }, [editingId, profiles, searchParams]);

  const handleSelectCatalogModel = (entry: MotorcycleCatalogEntry) => {
    const firstColor = entry.paletteOptions[0] ?? {
      name: 'Cyber Cyan',
      hex: '#06B6D4',
    };
    setForm((prev) => ({
      ...prev,
      manufacturer: entry.manufacturer,
      model: entry.model,
      variant: entry.knownVariants[0] ?? 'Standard',
      colorName: firstColor.name,
      accentHex: firstColor.hex,
      silhouetteKey: entry.silhouetteKey,
      isCustomModel: false,
    }));
  };

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setError(null);
    try {
      const { url } = await api.uploadMotorcyclePhoto(file);
      setForm((prev) => ({ ...prev, customPhotoUrl: url }));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Upload failed');
    } finally {
      setUploading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!form.riderName.trim()) {
      setError('Please enter Rider Name.');
      return;
    }
    setSaving(true);
    try {
      const payload: MotorcycleProfileInput = {
        ...form,
        lastServiceDate: form.lastServiceDate ? form.lastServiceDate : null,
        specSources: {
          engineCapacityCc:
            form.engineCapacityCc !== null ? 'user_entered' : 'unavailable',
          fuelType: form.fuelType !== 'Unknown' ? 'user_entered' : 'unavailable',
          absAvailable:
            form.absAvailable !== 'Unknown' ? 'user_entered' : 'unavailable',
          tractionControlAvailable:
            form.tractionControlAvailable !== 'Unknown'
              ? 'user_entered'
              : 'unavailable',
        },
      };
      if (editingId) {
        await api.updateMotorcycle(editingId, payload);
        setEditingId(null);
      } else {
        await api.createMotorcycle({ ...payload, isActive: true });
      }
      await refreshProfiles();
      navigate('/cockpit');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save motorcycle profile');
    } finally {
      setSaving(false);
    }
  };

  const handleEdit = (p: MotorcycleProfile) => {
    setEditingId(p.id);
    setForm({
      riderName: p.riderName,
      manufacturer: p.manufacturer,
      model: p.model,
      variant: p.variant,
      year: p.year,
      colorName: p.colorName,
      accentHex: p.accentHex,
      engineCapacityCc: p.engineCapacityCc,
      fuelType: p.fuelType,
      odometerKm: p.odometerKm,
      frontTyreCondition: p.frontTyreCondition,
      rearTyreCondition: p.rearTyreCondition,
      brakeCondition: p.brakeCondition,
      absAvailable: p.absAvailable,
      tractionControlAvailable: p.tractionControlAvailable,
      lastServiceDate: p.lastServiceDate ?? '',
      overallCondition: p.overallCondition,
      customPhotoUrl: p.customPhotoUrl,
      silhouetteKey: p.silhouetteKey,
      isCustomModel: p.isCustomModel,
      specSources: p.specSources,
      isActive: p.isActive,
    });
  };

  const handleActivate = async (id: string) => {
    await api.activateMotorcycle(id);
    await refreshProfiles();
  };

  const handleDelete = async (id: string) => {
    await api.deleteMotorcycle(id);
    if (editingId === id) {
      setEditingId(null);
      setForm(EMPTY_FORM);
    }
    await refreshProfiles();
  };

  const matchedCatalog = MOTORCYCLE_CATALOG.find(
    (c) =>
      c.manufacturer.toLowerCase() === form.manufacturer.toLowerCase() &&
      c.model.toLowerCase() === form.model.toLowerCase()
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold text-white">
            Motorcycle Registration &amp; Garage
          </h1>
          <p className="text-sm text-slate-400">
            Personalize your digital cockpit. Unverified mechanical specs remain marked as{' '}
            <span className="text-slate-200 font-mono-tech">Unavailable</span> until you enter them.
          </p>
        </div>
        {editingId && (
          <button
            type="button"
            onClick={() => {
              setEditingId(null);
              setForm(EMPTY_FORM);
            }}
            className="px-3 py-1.5 rounded-lg border border-slate-700 text-xs text-slate-300 hover:text-white inline-flex items-center gap-1"
          >
            <Plus className="w-3.5 h-3.5" /> New Registration
          </button>
        )}
      </div>

      <div className="grid lg:grid-cols-12 gap-6">
        {/* Left: Searchable Manufacturer & Model Picker + Live Visual Preview */}
        <div className="lg:col-span-5 space-y-4">
          <div className="cockpit-glass rounded-2xl p-4 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-mono-tech uppercase tracking-wider text-cyan-400">
                1. Search Catalog or Use Custom Model
              </span>
              <label className="inline-flex items-center gap-1.5 text-xs text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.isCustomModel}
                  onChange={(e) =>
                    setForm((prev) => ({
                      ...prev,
                      isCustomModel: e.target.checked,
                    }))
                  }
                  className="accent-cyan-500"
                />
                Custom Model
              </label>
            </div>

            <div className="flex gap-2">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search Yamaha R15, Duke 390, Hunter 350..."
                  className="w-full pl-9 pr-3 py-2 rounded-lg bg-slate-950 border border-slate-800 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-cyan-500"
                  data-testid="catalog-search-input"
                />
              </div>
              <select
                value={selectedManufacturerFilter}
                onChange={(e) => setSelectedManufacturerFilter(e.target.value)}
                className="px-2.5 py-2 rounded-lg bg-slate-950 border border-slate-800 text-xs text-slate-200 focus:outline-none focus:border-cyan-500"
              >
                <option value="">All Brands</option>
                {MANUFACTURERS.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
            </div>

            <div className="max-h-56 overflow-y-auto space-y-1.5 pr-1">
              {filteredCatalog.map((item) => {
                const selected =
                  !form.isCustomModel &&
                  form.manufacturer === item.manufacturer &&
                  form.model === item.model;
                return (
                  <button
                    key={item.id}
                    type="button"
                    data-testid={`catalog-item-${item.id}`}
                    onClick={() => handleSelectCatalogModel(item)}
                    className={`w-full text-left px-3 py-2 rounded-xl border transition-colors flex items-center justify-between ${
                      selected
                        ? 'bg-cyan-950/50 border-cyan-500 text-white'
                        : 'bg-slate-950/60 border-slate-800/80 text-slate-300 hover:border-slate-700'
                    }`}
                  >
                    <div>
                      <div className="text-sm font-semibold">
                        {item.manufacturer} {item.model}
                      </div>
                      <div className="text-[11px] text-slate-400">{item.category}</div>
                    </div>
                    {selected && <Check className="w-4 h-4 text-cyan-400" />}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Visual Preview & Photo Upload */}
          <div className="cockpit-glass rounded-2xl p-4 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-mono-tech uppercase tracking-wider text-slate-300">
                Cockpit Background Preview
              </span>
              <span
                className="w-4 h-4 rounded-full border border-white/20"
                style={{ backgroundColor: form.accentHex }}
              />
            </div>

            <div className="h-44 rounded-xl bg-slate-950/90 border border-slate-800 flex items-center justify-center overflow-hidden p-3">
              {form.customPhotoUrl ? (
                <img
                  src={form.customPhotoUrl}
                  alt="Uploaded motorcycle"
                  className="max-h-full max-w-full object-contain"
                />
              ) : (
                <MotorcycleSilhouetteSvg
                  silhouetteKey={form.silhouetteKey}
                  accentHex={form.accentHex}
                />
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="px-3 py-2 rounded-lg border border-slate-700 hover:border-cyan-500 bg-slate-900 text-xs text-slate-200 inline-flex items-center gap-2 cursor-pointer">
                <Upload className="w-3.5 h-3.5 text-cyan-400" />
                {uploading ? 'Uploading...' : 'Upload Real Motorcycle Photo'}
                <input
                  type="file"
                  accept="image/*"
                  onChange={handlePhotoUpload}
                  className="hidden"
                />
              </label>
              {form.customPhotoUrl && (
                <button
                  type="button"
                  onClick={() => setForm((p) => ({ ...p, customPhotoUrl: null }))}
                  className="text-xs text-slate-400 hover:text-red-400"
                >
                  Remove Photo
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Right: Registration Details Form */}
        <form
          onSubmit={handleSubmit}
          className="lg:col-span-7 cockpit-glass rounded-2xl p-5 space-y-4"
        >
          <div className="text-xs font-mono-tech uppercase tracking-wider text-cyan-400">
            2. Rider, Specifications &amp; Condition
          </div>

          {error && (
            <div className="p-3 rounded-xl bg-red-950/70 border border-red-500/60 text-xs text-red-200">
              {error}
            </div>
          )}

          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs text-slate-400 mb-1">Rider Name *</label>
              <input
                type="text"
                required
                value={form.riderName}
                onChange={(e) => setForm({ ...form, riderName: e.target.value })}
                placeholder="e.g., Arjun Rao"
                className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-800 text-sm text-white"
                data-testid="input-rider-name"
              />
            </div>

            <div>
              <label className="block text-xs text-slate-400 mb-1">Manufacturer *</label>
              <input
                type="text"
                required
                value={form.manufacturer}
                onChange={(e) => setForm({ ...form, manufacturer: e.target.value })}
                className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-800 text-sm text-white"
                data-testid="input-manufacturer"
              />
            </div>

            <div>
              <label className="block text-xs text-slate-400 mb-1">Model *</label>
              <input
                type="text"
                required
                value={form.model}
                onChange={(e) => setForm({ ...form, model: e.target.value })}
                className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-800 text-sm text-white"
                data-testid="input-model"
              />
            </div>

            <div>
              <label className="block text-xs text-slate-400 mb-1">Variant</label>
              {matchedCatalog && !form.isCustomModel ? (
                <select
                  value={form.variant}
                  onChange={(e) => setForm({ ...form, variant: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-800 text-sm text-white"
                >
                  {matchedCatalog.knownVariants.map((v) => (
                    <option key={v} value={v}>
                      {v}
                    </option>
                  ))}
                  <option value="Custom">Custom</option>
                </select>
              ) : (
                <input
                  type="text"
                  value={form.variant}
                  onChange={(e) => setForm({ ...form, variant: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-800 text-sm text-white"
                />
              )}
            </div>

            <div>
              <label className="block text-xs text-slate-400 mb-1">Manufacturing Year</label>
              <input
                type="number"
                min={1950}
                max={2030}
                value={form.year ?? ''}
                onChange={(e) =>
                  setForm({
                    ...form,
                    year: e.target.value ? Number(e.target.value) : null,
                  })
                }
                className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-800 text-sm text-white"
              />
            </div>

            <div>
              <label className="block text-xs text-slate-400 mb-1">Silhouette Style</label>
              <select
                value={form.silhouetteKey}
                onChange={(e) =>
                  setForm({
                    ...form,
                    silhouetteKey: e.target.value as MotorcycleSilhouetteKey,
                  })
                }
                className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-800 text-sm text-white"
              >
                <option value="sport">Sport / Fairing</option>
                <option value="naked">Naked / Streetfighter</option>
                <option value="cruiser">Roadster / Cruiser</option>
                <option value="adventure">Adventure / Dual-Sport</option>
                <option value="generic">Generic Motorcycle</option>
              </select>
            </div>

            <div>
              <label className="block text-xs text-slate-400 mb-1">Motorcycle Colour</label>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={form.colorName}
                  onChange={(e) => setForm({ ...form, colorName: e.target.value })}
                  className="flex-1 px-3 py-2 rounded-lg bg-slate-950 border border-slate-800 text-sm text-white"
                />
                <input
                  type="color"
                  value={form.accentHex}
                  onChange={(e) => setForm({ ...form, accentHex: e.target.value })}
                  className="w-11 h-9 rounded-lg bg-slate-950 border border-slate-800 cursor-pointer p-0.5"
                  title="Cockpit Accent Colour"
                />
              </div>
              {matchedCatalog && (
                <div className="flex flex-wrap gap-1.5 mt-1.5">
                  {matchedCatalog.paletteOptions.map((opt) => (
                    <button
                      key={opt.name}
                      type="button"
                      onClick={() =>
                        setForm({ ...form, colorName: opt.name, accentHex: opt.hex })
                      }
                      className="text-[10px] px-2 py-0.5 rounded-full border border-slate-700 bg-slate-900 text-slate-300 inline-flex items-center gap-1"
                    >
                      <span
                        className="w-2 h-2 rounded-full"
                        style={{ backgroundColor: opt.hex }}
                      />
                      {opt.name}
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div>
              <label className="block text-xs text-slate-400 mb-1">
                Engine Capacity (cc) — optional
              </label>
              <input
                type="number"
                min={1}
                max={3000}
                placeholder="Unavailable (enter if known)"
                value={form.engineCapacityCc ?? ''}
                onChange={(e) =>
                  setForm({
                    ...form,
                    engineCapacityCc: e.target.value ? Number(e.target.value) : null,
                  })
                }
                className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-800 text-sm text-white placeholder:text-slate-600"
              />
            </div>

            <div>
              <label className="block text-xs text-slate-400 mb-1">Fuel Type</label>
              <select
                value={form.fuelType}
                onChange={(e) =>
                  setForm({ ...form, fuelType: e.target.value as FuelType })
                }
                className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-800 text-sm text-white"
              >
                {FUEL_TYPES.map((f) => (
                  <option key={f} value={f}>
                    {f}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs text-slate-400 mb-1">
                Current Odometer (km)
              </label>
              <input
                type="number"
                min={0}
                value={form.odometerKm}
                onChange={(e) =>
                  setForm({ ...form, odometerKm: Number(e.target.value) || 0 })
                }
                className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-800 text-sm text-white"
              />
            </div>

            <div>
              <label className="block text-xs text-slate-400 mb-1">
                Front Tyre Condition
              </label>
              <select
                value={form.frontTyreCondition}
                onChange={(e) =>
                  setForm({
                    ...form,
                    frontTyreCondition: e.target.value as TyreBrakeCondition,
                  })
                }
                className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-800 text-sm text-white"
              >
                {CONDITIONS.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs text-slate-400 mb-1">
                Rear Tyre Condition
              </label>
              <select
                value={form.rearTyreCondition}
                onChange={(e) =>
                  setForm({
                    ...form,
                    rearTyreCondition: e.target.value as TyreBrakeCondition,
                  })
                }
                className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-800 text-sm text-white"
              >
                {CONDITIONS.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs text-slate-400 mb-1">Brake Condition</label>
              <select
                value={form.brakeCondition}
                onChange={(e) =>
                  setForm({
                    ...form,
                    brakeCondition: e.target.value as TyreBrakeCondition,
                  })
                }
                className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-800 text-sm text-white"
              >
                {CONDITIONS.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs text-slate-400 mb-1">ABS Availability</label>
              <select
                value={form.absAvailable}
                onChange={(e) =>
                  setForm({
                    ...form,
                    absAvailable: e.target.value as FeatureAvailability,
                  })
                }
                className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-800 text-sm text-white"
              >
                {AVAILABILITY.map((a) => (
                  <option key={a} value={a}>
                    {a}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs text-slate-400 mb-1">
                Traction Control Availability
              </label>
              <select
                value={form.tractionControlAvailable}
                onChange={(e) =>
                  setForm({
                    ...form,
                    tractionControlAvailable: e.target.value as FeatureAvailability,
                  })
                }
                className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-800 text-sm text-white"
              >
                {AVAILABILITY.map((a) => (
                  <option key={a} value={a}>
                    {a}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs text-slate-400 mb-1">
                Last Service Date
              </label>
              <input
                type="date"
                value={form.lastServiceDate ?? ''}
                onChange={(e) =>
                  setForm({ ...form, lastServiceDate: e.target.value || null })
                }
                className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-800 text-sm text-white"
              />
            </div>

            <div>
              <label className="block text-xs text-slate-400 mb-1">
                Overall Motorcycle Condition
              </label>
              <select
                value={form.overallCondition}
                onChange={(e) =>
                  setForm({
                    ...form,
                    overallCondition: e.target.value as OverallCondition,
                  })
                }
                className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-800 text-sm text-white"
              >
                {OVERALL_CONDITIONS.map((o) => (
                  <option key={o} value={o}>
                    {o}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="pt-2 flex justify-end gap-3">
            <button
              type="submit"
              disabled={saving}
              className="px-6 py-2.5 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold text-sm transition-colors cursor-pointer disabled:opacity-60"
              data-testid="submit-motorcycle-btn"
            >
              {saving
                ? 'Saving...'
                : editingId
                  ? 'Update Motorcycle Profile'
                  : 'Save & Launch Personalized Cockpit'}
            </button>
          </div>
        </form>
      </div>

      {/* Saved Motorcycle Profiles List */}
      <div className="cockpit-glass rounded-2xl p-5 space-y-3">
        <h2 className="font-display text-sm font-bold uppercase tracking-wider text-slate-200 flex items-center gap-2">
          <Bike className="w-4 h-4 text-cyan-400" />
          Registered Motorcycles ({profiles.length})
        </h2>

        {profiles.length === 0 ? (
          <p className="text-sm text-slate-400">
            No motorcycles saved yet. Complete the registration form above to store your profile in SQLite.
          </p>
        ) : (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {profiles.map((p) => (
              <div
                key={p.id}
                className={`rounded-xl p-4 border transition-colors ${
                  p.isActive
                    ? 'bg-slate-900/90 border-cyan-500/70'
                    : 'bg-slate-950/70 border-slate-800'
                }`}
                data-testid={`profile-card-${p.id}`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="font-semibold text-white">
                      {p.manufacturer} {p.model}
                    </div>
                    <div className="text-xs text-slate-400">
                      {p.variant} • Rider: {p.riderName}
                    </div>
                  </div>
                  <span
                    className="w-3.5 h-3.5 rounded-full shrink-0 mt-1 border border-white/20"
                    style={{ backgroundColor: p.accentHex }}
                  />
                </div>

                <div className="mt-2 text-xs text-slate-400 font-mono-tech flex flex-wrap gap-x-3 gap-y-1">
                  <span>{p.odometerKm.toLocaleString()} km</span>
                  <span>
                    {p.engineCapacityCc ? `${p.engineCapacityCc} cc` : 'cc: Unavailable'}
                  </span>
                  <span>Cond: {p.overallCondition}</span>
                </div>

                <div className="mt-3 pt-2.5 border-t border-slate-800/80 flex items-center justify-between gap-2">
                  {p.isActive ? (
                    <span className="text-[11px] font-mono-tech text-cyan-400 font-semibold">
                      ACTIVE COCKPIT
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => handleActivate(p.id)}
                      className="text-xs px-2.5 py-1 rounded bg-slate-800 hover:bg-cyan-500 hover:text-slate-950 text-slate-200 transition-colors cursor-pointer"
                    >
                      Switch Active
                    </button>
                  )}

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => handleEdit(p)}
                      className="p-1.5 rounded bg-slate-900 hover:bg-slate-800 text-slate-300"
                      title="Edit Profile"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(p.id)}
                      className="p-1.5 rounded bg-slate-900 hover:bg-red-950 text-slate-400 hover:text-red-400"
                      title="Delete Profile"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
