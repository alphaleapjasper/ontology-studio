import type { LucideIcon } from 'lucide-react';
import {
	Activity,
	BookOpenText,
	CheckCheck,
	Cpu,
	Database,
	FileStack,
	FlaskConical,
	KeyRound,
	LayoutDashboard,
	Map as MapIcon,
	MessagesSquare,
	Network,
	PlugZap,
	Scale,
	Search,
	ShieldCheck,
	SlidersHorizontal,
	Sparkles,
	Tags,
	UserCog,
	Users,
} from 'lucide-react';

export interface NavItem {
	to: string;
	label: string;
	icon: LucideIcon;
	/** `resource:action` from access.json required to see the item. */
	perm?: [string, string];
	/** Feature flag that must be on. */
	flag?: string;
	/** Two-key shortcut, e.g. "g o". */
	keys?: string;
	badge?: 'review';
	description?: string;
	exact?: boolean;
}

export interface NavGroup {
	label: string;
	items: NavItem[];
}

export const nav: NavGroup[] = [
	{
		label: 'Model',
		items: [
			{
				to: '/',
				label: 'Overview',
				icon: LayoutDashboard,
				keys: 'g o',
				exact: true,
				description: 'Health, progress and next steps',
			},
			{
				to: '/graph',
				label: 'Graph',
				icon: Network,
				keys: 'g g',
				description: 'Explore and edit the ontology visually',
			},
			{
				to: '/glossary',
				label: 'Glossary',
				icon: BookOpenText,
				keys: 'g l',
				description: 'Business terms, attributes and metrics',
			},
			{
				to: '/review',
				label: 'Review',
				icon: CheckCheck,
				keys: 'g r',
				badge: 'review',
				description: 'Certify generated semantics',
			},
			{
				to: '/catalog',
				label: 'Catalog',
				icon: Database,
				keys: 'g c',
				description: 'Databases, schemas, tables and columns',
			},
		],
	},
	{
		label: 'Use',
		items: [
			{
				to: '/search',
				label: 'Search',
				icon: Search,
				keys: 'g s',
				description: 'Find anything across the model',
			},
			{
				to: '/ask',
				label: 'Ask',
				icon: MessagesSquare,
				keys: 'g a',
				perm: ['chat', 'use'],
				description: 'Ask questions in plain language',
			},
			{
				to: '/analyses',
				label: 'Analyses',
				icon: FlaskConical,
				perm: ['analysis', 'read'],
				description: 'Saved SQL and predictive analyses',
			},
		],
	},
	{
		label: 'Govern',
		items: [
			{ to: '/governance/tags', label: 'Tags', icon: Tags, description: 'Classify objects (PII, KPI…)' },
			{
				to: '/governance/rules',
				label: 'Rules',
				icon: Scale,
				description: 'Auto-tag objects matching a search',
			},
			{
				to: '/governance/zones',
				label: 'Zones',
				icon: MapIcon,
				description: 'Scope the model by business area',
			},
			{
				to: '/governance/owners',
				label: 'Owners & groups',
				icon: Users,
				description: 'Who is accountable for what',
			},
		],
	},
	{
		label: 'Administer',
		items: [
			{
				to: '/admin/generation',
				label: 'Generation',
				icon: Sparkles,
				perm: ['semanticCompilation', 'manage'],
				description: 'Run and configure ontology generation',
			},
			{
				to: '/admin/connections',
				label: 'Connections',
				icon: PlugZap,
				perm: ['connection', 'manage'],
				description: 'Data sources',
			},
			{
				to: '/admin/users',
				label: 'Users & invites',
				icon: UserCog,
				perm: ['group', 'manage'],
				description: 'People and roles',
			},
			{
				to: '/admin/sso',
				label: 'Single sign-on',
				icon: ShieldCheck,
				perm: ['sso', 'manage'],
				description: 'OIDC providers',
			},
			{
				to: '/admin/interchange',
				label: 'Import & export',
				icon: FileStack,
				perm: ['modelInterchange', 'export'],
				description: 'Move models between environments',
			},
			{
				to: '/admin/semantic-input',
				label: 'Semantic input',
				icon: Cpu,
				perm: ['prompt', 'create'],
				description: 'Prompts and acronyms',
			},
			{
				to: '/admin/analytics',
				label: 'Usage analytics',
				icon: Activity,
				perm: ['analytics', 'read'],
				description: 'Questions asked and answers',
			},
		],
	},
];

export const accountNav: NavItem[] = [
	{ to: '/account/tokens', label: 'API tokens', icon: KeyRound, description: 'Programmatic and MCP access' },
	{
		to: '/account/preferences',
		label: 'Preferences',
		icon: SlidersHorizontal,
		description: 'Theme, density, motion',
	},
];

export const allNavItems = [...nav.flatMap((g) => g.items), ...accountNav];
