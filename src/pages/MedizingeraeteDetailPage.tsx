import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { LivingAppsService, extractRecordId } from '@/services/livingAppsService';
import type { Medizingeraete, Wartungsfirmen } from '@/types/app';
import { APP_IDS } from '@/types/app';
import { Button } from '@/components/ui/button';
import { IconArrowLeft, IconTrash } from '@tabler/icons-react';
import {
  RecordView, RecordHeader, RecordKeyFacts, RecordSection, RecordField,
  RecordAttachments, RecordViewSkeleton, RecordViewEmpty,
} from '@/components/widgets/RecordView';
import { MedizingeraeteDialog } from '@/components/dialogs/MedizingeraeteDialog';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { AI_PHOTO_SCAN, AI_PHOTO_LOCATION } from '@/config/ai-features';
import { formEnhancements } from '@/config/form-enhancements/Medizingeraete';
import { evalComputed } from '@/config/form-enhancements/types';

export default function MedizingeraeteDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [record, setRecord] = useState<Medizingeraete | null>(null);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [wartungsfirmenList, setWartungsfirmenList] = useState<Wartungsfirmen[]>([]);

  useEffect(() => { loadData(); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [id]);

  async function loadData() {
    setLoading(true);
    try {
      const [mainData, wartungsfirmenData] = await Promise.all([
        LivingAppsService.getMedizingeraete(),
        LivingAppsService.getWartungsfirmen(),
      ]);
      setWartungsfirmenList(wartungsfirmenData);
      setRecord(mainData.find(r => r.record_id === id) ?? null);
    } finally {
      setLoading(false);
    }
  }

  async function handleUpdate(fields: Medizingeraete['fields']) {
    if (!record) return;
    await LivingAppsService.updateMedizingeraeteEntry(record.record_id, fields);
    await loadData();
    setEditing(false);
  }

  async function handleDelete() {
    if (!record) return;
    await LivingAppsService.deleteMedizingeraeteEntry(record.record_id);
    setDeleteOpen(false);
    navigate('/medizingeraete');
  }

  function getWartungsfirmenDisplayName(url?: unknown) {
    if (!url) return '—';
    const refId = extractRecordId(url);
    return wartungsfirmenList.find(r => r.record_id === refId)?.fields.firmenname ?? '—';
  }

  if (loading) {
    return <RecordViewSkeleton />;
  }

  if (!record) {
    return (
      <RecordViewEmpty
        title="Eintrag nicht gefunden"
        action={
          <Button variant="ghost" onClick={() => navigate('/medizingeraete')}>
            <IconArrowLeft className="h-4 w-4 mr-1.5" />
            Zurück
          </Button>
        }
      />
    );
  }

  return (
    <RecordView
      onBack={() => navigate('/medizingeraete')}
      onEdit={() => setEditing(true)}
      backLabel="Zurück"
      editLabel="Bearbeiten"
    >
      <RecordHeader title={record.fields.bezeichnung ?? 'Medizingeräte'} />

      {(() => {
        const lookupLists: Record<string, unknown> = {
          wartungsfirma: wartungsfirmenList,
        };
        const fmtComputed = (k: string, n: number) =>
          /(?:kosten|preis|betrag|gesamt|netto|brutto|summe|mwst|rabatt|anzahlung|umsatz|saldo)/i.test(k)
            ? n.toLocaleString('de-DE', { style: 'currency', currency: 'EUR', minimumFractionDigits: 2, maximumFractionDigits: 2 })
            : n.toLocaleString('de-DE', { maximumFractionDigits: 2 });
        const computedFacts = Object.entries(formEnhancements.computed)
          .map(([key, formula]) => {
            const v = evalComputed(formula, record!.fields as Record<string, unknown>, { lookupLists });
            return v != null
              ? { label: key.charAt(0).toUpperCase() + key.slice(1).replace(/_/g, ' '), value: fmtComputed(key, v) }
              : null;
          })
          .filter((f): f is { label: string; value: string } => f !== null);
        return computedFacts.length > 0 ? <RecordKeyFacts items={computedFacts} /> : null;
      })()}

      <RecordSection title="Details" cols={2}>
        <RecordField label="Gerätebezeichnung" value={record.fields.bezeichnung} format="text" />
        <RecordField label="Seriennummer" value={record.fields.seriennummer} format="text" />
        <RecordField label="Hersteller" value={record.fields.hersteller} format="text" />
        <RecordField label="Raum / Standort" value={record.fields.raum} format="pill" />
        <RecordField label="Raum / Standort (Sonstiges)" value={record.fields.raum_sonstiges} format="text" />
        <RecordField label="Datum der letzten Prüfung" value={record.fields.letzte_pruefung} format="date" />
        <RecordField label="Nächste messtechnische Kontrolle (MTK)" value={record.fields.naechste_mtk} format="date" />
        <RecordField label="Nächste Wartung" value={record.fields.naechste_wartung} format="date" />
        <RecordField label="Art der fälligen Maßnahme" value={Array.isArray(record.fields.art_massnahme) ? record.fields.art_massnahme.map((v: unknown) => (v && typeof v === 'object' && 'label' in v) ? (v as {label: unknown}).label : v).join(', ') : null} format="text" />
        <RecordField label="Prüfstatus" value={record.fields.pruefstatus} format="pill" />
        <RecordField label="Wartungsfirma" value={getWartungsfirmenDisplayName(record.fields.wartungsfirma)} format="text" />
        <RecordField label="Bemerkungen" value={record.fields.bemerkungen} format="longtext" className="md:col-span-2" />
      </RecordSection>

      <RecordAttachments appId={APP_IDS.MEDIZINGERAETE} recordId={record.record_id} />

      <div className="flex justify-end pt-2">
        <Button variant="ghost" onClick={() => setDeleteOpen(true)} className="text-destructive hover:text-destructive">
          <IconTrash className="h-4 w-4 mr-1.5" />
          Löschen
        </Button>
      </div>

      <MedizingeraeteDialog
        open={editing}
        onClose={() => setEditing(false)}
        onSubmit={handleUpdate}
        defaultValues={record.fields}
        recordId={record.record_id}
        wartungsfirmenList={wartungsfirmenList}
        enablePhotoScan={AI_PHOTO_SCAN['Medizingeraete']}
        enablePhotoLocation={AI_PHOTO_LOCATION['Medizingeraete']}
      />

      <ConfirmDialog
        open={deleteOpen}
        onClose={() => setDeleteOpen(false)}
        onConfirm={handleDelete}
        title="Medizingeräte löschen"
        description="Soll dieser Eintrag wirklich gelöscht werden? Diese Aktion kann nicht rückgängig gemacht werden."
      />
    </RecordView>
  );
}
