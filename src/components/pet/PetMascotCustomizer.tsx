import { RefreshCw } from 'lucide-react';
import type {
  PetMascotAppearance,
  PetMascotArchetype,
  PetMascotPattern,
} from '../../types/models';
import { useCustomMascotManifest } from '../../utils/customMascotManifest';
import {
  coercePatternForArchetype,
  isTricolorPattern,
  normalizeMascotAppearance,
} from '../../utils/samplePetPhotoColors';
import { CustomPetMascot } from '../CustomPetMascot';
import { TortieMascot } from '../TortieMascot';
import './PetMascotCustomizer.css';

export interface PetMascotCustomizerProps {
  value: PetMascotAppearance;
  hasPhoto: boolean;
  isSampling?: boolean;
  napMode: boolean;
  onChange: (next: PetMascotAppearance) => void;
  onResample: () => void;
}

const ARCHETYPE_ORDER: PetMascotArchetype[] = [
  'cat',
  'dog-pointy',
  'dog-floppy',
  'dog-fluffy',
];

const PATTERN_LABELS: Record<PetMascotPattern, string> = {
  solid: 'Solid',
  tabby: 'Tabby',
  tuxedo: 'Tuxedo',
  tortie: 'Tortie',
  calico: 'Calico',
  siamese: 'Siamese',
  bicolor: 'Bicolor',
  spotted: 'Spotted',
  'tan-points': 'Tan Points',
  patched: 'Patched',
};

const COAT_SWATCHES: Array<{ hex: string; label: string }> = [
  { hex: '#1A1918', label: 'Ink Black' },
  { hex: '#43403D', label: 'Charcoal' },
  { hex: '#8C8781', label: 'Warm Gray' },
  { hex: '#EAE0CC', label: 'Cream' },
  { hex: '#F7F4EE', label: 'White' },
  { hex: '#D58830', label: 'Caramel' },
  { hex: '#C86D3B', label: 'Ginger' },
  { hex: '#6B442A', label: 'Chocolate' },
];

const EYE_SWATCHES: Array<{ hex: string; label: string }> = [
  { hex: '#E09F3E', label: 'Amber' },
  { hex: '#5B8A67', label: 'Sage' },
  { hex: '#5C8EB3', label: 'Sky' },
  { hex: '#3B281E', label: 'Espresso' },
];

export function PetMascotCustomizer({
  value,
  hasPhoto,
  isSampling = false,
  napMode,
  onChange,
  onResample,
}: PetMascotCustomizerProps) {
  const { manifest } = useCustomMascotManifest();
  const normalized = normalizeMascotAppearance(value, value.species);
  const archetypeSpec = manifest.archetypes[normalized.archetype];
  const allowedPatterns = archetypeSpec?.patterns ?? ['solid'];
  const showTertiary = isTricolorPattern(normalized.pattern);

  const update = (patch: Partial<PetMascotAppearance>) => {
    onChange({
      ...normalized,
      ...patch,
      source: patch.source ?? 'manual',
    });
  };

  return (
    <div className="mascot-customizer">
      <div className="mascot-customizer__top">
        <span className="mascot-customizer__heading">Page Mascot</span>
        <div className="mascot-customizer__mode-toggle" role="group" aria-label="Page mascot mode">
          <button
            type="button"
            className={`mascot-customizer__mode-btn${
              normalized.mode === 'custom' ? ' is-active' : ''
            }`}
            aria-pressed={normalized.mode === 'custom'}
            onClick={() => onChange({ ...normalized, mode: 'custom' })}
          >
            Custom Companion
          </button>
          <button
            type="button"
            className={`mascot-customizer__mode-btn${
              normalized.mode === 'default_tortie' ? ' is-active' : ''
            }`}
            aria-pressed={normalized.mode === 'default_tortie'}
            onClick={() => onChange({ ...normalized, mode: 'default_tortie' })}
          >
            App Mascot (Tortie)
          </button>
        </div>
      </div>

      <div className="mascot-customizer__stage">
        <div className="mascot-customizer__badges">
          {normalized.mode === 'custom' && normalized.source === 'photo_sampled' && (
            <span className="mascot-customizer__sampled-badge mono">
              SAMPLED FROM PHOTO
            </span>
          )}
          {hasPhoto && (
            <button
              type="button"
              className="btn-paper mascot-customizer__resample-btn mono"
              disabled={isSampling}
              onClick={onResample}
            >
              <RefreshCw size={12} aria-hidden="true" />
              <span>{isSampling ? 'Sampling...' : 'Match photo again'}</span>
            </button>
          )}
        </div>

        <div className="mascot-customizer__perch">
          {normalized.mode === 'custom' ? (
            <CustomPetMascot appearance={normalized} state="due_soon" napMode={napMode} />
          ) : (
            <TortieMascot state="due_soon" napMode={napMode} assetBasePath="/mascot" />
          )}
        </div>
        <div className="mascot-customizer__baseline" aria-hidden="true" />
      </div>

      {normalized.mode === 'custom' && (
        <div className="mascot-customizer__controls">
          <div className="mascot-customizer__row">
            <span className="mascot-customizer__label mono">Body shape</span>
            <div className="mascot-customizer__chips">
              {ARCHETYPE_ORDER.map((archId) => {
                const label = manifest.archetypes[archId]?.label ?? archId;
                return (
                  <button
                    key={archId}
                    type="button"
                    aria-pressed={normalized.archetype === archId}
                    className={`mascot-customizer__chip${
                      normalized.archetype === archId ? ' is-selected' : ''
                    }`}
                    onClick={() => {
                      const nextAllowed = manifest.archetypes[archId]?.patterns ?? ['solid'];
                      const coerced = coercePatternForArchetype(normalized.pattern, archId);
                      const nextPattern = nextAllowed.includes(coerced)
                        ? coerced
                        : (nextAllowed[0] ?? 'solid');
                      update({
                        archetype: archId,
                        pattern: nextPattern,
                      });
                    }}
                  >
                    {label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="mascot-customizer__row">
            <span className="mascot-customizer__label mono">Pattern</span>
            <div className="mascot-customizer__chips">
              {allowedPatterns.map((pat) => (
                <button
                  key={pat}
                  type="button"
                  aria-pressed={normalized.pattern === pat}
                  className={`mascot-customizer__chip${
                    normalized.pattern === pat ? ' is-selected' : ''
                  }`}
                  onClick={() => update({ pattern: pat })}
                >
                  {PATTERN_LABELS[pat] ?? pat}
                </button>
              ))}
              <button
                type="button"
                aria-pressed={normalized.hasForeheadBlaze}
                className={`mascot-customizer__chip${
                  normalized.hasForeheadBlaze ? ' is-selected' : ''
                }`}
                onClick={() => update({ hasForeheadBlaze: !normalized.hasForeheadBlaze })}
              >
                Forehead blaze
              </button>
            </div>
          </div>

          <div className="mascot-customizer__row">
            <span className="mascot-customizer__label mono">Primary Coat</span>
            <div className="mascot-customizer__swatches">
              {COAT_SWATCHES.map((sw) => (
                <button
                  key={`p-${sw.hex}`}
                  aria-pressed={normalized.primaryColor.toUpperCase() === sw.hex}
                  type="button"
                  title={sw.label}
                  aria-label={`Primary coat ${sw.label}`}
                  className={`mascot-customizer__swatch${
                    normalized.primaryColor.toUpperCase() === sw.hex ? ' is-selected' : ''
                  }`}
                  style={{ backgroundColor: sw.hex }}
                  onClick={() => update({ primaryColor: sw.hex })}
                />
              ))}
              <label className="mascot-customizer__picker" title="Custom primary coat color">
                <input
                  type="color"
                  value={normalized.primaryColor}
                  onChange={(e) => update({ primaryColor: e.target.value.toUpperCase() })}
                  aria-label="Custom primary coat hex"
                />
                <span className="mono">{normalized.primaryColor}</span>
              </label>
            </div>
          </div>

          {normalized.pattern !== 'solid' && (
            <div className="mascot-customizer__row">
              <span className="mascot-customizer__label mono">Secondary Coat</span>
              <div className="mascot-customizer__swatches">
                {COAT_SWATCHES.map((sw) => (
                  <button
                    key={`s-${sw.hex}`}
                    aria-pressed={normalized.secondaryColor.toUpperCase() === sw.hex}
                    type="button"
                    title={sw.label}
                    aria-label={`Secondary coat ${sw.label}`}
                    className={`mascot-customizer__swatch${
                      normalized.secondaryColor.toUpperCase() === sw.hex ? ' is-selected' : ''
                    }`}
                    style={{ backgroundColor: sw.hex }}
                    onClick={() => update({ secondaryColor: sw.hex })}
                  />
                ))}
                <label className="mascot-customizer__picker" title="Custom secondary coat color">
                  <input
                    type="color"
                    value={normalized.secondaryColor}
                    onChange={(e) => update({ secondaryColor: e.target.value.toUpperCase() })}
                    aria-label="Custom secondary coat hex"
                  />
                  <span className="mono">{normalized.secondaryColor}</span>
                </label>
              </div>
            </div>
          )}

          {showTertiary && (
            <div className="mascot-customizer__row">
              <span className="mascot-customizer__label mono">Third coat colour</span>
              <div className="mascot-customizer__swatches">
                {COAT_SWATCHES.map((sw) => (
                  <button
                    key={`t-${sw.hex}`}
                    aria-pressed={(normalized.tertiaryColor ?? '#F7F4EE').toUpperCase() === sw.hex}
                    type="button"
                    title={sw.label}
                    aria-label={`Third coat ${sw.label}`}
                    className={`mascot-customizer__swatch${
                      (normalized.tertiaryColor ?? '#F7F4EE').toUpperCase() === sw.hex
                        ? ' is-selected'
                        : ''
                    }`}
                    style={{ backgroundColor: sw.hex }}
                    onClick={() => update({ tertiaryColor: sw.hex })}
                  />
                ))}
                <label className="mascot-customizer__picker" title="Custom third coat colour">
                  <input
                    type="color"
                    value={normalized.tertiaryColor ?? '#F7F4EE'}
                    onChange={(e) => update({ tertiaryColor: e.target.value.toUpperCase() })}
                    aria-label="Custom third coat colour hex"
                  />
                  <span className="mono">{normalized.tertiaryColor ?? '#F7F4EE'}</span>
                </label>
              </div>
            </div>
          )}

          <div className="mascot-customizer__row">
            <span className="mascot-customizer__label mono">Eyes</span>
            <div className="mascot-customizer__swatches">
              {EYE_SWATCHES.map((sw) => (
                <button
                  key={`e-${sw.hex}`}
                  aria-pressed={normalized.eyeColor.toUpperCase() === sw.hex}
                  type="button"
                  title={sw.label}
                  aria-label={`Eye color ${sw.label}`}
                  className={`mascot-customizer__swatch${
                    normalized.eyeColor.toUpperCase() === sw.hex ? ' is-selected' : ''
                  }`}
                  style={{ backgroundColor: sw.hex }}
                  onClick={() => update({ eyeColor: sw.hex })}
                />
              ))}
              <label className="mascot-customizer__picker" title="Custom eye color">
                <input
                  type="color"
                  value={normalized.eyeColor}
                  onChange={(e) => update({ eyeColor: e.target.value.toUpperCase() })}
                  aria-label="Custom eye color hex"
                />
                <span className="mono">{normalized.eyeColor}</span>
              </label>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
