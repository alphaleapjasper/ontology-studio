import type { components } from './schema';

type S = components['schemas'];

export type Term = S['Term'];
export type TermListItem = S['TermListItem'];
export type TermDetail = S['TermDetail'] & {
	created_by_user?: { id: string; name: string; email: string } | null;
	modified_by_user?: { id: string; name: string; email: string } | null;
};
export type TermsPage = S['TermsPageResponse'];
export type TermUpdate = S['TermUpdate'];
export type ColumnAttribute = S['ColumnAttribute'];
export type ColumnRef = S['ColumnRef'];
export type SqlAttribute = S['SqlAttribute'];
export type Tag = S['Tag'] & {
	created_by_user?: { id: string; name: string } | null;
	modified_by_user?: { id: string; name: string } | null;
};
export type TagChip = S['TagChip'];
export type TagItem = S['TagItem'];
export type TagTargetType = S['TagTargetType'];
export type Zone = S['Zone'];
export type ZoneChip = S['ZoneChip'];
export type ZoneItem = S['ZoneItem'];
export type Rule = S['Rule'];
export type RuleFilters = S['RuleFilters'];
export type Owner = S['Owner'];
export type Group = S['Group'];
export type DatabaseSummary = S['DatabaseSummary'];
export type SchemaSummary = S['SchemaSummary'];
export type TableSummary = S['TableSummary'];
export type ColumnSummary = S['ColumnSummary'];
export type TableColumns = S['TableColumns'];
export type SemanticGraphNode = S['SemanticGraphNode'];
export type GraphLink = S['GraphLink'];
export type DataGraphNode = S['DataGraphNode'];
export type ExplorationEdge = S['ExplorationEdge'];
export type PathHop = S['ExplorationLinkPathHop'];
export type PathNode = S['ExplorationLinkPathNode'];
export type GlobalSearchItem = S['GlobalSearchItem'];
export type GlobalSearchFilters = S['GlobalSearchFilters'];
export type SemanticStatus = S['SemanticStatusResponse'];
export type PublicConnection = S['PublicConnection'];
export type ModelImportResponse = S['ModelImportResponse'];
export type ModelImportConflict = S['ModelImportConflict'];
export type CustomAnalysis = S['CustomAnalysis'];
export type PqlAnalysis = S['PqlAnalysis'];
export type TableExplorationDetails = S['TableExplorationDetails'];
export type TermExplorationDetails = S['TermExplorationDetails'];
export type ColumnExplorationDetails = S['ColumnExplorationDetails'];
export type ColumnAttributeExplorationDetails = S['ColumnAttributeExplorationDetails'];
export type SqlAttributeExplorationDetails = S['SqlAttributeExplorationDetails'];
export type SqlExplorationDetails = S['SqlExplorationDetails'];

export type Certification = 'pending' | 'partial' | 'certified';

export type SearchObjectType =
	| 'Database'
	| 'Schema'
	| 'Table'
	| 'View'
	| 'Column'
	| 'CustomAnalysis'
	| 'Term'
	| 'ColumnAttribute'
	| 'SqlAttribute'
	| 'PqlAnalysis'
	| 'Tag';

export interface SessionUser {
	id: string;
	name: string;
	email: string;
	role: 'admin' | 'viewer' | string;
	image?: string | null;
}

export interface Conversation {
	id: string;
	user_id?: string;
	title: string;
	created_at: string;
	updated_at: string;
	messages?: ConversationMessage[];
}

export interface ConversationMessage {
	id: string;
	conversation_id?: string;
	role: 'user' | 'assistant' | string;
	content: string;
	sql_code?: string | null;
	sql_response?: unknown;
	created_at: string;
}

export interface FeatureFlag {
	key: string;
	enabled: boolean;
}

export interface ApiToken {
	id: string;
	name: string | null;
	start: string | null;
	enabled: boolean;
	created_at: string;
	expires_at: string | null;
	last_used_at?: string | null;
	key?: string;
}

export interface Invitation {
	id: string;
	email: string;
	name?: string;
	role: 'admin' | 'viewer';
	kind: 'invite' | 'reset';
	expires_at: string;
	created_at?: string;
	token?: string;
}

export interface AdminUser {
	id: string;
	name: string;
	email: string;
	role?: string | null;
	banned?: boolean | null;
	createdAt: string | Date;
	image?: string | null;
}

export interface Acronym {
	id: string;
	name: string;
	description: string;
	created_at: string;
	updated_at: string;
}

export interface CustomPrompt {
	id: string;
	content: string;
	created_at: string;
	updated_at: string;
}

export interface AnalyticsRow {
	id: string;
	user_id: string;
	source: string;
	question: string;
	question_timestamp: string;
	response: string | null;
	response_timestamp: string | null;
	sql: string | null;
	user: { id: string; name: string; email: string; role: string } | null;
}

export interface SsoProvider {
	provider_id: string;
	issuer: string;
	domain: string;
}
