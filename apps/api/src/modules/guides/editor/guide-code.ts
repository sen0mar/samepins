import { GUIDE_CODE } from '@samepins/shared';
import { randomInt } from 'node:crypto';

/** What the pattern of a code allows. */
const CHARACTERS = '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz';

/** The random part of a guide's address. 58 to the power of 10: two are never the same. */
export const newGuideCode = (): string =>
  Array.from({ length: GUIDE_CODE.length }, () => CHARACTERS[randomInt(CHARACTERS.length)]).join(
    '',
  );
