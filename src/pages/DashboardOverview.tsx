import { useDashboardData } from '@/hooks/useDashboardData';
import { enrichMedizingeraete } from '@/lib/enrich';
import type { EnrichedMedizingeraete } from '@/types/enriched';
import { APP_IDS, LOOKUP_OPTIONS } from '@/types/app';
import { LivingAppsService } from '@/services/livingAppsService';
import { formatDate, lookupKey } from '@/lib/formatters';
import { useState, useMemo, useCallback } from 'react';
import { Skeleton } from '@/components/ui/skeleton';
import { Button } from '@/components/ui/button';
import {
  IconAlertCircle, IconTool, IconRefresh, IconCheck,
  IconPlus, IconAlertTriangle, IconClock, IconCircleCheck,
  IconStethoscope,
} from '@tabler/icons-react';
import { format, addDays } from 'date-fns';
import { useClock, gruss, namen, undoToast } from '@/lib/polish';
import { DashboardGrid } from '@/components/DashboardGrid';
import { StatCardRow, StatCard } from '@/components/StatCard';
import { WorkList } from '@/components/WorkList';
import { HeroBanner } from '@/components/HeroBanner';
import { MedizingeraeteDialog } from '@/components/dialogs/MedizingeraeteDialog';
import { AI_PHOTO_SCAN, AI_PHOTO_LOCATION } from '@/config/ai-features';
import {
  RecordOverlay,
  RecordHeader,
  RecordSection,
  RecordField,
  RecordAttachments,
  useRecordOverlayStack,
} from '@/components/widgets/RecordView';
import {
  TableWidget,
  TableSkeleton,
  TableError,
  type TableColumn,
  type TableRow,
} from '@/components/widgets/TableWidget';
import {
  ChartWidget,
  ChartSkeleton,
} from '@/components/widgets/ChartWidget';

const APPGROUP_ID = '6a4f455539b3963384f438df';
const REPAIR_ENDPOINT = '/claude/build/repair';

const ROW_PREFIX = 'geraet';

function geraetIdOf(row: TableRow<EnrichedMedizingeraete>): string {
  return row.id.split(':')[1] ?? '';
}

function pruefStatusTone(key: string | undefined) {
  if (key === 'ueberfaellig') return 'destructive' as const;
  if (key === 'bald_faellig') return 'warning' as const;
  return 'default' as const;
}

export default function DashboardOverview() {
  const clock = useClock();
  const {
    wartungsfirmen, medizingeraete, setMedizingeraete,
    wartungsfirmenMap,
    loading, error, fetchAll,
  } = useDashboardData();

  const enrichedMedizingeraete = enrichMedizingeraete(medizingeraete, { wartungsfirmenMap });

  const [createOpen, setCreateOpen] = useState(false);
  const [editRecord, setEditRecord] = useState<EnrichedMedizingeraete | null>(null);
  const [statusFilter, setStatusFilter] = useState<string | null>(null);

  const overlay = useRecordOverlayStack<{ id: string }>();

  // ALL hooks before early returns
  const today = format(clock, 'yyyy-MM-dd');
  const in30days = format(addDays(clock, 30), 'yyyy-MM-dd');

  const ueberfaellig = useMemo(
    () => enrichedMedizingeraete.filter(r => lookupKey(r.fields.pruefstatus) === 'ueberfaellig'),
    [enrichedMedizingeraete],
  );
  const baldFaellig = useMemo(
    () => enrichedMedizingeraete.filter(r => lookupKey(r.fields.pruefstatus) === 'bald_faellig'),
    [enrichedMedizingeraete],
  );
  const aktuell = useMemo(
    () => enrichedMedizingeraete.filter(r => lookupKey(r.fields.pruefstatus) === 'aktuell'),
    [enrichedMedizingeraete],
  );

  // Filtered rows for the table (driven by status filter)
  const filteredGeraete = useMemo(
    () => statusFilter
      ? enrichedMedizingeraete.filter(r => lookupKey(r.fields.pruefstatus) === statusFilter)
      : enrichedMedizingeraete,
    [enrichedMedizingeraete, statusFilter],
  );

  // Bald fällige Geräte nach nächster Wartung/MTK sortiert
  const naechstFaellig = useMemo(() => {
    return [...enrichedMedizingeraete]
      .filter(r => r.fields.naechste_wartung || r.fields.naechste_mtk)
      .sort((a, b) => {
        const da = a.fields.naechste_wartung ?? a.fields.naechste_mtk ?? '';
        const db = b.fields.naechste_wartung ?? b.fields.naechste_mtk ?? '';
        return da.localeCompare(db);
      })
      .filter(r => {
        const d = r.fields.naechste_wartung ?? r.fields.naechste_mtk ?? '';
        return d >= today && d <= in30days;
      })
      .slice(0, 8);
  }, [enrichedMedizingeraete, today, in30days]);

  const tableRows = useMemo<TableRow<EnrichedMedizingeraete>[]>(
    () => filteredGeraete.map(r => ({ id: `${ROW_PREFIX}:${r.record_id}`, data: r })),
    [filteredGeraete],
  );

  const chartRows = useMemo(
    () => enrichedMedizingeraete.map(r => ({ id: `${ROW_PREFIX}:${r.record_id}`, data: r })),
    [enrichedMedizingeraete],
  );

  const advanceToPruefungDone = useCallback(async (r: EnrichedMedizingeraete) => {
    const prev = r.fields.pruefstatus;
    setMedizingeraete(prev2 =>
      prev2.map(g => g.record_id === r.record_id
        ? { ...g, fields: { ...g.fields, pruefstatus: { key: 'aktuell', label: 'Aktuell – kein Handlungsbedarf' } } }
        : g),
    );
    try {
      await LivingAppsService.updateMedizingeraeteEntry(r.record_id, {
        pruefstatus: 'aktuell',
        letzte_pruefung: today,
      });
    } catch {
      await fetchAll();
    }
    undoToast(`${r.fields.bezeichnung} als geprüft markiert`, async () => {
      setMedizingeraete(prev2 =>
        prev2.map(g => g.record_id === r.record_id
          ? { ...g, fields: { ...g.fields, pruefstatus: prev } }
          : g),
      );
      await LivingAppsService.updateMedizingeraeteEntry(r.record_id, {
        pruefstatus: lookupKey(prev) ?? 'ueberfaellig',
      });
    });
  }, [fetchAll, setMedizingeraete, today]);

  const columns = useMemo<TableColumn<EnrichedMedizingeraete>[]>(() => [
    {
      key: 'bezeichnung',
      label: 'Gerät',
      accessor: r => r.data.fields.bezeichnung,
      cardRole: 'title',
      priority: 100,
    },
    {
      key: 'raum',
      label: 'Raum',
      accessor: r => r.data.fields.raum,
      format: 'pill',
      filterable: true,
      cardRole: 'subtitle',
    },
    {
      key: 'pruefstatus',
      label: 'Prüfstatus',
      accessor: r => r.data.fields.pruefstatus,
      format: 'pill',
      filterable: true,
      responsive: 'keep',
    },
    {
      key: 'naechste_wartung',
      label: 'Nächste Wartung',
      accessor: r => r.data.fields.naechste_wartung,
      format: 'date',
    },
    {
      key: 'naechste_mtk',
      label: 'Nächste MTK',
      accessor: r => r.data.fields.naechste_mtk,
      format: 'date',
    },
    {
      key: 'hersteller',
      label: 'Hersteller',
      accessor: r => r.data.fields.hersteller,
    },
    {
      key: 'wartungsfirma',
      label: 'Wartungsfirma',
      accessor: r => r.data.wartungsfirmaName || null,
    },
  ], []);

  const currentRecord = overlay.top
    ? enrichedMedizingeraete.find(r => r.record_id === overlay.top!.id)
    : undefined;

  const kontextSatz = useMemo(() => {
    if (ueberfaellig.length > 0) {
      return `${namen(ueberfaellig.map(r => r.fields.bezeichnung ?? ''))} ${ueberfaellig.length === 1 ? 'ist' : 'sind'} überfällig.`;
    }
    if (baldFaellig.length > 0) {
      return `${baldFaellig.length} ${baldFaellig.length === 1 ? 'Gerät wird' : 'Geräte werden'} bald fällig.`;
    }
    return `Alle ${enrichedMedizingeraete.length} Geräte aktuell geprüft.`;
  }, [ueberfaellig, baldFaellig, enrichedMedizingeraete.length]);

  if (loading) return <DashboardSkeleton />;
  if (error) return <DashboardError error={error} onRetry={fetchAll} />;

  const firstUeberfaellig = ueberfaellig[0];

  return (
    <>
      <div className="mb-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-foreground">{gruss(clock)}</h1>
          <p className="text-sm text-muted-foreground mt-0.5">{kontextSatz}</p>
        </div>
        <Button onClick={() => setCreateOpen(true)} className="shrink-0">
          <IconPlus size={16} className="mr-1.5 shrink-0" />
          Gerät aufnehmen
        </Button>
      </div>

      <DashboardGrid
        variant="wide"
        hero={
          firstUeberfaellig ? (
            <HeroBanner
              icon={<IconAlertTriangle size={18} />}
              tone="destructive"
              action={{
                label: 'Als geprüft markieren',
                onClick: () => advanceToPruefungDone(firstUeberfaellig),
              }}
            >
              <b>{namen(ueberfaellig.map(r => r.fields.bezeichnung ?? ''))}</b>{' '}
              {ueberfaellig.length === 1 ? 'ist' : 'sind'} überfällig — sofortiger Handlungsbedarf.
            </HeroBanner>
          ) : null
        }
        kpis={
          <StatCardRow>
            <StatCard
              title="Überfällig"
              value={ueberfaellig.length}
              description={ueberfaellig.length > 0 ? 'Sofort handeln' : 'Alles geprüft'}
              icon={<IconAlertCircle size={18} className="text-muted-foreground" />}
              tone={ueberfaellig.length > 0 ? 'destructive' : 'default'}
              onClick={() => setStatusFilter(f => f === 'ueberfaellig' ? null : 'ueberfaellig')}
              active={statusFilter === 'ueberfaellig'}
            />
            <StatCard
              title="Bald fällig"
              value={baldFaellig.length}
              description="Innerhalb von 30 Tagen"
              icon={<IconClock size={18} className="text-muted-foreground" />}
              tone={baldFaellig.length > 0 ? 'warning' : 'default'}
              onClick={() => setStatusFilter(f => f === 'bald_faellig' ? null : 'bald_faellig')}
              active={statusFilter === 'bald_faellig'}
            />
            <StatCard
              title="Aktuell"
              value={aktuell.length}
              description="Kein Handlungsbedarf"
              icon={<IconCircleCheck size={18} className="text-muted-foreground" />}
              tone="default"
              onClick={() => setStatusFilter(f => f === 'aktuell' ? null : 'aktuell')}
              active={statusFilter === 'aktuell'}
            />
            <StatCard
              title="Alle Geräte"
              value={enrichedMedizingeraete.length}
              description={`${wartungsfirmen.length} Wartungsfirm${wartungsfirmen.length === 1 ? 'a' : 'en'} hinterlegt`}
              icon={<IconStethoscope size={18} className="text-muted-foreground" />}
              tone="default"
              onClick={() => setStatusFilter(null)}
              active={statusFilter === null}
            />
          </StatCardRow>
        }
        primary={
          <TableWidget
            columns={columns}
            rows={tableRows}
            initialSort={{ key: 'pruefstatus', dir: 'asc' }}
            searchPlaceholder="Gerät suchen …"
            toneForRow={row => pruefStatusTone(lookupKey(row.data.fields.pruefstatus))}
            onRowClick={row => overlay.replace({ id: geraetIdOf(row) })}
          />
        }
        aside={
          <>
            <WorkList
              title="Fällig in 30 Tagen"
              icon={<IconClock size={14} className="shrink-0" />}
              items={naechstFaellig.map(r => ({
                id: r.record_id,
                title: r.fields.bezeichnung ?? '—',
                secondLine: (
                  <>
                    <span className="text-muted-foreground">
                      {r.fields.naechste_wartung
                        ? `Wartung ${formatDate(r.fields.naechste_wartung)}`
                        : r.fields.naechste_mtk
                        ? `MTK ${formatDate(r.fields.naechste_mtk)}`
                        : ''}
                    </span>
                    {r.fields.raum?.label ? (
                      <span className="text-muted-foreground"> · {r.fields.raum.label}</span>
                    ) : null}
                  </>
                ),
                action: {
                  label: '✓ Erledigt',
                  onClick: () => advanceToPruefungDone(r),
                },
              }))}
              onItemClick={id => overlay.replace({ id })}
              empty={{
                text: 'Keine Maßnahmen in den nächsten 30 Tagen fällig.',
                action: { label: 'Gerät aufnehmen', onClick: () => setCreateOpen(true) },
              }}
            />
            <ChartWidget<EnrichedMedizingeraete>
              title="Geräte nach Raum"
              rows={chartRows}
              dimension={{
                kind: 'category',
                accessor: r => r.data.fields.raum,
                label: 'Raum',
              }}
            />
          </>
        }
      />

      {/* Create dialog */}
      <MedizingeraeteDialog
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        onSubmit={async (fields) => {
          await LivingAppsService.createMedizingeraeteEntry(fields);
          fetchAll();
        }}
        wartungsfirmenList={wartungsfirmen}
        enablePhotoScan={AI_PHOTO_SCAN['Medizingeraete']}
        enablePhotoLocation={AI_PHOTO_LOCATION['Medizingeraete']}
      />

      {/* Edit dialog */}
      <MedizingeraeteDialog
        open={!!editRecord}
        onClose={() => setEditRecord(null)}
        onSubmit={async (fields) => {
          if (!editRecord) return;
          await LivingAppsService.updateMedizingeraeteEntry(editRecord.record_id, fields);
          fetchAll();
        }}
        defaultValues={editRecord?.fields}
        recordId={editRecord?.record_id}
        wartungsfirmenList={wartungsfirmen}
        enablePhotoScan={AI_PHOTO_SCAN['Medizingeraete']}
        enablePhotoLocation={AI_PHOTO_LOCATION['Medizingeraete']}
      />

      {/* Record overlay */}
      <RecordOverlay
        open={overlay.open}
        onClose={overlay.close}
        onEdit={currentRecord ? () => { setEditRecord(currentRecord); overlay.close(); } : undefined}
        ariaLabel="Medizingerät"
        footer={
          currentRecord && lookupKey(currentRecord.fields.pruefstatus) !== 'aktuell' ? (
            <button
              type="button"
              onClick={() => { advanceToPruefungDone(currentRecord); overlay.close(); }}
              className="inline-flex items-center justify-center gap-1.5 min-h-9 rounded-lg bg-primary text-primary-foreground px-4 text-sm font-medium hover:bg-primary/90 transition-colors"
            >
              <IconCircleCheck size={14} className="shrink-0" />
              Als geprüft markieren
            </button>
          ) : null
        }
      >
        {currentRecord && (
          <>
            <RecordHeader
              title={currentRecord.fields.bezeichnung ?? 'Ohne Bezeichnung'}
              subtitle={currentRecord.fields.pruefstatus?.label}
              badges={currentRecord.fields.raum ? [currentRecord.fields.raum.label] : undefined}
            />
            <RecordSection title="Gerätedaten" cols={2}>
              <RecordField label="Seriennummer" value={currentRecord.fields.seriennummer} />
              <RecordField label="Hersteller" value={currentRecord.fields.hersteller} />
              <RecordField label="Raum / Standort" value={currentRecord.fields.raum} format="pill" />
              {currentRecord.fields.raum_sonstiges && (
                <RecordField label="Standort (Sonstiges)" value={currentRecord.fields.raum_sonstiges} />
              )}
            </RecordSection>
            <RecordSection title="Prüfung & Wartung" cols={2}>
              <RecordField label="Letzte Prüfung" value={currentRecord.fields.letzte_pruefung} format="date" />
              <RecordField label="Nächste MTK" value={currentRecord.fields.naechste_mtk} format="date" />
              <RecordField label="Nächste Wartung" value={currentRecord.fields.naechste_wartung} format="date" />
              <RecordField label="Art der Maßnahme" value={
                Array.isArray(currentRecord.fields.art_massnahme) && currentRecord.fields.art_massnahme.length > 0
                  ? currentRecord.fields.art_massnahme.map(v => (v as { label?: string }).label ?? String(v)).join(', ')
                  : null
              } />
              <RecordField label="Prüfstatus" value={currentRecord.fields.pruefstatus} format="pill" />
              <RecordField label="Wartungsfirma" value={currentRecord.wartungsfirmaName || null} />
            </RecordSection>
            {currentRecord.fields.bemerkungen && (
              <RecordSection title="Bemerkungen">
                <RecordField label="" value={currentRecord.fields.bemerkungen} format="longtext" />
              </RecordSection>
            )}
            <RecordAttachments appId={APP_IDS.MEDIZINGERAETE} recordId={currentRecord.record_id} />
          </>
        )}
      </RecordOverlay>
    </>
  );
}

function DashboardSkeleton() {
  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-9 w-36" />
      </div>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {[...Array(4)].map((_, i) => <Skeleton key={i} className="h-24 rounded-2xl" />)}
      </div>
      <Skeleton className="h-64 rounded-2xl" />
    </div>
  );
}

function DashboardError({ error, onRetry }: { error: Error; onRetry: () => void }) {
  const [repairing, setRepairing] = useState(false);
  const [repairStatus, setRepairStatus] = useState('');
  const [repairDone, setRepairDone] = useState(false);
  const [repairFailed, setRepairFailed] = useState(false);

  const handleRepair = async () => {
    setRepairing(true);
    setRepairStatus('Reparatur wird gestartet...');
    setRepairFailed(false);

    const errorContext = JSON.stringify({
      type: 'data_loading',
      message: error.message,
      stack: (error.stack ?? '').split('\n').slice(0, 10).join('\n'),
      url: window.location.href,
    });

    try {
      const resp = await fetch(REPAIR_ENDPOINT, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ appgroup_id: APPGROUP_ID, error_context: errorContext }),
      });

      if (!resp.ok || !resp.body) {
        setRepairing(false);
        setRepairFailed(true);
        return;
      }

      const reader = resp.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';

      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n');
        buffer = lines.pop() || '';
        for (const raw of lines) {
          const line = raw.trim();
          if (!line.startsWith('data: ')) continue;
          const content = line.slice(6);
          if (content.startsWith('[STATUS]')) {
            setRepairStatus(content.replace(/^\[STATUS]\s*/, ''));
          }
          if (content.startsWith('[DONE]')) {
            setRepairDone(true);
            setRepairing(false);
          }
          if (content.startsWith('[ERROR]') && !content.includes('Dashboard-Links')) {
            setRepairFailed(true);
          }
        }
      }
    } catch {
      setRepairing(false);
      setRepairFailed(true);
    }
  };

  if (repairDone) {
    return (
      <div className="flex flex-col items-center justify-center py-24 gap-4">
        <div className="w-12 h-12 rounded-2xl bg-green-500/10 flex items-center justify-center">
          <IconCheck size={22} className="text-green-500" />
        </div>
        <div className="text-center">
          <h3 className="font-semibold text-foreground mb-1">Dashboard repariert</h3>
          <p className="text-sm text-muted-foreground max-w-xs">Das Problem wurde behoben. Bitte laden Sie die Seite neu.</p>
        </div>
        <Button size="sm" onClick={() => window.location.reload()}>
          <IconRefresh size={14} className="mr-1" />Neu laden
        </Button>
      </div>
    );
  }

  return (
    <div className="flex flex-col items-center justify-center py-24 gap-4">
      <div className="w-12 h-12 rounded-2xl bg-destructive/10 flex items-center justify-center">
        <IconAlertCircle size={22} className="text-destructive" />
      </div>
      <div className="text-center">
        <h3 className="font-semibold text-foreground mb-1">Fehler beim Laden</h3>
        <p className="text-sm text-muted-foreground max-w-xs">
          {repairing ? repairStatus : error.message}
        </p>
      </div>
      <div className="flex gap-2">
        <Button variant="outline" size="sm" onClick={onRetry} disabled={repairing}>Erneut versuchen</Button>
        <Button size="sm" onClick={handleRepair} disabled={repairing}>
          {repairing
            ? <span className="inline-block w-3.5 h-3.5 border-2 border-primary-foreground/30 border-t-primary-foreground rounded-full animate-spin mr-1" />
            : <IconTool size={14} className="mr-1" />}
          {repairing ? 'Reparatur läuft...' : 'Dashboard reparieren'}
        </Button>
      </div>
      {repairFailed && <p className="text-sm text-destructive">Automatische Reparatur fehlgeschlagen. Bitte kontaktieren Sie den Support.</p>}
    </div>
  );
}
