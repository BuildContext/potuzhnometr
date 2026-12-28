// У какой сцены какой прибор. Рисунок и поломки каждого — в своём файле, пружины и числа — в ui/gauge.ts.
import type { SceneId } from '../../data/scenes.ts';
import { arestovych } from './arestovych.ts';
import { border } from './border.ts';
import { lock } from './lock.ts';
import { marathon } from './marathon.ts';
import { partners } from './partners.ts';
import type { Dial } from './parts.ts';
import { patron } from './patron.ts';
import { tck } from './tck.ts';
import { zelensky } from './zelensky.ts';

const DIALS: Record<SceneId, Dial> = { patron, arestovych, zelensky, marathon, tck, partners, mindich: lock, border };

export const dialOf = (scene: SceneId): Dial => DIALS[scene];
