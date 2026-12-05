import { setupServer } from 'msw/node';
import { persistEnabled } from '@/mocks/db';
import { handlers } from '@/mocks/handlers';
import { latency } from '@/mocks/handlers/util';

persistEnabled.value = false;
latency.min = 0;
latency.max = 0;

export const server = setupServer(...handlers);
