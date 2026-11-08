import { writeFileSync, mkdirSync } from 'node:fs';
import { z } from 'zod/v4';
import { vocabFileSchema } from '../src/lib/schema/vocab';

mkdirSync('content', { recursive: true });
writeFileSync('content/vocab.schema.json', JSON.stringify(z.toJSONSchema(vocabFileSchema), null, '\t') + '\n');
console.log('✓ content/vocab.schema.json');
