import { useEffect, useRef } from 'react';
import { Plus } from 'lucide-react';
import type { Pet, TodaySummary } from '../../types/models';
import './ManilaTabs.css';

export interface ManilaTabsProps {
  pets: Pet[];
  activePetId: string | 'all';
  petStatusMap: TodaySummary['pet_status_map'];
  onSelectPet: (petId: string | 'all', trigger?: HTMLElement | null) => void;
  onAddPet: () => void;
}

const STATUS_LABEL = {
  overdue: 'Overdue items',
  due_soon: 'Due soon',
  all_clear: 'All clear',
};

export function ManilaTabs({
  pets,
  activePetId,
  petStatusMap,
  onSelectPet,
  onAddPet,
}: ManilaTabsProps) {
  const activeTabRef = useRef<HTMLButtonElement>(null);

  // A pet opened from its card can have its tab scrolled out of view.
  useEffect(() => {
    activeTabRef.current?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }, [activePetId]);

  return (
    <nav className="manila-tabs no-print" aria-label="Pets">
      <div className="manila-tabs__strip">
        <button
          ref={activePetId === 'all' ? activeTabRef : undefined}
          type="button"
          aria-current={activePetId === 'all' ? 'true' : undefined}
          className={`manila-tab${activePetId === 'all' ? ' is-active' : ''}`}
          onClick={(event) => onSelectPet('all', event.currentTarget)}
        >
          <span className="manila-tab__label">All Pets</span>
          <span className="manila-tab__count mono">{pets.length}</span>
        </button>

        {pets.map((pet) => {
          const isActive = activePetId === pet.id;
          const status = petStatusMap[pet.id] ?? 'all_clear';
          return (
            <button
              key={pet.id}
              ref={isActive ? activeTabRef : undefined}
              type="button"
              aria-current={isActive ? 'true' : undefined}
              className={`manila-tab${isActive ? ' is-active' : ''}`}
              onClick={(event) => onSelectPet(pet.id, event.currentTarget)}
            >
              <span
                className={`manila-tab__dot manila-tab__dot--${status}`}
                role="img"
                aria-label={STATUS_LABEL[status]}
                title={STATUS_LABEL[status]}
              />
              <span className="manila-tab__label">{pet.name}</span>
            </button>
          );
        })}

        <button
          type="button"
          className="manila-tab manila-tab--add"
          aria-label="Add pet"
          title="Add pet"
          onClick={onAddPet}
        >
          <Plus size={15} strokeWidth={2} aria-hidden="true" />
        </button>
      </div>
    </nav>
  );
}
