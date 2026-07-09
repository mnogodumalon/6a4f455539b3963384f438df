import type { Medizingeraete } from './app';

export type EnrichedMedizingeraete = Medizingeraete & {
  wartungsfirmaName: string;
};
