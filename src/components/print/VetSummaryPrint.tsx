import { useState } from 'react';
import { CalendarPlus, Printer, X } from 'lucide-react';
import {
  formatIsoDateTime,
  formatPetAge,
  formatShortDate,
  formatTime12h,
} from '../../lib/dates';
import { FREQUENCY_LABELS } from '../../lib/presets';
import {
  findPastDoses,
  getCourseStatus,
  getSortedTimes,
  getVaccineStatus,
} from '../../lib/schedule';
import { formatWeight, formatWeightDelta, type WeightUnit } from '../../lib/weight';
import type {
  DoseLog,
  Medication,
  Pet,
  Vaccine,
  VaccineStatus,
  WeightLog,
} from '../../types/models';
import { useDialog } from '../../utils/useDialog';
import './VetSummaryPrint.css';

export interface VetSummaryPrintProps {
  isOpen: boolean;
  pets: Pet[];
  vaccines: Vaccine[];
  medications: Medication[];
  /** Newest first. */
  doseLogs: DoseLog[];
  /** Oldest first. */
  weightLogs: WeightLog[];
  weightUnit: WeightUnit;
  todayYmd: string;
  onClose: () => void;
  onExportIcs: (pets: Pet[]) => void;
}

type SheetProps = Omit<VetSummaryPrintProps, 'isOpen'>;

const NONE = 'Not recorded';

const VACCINE_STATUS_TEXT: Record<VaccineStatus, string> = {
  overdue: 'OVERDUE',
  due_soon: 'DUE SOON',
  up_to_date: 'UP TO DATE',
  no_due_date: 'NO DUE DATE',
  unscheduled: 'UNSCHEDULED',
};

const SEX_LABELS: Record<Pet['sex'], string> = {
  female: 'Female',
  male: 'Male',
  unknown: 'Unknown',
};

export function VetSummaryPrint({ isOpen, ...props }: VetSummaryPrintProps) {
  return isOpen ? <VetSheet {...props} /> : null;
}

function VetSheet({ pets, onClose, onExportIcs, ...records }: SheetProps) {
  const dialogRef = useDialog(onClose);
  const [chosenPetId, setChosenPetId] = useState('all');
  const chosenPet = pets.find((pet) => pet.id === chosenPetId);
  const shownPets = chosenPet ? [chosenPet] : pets;
  const choices =
    pets.length > 1 ? [{ id: 'all', name: 'All pets' }, ...pets] : [];
  const selectedId = chosenPet?.id ?? 'all';

  return (
    <section
      ref={dialogRef}
      tabIndex={-1}
      className="vet-print-overlay"
      role="dialog"
      aria-modal="true"
      aria-label="Vet and sitter summary"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="vet-print-toolbar no-print">
        <strong className="vet-print-toolbar__title">
          Vet / Sitter Summary
        </strong>

        <div className="vet-print-toolbar__actions">
          <button
            type="button"
            className="btn-paper vet-print-toolbar__btn"
            onClick={() => onExportIcs(shownPets)}
          >
            <CalendarPlus size={15} aria-hidden="true" />
            <span>Add to calendar</span>
          </button>
          <button
            type="button"
            className="btn-ink vet-print-toolbar__btn"
            data-autofocus
            onClick={() => window.print()}
          >
            <Printer size={15} aria-hidden="true" />
            <span>Print / Save PDF</span>
          </button>
          <button
            type="button"
            className="btn-paper vet-print-toolbar__close"
            aria-label="Close summary"
            onClick={onClose}
          >
            <X size={16} aria-hidden="true" />
          </button>
        </div>

        {choices.length > 0 && (
          <div
            className="vet-print-toolbar__pets"
            role="group"
            aria-label="Pets on the sheet"
          >
            {choices.map((choice) => (
              <button
                key={choice.id}
                type="button"
                className="vet-print-toolbar__pet"
                aria-pressed={choice.id === selectedId}
                onClick={() => setChosenPetId(choice.id)}
              >
                {choice.name}
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="vet-summary-document">
        {shownPets.map((pet) => (
          <PetPage key={pet.id} pet={pet} {...records} />
        ))}
      </div>
    </section>
  );
}

function frequencyText(med: Medication): string {
  if (med.frequency_type !== 'custom_days') {
    return FREQUENCY_LABELS[med.frequency_type];
  }
  const days = Math.max(1, med.custom_interval_days ?? 1);
  return days === 1 ? 'Every day' : `Every ${days} days`;
}

function PetPage({
  pet,
  vaccines,
  medications,
  doseLogs,
  weightLogs,
  weightUnit,
  todayYmd,
}: { pet: Pet } & Omit<SheetProps, 'pets' | 'onClose' | 'onExportIcs'>) {
  const ownVaccines = vaccines.filter((v) => v.pet_id === pet.id);
  const pastIds = findPastDoses(ownVaccines);
  const currentDoses = ownVaccines
    .filter((v) => !pastIds.has(v.id))
    .sort((a, b) =>
      (a.next_due_date ?? '9999').localeCompare(b.next_due_date ?? '9999')
    );
  const pastDoses = ownVaccines
    .filter((v) => pastIds.has(v.id))
    .sort((a, b) => (b.date_given ?? '').localeCompare(a.date_given ?? ''));

  const currentMeds = medications
    .filter((med) => {
      const status = getCourseStatus(med, todayYmd);
      return (
        med.pet_id === pet.id && (status === 'active' || status === 'upcoming')
      );
    })
    .sort((a, b) => a.name.localeCompare(b.name));

  const weights = weightLogs.filter((w) => w.pet_id === pet.id);
  const recentWeights = weights
    .map((log, idx) => ({
      log,
      previous: idx > 0 ? weights[idx - 1] : null,
    }))
    .slice(-5)
    .reverse();
  const latest = recentWeights[0];

  const age = formatPetAge(pet.dob, todayYmd);
  const dob = formatShortDate(pet.dob);

  return (
    <article className="vet-summary-page">
      <header className="vet-page-header">
        <div className="vet-page-header__eyebrow mono">
          <span>VETERINARY &amp; CARE SUMMARY</span>
          <span>Generated {formatShortDate(todayYmd)}</span>
        </div>

        <div className="vet-page-header__main">
          <div>
            <h1 className="vet-page-header__pet-name">{pet.name}</h1>
            <p className="vet-page-header__sub">
              {pet.species.toUpperCase()} · Breed: {pet.breed || NONE}
            </p>
          </div>

          <dl className="vet-page-header__grid mono">
            <div>
              <dt>DOB / AGE</dt>
              <dd>{dob ? `${dob}${age ? ` (${age})` : ''}` : NONE}</dd>
            </div>
            <div>
              <dt>SEX</dt>
              <dd>
                {SEX_LABELS[pet.sex]}
                {pet.neutered ? ' · Spayed / neutered' : ''}
              </dd>
            </div>
            <div>
              <dt>MICROCHIP ID</dt>
              <dd>{pet.microchip_id || NONE}</dd>
            </div>
            <div>
              <dt>VET</dt>
              <dd>{pet.vet_name || NONE}</dd>
            </div>
            <div>
              <dt>VET PHONE</dt>
              <dd>{pet.vet_phone || NONE}</dd>
            </div>
          </dl>
        </div>
      </header>

      <section
        className={`vet-allergies-box${
          pet.allergies.length > 0 ? ' has-allergies' : ''
        }`}
      >
        <span className="vet-allergies-box__title mono">ALLERGIES</span>
        {pet.allergies.length > 0 ? (
          <div className="vet-allergies-box__tags">
            {pet.allergies.map((allergy) => (
              <span key={allergy} className="vet-allergy-pill mono">
                {allergy}
              </span>
            ))}
          </div>
        ) : (
          <span className="vet-allergies-box__none mono">{NONE}</span>
        )}
      </section>

      <section className="vet-section">
        <h2 className="vet-section__title">Current Medications</h2>
        {currentMeds.length === 0 ? (
          <p className="vet-section__empty">{NONE}</p>
        ) : (
          <div className="vet-table-wrap">
            <table className="vet-table">
              <thead>
                <tr className="mono">
                  <th>Medication</th>
                  <th>Dosage</th>
                  <th>Frequency &amp; Times</th>
                  <th>Start / End</th>
                  <th>Last Logged Dose</th>
                  <th>Notes</th>
                </tr>
              </thead>
              <tbody>
                {currentMeds.map((med) => {
                  // Newest first, so the first match is the last dose.
                  const lastDose = doseLogs.find(
                    (log) => log.medication_id === med.id
                  );
                  return (
                    <tr key={med.id}>
                      <td className="vet-table__strong vet-table__text">
                        {med.name}
                        {getCourseStatus(med, todayYmd) === 'upcoming' &&
                          ' (upcoming)'}
                      </td>
                      <td className="mono vet-table__text">
                        {med.dosage || NONE}
                      </td>
                      <td className="mono">
                        {frequencyText(med)} (
                        {getSortedTimes(med).map(formatTime12h).join(', ')})
                      </td>
                      <td className="mono">
                        From {formatShortDate(med.start_date)}
                        <br />
                        {med.end_date
                          ? `To ${formatShortDate(med.end_date)}`
                          : 'No end date'}
                      </td>
                      <td className="mono">
                        {lastDose
                          ? `${lastDose.status.toUpperCase()} · ${formatIsoDateTime(lastDose.logged_at)}`
                          : NONE}
                      </td>
                      <td className="vet-table__text vet-table__notes">
                        {med.notes || NONE}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="vet-section">
        <h2 className="vet-section__title">Vaccination Record</h2>
        {ownVaccines.length === 0 ? (
          <p className="vet-section__empty">{NONE}</p>
        ) : (
          <div className="vet-table-wrap">
            <table className="vet-table">
              <thead>
                <tr className="mono">
                  <th>Vaccine</th>
                  <th>Date Given</th>
                  <th>Next Due</th>
                  <th>Status</th>
                  <th>Clinic / Lot #</th>
                  <th>Notes</th>
                </tr>
              </thead>
              <tbody>
                {[...currentDoses, ...pastDoses].map((vaccine) => {
                  const isPast = pastIds.has(vaccine.id);
                  const clinicLot = [
                    vaccine.clinic,
                    vaccine.lot_number ? `LOT #${vaccine.lot_number}` : '',
                  ]
                    .filter(Boolean)
                    .join(' · ');

                  return (
                    <tr key={vaccine.id}>
                      <td className="vet-table__strong vet-table__text">
                        {vaccine.name}
                      </td>
                      <td className="mono">
                        {vaccine.date_given
                          ? formatShortDate(vaccine.date_given)
                          : NONE}
                      </td>
                      <td className="mono">
                        {isPast
                          ? '—'
                          : vaccine.next_due_date
                            ? formatShortDate(vaccine.next_due_date)
                            : NONE}
                      </td>
                      <td className="mono">
                        {isPast
                          ? 'PAST DOSE'
                          : VACCINE_STATUS_TEXT[
                              getVaccineStatus(vaccine, todayYmd)
                            ]}
                      </td>
                      <td className="mono vet-table__text">
                        {clinicLot || NONE}
                      </td>
                      <td className="vet-table__text vet-table__notes">
                        {vaccine.notes || NONE}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="vet-section">
        <div className="vet-section__head-row">
          <h2 className="vet-section__title">Recent Weight History</h2>
          {latest && (
            <span className="vet-latest-weight mono">
              LATEST: {formatWeight(latest.log.weight_kg, weightUnit)}
              {latest.previous &&
                ` (${formatWeightDelta(latest.previous.weight_kg, latest.log.weight_kg, weightUnit)})`}
            </span>
          )}
        </div>
        {recentWeights.length === 0 ? (
          <p className="vet-section__empty">{NONE}</p>
        ) : (
          <div className="vet-table-wrap">
            <table className="vet-table">
              <thead>
                <tr className="mono">
                  <th>Date</th>
                  <th>Weight</th>
                  <th>Change</th>
                  <th>Note</th>
                </tr>
              </thead>
              <tbody>
                {recentWeights.map(({ log, previous }) => (
                  <tr key={log.id}>
                    <td className="mono">{formatShortDate(log.recorded_at)}</td>
                    <td className="mono vet-table__strong">
                      {formatWeight(log.weight_kg, weightUnit)}
                    </td>
                    <td className="mono">
                      {previous
                        ? formatWeightDelta(
                            previous.weight_kg,
                            log.weight_kg,
                            weightUnit
                          )
                        : 'Baseline'}
                    </td>
                    <td className="vet-table__text vet-table__notes">
                      {log.note || '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="vet-section">
        <h2 className="vet-section__title">Notes</h2>
        {pet.notes ? (
          <p className="vet-clinical-notes">{pet.notes}</p>
        ) : (
          <p className="vet-section__empty">{NONE}</p>
        )}
      </section>
    </article>
  );
}
