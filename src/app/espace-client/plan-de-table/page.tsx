'use client';

/**
 * Plan de table — canvas 2D interactif.
 * Wizard de génération, tables + éléments draggables, rotation, couleurs,
 * types de chaises (enfant/PMR/VIP), fond de salle personnalisé,
 * placement d'invités par clic ou glisser-déposer, undo/redo, zoom.
 * Aucun accès Firestore direct — tout passe par le service (DIP).
 */

import PageLoader from '@/components/loaders/PageLoader';
import { useEffect, useRef, useState } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { useClientData } from '@/contexts/ClientDataContext';
import {
  Loader2, Trash2, Users, Undo2, Redo2, ZoomIn, ZoomOut,
  Wand2, RefreshCw, Search, GripVertical, Baby, Accessibility, Crown, X,
  Heart, RotateCw, RotateCcw,
  Box, Copy, Ruler, PanelLeftOpen, PanelLeftClose,
} from 'lucide-react';
import { toast } from 'sonner';
import { FirestoreSeatingRepository, fetchConfirmedGuests, type SeatingGuest } from '@/features/seating/repositories/seating.repository';
import { createSeatingService, ROOM_ITEM_DEFS, ANIMATION_TYPES } from '@/features/seating/services/seating.service';
import type { SeatingPlan, SeatingTable, RoomItem, RoomItemType, TableShape, SeatAssignments, SeatType } from '@/features/seating/domain/types';
import { TABLE_SHAPES, DEFAULT_DECOR, seatKey } from '@/features/seating/domain/types';
import { roomPolygon, roomSizeUnits, normalizeRoom, isInsideWithMargin, tableSizeUnits, ROUND_R, UNITS_PER_M } from '@/features/seating/domain/room-geometry';
import { seatLayout, tableCenterUnits, CHAIR_W, CHAIR_H } from '@/features/seating/domain/table-geometry';
import { SetupWizard } from '@/features/seating/ui/SetupWizard';
import { RoomShapePicker } from '@/features/seating/ui/RoomShapePicker';
import { ContextMenu } from '@/features/seating/ui/ContextMenu';
import { ITEM_ICONS, ITEM_ICON_SMALL } from '@/features/seating/ui/item-icons';
import dynamic from 'next/dynamic';

const Scene3D = dynamic(() => import('@/features/seating/ui/Scene3D'), { ssr: false });

const repo = new FirestoreSeatingRepository();
const service = createSeatingService(repo);

/** Palette nappes — tons LeOui. */
const TABLE_COLORS = ['#FFFFFF', '#FAF6F2', '#F3E4DC', '#FBE8ED', '#E9EFE6', '#E4E9F1'];

const SEAT_TYPES: { value: SeatType; label: string; icon: React.ReactNode; fill: string; stroke: string }[] = [
  { value: 'enfant', label: 'Enfant', icon: <Baby className="w-3.5 h-3.5" />, fill: '#FBD3E0', stroke: '#E5A0B7' },
  { value: 'pmr', label: 'PMR', icon: <Accessibility className="w-3.5 h-3.5" />, fill: '#D7E4F4', stroke: '#8FB3DB' },
  { value: 'vip', label: 'VIP', icon: <Crown className="w-3.5 h-3.5" />, fill: '#F3E4C0', stroke: '#CBA75B' },
];
const seatStyle = (t?: SeatType) => SEAT_TYPES.find((s) => s.value === t);

interface Snapshot { tables: SeatingTable[]; room_items: RoomItem[]; assignments: SeatAssignments; room?: SeatingPlan['room'] }
// `room` n'est inclus que s'il existe (Firestore refuse les champs `undefined`)
const snap = (p: SeatingPlan): Snapshot => ({
  tables: p.tables, room_items: p.room_items, assignments: p.assignments, ...(p.room ? { room: p.room } : {}),
});

/** Appui long tactile (ms) avant ouverture du menu contextuel. */
const LONG_PRESS_MS = 550;

export default function PlanDeTablePage() {
  const { user } = useAuth();
  const { event, client, loading: clientLoading } = useClientData();
  const eventId = event?.id || client?.id || '';

  const [plan, setPlan] = useState<SeatingPlan | null>(null);
  const [guests, setGuests] = useState<SeatingGuest[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedGuest, setSelectedGuest] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [wizardOpen, setWizardOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [zoom, setZoom] = useState(1);
  const [seatTool, setSeatTool] = useState<SeatType | null>(null);
  const [toolTab, setToolTab] = useState<'tables' | 'animations'>('tables');
  const [preview3D, setPreview3D] = useState(false);
  const [guestsOpen, setGuestsOpen] = useState(false);
  const [roomPanelOpen, setRoomPanelOpen] = useState(false);
  const [roomDraft, setRoomDraft] = useState<SeatingPlan['room'] | null>(null);
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const [menu, setMenu] = useState<{ x: number; y: number; id: string } | null>(null);
  const [, forceRender] = useState(0);
  const longPress = useRef<ReturnType<typeof setTimeout> | null>(null);

  const past = useRef<Snapshot[]>([]);
  const future = useRef<Snapshot[]>([]);

  const svgRef = useRef<SVGSVGElement | null>(null);
  const gRef = useRef<SVGGElement | null>(null);
  const dragRef = useRef<{ kind: 'table' | 'item' | 'rotate'; id: string; dx: number; dy: number; moved: boolean; sx: number; sy: number } | null>(null);

  useEffect(() => {
    if (clientLoading || !eventId) return;
    (async () => {
      try {
        const [p, g] = await Promise.all([
          service.getOrCreate(eventId, user?.uid || 'owner'),
          fetchConfirmedGuests(eventId),
        ]);
        setPlan(p);
        setGuests(g);
        if (p.tables.length === 0) setWizardOpen(true);
      } catch (e) {
        console.error(e);
        toast.error('Impossible de charger le plan de table.');
      } finally {
        setLoading(false);
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [eventId, clientLoading]);

  /* ── Helpers ── */
  const guestById = (id?: string | null) => guests.find((g) => g.id === id);
  const assignedIds = new Set(plan ? Object.values(plan.assignments) : []);
  const unassigned = guests
    .filter((g) => !assignedIds.has(g.id))
    .filter((g) => !search || g.name.toLowerCase().includes(search.toLowerCase()))
    .sort((a, b) => (a.side || '').localeCompare(b.side || '') || a.name.localeCompare(b.name));

  const checkpoint = () => {
    if (!plan) return;
    past.current.push(snap(plan));
    if (past.current.length > 40) past.current.shift();
    future.current = [];
  };
  const restore = (s: Snapshot) => {
    if (!plan) return;
    setPlan({ ...plan, ...s });
    service.save({ ...plan, ...s } as SeatingPlan);
  };
  const undo = () => { const s = past.current.pop(); if (s && plan) { future.current.push(snap(plan)); restore(s); } };
  const redo = () => { const s = future.current.pop(); if (s && plan) { past.current.push(snap(plan)); restore(s); } };

  /* ── Géométrie ── */
  // La salle (forme + dimensions) pilote la taille du plan : 1 m = UNITS_PER_M unités
  // `roomDraft` = valeur en cours de réglage (aperçu immédiat) ; la sauvegarde est différée (voir plus bas)
  const room = normalizeRoom(roomDraft ?? plan?.room);
  const { w: W, h: H } = roomSizeUnits(room);
  const poly = roomPolygon(room);
  const tableSize = (t: SeatingTable) => tableSizeUnits(t.shape);

  /** Déplace un élément en le faisant « glisser » le long des murs plutôt que de le bloquer net. */
  const slideInside = (cur: { x: number; y: number }, nx: number, ny: number, w: number, h: number, margin: number) => {
    const ok = (x: number, y: number) => isInsideWithMargin({ x: x + w / 2, y: y + h / 2 }, poly, margin);
    if (ok(nx, ny)) return { x: nx, y: ny };
    if (ok(nx, cur.y)) return { x: nx, y: cur.y };
    if (ok(cur.x, ny)) return { x: cur.x, y: ny };
    return cur;
  };
  // Géométrie partagée avec la vue 3D (domaine) : mêmes positions et orientations dans les deux vues
  const tableCenter = (t: SeatingTable) => tableCenterUnits(t);
  const seatPositions = (t: SeatingTable) => seatLayout(t);

  const toSvgPoint = (e: React.PointerEvent | React.DragEvent | PointerEvent) => {
    const pt = (svgRef.current as SVGSVGElement).createSVGPoint();
    pt.x = e.clientX; pt.y = e.clientY;
    return pt.matrixTransform(gRef.current!.getScreenCTM()!.inverse());
  };

  /* ── Drag ── */
  const startDrag = (kind: 'table' | 'item', id: string, ox: number, oy: number, e: React.PointerEvent) => {
    e.stopPropagation();
    if (e.button === 2) return; // clic droit → menu contextuel, pas de déplacement
    setSelectedId(id);
    setMenu(null);
    const p = toSvgPoint(e);
    dragRef.current = { kind, id, dx: p.x - ox, dy: p.y - oy, moved: false, sx: e.clientX, sy: e.clientY };
    (e.target as Element).setPointerCapture(e.pointerId);
    // Tactile : appui long immobile → menu contextuel (équivalent du clic droit)
    if (e.pointerType !== 'mouse') {
      const { clientX, clientY } = e;
      if (longPress.current) clearTimeout(longPress.current);
      longPress.current = setTimeout(() => {
        longPress.current = null;
        if (dragRef.current && !dragRef.current.moved) {
          dragRef.current = null;
          setMenu({ x: clientX, y: clientY, id });
        }
      }, LONG_PRESS_MS);
    }
  };
  const openMenu = (id: string, e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setSelectedId(id);
    setMenu({ x: e.clientX, y: e.clientY, id });
  };
  /** Centre d'un élément quelconque (table ou item) en unités du plan. */
  const elementCenter = (id: string): { x: number; y: number } | null => {
    const t = plan?.tables.find((x) => x.id === id);
    if (t) return tableCenter(t);
    const i = plan?.room_items.find((x) => x.id === id);
    return i ? { x: i.x + i.w / 2, y: i.y + i.h / 2 } : null;
  };

  const startRotate = (id: string, e: React.PointerEvent) => {
    e.stopPropagation();
    e.preventDefault();
    dragRef.current = { kind: 'rotate', id, dx: 0, dy: 0, moved: false, sx: 0, sy: 0 };
    (e.target as Element).setPointerCapture(e.pointerId);
  };

  const onPointerMove = (e: React.PointerEvent) => {
    if (!dragRef.current || !plan) return;
    // Seuil de 5 px : un simple appui (même tremblant) n'est pas un déplacement → appui long / clic préservés
    if (!dragRef.current.moved && dragRef.current.kind !== 'rotate' && Math.hypot(e.clientX - dragRef.current.sx, e.clientY - dragRef.current.sy) < 5) return;
    dragRef.current.moved = true;
    if (longPress.current) { clearTimeout(longPress.current); longPress.current = null; }
    const p = toSvgPoint(e);
    const { kind, id, dx, dy } = dragRef.current;
    if (kind === 'rotate') {
      // Rotation libre : angle entre le centre de l'élément et le curseur
      const c = elementCenter(id);
      if (!c) return;
      const deg = Math.atan2(p.y - c.y, p.x - c.x) * (180 / Math.PI) + 90;
      const rot = Math.round(((deg % 360) + 360) % 360);
      setPlan({
        ...plan,
        tables: plan.tables.map((t) => (t.id === id ? { ...t, rotation: rot } : t)),
        room_items: plan.room_items.map((i) => (i.id === id ? { ...i, rotation: rot } : i)),
      });
      return;
    }
    if (kind === 'table') {
      const t = plan.tables.find((x) => x.id === id);
      if (!t) return;
      const { w, h } = tableSize(t);
      // Les chaises débordent de la table : marge plus large pour ne pas les coller dans le mur
      const pos = slideInside(t, p.x - dx, p.y - dy, w, h, t.shape === 'round' ? ROUND_R + 22 : 42);
      setPlan({ ...plan, tables: plan.tables.map((x) => (x.id === id ? { ...x, ...pos } : x)) });
    } else {
      const it = plan.room_items.find((x) => x.id === id);
      if (!it) return;
      const pos = slideInside(it, p.x - dx, p.y - dy, it.w, it.h, Math.min(it.w, it.h) / 2);
      setPlan({ ...plan, room_items: plan.room_items.map((x) => (x.id === id ? { ...x, ...pos } : x)) });
    }
  };
  const onPointerUp = async () => {
    if (longPress.current) { clearTimeout(longPress.current); longPress.current = null; }
    const d = dragRef.current;
    if (d && plan && d.moved) {
      if (d.kind === 'table') {
        const t = plan.tables.find((x) => x.id === d.id);
        if (t) { checkpoint(); const tables = await service.moveTable(plan, t.id, t.x, t.y); setPlan((p) => p && { ...p, tables }); }
      } else if (d.kind === 'rotate') {
        const el = plan.tables.find((x) => x.id === d.id) || plan.room_items.find((x) => x.id === d.id);
        if (el) { checkpoint(); await service.rotateElement(plan, d.id, el.rotation); }
      } else {
        const it = plan.room_items.find((x) => x.id === d.id);
        if (it) { checkpoint(); const room_items = await service.moveRoomItem(plan, it.id, it.x, it.y); setPlan((p) => p && { ...p, room_items }); }
      }
    }
    dragRef.current = null;
  };

  /* ── Actions ── */
  const patchTable = async (patch: Partial<SeatingTable>) => {
    if (!plan || !selectedId) return;
    checkpoint();
    const tables = await service.updateTable(plan, selectedId, patch);
    setPlan({ ...plan, tables });
  };

  const rotateById = async (id: string, delta: number) => {
    if (!plan) return;
    checkpoint();
    const next = await service.rotateElement(plan, id, delta, true);
    setPlan(next);
  };
  const rotateSelected = (delta: number) => selectedId && rotateById(selectedId, delta);

  const duplicateById = async (id: string) => {
    if (!plan) return;
    checkpoint();
    const { plan: next, newId } = await service.duplicateElement(plan, id);
    setPlan(next);
    if (newId) setSelectedId(newId);
  };

  const changeRoom = async (patch: Partial<NonNullable<SeatingPlan['room']>>) => {
    if (!plan) return;
    checkpoint();
    setPlan(await service.setRoom(plan, patch));
  };

  const addTable = async (shape: TableShape) => {
    if (!plan) return;
    checkpoint();
    const def = TABLE_SHAPES.find((s) => s.value === shape)!;
    const tables = await service.addTable(plan, shape, def.defaultSeats);
    setPlan({ ...plan, tables });
  };

  const addItem = async (type: RoomItemType) => {
    if (!plan) return;
    checkpoint();
    const room_items = await service.addRoomItem(plan, type);
    setPlan({ ...plan, room_items });
  };

  const removeById = async (id: string) => {
    if (!plan) return;
    checkpoint();
    if (plan.tables.some((t) => t.id === id)) {
      const { tables, assignments } = await service.removeTable(plan, id);
      setPlan({ ...plan, tables, assignments });
      toast.success('Table supprimée, Ctrl+Z pour annuler.');
    } else {
      const room_items = await service.removeRoomItem(plan, id);
      setPlan({ ...plan, room_items });
      toast.success('Élément supprimé, Ctrl+Z pour annuler.');
    }
    setSelectedId((cur) => (cur === id ? null : cur));
  };
  const removeSelected = () => selectedId && removeById(selectedId);

  /* ── Raccourcis clavier : Suppr, Ctrl+D, Ctrl+Z / Ctrl+Y, Échap ── */
  const shortcuts = useRef<{ del: () => void; dup: () => void; undo: () => void; redo: () => void; esc: () => void }>();
  shortcuts.current = {
    del: () => removeSelected(),
    dup: () => selectedId && duplicateById(selectedId),
    undo, redo,
    esc: () => { setSelectedId(null); setSeatTool(null); setMenu(null); },
  };
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement;
      if (el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.isContentEditable)) return;
      const mod = e.ctrlKey || e.metaKey;
      const s = shortcuts.current!;
      if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); s.del(); }
      else if (mod && e.key.toLowerCase() === 'd') { e.preventDefault(); s.dup(); }
      else if (mod && e.key.toLowerCase() === 'z') { e.preventDefault(); e.shiftKey ? s.redo() : s.undo(); }
      else if (mod && e.key.toLowerCase() === 'y') { e.preventDefault(); s.redo(); }
      else if (e.key === 'Escape') s.esc();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  // Enregistre la salle 450 ms après le dernier réglage : un seul historique / une seule écriture par geste
  useEffect(() => {
    if (!roomDraft) return;
    const t = setTimeout(async () => { await changeRoom(roomDraft); setRoomDraft(null); }, 450);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [roomDraft]);

  /** Recalcule la position de la barre d'actions quand la fenêtre change de taille. */
  useEffect(() => {
    const on = () => forceRender((n) => n + 1);
    window.addEventListener('resize', on);
    return () => window.removeEventListener('resize', on);
  }, []);

  const onSeatClick = async (tableId: string, seatIndex: number) => {
    if (!plan) return;
    // Outil type de chaise actif → on applique le type au lieu d'assigner
    if (seatTool) {
      checkpoint();
      const t = plan.tables.find((x) => x.id === tableId);
      const cur = t?.seat_types?.[seatIndex];
      const tables = await service.setSeatType(plan, tableId, seatIndex, cur === seatTool ? null : seatTool);
      setPlan({ ...plan, tables });
      return;
    }
    const key = seatKey(tableId, seatIndex);
    const occupant = plan.assignments[key];
    if (occupant) {
      checkpoint();
      const assignments = await service.assign(plan, tableId, seatIndex, null);
      setPlan({ ...plan, assignments });
      return;
    }
    if (!selectedGuest) return;
    checkpoint();
    const assignments = await service.assign(plan, tableId, seatIndex, selectedGuest);
    setPlan({ ...plan, assignments });
    setSelectedGuest(null);
    toast.success(`${guestById(selectedGuest)?.name} placé(e).`);
  };

  const onSeatDrop = (tableId: string, seatIndex: number, e: React.DragEvent) => {
    e.preventDefault();
    const gid = e.dataTransfer.getData('text/guest-id');
    if (!gid || !plan || plan.assignments[seatKey(tableId, seatIndex)]) return;
    (async () => {
      checkpoint();
      const assignments = await service.assign(plan, tableId, seatIndex, gid);
      setPlan({ ...plan, assignments });
      toast.success(`${guestById(gid)?.name} placé(e).`);
    })();
  };

  const autoAssign = async () => {
    if (!plan) return;
    checkpoint();
    const assignments = await service.autoAssign(plan, guests);
    setPlan({ ...plan, assignments });
    toast.success(`${Object.keys(assignments).length} invité(s) placé(s).`);
  };

  const generateHall = async (opts: Parameters<typeof service.generateHall>[1]) => {
    if (!plan) return;
    checkpoint();
    const next = await service.generateHall(plan, opts);
    setPlan(next);
    setWizardOpen(false);
    setSelectedId(null);
    toast.success('Salle générée, ajustez les positions à la souris.');
  };

  /** Poignée de rotation — petite bulle ⟳ au-dessus de l'élément sélectionné. */
  // Fonction de rendu (et non composant) : un composant redéfini à chaque render serait remonté
  // pendant le glissement et casserait la capture du pointeur.
  const rotateHandle = ({ cx, topY, id }: { cx: number; topY: number; id: string }) => (
    <g className="cursor-grab" onPointerDown={(e) => startRotate(id, e)}>
      <line x1={cx} y1={topY} x2={cx} y2={topY - 26} stroke="#E11D48" strokeWidth={1.2} strokeDasharray="3 3" />
      <circle cx={cx} cy={topY - 34} r={10} fill="white" stroke="#E11D48" strokeWidth={1.5} />
      <text x={cx} y={topY - 30} textAnchor="middle" fontSize="11" fill="#E11D48" fontWeight="700" pointerEvents="none">⟳</text>
    </g>
  );

  const selectedTable = plan?.tables.find((t) => t.id === selectedId) || null;
  const selectedItem = plan?.room_items.find((i) => i.id === selectedId) || null;

  /** Carte univers mariage — rendue sous le header sur mobile. */
  const WeddingCard = ({ className = '' }: { className?: string }) => (
    <div className={`relative rounded-xl overflow-hidden h-36 ${className}`}>
      <img src="/seating-inspiration.jpg" alt="Table de mariage décorée" className="absolute inset-0 w-full h-full object-cover" />
      <div className="absolute inset-0 bg-gradient-to-t from-[#1A1013]/92 via-[#1A1013]/45 to-transparent" />
      <div className="absolute bottom-0 left-0 right-0 p-4">
        <p className="flex items-center gap-1.5 text-rose-200 text-[10px] font-semibold tracking-[0.14em] uppercase mb-1">
          <Heart className="w-3 h-3 fill-rose-200 text-rose-200" /> Le jour J
        </p>
        <p className="font-serif text-white text-sm leading-snug drop-shadow-sm" style={{ fontStyle: 'italic' }}>
          « Chaque invité à sa place, pour un dîner inoubliable. »
        </p>
      </div>
    </div>
  );

  if (loading || clientLoading)
    return (
      <div className="flex items-center justify-center py-32">
        <PageLoader variant="toast" className="!py-8" />
      </div>
    );

  return (
    <div className="space-y-4 w-full pb-10">
      {/* ── En-tête éditorial LeOui ── */}
      <div className="relative rounded-2xl overflow-hidden bg-white border border-stone-200/80 shadow-sm">
        {/* Visuel mariage côté droit sur grand écran : fondu blanc uniquement à la jonction gauche + bandeau sombre franc sous la citation */}
        <div className="hidden lg:block absolute inset-y-0 right-0 w-[40%] pointer-events-none">
          <img src="/seating-inspiration.jpg" alt="" className="w-full h-full object-cover object-center" />
          {/* Voile léger global + assombrissement net en bas pour garantir le contraste du texte blanc */}
          <div className="absolute inset-0 bg-[#1A1013]/20" />
          <div className="absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-[#1A1013]/92 via-[#1A1013]/65 to-transparent" />
          {/* Fondu doux uniquement sur la tranche gauche (jonction avec le fond blanc) */}
          <div className="absolute inset-y-0 left-0 w-24 bg-gradient-to-r from-white via-white/85 to-transparent" />

          <div className="absolute bottom-3.5 right-5 left-20 text-right">
            <p className="inline-flex items-center gap-1.5 text-[10px] font-semibold tracking-[0.16em] uppercase text-rose-200 mb-0.5">
              <Heart className="w-3 h-3 fill-rose-300 text-rose-300" /> Le jour J
            </p>
            <p className="font-serif text-white text-[13.5px] leading-snug" style={{ fontStyle: 'italic', textShadow: '0 1px 8px rgba(0,0,0,0.55)' }}>
              « Chaque invité à sa place, pour un dîner inoubliable. »
            </p>
          </div>
        </div>

        <div className="relative z-10 px-5 py-4 sm:px-6 sm:py-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 lg:pr-[42%]">
          <div>
            <div className="flex items-center gap-2.5 mb-1">
              <span className="text-[10px] font-semibold tracking-[0.16em] uppercase text-rose-600">Organisation</span>
              <span className="w-1 h-1 rounded-full bg-stone-300" />
              <span className="text-[11px] text-charcoal-400">
                {plan!.tables.length} table{plan!.tables.length > 1 ? 's' : ''} · {assignedIds.size}/{guests.length} placés · {room.width_m}×{room.length_m} m
              </span>
            </div>
            <h1 className="font-serif text-charcoal-900 leading-tight" style={{ fontSize: 'clamp(1.45rem,2.3vw,1.95rem)', fontWeight: 400, letterSpacing: '-0.01em' }}>
              Plan de table
            </h1>
            <p className="text-xs text-charcoal-400 mt-0.5">
              Glissez les tables librement · ouvrez « Invités » pour les placer par clic ou glisser-déposer.
            </p>
          </div>

          <div className="flex items-center gap-2 flex-shrink-0">
            <button type="button" onClick={() => setWizardOpen(true)}
              className="inline-flex items-center gap-1.5 px-4 h-9 rounded-lg bg-rose-600 text-xs font-semibold text-white hover:bg-rose-700 transition-colors shadow-sm">
              <RefreshCw className="w-3.5 h-3.5" /> Assistant salle
            </button>
          </div>
        </div>
      </div>

      {/* Carte mariage — mobile : juste sous l'en-tête */}
      <WeddingCard className="lg:hidden" />

      <div className="flex flex-col lg:flex-row gap-4 items-start">
        {/* ── Tiroir Invités rétractable (fermé par défaut → plan pleine largeur) ── */}
        {guestsOpen && (
          <aside className="w-full lg:w-64 flex-shrink-0">
            <div className="bg-white rounded-xl border border-stone-200/80 shadow-sm overflow-hidden">
              <div className="px-4 pt-3.5 pb-3 border-b border-stone-100">
                <div className="flex items-center justify-between mb-2.5">
                  <span className="flex items-center gap-1.5 text-[10px] font-semibold tracking-[0.1em] uppercase text-charcoal-500">
                    <Users className="w-3.5 h-3.5 text-rose-500" /> À placer
                    <span className="ml-0.5 px-1.5 py-0.5 rounded-full bg-rose-50 text-rose-600 text-[9px] font-bold leading-none">{unassigned.length}</span>
                  </span>
                  <div className="flex items-center gap-1">
                    <button type="button" onClick={autoAssign} title="Répartir automatiquement"
                      className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-rose-600 text-[10px] font-semibold text-white hover:bg-rose-700 transition-colors">
                      <Wand2 className="w-3 h-3" /> Auto
                    </button>
                    <button type="button" onClick={() => setGuestsOpen(false)} title="Replier pour voir le plan en grand"
                      className="w-6 h-6 rounded-md flex items-center justify-center text-charcoal-400 hover:text-charcoal-700 hover:bg-stone-100 transition-colors">
                      <PanelLeftClose className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-stone-300 absolute left-2.5 top-1/2 -translate-y-1/2" />
                  <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Rechercher un invité…"
                    className="w-full h-8 pl-8 pr-3 bg-stone-50 border border-stone-200 rounded-md text-xs focus:outline-none focus:border-rose-400 placeholder:text-stone-300" />
                </div>
              </div>
              <div className="max-h-[420px] overflow-y-auto subtle-scroll">
                {unassigned.length === 0 ? (
                  <p className="text-xs text-charcoal-400 py-6 px-4 text-center">
                    {guests.length === 0 ? 'Aucun invité confirmé.' : '✓ Tous les invités sont placés'}
                  </p>
                ) : unassigned.map((g) => (
                  <div key={g.id} draggable
                    onDragStart={(e) => { e.dataTransfer.setData('text/guest-id', g.id); setSelectedGuest(g.id); }}
                    onClick={() => setSelectedGuest(selectedGuest === g.id ? null : g.id)}
                    className={`flex items-center gap-2 px-4 py-2.5 cursor-grab transition-all border-l-2 ${
                      selectedGuest === g.id ? 'bg-rose-50 border-rose-500' : 'border-transparent hover:bg-stone-50'
                    }`}>
                    <GripVertical className="w-3 h-3 opacity-20 shrink-0" />
                    <span className="flex-1 min-w-0">
                      <span className={`block text-xs truncate ${selectedGuest === g.id ? 'text-rose-700 font-semibold' : 'text-charcoal-700'}`}>
                        {g.name}
                      </span>
                      {g.table && <span className="block text-[9px] text-charcoal-400 truncate">→ {g.table}</span>}
                    </span>
                    {g.has_children && (g.children_count || 0) > 0 && (
                      <span className="text-[9px] text-rose-400 font-semibold shrink-0">{g.children_count} enf.</span>
                    )}
                  </div>
                ))}
              </div>
              <div className="px-4 py-2.5 border-t border-stone-100 bg-stone-50/60 flex items-center justify-between">
                <span className="text-[9px] text-charcoal-400 uppercase tracking-wide font-semibold">Placés</span>
                <span className="text-xs font-bold text-charcoal-700">{assignedIds.size}<span className="text-charcoal-300 font-normal">/{guests.length}</span></span>
              </div>
            </div>
          </aside>
        )}

        {/* ── Plan pleine largeur ── */}
        <div className="flex-1 min-w-0 w-full">
          {/* Barre d'outils — bouton Invités + onglets Tables / Animations + Salle / Vue 3D / Zoom */}
          <div className="flex items-center gap-2.5 flex-wrap mb-3">
            {/* Bouton tiroir Invités + placement Auto rapide */}
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setGuestsOpen((o) => !o)}
                aria-expanded={guestsOpen}
                className={`inline-flex items-center gap-1.5 px-3 h-9 rounded-lg border text-xs font-semibold transition-colors shadow-sm ${
                  guestsOpen
                    ? 'bg-rose-50 border-rose-300 text-rose-700'
                    : 'bg-white border-stone-200 text-charcoal-700 hover:border-rose-400 hover:text-rose-600'
                }`}
              >
                {guestsOpen ? <PanelLeftClose className="w-3.5 h-3.5" /> : <PanelLeftOpen className="w-3.5 h-3.5 text-rose-500" />}
                <span>Invités</span>
                <span className={`px-1.5 py-0.5 rounded-full text-[10px] font-bold leading-none ${
                  unassigned.length > 0 ? 'bg-rose-600 text-white' : 'bg-stone-100 text-charcoal-500'
                }`}>
                  {unassigned.length}
                </span>
              </button>
              {!guestsOpen && unassigned.length > 0 && (
                <button type="button" onClick={autoAssign} title="Placer automatiquement les invités restants"
                  className="inline-flex items-center gap-1 px-2.5 h-9 rounded-lg bg-rose-50 border border-rose-200 text-xs font-semibold text-rose-700 hover:bg-rose-100 transition-colors">
                  <Wand2 className="w-3.5 h-3.5" /> Auto
                </button>
              )}
            </div>

            <div className="hidden sm:block w-px h-5 bg-stone-200" />

            <div className="relative flex p-1 rounded-full bg-white border border-stone-200 shadow-sm">
              {/* Pilule glissante derrière l'onglet actif */}
              <span
                className={`absolute top-1 bottom-1 w-[calc(50%-4px)] rounded-full bg-rose-600 shadow transition-transform duration-200 ${
                  toolTab === 'tables' ? 'translate-x-0 left-1' : 'translate-x-full left-1'
                }`}
              />
              {(['tables', 'animations'] as const).map((tab) => (
                <button key={tab} type="button" onClick={() => setToolTab(tab)}
                  className={`relative z-10 flex-1 px-4 py-1.5 rounded-full text-xs font-semibold transition-colors duration-200 ${
                    toolTab === tab ? 'text-white' : 'text-charcoal-500 hover:text-charcoal-700'
                  }`}>
                  {tab === 'tables' ? 'Tables' : 'Animations'}
                </button>
              ))}
            </div>
            {toolTab === 'tables' ? (
              <div className="flex items-center gap-1.5 flex-wrap">
                {TABLE_SHAPES.map((s) => (
                  <button key={s.value} type="button" onClick={() => addTable(s.value)}
                    className="px-3 py-1.5 rounded-lg bg-white border border-dashed border-stone-300 text-xs font-medium text-charcoal-600 hover:border-rose-400 hover:text-rose-600 transition-colors">
                    {s.label}
                  </button>
                ))}
              </div>
            ) : (
              <div className="flex items-center gap-1.5 flex-wrap">
                {ANIMATION_TYPES.map((type) => (
                  <button key={type} type="button" onClick={() => addItem(type)}
                    className="px-3 py-1.5 rounded-lg bg-white border border-dashed border-stone-300 text-xs font-medium text-charcoal-600 hover:border-rose-400 hover:text-rose-600 transition-colors">
                    {ROOM_ITEM_DEFS[type].label}
                  </button>
                ))}
              </div>
            )}
            <div className="flex items-center gap-1.5 ml-auto">
              {/* Annuler / Rétablir collés à la barre du plan sur tablette/desktop */}
              <div className="hidden sm:flex items-center gap-0.5 bg-white border border-stone-200 rounded-lg p-0.5">
                <button type="button" onClick={undo} disabled={!past.current.length} title="Annuler (Ctrl+Z)"
                  className="w-7 h-7 rounded-md flex items-center justify-center text-charcoal-600 hover:bg-stone-100 disabled:opacity-30 transition-colors">
                  <Undo2 className="w-3.5 h-3.5" />
                </button>
                <div className="w-px h-4 bg-stone-200" />
                <button type="button" onClick={redo} disabled={!future.current.length} title="Rétablir (Ctrl+Y)"
                  className="w-7 h-7 rounded-md flex items-center justify-center text-charcoal-600 hover:bg-stone-100 disabled:opacity-30 transition-colors">
                  <Redo2 className="w-3.5 h-3.5" />
                </button>
              </div>
              <button type="button" onClick={() => setRoomPanelOpen((o) => !o)} aria-expanded={roomPanelOpen}
                title="Forme et dimensions de la salle"
                className={`inline-flex items-center gap-1.5 px-3 h-8 rounded-lg border text-xs font-semibold transition-colors ${
                  roomPanelOpen ? 'bg-rose-50 border-rose-300 text-rose-700' : 'bg-white border-stone-200 text-charcoal-600 hover:border-rose-400 hover:text-rose-600'
                }`}>
                <Ruler className="w-3.5 h-3.5" /> Salle
              </button>
              <button type="button" onClick={() => setPreview3D(true)} title="Vue 3D"
                className="inline-flex items-center gap-1.5 px-3 h-8 rounded-lg bg-rose-600 text-white hover:bg-rose-700 text-xs font-semibold transition-colors">
                <Box className="w-3.5 h-3.5" /> Vue 3D
              </button>
              <div className="w-px h-5 bg-stone-200" />
              <button type="button" onClick={() => setZoom((z) => Math.max(0.5, z - 0.15))} title="Zoom -"
                className="w-8 h-8 rounded-lg bg-white border border-stone-200 flex items-center justify-center text-charcoal-500 hover:border-rose-400">
                <ZoomOut className="w-3.5 h-3.5" />
              </button>
              <button type="button" onClick={() => setZoom((z) => Math.min(2, z + 0.15))} title="Zoom +"
                className="w-8 h-8 rounded-lg bg-white border border-stone-200 flex items-center justify-center text-charcoal-500 hover:border-rose-400">
                <ZoomIn className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* Rappel si un invité est prêt à être placé */}
          {selectedGuest && guestById(selectedGuest) && (
            <div className="mb-3 flex items-center justify-between gap-2 px-3.5 py-2 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-800">
              <span>Invité sélectionné : <strong>{guestById(selectedGuest)?.name}</strong>, cliquez sur une chaise libre du plan.</span>
              <button type="button" onClick={() => setSelectedGuest(null)} className="text-rose-500 hover:text-rose-800">
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {/* Barre d'inspecteur horizontale (n'ampute jamais la largeur du plan) */}
          {(selectedTable || selectedItem) && (
            <div className="mb-3 bg-white rounded-xl border border-stone-200/80 shadow-sm px-4 py-2.5 flex items-center gap-4 flex-wrap">
              {selectedTable ? (
                <>
                  <div className="flex items-center gap-2">
                    <span className="text-[10px] font-semibold tracking-[0.1em] uppercase text-charcoal-400">Table</span>
                    <input
                      defaultValue={selectedTable.label}
                      key={selectedTable.id}
                      onBlur={(e) => patchTable({ label: e.target.value || selectedTable.label })}
                      onKeyDown={(e) => e.key === 'Enter' && (e.target as HTMLInputElement).blur()}
                      className="w-36 h-7 px-1.5 bg-stone-50 border border-stone-200 rounded-md font-serif text-sm font-semibold text-charcoal-900 focus:outline-none focus:border-rose-400"
                    />
                  </div>

                  <div className="flex items-center gap-1.5">
                    <span className="text-xs text-charcoal-400 mr-0.5">Places</span>
                    <button type="button" onClick={() => patchTable({ seats: Math.max(2, selectedTable.seats - 1) })}
                      className="w-6 h-6 rounded-md bg-stone-100 text-charcoal-600 font-bold text-xs hover:bg-rose-50 hover:text-rose-600">−</button>
                    <span className="text-xs font-bold text-charcoal-900 w-5 text-center tabular-nums">{selectedTable.seats}</span>
                    <button type="button" onClick={() => patchTable({ seats: Math.min(14, selectedTable.seats + 1) })}
                      className="w-6 h-6 rounded-md bg-stone-100 text-charcoal-600 font-bold text-xs hover:bg-rose-50 hover:text-rose-600">+</button>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <span className="text-xs text-charcoal-400 mr-0.5">Nappe</span>
                    {TABLE_COLORS.map((c) => (
                      <button key={c} type="button" onClick={() => patchTable({ color: c === '#FFFFFF' ? undefined : c })}
                        className={`w-5 h-5 rounded-md border-2 transition-transform ${
                          (selectedTable.color || '#FFFFFF') === c ? 'border-rose-500 scale-110' : 'border-stone-200 hover:border-stone-300'
                        }`}
                        style={{ background: c }} />
                    ))}
                  </div>

                  <div className="flex items-center gap-1">
                    <span className="text-xs text-charcoal-400 mr-1">
                      Chaises{seatTool && <span className="text-rose-600"> · cliquez une chaise</span>}
                    </span>
                    {SEAT_TYPES.map((s) => (
                      <button key={s.value} type="button"
                        onClick={() => setSeatTool(seatTool === s.value ? null : s.value)}
                        className={`inline-flex items-center gap-1 px-2 h-6 rounded-md border text-[10px] font-semibold transition-colors ${
                          seatTool === s.value ? 'border-rose-500 bg-rose-50 text-rose-700' : 'border-stone-200 text-charcoal-500 hover:bg-stone-50'
                        }`}>
                        {s.icon} {s.label}
                      </button>
                    ))}
                  </div>
                </>
              ) : (
                <span className="text-xs font-semibold text-charcoal-700">{selectedItem?.label}</span>
              )}

              {!(selectedTable?.shape === 'round') && (
                <div className="flex items-center gap-1">
                  <button type="button" onClick={() => rotateSelected(-45)} title="-45°"
                    className="w-6 h-6 rounded-md bg-stone-100 flex items-center justify-center text-charcoal-500 hover:bg-rose-50 hover:text-rose-600">
                    <RotateCcw className="w-3 h-3" />
                  </button>
                  <span className="text-xs font-bold text-charcoal-700 w-9 text-center tabular-nums">
                    {(selectedTable || selectedItem)?.rotation || 0}°
                  </span>
                  <button type="button" onClick={() => rotateSelected(45)} title="+45°"
                    className="w-6 h-6 rounded-md bg-stone-100 flex items-center justify-center text-charcoal-500 hover:bg-rose-50 hover:text-rose-600">
                    <RotateCw className="w-3 h-3" />
                  </button>
                </div>
              )}

              <div className="flex items-center gap-1.5 ml-auto">
                <button type="button" onClick={removeSelected}
                  className="inline-flex items-center gap-1 px-2.5 h-7 rounded-md border border-rose-100 text-xs font-semibold text-rose-600 hover:bg-rose-50 transition-colors">
                  <Trash2 className="w-3.5 h-3.5" /> Supprimer
                </button>
                <button type="button" onClick={() => { setSelectedId(null); setSeatTool(null); }} aria-label="Fermer"
                  className="w-7 h-7 rounded-md flex items-center justify-center text-charcoal-400 hover:text-charcoal-700 hover:bg-stone-100">
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          )}

          {/* Panneau Salle — forme + dimensions (aperçu en direct, enregistrement différé) */}
          {roomPanelOpen && (
            <div className="mb-3 bg-white rounded-xl border border-stone-200/80 shadow-sm p-4 sm:p-5">
              <div className="flex items-center justify-between mb-3">
                <p className="text-[10px] font-semibold tracking-[0.1em] uppercase text-charcoal-400">Forme et dimensions de la salle</p>
                <button type="button" onClick={() => setRoomPanelOpen(false)} aria-label="Fermer"
                  className="w-6 h-6 rounded-md flex items-center justify-center text-charcoal-300 hover:text-charcoal-600 hover:bg-stone-100">
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
              <div className="max-w-md">
                <RoomShapePicker value={room} onChange={setRoomDraft} />
              </div>
            </div>
          )}

          {/* Canvas — l'extérieur est légèrement plus sombre que le sol : la forme de la salle se lit d'un coup d'œil */}
          <div ref={wrapRef} className="relative overflow-hidden rounded-2xl border border-stone-200 bg-[#ECE7E1]">
            {/* Mobile : Annuler / Rétablir flottants directement dans le coin du plan — zéro scroll pour corriger un geste */}
            <div onPointerDown={(e) => e.stopPropagation()} onClick={(e) => e.stopPropagation()}
              className="sm:hidden absolute top-2.5 right-2.5 z-10 flex items-center gap-0.5 bg-white/95 backdrop-blur border border-stone-200/90 rounded-lg p-0.5 shadow-md">
              <button type="button" onClick={undo} disabled={!past.current.length} aria-label="Annuler"
                className="w-8 h-8 rounded-md flex items-center justify-center text-charcoal-700 active:bg-stone-100 disabled:opacity-30">
                <Undo2 className="w-4 h-4" />
              </button>
              <div className="w-px h-4 bg-stone-200" />
              <button type="button" onClick={redo} disabled={!future.current.length} aria-label="Rétablir"
                className="w-8 h-8 rounded-md flex items-center justify-center text-charcoal-700 active:bg-stone-100 disabled:opacity-30">
                <Redo2 className="w-4 h-4" />
              </button>
            </div>
            <svg ref={svgRef} viewBox={`0 0 ${W} ${H}`}
              className="w-full select-none touch-none block"
              onPointerMove={onPointerMove}
              onPointerUp={onPointerUp}
              onPointerLeave={onPointerUp}
              onContextMenu={(e) => e.preventDefault()}
              onClick={() => { setSelectedId(null); setSeatTool(null); setMenu(null); }}>
              <g ref={gRef} transform={`translate(${(1 - zoom) * W / 2} ${(1 - zoom) * H / 2}) scale(${zoom})`}>
                {/* Sol de la salle (contour réel) + murs */}
                <polygon points={poly.map((p) => `${p.x},${p.y}`).join(' ')} fill="#FBFAF8" stroke="#C9C0B6" strokeWidth={4} strokeLinejoin="round" />
                {/* Cotes */}
                <text x={W / 2} y={22} textAnchor="middle" fontSize="13" fill="#A39A90" fontWeight="600">{room.width_m} m</text>
                <text x={18} y={H / 2} textAnchor="middle" fontSize="13" fill="#A39A90" fontWeight="600" transform={`rotate(-90 18 ${H / 2})`}>{room.length_m} m</text>

                {plan!.tables.length === 0 && plan!.room_items.length === 0 && (
                  <text x={W / 2} y={H / 2} textAnchor="middle" fill="#A0978F" fontSize="20" fontFamily="serif" fontStyle="italic">
                    Lancez l’assistant pour générer votre salle en 1 minute
                  </text>
                )}

                {/* Éléments de salle — fond blanc doux, icône Flaticon-flat + label */}
                {plan!.room_items.map((it) => {
                  const sel = selectedId === it.id;
                  const cx = it.x + it.w / 2;
                  const cy = it.y + it.h / 2;
                  const isLarge = it.h >= 70;
                  return (
                    <g key={it.id} transform={`rotate(${it.rotation} ${cx} ${cy})`}>
                      <g onPointerDown={(e) => startDrag('item', it.id, it.x, it.y, e)}
                        onClick={(e) => e.stopPropagation()}
                        onContextMenu={(e) => openMenu(it.id, e)}
                        className="cursor-grab active:cursor-grabbing">
                        {/* Ombre légère */}
                        <rect x={it.x + 1.5} y={it.y + 2} width={it.w} height={it.h}
                          rx={10} fill="rgba(0,0,0,0.05)" />
                        {/* Corps */}
                        <rect x={it.x} y={it.y} width={it.w} height={it.h}
                          rx={10} fill="#FAFAF9"
                          stroke={sel ? '#E11D48' : '#E2DCDA'} strokeWidth={sel ? 2 : 1}
                          strokeDasharray={it.type === 'entrance' ? '6 4' : '0'} />
                        {/* Icône + label via foreignObject */}
                        <foreignObject x={it.x} y={it.y} width={it.w} height={it.h} pointerEvents="none">
                          <div style={{ width: '100%', height: '100%', display: 'flex', flexDirection: isLarge ? 'column' : 'row', alignItems: 'center', justifyContent: 'center', gap: isLarge ? 4 : 6, padding: '4px 6px', boxSizing: 'border-box' }}>
                            <span style={{ display: 'flex', flexShrink: 0 }}>{ITEM_ICON_SMALL(it.type)}</span>
                            {it.w > 65 && (
                              <span style={{ fontSize: 9.5, fontWeight: 700, color: '#57534E', textAlign: 'center', lineHeight: 1.3, letterSpacing: '0.01em' }}>
                                {it.label}
                              </span>
                            )}
                          </div>
                        </foreignObject>
                      </g>
                      {sel && rotateHandle({ cx, topY: it.y - 6, id: it.id })}
                    </g>
                  );
                })}

                {/* Tables + chaises */}
                {plan!.tables.map((t) => {
                  const { w, h } = tableSize(t);
                  const c = tableCenter(t);
                  const seats = seatPositions(t);
                  const sel = selectedId === t.id;
                  const tColor = t.color || '#EDE8E3'; // beige doux par défaut
                  const occupied = Object.keys(plan!.assignments).filter((k) => k.startsWith(`${t.id}_`)).length;
                  return (
                    <g key={t.id} transform={`rotate(${t.rotation} ${c.x} ${c.y})`}>

                      {/* Chaises — rectangles arrondis orientés (style plan architecte) */}
                      {seats.map((p, i) => {
                        const key = seatKey(t.id, i);
                        const occ = plan!.assignments[key];
                        const g = guestById(occ);
                        const st = seatStyle(t.seat_types?.[i]);
                        const awaiting = !occ && !!selectedGuest;
                        const cFill = occ ? '#C4849A' : st ? st.fill : '#D6CFC9';
                        const cStroke = (seatTool || awaiting) && !occ ? '#E11D48' : occ ? '#BE123C' : st ? st.stroke : '#B5AEA8';
                        const cW = st?.value === 'enfant' ? CHAIR_W - 3 : CHAIR_W;
                        const cH = st?.value === 'enfant' ? CHAIR_H - 2 : CHAIR_H;
                        return (
                          <g key={key}
                            transform={`rotate(${p.angle} ${p.x} ${p.y})`}
                            onClick={(e) => { e.stopPropagation(); onSeatClick(t.id, i); }}
                            onContextMenu={(e) => openMenu(t.id, e)}
                            onDragOver={(e) => e.preventDefault()}
                            onDrop={(e) => onSeatDrop(t.id, i, e)}
                            className="cursor-pointer">
                            {g && <title>{g.name}</title>}
                            {/* Corps de la chaise */}
                            <rect x={p.x - cW / 2} y={p.y - cH / 2} width={cW} height={cH} rx={3}
                              fill={cFill} stroke={cStroke} strokeWidth={(seatTool || awaiting) && !occ ? 2 : 0.8} />
                            {/* Dossier (petite bande supérieure) */}
                            <rect x={p.x - cW / 2} y={p.y - cH / 2 - 3} width={cW} height={3} rx={1.5}
                              fill={cFill} stroke={cStroke} strokeWidth={(seatTool || awaiting) && !occ ? 2 : 0.8} />
                            {/* Initiale si occupé */}
                            {occ && g && (
                              <text x={p.x} y={p.y + 3} textAnchor="middle" fontSize="6.5" fill="white"
                                fontWeight="700" pointerEvents="none">
                                {g.name.slice(0, 1).toUpperCase()}
                              </text>
                            )}
                          </g>
                        );
                      })}

                      {/* Surface de la table */}
                      <g onPointerDown={(e) => startDrag('table', t.id, t.x, t.y, e)}
                        onClick={(e) => e.stopPropagation()}
                        onContextMenu={(e) => openMenu(t.id, e)}
                        className="cursor-grab active:cursor-grabbing">
                        {t.shape === 'round' ? (
                          <>
                            {/* Ombre légère */}
                            <circle cx={c.x + 1.5} cy={c.y + 2} r={ROUND_R} fill="rgba(0,0,0,0.06)" />
                            {/* Table */}
                            <circle cx={c.x} cy={c.y} r={ROUND_R} fill={tColor}
                              stroke={sel ? '#E11D48' : '#B4A79C'} strokeWidth={sel ? 2.5 : 1.5} />
                            {/* Anneau intérieur (bordure de nappe) */}
                            <circle cx={c.x} cy={c.y} r={ROUND_R - 5} fill="none"
                              stroke={sel ? '#E11D48' : '#C8BCAF'} strokeWidth={0.75} strokeDasharray="4 3" />
                          </>
                        ) : t.shape === 'oval' ? (
                          <>
                            <ellipse cx={c.x + 1.5} cy={c.y + 2} rx={w / 2} ry={h / 2} fill="rgba(0,0,0,0.06)" />
                            <ellipse cx={c.x} cy={c.y} rx={w / 2} ry={h / 2} fill={tColor}
                              stroke={sel ? '#E11D48' : '#B4A79C'} strokeWidth={sel ? 2.5 : 1.5} />
                            <ellipse cx={c.x} cy={c.y} rx={w / 2 - 5} ry={h / 2 - 5} fill="none"
                              stroke={sel ? '#E11D48' : '#C8BCAF'} strokeWidth={0.75} strokeDasharray="4 3" />
                          </>
                        ) : (
                          <>
                            <rect x={t.x + 1.5} y={t.y + 2} width={w} height={h} rx={t.shape === 'rect' ? 8 : 6}
                              fill="rgba(0,0,0,0.06)" />
                            <rect x={t.x} y={t.y} width={w} height={h} rx={t.shape === 'rect' ? 8 : 6}
                              fill={tColor} stroke={sel ? '#E11D48' : '#B4A79C'} strokeWidth={sel ? 2.5 : 1.5} />
                            <rect x={t.x + 5} y={t.y + 4} width={w - 10} height={h - 8}
                              rx={t.shape === 'rect' ? 5 : 4} fill="none"
                              stroke={sel ? '#E11D48' : '#C8BCAF'} strokeWidth={0.75} strokeDasharray="4 3" />
                          </>
                        )}
                        {/* Label + occupation */}
                        <text x={c.x} y={c.y + (t.shape === 'round' || t.shape === 'oval' ? -3 : -2)}
                          textAnchor="middle" fontSize="10.5" fill="#57534E"
                          fontWeight="600" fontFamily="serif" pointerEvents="none">
                          {t.label}
                        </text>
                        <text x={c.x} y={c.y + (t.shape === 'round' || t.shape === 'oval' ? 10 : 11)}
                          textAnchor="middle" fontSize="8" fill="#9C948D" pointerEvents="none">
                          {occupied}/{t.seats}
                        </text>
                      </g>

                      {/* Poignée de rotation — visible quand la table est sélectionnée */}
                      {sel && t.shape !== 'round' && rotateHandle({ cx: c.x, topY: t.y - 18, id: t.id })}
                    </g>
                  );
                })}
              </g>
            </svg>

            {/* Barre d'actions flottante — sous l'élément sélectionné : tourner, dupliquer, supprimer sans quitter le plan */}
            {(() => {
              const el = selectedTable || selectedItem;
              const svg = svgRef.current;
              const wrap = wrapRef.current;
              if (!el || !svg || !wrap || menu || dragRef.current?.moved) return null;
              const c = elementCenter(el.id);
              if (!c) return null;
              const sz = selectedTable ? tableSize(selectedTable) : { w: selectedItem!.w, h: selectedItem!.h };
              const th = ((el.rotation || 0) * Math.PI) / 180;
              const halfH = (Math.abs(Math.sin(th)) * sz.w) / 2 + (Math.abs(Math.cos(th)) * sz.h) / 2 + (selectedTable ? 30 : 12);
              const r = svg.getBoundingClientRect();
              const wr = wrap.getBoundingClientRect();
              const s = r.width / W;
              const left = Math.min(Math.max(r.left - wr.left + ((1 - zoom) * (W / 2) + zoom * c.x) * s, 84), wr.width - 84);
              const top = Math.min(r.top - wr.top + ((1 - zoom) * (H / 2) + zoom * (c.y + halfH)) * s + 8, wr.height - 46);
              const btn = 'w-9 h-9 flex items-center justify-center rounded-md text-charcoal-600 hover:bg-stone-100 transition-colors';
              return (
                <div style={{ left, top }} onPointerDown={(e) => e.stopPropagation()} onClick={(e) => e.stopPropagation()}
                  className="absolute -translate-x-1/2 z-10 flex items-center gap-0.5 p-1 bg-white rounded-lg shadow-lg border border-stone-200">
                  <button type="button" className={btn} title="Pivoter à gauche (−45°)" onClick={() => rotateById(el.id, -45)}><RotateCcw className="w-4 h-4" /></button>
                  <button type="button" className={btn} title="Pivoter à droite (+45°)" onClick={() => rotateById(el.id, 45)}><RotateCw className="w-4 h-4" /></button>
                  <button type="button" className={btn} title="Dupliquer (Ctrl+D)" onClick={() => duplicateById(el.id)}><Copy className="w-4 h-4" /></button>
                  <span className="w-px h-5 bg-stone-200 mx-0.5" />
                  <button type="button" className={`${btn} text-rose-600 hover:bg-rose-50`} title="Supprimer (Suppr)" onClick={() => removeById(el.id)}><Trash2 className="w-4 h-4" /></button>
                </div>
              );
            })()}
          </div>

          <p className="mt-2 text-[11px] text-charcoal-300">
            Astuce : clic droit (ou appui long sur mobile) sur une table ou un élément pour le tourner, le dupliquer ou le supprimer, Suppr, Ctrl+D, Ctrl+Z fonctionnent aussi.
          </p>

          {/* Légende */}
          <div className="flex items-center gap-4 mt-3 text-[11px] text-charcoal-400 flex-wrap">
            <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full bg-white border border-charcoal-300 inline-block" /> Libre</span>
            <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full bg-rose-700 inline-block" /> Occupée</span>
            <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full inline-block" style={{ background: '#FBD3E0', border: '1.5px solid #E5A0B7' }} /> Enfant</span>
            <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full inline-block" style={{ background: '#D7E4F4', border: '1.5px solid #8FB3DB' }} /> PMR</span>
            <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full inline-block" style={{ background: '#F3E4C0', border: '1.5px solid #CBA75B' }} /> VIP</span>
          </div>
        </div>
      </div>

      {wizardOpen && (
        <SetupWizard
          guestCount={guests.length}
          initialRoom={room}
          isEdit={plan!.tables.length > 0}
          onClose={() => setWizardOpen(false)}
          onGenerate={generateHall}
        />
      )}

      {preview3D && plan && (
        <Scene3D
          plan={{ ...plan, room }}
          guests={guests}
          onClose={() => setPreview3D(false)}
          onMoveTable={async (id, x, y, commit) => {
            if (!commit) { setPlan((p) => p && { ...p, tables: p.tables.map((t) => (t.id === id ? { ...t, x, y } : t)) }); return; }
            checkpoint();
            const tables = await service.moveTable(plan, id, x, y);
            setPlan((p) => p && { ...p, tables });
          }}
          onMoveItem={async (id, x, y, commit) => {
            if (!commit) { setPlan((p) => p && { ...p, room_items: p.room_items.map((i) => (i.id === id ? { ...i, x, y } : i)) }); return; }
            checkpoint();
            const room_items = await service.moveRoomItem(plan, id, x, y);
            setPlan((p) => p && { ...p, room_items });
          }}
          onRotate={rotateById}
          onDuplicate={duplicateById}
          onDelete={removeById}
          onDecorChange={async (patch) => {
            const next = await service.setDecor({ ...plan, decor: { ...DEFAULT_DECOR, ...(plan.decor || {}) } }, patch);
            setPlan((p) => p && { ...p, decor: next.decor });
          }}
          onRoomChange={setRoomDraft}
        />
      )}

      {menu && (() => {
        const t = plan!.tables.find((x) => x.id === menu.id);
        const it = plan!.room_items.find((x) => x.id === menu.id);
        if (!t && !it) return null;
        return (
          <ContextMenu x={menu.x} y={menu.y} title={t ? t.label : it?.label} onClose={() => setMenu(null)}
            items={[
              { key: 'l', label: 'Pivoter à gauche', icon: <RotateCcw className="w-4 h-4" />, onClick: () => rotateById(menu.id, -45) },
              { key: 'r', label: 'Pivoter à droite', icon: <RotateCw className="w-4 h-4" />, onClick: () => rotateById(menu.id, 45) },
              { key: 'd', label: 'Dupliquer', icon: <Copy className="w-4 h-4" />, onClick: () => duplicateById(menu.id) },
              { key: 'x', label: t ? 'Supprimer la table' : 'Supprimer l’élément', icon: <Trash2 className="w-4 h-4" />, danger: true, onClick: () => removeById(menu.id) },
            ]} />
        );
      })()}
    </div>
  );
}
