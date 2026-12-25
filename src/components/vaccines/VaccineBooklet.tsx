import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import {
  CalendarPlus,
  Edit3,
  FileImage,
  Plus,
  Stamp,
  Trash2,
  X,
} from 'lucide-react';
import { deleteVaccine } from '../../db/hooks';
import { formatShortDate, formatStampDate } from '../../lib/dates';
import {
  downloadIcsFile,
  generateCareScheduleIcs,
  generateVaccineIcs,
} from '../../lib/ics';
import { findPastDoses, getVaccineStatus } from '../../lib/schedule';
import type { Pet, Vaccine, VaccineStatus } from '../../types/models';
import { useBackdropClose } from '../../utils/useBackdropClose';
import { useDialog } from '../../utils/useDialog';
import { useSaver } from '../layout/Notice';
import { StampedStrip, useVaccineStamps } from '../today/VaccineDue';
import './VaccineBooklet.css';

export interface VaccineBookletProps {
  vaccines: Vaccine[];
  pets: Pet[];
  todayYmd: string;
  showPetBadges: boolean;
  onAddVaccine: () => void;
  onEditVaccine: (vaccine: Vaccine) => void;
  onVaccineStamped: () => void;
}

const STATUS_ORDER: Record<VaccineStatus, number> = {
  overdue: 0,
  due_soon: 1,
  up_to_date: 2,
  no_due_date: 3,
  unscheduled: 4,
};

const STATUS_LABELS: Record<VaccineStatus, string> = {
  overdue: 'OVERDUE',
  due_soon: 'DUE SOON',
  up_to_date: 'UP TO DATE',
  no_due_date: 'NO DUE DATE',
  unscheduled: 'UNSCHEDULED',
};

interface Sticker {
  src: string;
  title: string;
}

function StickerLightbox({
  sticker,
  onClose,
}: {
  sticker: Sticker;
  onClose: () => void;
}) {
  const dialogRef = useDialog(onClose);
  const backdropHandlers = useBackdropClose(onClose);

  return (
    <div className="vaccine-lightbox-backdrop" {...backdropHandlers}>
      <section
        ref={dialogRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-label={`Sticker photo: ${sticker.title}`}
        className="vaccine-lightbox sheet-card"
      >
        <header className="vaccine-lightbox__header">
          <span className="vaccine-lightbox__title">{sticker.title}</span>
          <button
            type="button"
            className="vaccine-lightbox__close"
            aria-label={`Close sticker photo of ${sticker.title}`}
            data-autofocus
            onClick={onClose}
          >
            <X size={16} aria-hidden="true" />
          </button>
        </header>
        <div className="vaccine-lightbox__body">
          <img
            src={sticker.src}
            alt={sticker.title}
            className="vaccine-lightbox__img"
          />
        </div>
      </section>
    </div>
  );
}

/** Edit and delete for one record, with the delete confirmed in place. */
function RecordActions({
  vaccine,
  label,
  onEdit,
  onDeleted,
  children,
}: {
  vaccine: Vaccine;
  /** Names the record for screen readers. */
  label: string;
  onEdit: (vaccine: Vaccine) => void;
  /** Called after the record was deleted, so focus can go somewhere sensible. */
  onDeleted: () => void;
  children?: ReactNode;
}) {
  const { isSaving, save } = useSaver();
  const [isConfirming, setIsConfirming] = useState(false);
  // Focus goes back to the row's Delete button after "Cancel".
  const [keptId, setKeptId] = useState<string | null>(null);

  const handleDelete = async () => {
    const saved = await save(() => deleteVaccine(vaccine.id));
    if (saved) onDeleted();
  };

  return (
    <div className="vaccine-card__row-actions">
      {children}
      <button
        type="button"
        className="btn-paper vaccine-row-btn"
        aria-label={`Edit ${label}`}
        onClick={() => onEdit(vaccine)}
      >
        <Edit3 size={13} aria-hidden="true" />
        <span>Edit</span>
      </button>

      {isConfirming ? (
        <div className="vaccine-delete-confirm">
          <button
            type="button"
            className="vaccine-delete-confirm__yes mono"
            disabled={isSaving}
            aria-label={`Confirm delete of ${label}`}
            onClick={() => void handleDelete()}
          >
            Confirm
          </button>
          <button
            type="button"
            className="vaccine-delete-confirm__no mono"
            aria-label={`Cancel delete of ${label}`}
            autoFocus
            onClick={() => {
              setKeptId(vaccine.id);
              setIsConfirming(false);
            }}
          >
            Cancel
          </button>
        </div>
      ) : (
        <button
          type="button"
          className="btn-paper vaccine-row-btn vaccine-row-btn--danger"
          aria-label={`Delete ${label}`}
          autoFocus={keptId === vaccine.id}
          onClick={() => setIsConfirming(true)}
        >
          <Trash2 size={13} aria-hidden="true" />
          <span>Delete</span>
        </button>
      )}
    </div>
  );
}

export function VaccineBooklet({
  vaccines,
  pets,
  todayYmd,
  showPetBadges,
  onAddVaccine,
  onEditVaccine,
  onVaccineStamped,
}: VaccineBookletProps) {
  const prefersReducedMotion = Boolean(useReducedMotion());
  const { recent, isSaving, stamp, undo } = useVaccineStamps(onVaccineStamped);
  const [sticker, setSticker] = useState<Sticker | null>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const pastRef = useRef<HTMLDetailsElement>(null);
  const focusHeading = () => headingRef.current?.focus();

  const petById = useMemo(() => new Map(pets.map((p) => [p.id, p])), [pets]);
  const shownPetIds = useMemo(
    () => new Set(vaccines.map((vaccine) => vaccine.pet_id)),
    [vaccines]
  );
  const shownRecent = useMemo(
    () => recent.filter((entry) => shownPetIds.has(entry.vaccine.pet_id)),
    [recent, shownPetIds]
  );

  const pastIds = useMemo(() => findPastDoses(vaccines), [vaccines]);
  const currentRecords = useMemo(
    () =>
      vaccines
        .filter((vaccine) => !pastIds.has(vaccine.id))
        .map((vaccine) => ({
          vaccine,
          status: getVaccineStatus(vaccine, todayYmd),
        }))
        .sort(
          (a, b) =>
            STATUS_ORDER[a.status] - STATUS_ORDER[b.status] ||
            (a.vaccine.next_due_date ?? '9999').localeCompare(
              b.vaccine.next_due_date ?? '9999'
            ) ||
            b.vaccine.created_at.localeCompare(a.vaccine.created_at)
        ),
    [vaccines, pastIds, todayYmd]
  );

  const pastDoses = useMemo(
    () =>
      vaccines
        .filter((vaccine) => pastIds.has(vaccine.id))
        .sort((a, b) =>
          (b.date_given ?? '').localeCompare(a.date_given ?? '')
        ),
    [vaccines, pastIds]
  );

  const hasPastDoses = pastDoses.length > 0;

  // Printed records include past doses even when the list is closed on screen.
  useEffect(() => {
    const details = pastRef.current;
    if (!details) return;
    let wasOpen = details.open;
    const openForPrint = () => {
      wasOpen = details.open;
      details.open = true;
    };
    const restoreAfterPrint = () => {
      details.open = wasOpen;
    };
    window.addEventListener('beforeprint', openForPrint);
    window.addEventListener('afterprint', restoreAfterPrint);
    return () => {
      window.removeEventListener('beforeprint', openForPrint);
      window.removeEventListener('afterprint', restoreAfterPrint);
    };
  }, [hasPastDoses]);

  const canExport = currentRecords.some(
    ({ vaccine }) => vaccine.next_due_date && petById.has(vaccine.pet_id)
  );

  const handleStamp = async (vaccine: Vaccine) => {
    const saved = await stamp(vaccine);
    if (saved) focusHeading();
  };

  const handleExportAllIcs = () => {
    const ics = generateCareScheduleIcs(pets, vaccines, []);
    if (ics) downloadIcsFile(['pet-vaccines-schedule'], ics);
  };

  const handleExportSingleIcs = (pet: Pet, vaccine: Vaccine) => {
    const ics = generateVaccineIcs(pet, vaccine);
    if (ics) downloadIcsFile([pet.name, vaccine.name], ics);
  };

  const renderPetBadge = (pet: Pet | undefined) =>
    showPetBadges &&
    pet && <span className="vaccine-card__pet-badge">{pet.name}</span>;

  const describe = (vaccine: Vaccine, pet: Pet | undefined) =>
    showPetBadges && pet ? `${vaccine.name} for ${pet.name}` : vaccine.name;

  const renderStickerButton = (vaccine: Vaccine, pet: Pet | undefined) => {
    const src = vaccine.document_photo;
    if (!src) return null;
    return (
      <button
        type="button"
        className="vaccine-thumb-btn"
        onClick={() =>
          setSticker({
            src,
            title: `${pet ? `${pet.name} — ` : ''}${vaccine.name}`,
          })
        }
        aria-label={`View sticker photo of ${describe(vaccine, pet)}`}
      >
        <img src={src} alt="" className="vaccine-thumb-btn__img" />
        <span className="vaccine-thumb-btn__label mono">
          <FileImage size={12} aria-hidden="true" />
          <span>Sticker</span>
        </span>
      </button>
    );
  };

  return (
    <div className="vaccine-booklet">
      <header className="vaccine-booklet__header">
        <div className="vaccine-booklet__title-group">
          <h2
            ref={headingRef}
            tabIndex={-1}
            className="vaccine-booklet__title"
          >
            Vaccination Booklet
          </h2>
          <span className="vaccine-booklet__count mono">
            {vaccines.length} RECORD{vaccines.length === 1 ? '' : 'S'}
          </span>
        </div>

        <div className="vaccine-booklet__header-actions">
          {canExport && (
            <button
              type="button"
              className="btn-paper vaccine-booklet__action-btn"
              onClick={handleExportAllIcs}
              title="Add scheduled vaccine due dates to calendar"
            >
              <CalendarPlus size={15} strokeWidth={1.9} aria-hidden="true" />
              <span>Add to calendar</span>
            </button>
          )}
          <button
            type="button"
            className="btn-ink vaccine-booklet__action-btn"
            onClick={onAddVaccine}
          >
            <Plus size={15} strokeWidth={2.1} aria-hidden="true" />
            <span>Add Vaccine</span>
          </button>
        </div>
      </header>

      <StampedStrip recent={shownRecent} disabled={isSaving} onUndo={undo} />

      {vaccines.length === 0 ? (
        <div className="vaccine-empty sheet-card">
          <p className="vaccine-empty__title">No vaccination records yet</p>
          <p className="vaccine-empty__copy">
            Log core vaccines, boosters, and deworming dates with clinic lot
            stickers and calendar due reminders.
          </p>
          <button type="button" className="btn-ink" onClick={onAddVaccine}>
            <Plus size={15} strokeWidth={2.1} aria-hidden="true" />
            <span>Add First Vaccine</span>
          </button>
        </div>
      ) : (
        <ul className="vaccine-list">
          {currentRecords.map(({ vaccine, status }) => {
            const pet = petById.get(vaccine.pet_id);
            const needsImmediateStamp =
              status === 'overdue' ||
              status === 'due_soon' ||
              !vaccine.date_given;
            const stampLabel = needsImmediateStamp
              ? 'Stamp Given'
              : 'Stamp Booster';
            const isJustStamped = shownRecent.some(
              (entry) => entry.vaccine.id === vaccine.id
            );

            return (
              <li
                key={vaccine.id}
                className={`vaccine-card vaccine-card--${status}`}
              >
                <div className="vaccine-card__top">
                  <div className="vaccine-card__heading">
                    <div className="vaccine-card__badges">
                      {renderPetBadge(pet)}
                      <span
                        className={`vaccine-card__status-tag vaccine-card__status-tag--${status} mono`}
                      >
                        {STATUS_LABELS[status]}
                      </span>
                    </div>
                    <h3 className="vaccine-card__name">{vaccine.name}</h3>
                  </div>

                  {vaccine.date_given && (
                    <motion.div
                      key={vaccine.date_given}
                      className="vaccine-stamp mono"
                      initial={
                        isJustStamped && !prefersReducedMotion
                          ? { scale: 1.55, rotate: -6, opacity: 0.2 }
                          : false
                      }
                      animate={{ scale: 1, rotate: -3, opacity: 1 }}
                      transition={{
                        type: 'spring',
                        stiffness: 420,
                        damping: 20,
                      }}
                    >
                      GIVEN · {formatStampDate(vaccine.date_given)}
                    </motion.div>
                  )}
                </div>

                <dl className="vaccine-card__meta mono">
                  <div className="vaccine-card__meta-item">
                    <dt>GIVEN:</dt>
                    <dd>
                      {vaccine.date_given
                        ? formatShortDate(vaccine.date_given)
                        : 'Not yet stamped'}
                    </dd>
                  </div>
                  <div className="vaccine-card__meta-item">
                    <dt>NEXT DUE:</dt>
                    <dd>
                      {vaccine.next_due_date
                        ? formatShortDate(vaccine.next_due_date)
                        : 'Unscheduled'}
                    </dd>
                  </div>
                  {vaccine.clinic && (
                    <div className="vaccine-card__meta-item">
                      <dt>CLINIC:</dt>
                      <dd>{vaccine.clinic}</dd>
                    </div>
                  )}
                  {vaccine.lot_number && (
                    <div className="vaccine-card__meta-item">
                      <dt>LOT #:</dt>
                      <dd>{vaccine.lot_number}</dd>
                    </div>
                  )}
                </dl>

                {vaccine.notes && (
                  <p className="vaccine-card__notes">{vaccine.notes}</p>
                )}

                <div className="vaccine-card__footer">
                  <div className="vaccine-card__primary-actions">
                    {vaccine.date_given !== todayYmd && (
                      <button
                        type="button"
                        className={
                          needsImmediateStamp
                            ? 'btn-ink vaccine-card__stamp-btn'
                            : 'btn-paper vaccine-card__stamp-btn'
                        }
                        disabled={isSaving}
                        aria-label={`${stampLabel}: ${describe(vaccine, pet)}`}
                        onClick={() => void handleStamp(vaccine)}
                      >
                        <Stamp size={14} strokeWidth={2} aria-hidden="true" />
                        <span>{stampLabel}</span>
                      </button>
                    )}
                    {renderStickerButton(vaccine, pet)}
                  </div>

                  <RecordActions
                    vaccine={vaccine}
                    label={describe(vaccine, pet)}
                    onEdit={onEditVaccine}
                    onDeleted={focusHeading}
                  >
                    {pet && vaccine.next_due_date && (
                      <button
                        type="button"
                        className="btn-paper vaccine-row-btn mono"
                        onClick={() => handleExportSingleIcs(pet, vaccine)}
                        aria-label={`Add ${describe(vaccine, pet)} reminder to calendar`}
                        title="Add to calendar"
                      >
                        <CalendarPlus size={13} aria-hidden="true" />
                        <span>Add to calendar</span>
                      </button>
                    )}
                  </RecordActions>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {hasPastDoses && (
        <details ref={pastRef} className="vaccine-past">
          <summary className="vaccine-past__summary mono">
            Past doses ({pastDoses.length})
          </summary>
          <ul className="vaccine-past__list">
            {pastDoses.map((vaccine) => {
              const pet = petById.get(vaccine.pet_id);
              return (
                <li key={vaccine.id} className="vaccine-past__item">
                  <div className="vaccine-past__info">
                    <div className="vaccine-card__badges">
                      <h3 className="vaccine-past__name">{vaccine.name}</h3>
                      {renderPetBadge(pet)}
                    </div>
                    <p className="vaccine-past__meta mono">
                      {[
                        vaccine.date_given
                          ? `GIVEN · ${formatStampDate(vaccine.date_given)}`
                          : `PLANNED FOR ${formatStampDate(vaccine.next_due_date ?? '')}`,
                        vaccine.clinic,
                        vaccine.lot_number ? `LOT # ${vaccine.lot_number}` : '',
                      ]
                        .filter(Boolean)
                        .join(' · ')}
                    </p>
                  </div>
                  <div className="vaccine-card__primary-actions">
                    {renderStickerButton(vaccine, pet)}
                    <RecordActions
                      vaccine={vaccine}
                      label={`${describe(vaccine, pet)}, past dose`}
                      onEdit={onEditVaccine}
                      onDeleted={focusHeading}
                    />
                  </div>
                </li>
              );
            })}
          </ul>
        </details>
      )}

      {sticker && (
        <StickerLightbox sticker={sticker} onClose={() => setSticker(null)} />
      )}
    </div>
  );
}
