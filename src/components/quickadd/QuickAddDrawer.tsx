import { useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { X } from 'lucide-react';
import type { WeightUnit } from '../../lib/weight';
import type { Medication, Pet, Vaccine } from '../../types/models';
import { useBackdropClose } from '../../utils/useBackdropClose';
import { useDialog } from '../../utils/useDialog';
import { ChipField } from './fields';
import { MedForm } from './MedForm';
import { VaccineForm } from './VaccineForm';
import { WeightForm } from './WeightForm';
import './QuickAddDrawer.css';

type QuickAddTab = 'med' | 'vaccine' | 'weight';

export interface QuickAddRequest {
  /** Different for every opening, so each one starts with a clean form. */
  id: number;
  tab: QuickAddTab;
  petId: string;
  vaccine?: Vaccine;
  medication?: Medication;
}

export interface QuickAddDrawerProps {
  request: QuickAddRequest | null;
  pets: Pet[];
  weightUnit: WeightUnit;
  todayYmd: string;
  onClose: () => void;
  onAddPet: () => void;
}

const TABS: Array<{ id: QuickAddTab; label: string }> = [
  { id: 'med', label: 'Med' },
  { id: 'vaccine', label: 'Vaccine' },
  { id: 'weight', label: 'Weight' },
];

function QuickAddPanel({
  request,
  pets,
  weightUnit,
  todayYmd,
  onClose,
  onAddPet,
}: QuickAddDrawerProps & { request: QuickAddRequest }) {
  const prefersReducedMotion = Boolean(useReducedMotion());
  const dialogRef = useDialog(onClose);
  const backdropHandlers = useBackdropClose(onClose);
  const [tab, setTab] = useState<QuickAddTab>(request.tab);
  const [petId, setPetId] = useState(request.petId);

  const { vaccine, medication } = request;
  const isEditing = Boolean(vaccine || medication);
  const pet = pets.find((candidate) => candidate.id === petId);
  const title = medication
    ? 'Edit Medication'
    : vaccine
      ? 'Edit Vaccine'
      : 'Quick-Add Clipboard';
  const formProps = { petId, todayYmd, onClose };

  return (
    <motion.div
      className="clipboard-backdrop no-print"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.16 }}
      {...backdropHandlers}
    >
      <motion.section
        ref={dialogRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className="clipboard-drawer"
        initial={prefersReducedMotion ? false : { y: '100%' }}
        animate={{ y: 0 }}
        exit={prefersReducedMotion ? undefined : { y: '100%' }}
        transition={{ type: 'spring', stiffness: 360, damping: 32 }}
      >
        <div className="clipboard-clasp" aria-hidden="true">
          <div className="clipboard-clasp__plate">
            <div className="clipboard-clasp__rivet" />
            <div className="clipboard-clasp__bar" />
            <div className="clipboard-clasp__rivet" />
          </div>
        </div>

        <div className="clipboard-header">
          <div className="clipboard-header__left">
            {isEditing ? (
              <h2 className="clipboard-header__title">
                {title}
                {pet ? ` · ${pet.name}` : ''}
              </h2>
            ) : (
              <div
                className="clipboard-tabs"
                role="group"
                aria-label="What to add"
              >
                <button
                  type="button"
                  className="clipboard-tab"
                  onClick={onAddPet}
                >
                  Pet
                </button>
                {TABS.map(({ id, label }) => (
                  <button
                    key={id}
                    type="button"
                    aria-pressed={tab === id}
                    className={`clipboard-tab${tab === id ? ' is-active' : ''}`}
                    onClick={() => setTab(id)}
                  >
                    {label}
                  </button>
                ))}
              </div>
            )}
          </div>

          <button
            type="button"
            className="clipboard-close"
            aria-label="Close clipboard"
            onClick={onClose}
          >
            <X size={18} strokeWidth={2} aria-hidden="true" />
          </button>
        </div>

        <div className="clipboard-body">
          {!isEditing && (
            <ChipField
              label="Pet"
              options={pets.map(({ id, name }) => ({ value: id, label: name }))}
              value={petId}
              onChange={setPetId}
            />
          )}
          {!vaccine && (
            <MedForm
              {...formProps}
              hidden={tab !== 'med'}
              editing={medication}
            />
          )}
          {!medication && (
            <VaccineForm
              {...formProps}
              hidden={tab !== 'vaccine'}
              species={pet?.species ?? 'other'}
              editing={vaccine}
            />
          )}
          {!isEditing && (
            <WeightForm
              {...formProps}
              hidden={tab !== 'weight'}
              unit={weightUnit}
            />
          )}
        </div>
      </motion.section>
    </motion.div>
  );
}

export function QuickAddDrawer({ request, ...props }: QuickAddDrawerProps) {
  return (
    <AnimatePresence>
      {request && <QuickAddPanel key={request.id} request={request} {...props} />}
    </AnimatePresence>
  );
}
