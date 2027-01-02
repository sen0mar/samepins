import { LANGUAGES } from '../constants/languages';
import { z } from '../zod';

export const languageSchema = z.enum(LANGUAGES);
