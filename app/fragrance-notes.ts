import type { ProductKey } from './products';

/** Note names are transcribed from the supplied product references. */
export const fragranceNotes = {
  orion: [['Lavender · Lemon'], ['Geranium · Rose · Cherry'], ['Patchouli · Sandalwood', 'Musk']],
  noble: [['Lemon · Eucalyptus', 'Bergamot'], ['Pepper · Cardamom', 'Confiner'], ['Musk · Cedarwood', 'Patchouli']],
  regal: [['Oud · Labdanum'], ['Saffron · Cedarwood', 'Patchouli'], ['Amber · Leather · Musk']],
  throne: [['Cardamom · Ginger', 'Raspberry pulp tart'], ['Leather · Vanilla'], ['Amber · Patchouli', 'Cedarwood']],
} satisfies Record<ProductKey, string[][]>;

export const noteAccent = {orion: '#cceaff', noble: '#f1cfce', regal: '#ffe1b7', throne: '#e3eaf0'} satisfies Record<ProductKey, string>;
