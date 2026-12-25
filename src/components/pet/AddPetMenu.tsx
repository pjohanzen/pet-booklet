import type { FormEvent } from 'react';
import { AnimatePresence, motion, useIsPresent, useReducedMotion } from 'framer-motion';
import { X } from 'lucide-react';
import { createPet } from '../../db/hooks';
import { useBackdropClose } from '../../utils/useBackdropClose';
import { useDialog } from '../../utils/useDialog';
import { useSaver } from '../layout/Notice';
import { PetFormFields } from './PetFormFields';
import { usePetForm } from './usePetForm';
import './AddPetMenu.css';

export interface AddPetMenuProps {
  isOpen: boolean;
  napMode: boolean;
  todayYmd: string;
  onClose: () => void;
  onPetCreated: () => void;
}

function AddPetPanel({
  napMode,
  todayYmd,
  onClose,
  onPetCreated,
}: Omit<AddPetMenuProps, 'isOpen'>) {
  const prefersReducedMotion = Boolean(useReducedMotion());
  // False while sliding away, when Save is still on screen.
  const isPresent = useIsPresent();
  const dialogRef = useDialog(onClose);
  const backdropHandlers = useBackdropClose(onClose);
  const form = usePetForm(null, todayYmd);
  const { isSaving, save } = useSaver();

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!isPresent) return;
    const formElement = event.currentTarget;
    const input = form.toInput();
    if (!input) {
      if (!form.fields.name.trim()) {
        formElement.querySelector<HTMLInputElement>('[name="pet-name"]')?.focus();
      }
      return;
    }
    const saved = await save(async () => {
      await createPet(input);
    });
    if (saved) {
      onPetCreated();
      onClose();
    }
  };

  return (
    <motion.div
      className="add-pet-backdrop no-print"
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
        aria-label="Add pet"
        className="add-pet-panel"
        initial={prefersReducedMotion ? false : { x: '100%' }}
        animate={{ x: 0 }}
        exit={prefersReducedMotion ? undefined : { x: '100%' }}
        transition={{ type: 'spring', stiffness: 360, damping: 34 }}
      >
        <header className="add-pet-header">
          <div className="add-pet-header__titles">
            <span className="add-pet-header__eyebrow mono">NEW BOOKLET ENTRY</span>
            <h2 className="add-pet-header__title">Add pet</h2>
          </div>

          <button
            type="button"
            className="add-pet-close"
            aria-label="Close add pet"
            onClick={onClose}
          >
            <X size={18} strokeWidth={2} aria-hidden="true" />
          </button>
        </header>

        <form
          id="add-pet-form"
          className="add-pet-body"
          noValidate
          onSubmit={(event) => void handleSubmit(event)}
        >
          <PetFormFields form={form} napMode={napMode} />
        </form>

        <footer className="add-pet-footer">
          {form.error && (
            <p className="drawer-error pet-form__error" role="alert">
              {form.error}
            </p>
          )}
          <button type="button" className="btn-paper add-pet-footer__btn" onClick={onClose}>
            Cancel
          </button>
          <button
            type="submit"
            form="add-pet-form"
            className="btn-ink add-pet-footer__btn"
            disabled={isSaving || form.photoBusy}
          >
            {isSaving ? 'Saving...' : 'Save pet'}
          </button>
        </footer>
      </motion.section>
    </motion.div>
  );
}

export function AddPetMenu({ isOpen, ...props }: AddPetMenuProps) {
  return <AnimatePresence>{isOpen && <AddPetPanel {...props} />}</AnimatePresence>;
}
