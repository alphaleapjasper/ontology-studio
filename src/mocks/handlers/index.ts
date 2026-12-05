import { authHandlers } from './auth';
import { catalogHandlers } from './catalog';
import { chatHandlers } from './chat';
import { explorationHandlers } from './exploration';
import { governanceHandlers } from './governance';
import { interchangeHandlers } from './interchange';
import { semanticHandlers } from './semantic';
import { settingsHandlers } from './settings';

export const handlers = [
	...authHandlers,
	...catalogHandlers,
	...semanticHandlers,
	...governanceHandlers,
	...explorationHandlers,
	...settingsHandlers,
	...interchangeHandlers,
	...chatHandlers,
];
