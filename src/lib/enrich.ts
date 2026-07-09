import type { EnrichedMedizingeraete } from '@/types/enriched';
import type { Medizingeraete, Wartungsfirmen } from '@/types/app';
import { extractRecordId } from '@/services/livingAppsService';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function resolveDisplay(url: unknown, map: Map<string, any>, ...fields: string[]): string {
  if (!url) return '';
  const id = extractRecordId(url);
  if (!id) return '';
  const r = map.get(id);
  if (!r) return '';
  return fields.map(f => String(r.fields[f] ?? '')).join(' ').trim();
}

interface MedizingeraeteMaps {
  wartungsfirmenMap: Map<string, Wartungsfirmen>;
}

export function enrichMedizingeraete(
  medizingeraete: Medizingeraete[],
  maps: MedizingeraeteMaps
): EnrichedMedizingeraete[] {
  return medizingeraete.map(r => ({
    ...r,
    wartungsfirmaName: resolveDisplay(r.fields.wartungsfirma, maps.wartungsfirmenMap, 'firmenname'),
  }));
}
