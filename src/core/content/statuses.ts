import type { StatusDef, SurfaceDef } from '../types';

export const STATUSES: StatusDef[] = [
  {
    id: 'burning',
    name: 'Burning',
    description: 'Takes 1d4 thermal damage at the start of its turn.',
    kind: 'debuff',
    tick: { dice: '1d4', damageType: 'thermal' },
  },
  {
    id: 'corroded',
    name: 'Corroded',
    description: '-2 Defense. Takes 1d4 toxic damage at the start of its turn.',
    kind: 'debuff',
    modifiers: { defense: -2 },
    tick: { dice: '1d4', damageType: 'toxic' },
  },
  {
    id: 'stunned',
    name: 'Stunned',
    description: 'Loses its turn. Attacks against it have advantage.',
    kind: 'debuff',
    flags: ['stunned', 'exposed'],
  },
  {
    id: 'rooted',
    name: 'Rooted',
    description: 'Cannot move.',
    kind: 'debuff',
    flags: ['rooted'],
  },
  {
    id: 'exposed',
    name: 'Exposed',
    description: 'Attacks against it have advantage.',
    kind: 'debuff',
    flags: ['exposed'],
  },
  {
    id: 'suppressed',
    name: 'Suppressed',
    description: 'Its attacks have disadvantage and it cannot take reactions.',
    kind: 'debuff',
    flags: ['suppressed'],
  },
  {
    id: 'overclocked',
    name: 'Overclocked',
    description: '+2 accuracy and +2 speed.',
    kind: 'buff',
    modifiers: { accuracy: 2, speed: 2 },
  },
  {
    id: 'fortified',
    name: 'Fortified',
    description: '+2 Defense.',
    kind: 'buff',
    modifiers: { defense: 2 },
  },
  {
    id: 'regenerating',
    name: 'Regenerating',
    description: 'Heals 1d4+1 at the start of its turn.',
    kind: 'buff',
    tick: { dice: '1d4+1', heal: true },
  },
];

export const SURFACES: SurfaceDef[] = [
  {
    id: 'fire',
    name: 'Plasma Fire',
    description: 'Sets units that enter or start their turn here Burning.',
    applies: { status: 'burning', duration: 2 },
    color: '#ff7a2f',
  },
  {
    id: 'toxic',
    name: 'Toxic Sludge',
    description: 'Corrodes units that enter or start their turn here.',
    applies: { status: 'corroded', duration: 2 },
    color: '#8bd450',
  },
  {
    id: 'smoke',
    name: 'Smoke',
    description: 'Attacks against units inside have disadvantage.',
    obscures: true,
    color: '#9aa4b1',
  },
];
