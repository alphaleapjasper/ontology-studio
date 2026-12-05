/** Upstream native model document (auto_ontology/server/model_interchange/schemas.py). */
export interface ModelColumn {
	id: string;
	name: string;
	description?: string;
	type?: string;
	sample_values?: unknown[];
	is_nullable?: boolean;
	is_unique?: boolean;
}
export interface ModelTable {
	id: string;
	name: string;
	description?: string;
	pk?: string[];
	type?: string;
	columns: ModelColumn[];
}
export interface ModelSchema {
	id: string;
	name: string;
	database_name?: string;
	tables: ModelTable[];
}
export interface ModelDatabase {
	id: string;
	dialect?: string;
	schemas: ModelSchema[];
}
export interface ModelColumnAttribute {
	id: string;
	name: string;
	description?: string;
	column_id: string;
}
export interface ModelTerm {
	id: string;
	name: string;
	description?: string;
	generation_status?: 'generated' | 'fallback';
	generation_note?: string | null;
	represents: string[];
	columns_attributes: ModelColumnAttribute[];
}
export interface ModelSemanticFk {
	column_attribute_id: string;
	column_id: string;
	use_in_join_paths?: boolean;
}
export interface ModelSqlAttribute {
	id: string;
	name: string;
	description?: string;
	sql: string;
	sql_column_is?: string[];
	term_id: string;
}
export interface ModelDocument {
	data_layer: {
		databases: ModelDatabase[];
		foreign_keys: { source_column_id: string; target_column_id: string }[];
		joins: { source_table_id: string; target_table_id: string; join_columns: Record<string, string>[] }[];
	};
	semantic_layer: {
		terms: ModelTerm[];
		semantic_fks: ModelSemanticFk[];
		sql_attributes: {
			manual: ModelSqlAttribute[];
			table: ModelSqlAttribute[];
			sql: ModelSqlAttribute[];
			bridge_table: ModelSqlAttribute[];
		};
		custom_analyses: {
			id: string;
			name: string;
			description?: string;
			sql: string;
			sql_column_is?: string[];
		}[];
	};
	zones: Record<string, string>[];
}

export function emptyDocument(): ModelDocument {
	return {
		data_layer: { databases: [], foreign_keys: [], joins: [] },
		semantic_layer: {
			terms: [],
			semantic_fks: [],
			sql_attributes: { manual: [], table: [], sql: [], bridge_table: [] },
			custom_analyses: [],
		},
		zones: [],
	};
}

/** Fill defaults so a partially specified document is safe to walk. */
export function normalizeDocument(raw: unknown): ModelDocument {
	const d = (raw ?? {}) as Partial<ModelDocument>;
	const base = emptyDocument();
	const sl = (d.semantic_layer ?? {}) as Partial<ModelDocument['semantic_layer']>;
	const dl = (d.data_layer ?? {}) as Partial<ModelDocument['data_layer']>;
	return {
		data_layer: { databases: dl.databases ?? [], foreign_keys: dl.foreign_keys ?? [], joins: dl.joins ?? [] },
		semantic_layer: {
			terms: (sl.terms ?? []).map((t) => ({
				...t,
				represents: t.represents ?? [],
				columns_attributes: t.columns_attributes ?? [],
			})),
			semantic_fks: sl.semantic_fks ?? [],
			sql_attributes: { ...base.semantic_layer.sql_attributes, ...(sl.sql_attributes ?? {}) },
			custom_analyses: sl.custom_analyses ?? [],
		},
		zones: d.zones ?? [],
	};
}
