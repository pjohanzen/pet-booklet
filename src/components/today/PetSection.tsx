import { useMemo } from 'react';
import { ArrowUpRight, CheckCircle2, Plus } from 'lucide-react';
import { computeTodaySummary } from '../../lib/schedule';
import type { DoseLog, Medication, Pet, Vaccine } from '../../types/models';
import { BlisterDoseCard } from './BlisterDoseCard';
import {
  describeLoggedDoses,
  getStatusPill,
  useOverdueJump,
} from './careSummary';
import { StampedStrip, useVaccineStamps, VaccineDueRow } from './VaccineDue';
import './PetSection.css';

export type PetSubSection = 'vaccines' | 'meds' | 'weight' | 'passport';

export interface PetSectionProps {
  pet: Pet;
  medications: Medication[];
  doseLogs: DoseLog[];
  vaccines: Vaccine[];
  now: Date;
  /** Counts up each time the mascot asks to show the overdue items. */
  overdueJump: number;
  isFirstOverduePet: boolean;
  onCareLogged: () => void;
  onOpenQuickAdd: (tab: 'med' | 'vaccine' | 'weight', petId: string) => void;
  onNavigatePetSection: (petId: string, section: PetSubSection) => void;
}

const SUB_SECTION_LINKS: Array<{ id: PetSubSection; label: string }> = [
  { id: 'vaccines', label: 'Vaccines' },
  { id: 'meds', label: 'Meds' },
  { id: 'weight', label: 'Weight' },
  { id: 'passport', label: 'Passport' },
];

export function PetSection({
  pet,
  medications,
  doseLogs,
  vaccines,
  now,
  overdueJump,
  isFirstOverduePet,
  onCareLogged,
  onOpenQuickAdd,
  onNavigatePetSection,
}: PetSectionProps) {
  const { recent, isSaving, stamp, undo } = useVaccineStamps(onCareLogged);
  const petRecent = useMemo(
    () => recent.filter((entry) => entry.vaccine.pet_id === pet.id),
    [recent, pet.id]
  );
  const sectionRef = useOverdueJump(isFirstOverduePet ? overdueJump : 0);

  const summary = useMemo(
    () => computeTodaySummary([pet], medications, doseLogs, vaccines, now),
    [pet, medications, doseLogs, vaccines, now]
  );
  const statusPill = getStatusPill(summary);
  const isOverdue = statusPill.tone === 'overdue';
  const hasOverdueGroup =
    summary.overdue_vaccines.length > 0 ||
    summary.overdue_medications.length > 0;
  const todayItems = [
    ...summary.today_medications,
    ...summary.resolved_medications,
  ];

  return (
    <section
      id={isFirstOverduePet ? 'overdue-anchor' : undefined}
      ref={sectionRef}
      tabIndex={-1}
      className={`pet-section${isOverdue ? ' pet-section--overdue' : ''}${
        isOverdue && overdueJump > 0 ? ' is-highlighted' : ''
      }`}
      data-pet-id={pet.id}
      aria-labelledby={`pet-section-heading-${pet.id}`}
    >
      <header className="pet-section__header">
        <div className="pet-section__identity">
          <div className="pet-section__name-row">
            <h2
              id={`pet-section-heading-${pet.id}`}
              className="pet-section__name"
            >
              {pet.name}
            </h2>
            {pet.allergies.length > 0 && (
              <span className="pet-section__allergy mono">
                ALLERGY: {pet.allergies.join(', ')}
              </span>
            )}
          </div>
          <p className="pet-section__sub mono">
            {pet.species.toUpperCase()}
            {pet.breed ? ` · ${pet.breed}` : ''}
          </p>
        </div>

        <div className="pet-section__header-right">
          <span
            className={`pet-section__status mono pet-section__status--${statusPill.tone}`}
          >
            {statusPill.label}
          </span>
        </div>
      </header>

      <div className="pet-section__body">
        <StampedStrip
          recent={petRecent}
          disabled={isSaving}
          onUndo={undo}
        />

        {hasOverdueGroup && (
          <div className="pet-section__group pet-section__group--overdue">
            <span className="pet-section__group-label mono">Overdue Care</span>
            {summary.overdue_vaccines.map((item) => (
              <VaccineDueRow
                key={item.vaccine.id}
                item={item}
                disabled={isSaving}
                onStamp={stamp}
              />
            ))}
            {summary.overdue_medications.map((item) => (
              <BlisterDoseCard
                key={item.medication.id}
                item={item}
                showPetBadge={false}
                onDoseGiven={onCareLogged}
              />
            ))}
          </div>
        )}

        {todayItems.length > 0 && (
          <div className="pet-section__group">
            <span className="pet-section__group-label mono">
              Today&apos;s Meds &amp; Preventatives
            </span>
            {todayItems.map((item) => (
              <BlisterDoseCard
                key={`${item.medication.id}-${item.slots[0]?.date_ymd}`}
                item={item}
                showPetBadge={false}
                onDoseGiven={onCareLogged}
              />
            ))}
          </div>
        )}

        {summary.due_soon_vaccines.length > 0 && (
          <div className="pet-section__group pet-section__group--due-soon">
            <span className="pet-section__group-label mono">
              Vaccines Due Soon
            </span>
            {summary.due_soon_vaccines.map((item) => (
              <VaccineDueRow
                key={item.vaccine.id}
                item={item}
                disabled={isSaving}
                onStamp={stamp}
              />
            ))}
          </div>
        )}

        {statusPill.tone === 'all_clear' && (
          <div className="pet-section__clear-banner">
            <span className="pet-section__clear-badge mono">
              <CheckCircle2 size={14} strokeWidth={2.1} aria-hidden="true" />
              <span>ALL CLEAR</span>
            </span>
            <p className="pet-section__clear-copy">
              {summary.completed_today_count > 0
                ? `${describeLoggedDoses(summary.completed_today_count)} No overdue or pending items.`
                : 'No overdue vaccines, upcoming boosters, or pending doses scheduled today.'}
            </p>
          </div>
        )}
      </div>

      <footer className="pet-section__footer">
        <div className="pet-section__quick-actions">
          <button
            type="button"
            className="btn-paper pet-section__quick-btn"
            aria-label={`Schedule Med for ${pet.name}`}
            onClick={() => onOpenQuickAdd('med', pet.id)}
          >
            <Plus size={13} strokeWidth={2} aria-hidden="true" />
            <span>Schedule Med</span>
          </button>
          <button
            type="button"
            className="btn-paper pet-section__quick-btn"
            aria-label={`Add Vaccine for ${pet.name}`}
            onClick={() => onOpenQuickAdd('vaccine', pet.id)}
          >
            <Plus size={13} strokeWidth={2} aria-hidden="true" />
            <span>Add Vaccine</span>
          </button>
          <button
            type="button"
            className="btn-paper pet-section__quick-btn"
            aria-label={`Log Weight for ${pet.name}`}
            onClick={() => onOpenQuickAdd('weight', pet.id)}
          >
            <Plus size={13} strokeWidth={2} aria-hidden="true" />
            <span>Log Weight</span>
          </button>
        </div>

        <nav
          className="pet-section__nav-links"
          aria-label={`${pet.name} booklet sections`}
        >
          {SUB_SECTION_LINKS.map((link) => (
            <button
              key={link.id}
              type="button"
              className="pet-section__nav-link mono"
              onClick={() => onNavigatePetSection(pet.id, link.id)}
            >
              <span>{link.label}</span>
              <ArrowUpRight size={12} strokeWidth={2} aria-hidden="true" />
            </button>
          ))}
        </nav>
      </footer>
    </section>
  );
}
