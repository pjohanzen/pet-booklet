import { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { Plus } from 'lucide-react';
import { BookletHeader } from './components/layout/BookletHeader';
import { ManilaTabs } from './components/layout/ManilaTabs';
import { useNotice, useSaver } from './components/layout/Notice';
import { CustomPetMascot } from './components/CustomPetMascot';
import { TortieMascot } from './components/TortieMascot';
import { MedicationsView } from './components/meds/MedicationsView';
import { AddPetMenu } from './components/pet/AddPetMenu';
import { SettingsDrawer } from './components/settings/SettingsDrawer';
import { PetPassportView } from './components/passport/PetPassportView';
import { VetSummaryPrint } from './components/print/VetSummaryPrint';
import {
  QuickAddDrawer,
  type QuickAddRequest,
} from './components/quickadd/QuickAddDrawer';
import { PetSection } from './components/today/PetSection';
import { TodayStrip } from './components/today/TodayStrip';
import { VaccineBooklet } from './components/vaccines/VaccineBooklet';
import { WeightLogView } from './components/weight/WeightLogView';
import { updateSettings, useBooklet, type Booklet } from './db/hooks';
import { formatTodayHeader } from './lib/dates';
import { downloadIcsFile, generateCareScheduleIcs } from './lib/ics';
import { computeTodaySummary } from './lib/schedule';
import type { MascotState, Pet } from './types/models';
import { useNow } from './utils/useNow';
import './App.css';

type BookletSection = 'today' | 'vaccines' | 'meds' | 'weight' | 'passport';

type OpenPanel = 'add-pet' | 'settings' | 'vet-sheet' | null;

type PendingNavigation =
  | { kind: 'pet'; petId: string | 'all' }
  | { kind: 'section'; section: BookletSection }
  | { kind: 'overdue-jump' }
  | { kind: 'all-pets-today' };

type PendingGuard = PendingNavigation | { kind: 'cancel-edit'; petId: string };

const SECTION_TABS: Array<{ id: BookletSection; label: string }> = [
  { id: 'today', label: 'Today' },
  { id: 'vaccines', label: 'Vaccines' },
  { id: 'meds', label: 'Meds' },
  { id: 'weight', label: 'Weight' },
  { id: 'passport', label: 'Passport' },
];

const CELEBRATE_MS = 1800;
const HIGHLIGHT_MS = 2000;

const EMPTY_BOOKLET: Booklet = {
  pets: [],
  vaccines: [],
  medications: [],
  doseLogs: [],
  weightLogs: [],
  settings: { id: 'preferences', cat_nap_mode: false, weight_unit: 'kg' },
};

function useTimeout() {
  const timerRef = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(timerRef.current), []);
  return (callback: () => void, delay: number) => {
    window.clearTimeout(timerRef.current);
    timerRef.current = window.setTimeout(callback, delay);
  };
}

export function App() {
  const prefersReducedMotion = Boolean(useReducedMotion());
  const now = useNow();
  const booklet = useBooklet();
  const { pets, vaccines, medications, doseLogs, weightLogs, settings } =
    booklet ?? EMPTY_BOOKLET;
  const { showInfo } = useNotice();
  const { save } = useSaver();

  const [chosenPetId, setActivePetId] = useState<string | 'all'>('all');
  const [activeSection, setActiveSection] = useState<BookletSection>('today');
  const [celebrating, setCelebrating] = useState(false);
  const [overdueJump, setOverdueJump] = useState(0);
  const [openPanel, setOpenPanel] = useState<OpenPanel>(null);
  const [quickAdd, setQuickAdd] = useState<QuickAddRequest | null>(null);
  const [passportDirty, setPassportDirty] = useState(false);
  const [pendingGuard, setPendingGuard] = useState<PendingGuard | null>(null);
  const [discardEditRequest, setDiscardEditRequest] = useState<{
    petId: string;
  } | null>(null);
  const guardReturnFocusRef = useRef<HTMLElement | null>(null);
  const guardReturnViewRef = useRef<string | null>(null);
  const guardWasOpenRef = useRef(false);
  const mainCardRef = useRef<HTMLElement | null>(null);
  const keepEditingRef = useRef<HTMLButtonElement | null>(null);
  const afterCelebration = useTimeout();
  const afterHighlight = useTimeout();

  // A deleted pet falls back to "All Pets" in the same render.
  const activePet = pets.find((pet) => pet.id === chosenPetId) ?? null;
  const activePetId = activePet?.id ?? 'all';
  const isAllPets = activePet === null;
  const viewKey = `${activePetId}-${activeSection}`;

  const summary = useMemo(
    () =>
      computeTodaySummary(
        pets,
        medications,
        doseLogs,
        vaccines,
        now,
        activePetId
      ),
    [pets, medications, doseLogs, vaccines, now, activePetId]
  );
  const todayYmd = summary.today_ymd;

  const mascotState: MascotState = celebrating
    ? 'celebrate_action'
    : summary.base_mascot_state;

  const shown = useMemo(() => {
    const ofActivePet = <T extends { pet_id: string }>(records: T[]): T[] =>
      activePetId === 'all'
        ? records
        : records.filter((record) => record.pet_id === activePetId);
    return {
      pets: activePet ? [activePet] : pets,
      vaccines: ofActivePet(vaccines),
      medications: ofActivePet(medications),
      doseLogs: ofActivePet(doseLogs),
      weightLogs: ofActivePet(weightLogs),
    };
  }, [activePet, activePetId, pets, vaccines, medications, doseLogs, weightLogs]);

  const celebrate = () => {
    setCelebrating(true);
    afterCelebration(() => setCelebrating(false), CELEBRATE_MS);
  };

  const handleOverdueMascotClick = () => {
    if (passportDirty) {
      openGuard({ kind: 'overdue-jump' });
      return;
    }
    applyNavigation({ kind: 'overdue-jump' });
  };

  const goAllPetsToday = () => {
    setActivePetId('all');
    setActiveSection('today');
  };

  // A new pet is already saved; only the jump away from a dirty passport waits.
  const showAllPetsToday = () => {
    if (passportDirty) {
      openGuard({ kind: 'all-pets-today' });
      return;
    }
    goAllPetsToday();
  };

  const guardOpen = pendingGuard !== null;

  useEffect(() => {
    if (!passportDirty) setPendingGuard(null);
  }, [passportDirty]);

  // The guard takes focus when it opens and hands it back to the control that
  // asked for it once the owner keeps editing or leaves. When that control is
  // gone (or leaves with a closing drawer or exiting view), focus moves to the
  // heading of the view now on screen instead of dropping to body.
  useEffect(() => {
    if (guardOpen) {
      guardWasOpenRef.current = true;
      keepEditingRef.current?.focus();
      return;
    }
    if (!guardWasOpenRef.current) return;
    guardWasOpenRef.current = false;
    const returnTo = guardReturnFocusRef.current;
    const returnView = guardReturnViewRef.current;
    guardReturnFocusRef.current = null;
    guardReturnViewRef.current = null;

    const currentView = () => {
      const view =
        mainCardRef.current?.querySelector<HTMLElement>('[data-view]');
      return view && view.dataset.view === viewKey ? view : null;
    };
    const focusHeading = () => {
      const view = currentView();
      if (!view) return false;
      const heading = view.querySelector<HTMLElement>('h2, h3');
      if (!heading) return false;
      if (!heading.hasAttribute('tabindex')) {
        heading.setAttribute('tabindex', '-1');
      }
      heading.focus();
      return true;
    };

    const focusedReturn = Boolean(
      returnTo?.isConnected && returnView === viewKey
    );
    if (focusedReturn) returnTo?.focus();

    let frame = 0;
    let cancelled = false;
    const deadline = performance.now() + 1500;
    const settle = () => {
      if (cancelled) return;
      const active = document.activeElement;
      const view = currentView();
      const inView =
        Boolean(view) &&
        active instanceof HTMLElement &&
        Boolean(view?.contains(active));
      if (inView) return;
      const lostFocus =
        !active ||
        active === document.body ||
        Boolean(mainCardRef.current?.contains(active));
      if (lostFocus || !focusedReturn) focusHeading();
      if (performance.now() < deadline) frame = requestAnimationFrame(settle);
    };
    frame = requestAnimationFrame(settle);
    return () => {
      cancelled = true;
      cancelAnimationFrame(frame);
    };
  }, [guardOpen, viewKey]);

  const openGuard = (target: PendingGuard, trigger?: HTMLElement | null) => {
    if (pendingGuard === null) {
      const active = trigger ?? document.activeElement;
      guardReturnFocusRef.current =
        active instanceof HTMLElement && active !== document.body ? active : null;
      guardReturnViewRef.current = viewKey;
    }
    setPendingGuard(target);
  };

  const applyNavigation = (target: PendingNavigation) => {
    if (target.kind === 'pet') setActivePetId(target.petId);
    else if (target.kind === 'section') setActiveSection(target.section);
    else if (target.kind === 'all-pets-today') goAllPetsToday();
    else {
      setActiveSection('today');
      setOverdueJump((count) => count + 1);
      afterHighlight(() => setOverdueJump(0), HIGHLIGHT_MS);
    }
  };

  const requestPetChange = (
    petId: string | 'all',
    trigger?: HTMLElement | null
  ) => {
    if (petId === activePetId) return;
    if (passportDirty) {
      openGuard({ kind: 'pet', petId }, trigger);
      return;
    }
    setActivePetId(petId);
  };

  const requestSectionChange = (
    section: BookletSection,
    trigger?: HTMLElement | null
  ) => {
    if (section === activeSection) return;
    if (passportDirty) {
      openGuard({ kind: 'section', section }, trigger);
      return;
    }
    setActiveSection(section);
  };

  const requestCancelEdit = (petId: string, trigger?: HTMLElement | null) => {
    openGuard({ kind: 'cancel-edit', petId }, trigger);
  };

  const discardPassportChanges = () => {
    const target = pendingGuard;
    setPendingGuard(null);
    setPassportDirty(false);
    if (!target) return;
    if (target.kind === 'cancel-edit') {
      setDiscardEditRequest({ petId: target.petId });
      return;
    }
    applyNavigation(target);
  };

  const openAddPet = () => {
    setQuickAdd(null);
    setOpenPanel('add-pet');
  };
  const closePanel = () => setOpenPanel(null);

  const openQuickAdd = (
    request: Omit<QuickAddRequest, 'id' | 'petId'>,
    petId = activePet?.id ?? pets[0]?.id ?? ''
  ) => setQuickAdd({ ...request, petId, id: Date.now() });

  const exportIcs = (exportedPets: Pet[]) => {
    const ics = generateCareScheduleIcs(exportedPets, vaccines, medications);
    if (ics) {
      downloadIcsFile(['pet-booklet-schedule'], ics);
    } else {
      showInfo(
        'Nothing to put in a calendar yet. Add a vaccine due date or a medication schedule first.'
      );
    }
  };

  const handleToggleNapMode = () => {
    void save(() => updateSettings({ cat_nap_mode: !settings.cat_nap_mode }));
  };

  const handleToggleWeightUnit = () => {
    void save(() =>
      updateSettings({ weight_unit: settings.weight_unit === 'kg' ? 'lb' : 'kg' })
    );
  };

  const mascotProps = {
    state: mascotState,
    napMode: settings.cat_nap_mode,
    onClick:
      mascotState === 'overdue' ? handleOverdueMascotClick : undefined,
  };

  const renderSectionContent = () => {
    if (activeSection === 'today') {
      if (isAllPets) {
        const firstOverduePetId = pets.find(
          (p) => summary.pet_status_map[p.id] === 'overdue'
        )?.id;

        return (
          <div className="pet-sections-shell">
            <div className="pet-sections-shell__bar">
              <div className="pet-sections-shell__meta">
                <span className="pet-sections-shell__date mono">
                  {formatTodayHeader(todayYmd)}
                </span>
                <span className="pet-sections-shell__count mono">
                  {pets.length} PET{pets.length === 1 ? '' : 'S'}
                </span>
              </div>

              <button
                type="button"
                className="btn-paper pet-sections-shell__add-btn"
                onClick={openAddPet}
              >
                <Plus size={14} strokeWidth={2} aria-hidden="true" />
                <span>Add pet</span>
              </button>
            </div>

            <div className="pet-sections-list">
              {pets.map((pet) => (
                <PetSection
                  key={pet.id}
                  pet={pet}
                  medications={medications}
                  doseLogs={doseLogs}
                  vaccines={vaccines}
                  now={now}
                  overdueJump={overdueJump}
                  isFirstOverduePet={pet.id === firstOverduePetId}
                  onCareLogged={celebrate}
                  onOpenQuickAdd={(tab, petId) => openQuickAdd({ tab }, petId)}
                  onNavigatePetSection={(petId, section) => {
                    setActivePetId(petId);
                    setActiveSection(section);
                  }}
                />
              ))}
            </div>
          </div>
        );
      }

      return (
        <TodayStrip
          summary={summary}
          petId={activePetId === 'all' ? undefined : activePetId}
          overdueJump={overdueJump}
          onCareLogged={celebrate}
          onOpenQuickAdd={(tab) => openQuickAdd({ tab })}
        />
      );
    }

    if (activeSection === 'vaccines') {
      return (
        <VaccineBooklet
          vaccines={shown.vaccines}
          pets={pets}
          todayYmd={todayYmd}
          showPetBadges={isAllPets}
          onAddVaccine={() => openQuickAdd({ tab: 'vaccine' })}
          onEditVaccine={(vaccine) =>
            openQuickAdd({ tab: 'vaccine', vaccine }, vaccine.pet_id)
          }
          onVaccineStamped={celebrate}
        />
      );
    }

    if (activeSection === 'meds') {
      return (
        <MedicationsView
          medications={shown.medications}
          doseLogs={shown.doseLogs}
          pets={pets}
          now={now}
          showPetBadges={isAllPets}
          onAddMedication={() => openQuickAdd({ tab: 'med' })}
          onEditMedication={(medication) =>
            openQuickAdd({ tab: 'med', medication }, medication.pet_id)
          }
          onDoseGiven={celebrate}
        />
      );
    }

    if (activeSection === 'weight') {
      return (
        <WeightLogView
          pets={pets}
          activePetId={activePetId}
          weightLogs={weightLogs}
          unit={settings.weight_unit}
          todayYmd={todayYmd}
          onOpenQuickAdd={(petId) => openQuickAdd({ tab: 'weight' }, petId)}
        />
      );
    }

    return (
      <PetPassportView
        pets={shown.pets}
        todayYmd={todayYmd}
        napMode={settings.cat_nap_mode}
        onAddPet={openAddPet}
        onDirtyChange={setPassportDirty}
        onRequestCancelEdit={requestCancelEdit}
        discardEditRequest={discardEditRequest}
      />
    );
  };

  return (
    <>
      <div
        className={openPanel === 'vet-sheet' ? 'app-shell no-print' : 'app-shell'}
      >
        <div className="app-container">
          <BookletHeader
            hasPets={pets.length > 0}
            napMode={settings.cat_nap_mode}
            weightUnit={settings.weight_unit}
            onOpenQuickAdd={() =>
              pets.length === 0 ? openAddPet() : openQuickAdd({ tab: 'med' })
            }
            onOpenVetSheet={() => setOpenPanel('vet-sheet')}
            onExportIcs={() => exportIcs(shown.pets)}
            onToggleNapMode={handleToggleNapMode}
            onToggleWeightUnit={handleToggleWeightUnit}
            onOpenSettings={() => setOpenPanel('settings')}
          />

          {booklet === null ? (
            <main className="sheet-card loading-sheet" aria-busy="true">
              <span className="mono">Loading booklet...</span>
            </main>
          ) : pets.length === 0 ? (
            <main className="empty-hero sheet-card">
              <TortieMascot
                state="empty"
                napMode={settings.cat_nap_mode}
                assetBasePath="/mascot"
                onClick={openAddPet}
              />
              <h2 className="empty-hero__title">
                Start your pet&apos;s local booklet
              </h2>
              <p className="empty-hero__copy">
                Keep vaccines, daily meds, and weight logs in a booklet that
                stays on this device. It works offline, with no account and no
                cloud sync.
              </p>
              <button
                type="button"
                className="btn-ink empty-hero__cta"
                onClick={openAddPet}
              >
                <Plus size={16} strokeWidth={2.1} aria-hidden="true" />
                <span>Register First Pet</span>
              </button>
            </main>
          ) : (
            <main className="booklet-workspace">
              <ManilaTabs
                pets={pets}
                activePetId={activePetId}
                petStatusMap={summary.pet_status_map}
                onSelectPet={requestPetChange}
                onAddPet={openAddPet}
              />

              <div className="booklet-folder">
                <nav className="section-nav" aria-label="Booklet sections">
                  {SECTION_TABS.map((tab) => {
                    const isActive = activeSection === tab.id;
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        className={`section-nav__tab${
                          isActive ? ' is-active' : ''
                        }`}
                        aria-current={isActive ? 'page' : undefined}
                        onClick={(event) =>
                          requestSectionChange(tab.id, event.currentTarget)
                        }
                      >
                        {tab.label}
                      </button>
                    );
                  })}
                </nav>

                {pendingGuard && (
                  <div
                    className="passport-unsaved-guard sheet-card"
                    role="alert"
                  >
                    <p className="passport-unsaved-guard__text">
                      You have unsaved profile changes.
                    </p>
                    <div className="passport-unsaved-guard__actions">
                      <button
                        ref={keepEditingRef}
                        type="button"
                        className="btn-ink passport-unsaved-guard__keep"
                        onClick={() => setPendingGuard(null)}
                      >
                        Keep editing
                      </button>
                      <button
                        type="button"
                        className="btn-paper passport-unsaved-guard__discard"
                        onClick={discardPassportChanges}
                      >
                        Discard changes
                      </button>
                    </div>
                  </div>
                )}

                <div className="mascot-perch-zone">
                  {activePet?.mascotAppearance?.mode === 'custom' ? (
                    <CustomPetMascot
                      appearance={activePet.mascotAppearance}
                      {...mascotProps}
                    />
                  ) : (
                    <TortieMascot assetBasePath="/mascot" {...mascotProps} />
                  )}
                </div>

                <section className="booklet-main-card" ref={mainCardRef}>
                  <AnimatePresence mode="wait">
                    <motion.div
                      key={viewKey}
                      data-view={viewKey}
                      initial={
                        prefersReducedMotion
                          ? false
                          : { opacity: 0, y: 4 }
                      }
                      animate={{ opacity: 1, y: 0 }}
                      exit={
                        prefersReducedMotion
                          ? undefined
                          : { opacity: 0, y: -3 }
                      }
                      transition={{ duration: 0.14 }}
                    >
                      {renderSectionContent()}
                    </motion.div>
                  </AnimatePresence>
                </section>
              </div>
            </main>
          )}
        </div>

        <QuickAddDrawer
          request={quickAdd}
          pets={pets}
          weightUnit={settings.weight_unit}
          todayYmd={todayYmd}
          onClose={() => setQuickAdd(null)}
          onAddPet={openAddPet}
        />

        <AddPetMenu
          isOpen={openPanel === 'add-pet'}
          napMode={settings.cat_nap_mode}
          todayYmd={todayYmd}
          onClose={closePanel}
          onPetCreated={showAllPetsToday}
        />

        <SettingsDrawer
          isOpen={openPanel === 'settings'}
          napMode={settings.cat_nap_mode}
          weightUnit={settings.weight_unit}
          hasStoredData={pets.length > 0}
          onClose={closePanel}
          onToggleNapMode={handleToggleNapMode}
          onToggleWeightUnit={handleToggleWeightUnit}
          onDataReplaced={goAllPetsToday}
        />
      </div>

      <VetSummaryPrint
        isOpen={openPanel === 'vet-sheet'}
        pets={shown.pets}
        vaccines={shown.vaccines}
        medications={shown.medications}
        doseLogs={shown.doseLogs}
        weightLogs={shown.weightLogs}
        weightUnit={settings.weight_unit}
        todayYmd={todayYmd}
        onClose={closePanel}
        onExportIcs={exportIcs}
      />
    </>
  );
}
