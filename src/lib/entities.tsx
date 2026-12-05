import type { LucideIcon } from 'lucide-react';
import {
	Braces,
	Columns3,
	Database,
	Eye,
	FolderTree,
	Sigma,
	Table2,
	Tag,
	Tags,
	Workflow,
} from 'lucide-react';
import type { InspectorKind } from './ui-store';

export type EntityType =
	| 'Database'
	| 'Schema'
	| 'Table'
	| 'View'
	| 'Column'
	| 'Term'
	| 'ColumnAttribute'
	| 'SqlAttribute'
	| 'Tag'
	| 'Analysis';

export const entityMeta: Record<
	EntityType,
	{ label: string; plural: string; icon: LucideIcon; color: string; soft: string }
> = {
	Database: {
		label: 'Database',
		plural: 'Databases',
		icon: Database,
		color: 'text-e-database',
		soft: 'bg-e-database/12 text-e-database',
	},
	Schema: {
		label: 'Schema',
		plural: 'Schemas',
		icon: FolderTree,
		color: 'text-e-schema',
		soft: 'bg-e-schema/12 text-e-schema',
	},
	Table: {
		label: 'Table',
		plural: 'Tables',
		icon: Table2,
		color: 'text-e-table',
		soft: 'bg-e-table/12 text-e-table',
	},
	View: { label: 'View', plural: 'Views', icon: Eye, color: 'text-e-view', soft: 'bg-e-view/12 text-e-view' },
	Column: {
		label: 'Column',
		plural: 'Columns',
		icon: Columns3,
		color: 'text-e-column',
		soft: 'bg-e-column/12 text-e-column',
	},
	Term: {
		label: 'Term',
		plural: 'Terms',
		icon: Braces,
		color: 'text-e-term',
		soft: 'bg-e-term/12 text-e-term',
	},
	ColumnAttribute: {
		label: 'Attribute',
		plural: 'Attributes',
		icon: Tag,
		color: 'text-e-attribute',
		soft: 'bg-e-attribute/12 text-e-attribute',
	},
	SqlAttribute: {
		label: 'Metric',
		plural: 'Metrics',
		icon: Sigma,
		color: 'text-e-metric',
		soft: 'bg-e-metric/12 text-e-metric',
	},
	Tag: { label: 'Tag', plural: 'Tags', icon: Tags, color: 'text-e-tag', soft: 'bg-e-tag/12 text-e-tag' },
	Analysis: {
		label: 'Analysis',
		plural: 'Analyses',
		icon: Workflow,
		color: 'text-e-analysis',
		soft: 'bg-e-analysis/12 text-e-analysis',
	},
};

export const metaFor = (type: string) => entityMeta[(type in entityMeta ? type : 'Table') as EntityType];

export function EntityIcon({
	type,
	className,
	boxed,
}: {
	type: string;
	className?: string;
	boxed?: boolean;
}) {
	const m = metaFor(type);
	if (boxed)
		return (
			<span className={`grid size-6 shrink-0 place-items-center rounded-md ${m.soft} ${className ?? ''}`}>
				<m.icon className="size-3.5" />
			</span>
		);
	return <m.icon className={`size-4 shrink-0 ${m.color} ${className ?? ''}`} />;
}

/** Map a search result type to the inspector kind that can show it. */
export function inspectorKindFor(type: string): InspectorKind | null {
	switch (type) {
		case 'Term':
			return 'term';
		case 'Table':
			return 'table';
		case 'View':
			return 'view';
		case 'Column':
			return 'column';
		case 'ColumnAttribute':
			return 'column-attribute';
		case 'SqlAttribute':
			return 'sql-attribute';
		default:
			return null;
	}
}
