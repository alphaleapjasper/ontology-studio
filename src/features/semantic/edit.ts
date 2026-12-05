import { toast } from 'sonner';
import { usePatchNode } from '@/api/hooks/catalog';
import { useOwners } from '@/api/hooks/governance';
import { usePermission, useUser } from '@/api/hooks/session';
import { usePatchSqlAttribute, useUpdateColumnAttribute, useUpdateTerm } from '@/api/hooks/terms';
import type { TermUpdate } from '@/api/types';

/** Mirrors the backend owner rule: catalog:edit, or membership of the owning group. */
export function useCanEdit() {
	const can = usePermission();
	const user = useUser();
	const owners = useOwners();
	return (ownerId?: string | null) => {
		if (can('catalog', 'edit')) return true;
		if (!ownerId || !user) return false;
		const o = owners.data?.find((x) => x.id === ownerId);
		return !!o?.member_ids?.includes(user.id) && !!o.permissions?.includes('catalog:edit');
	};
}

function pick<T extends object>(obj: T, keys: string[]) {
	return Object.fromEntries(keys.map((k) => [k, (obj as Record<string, unknown>)[k] ?? null]));
}

function savedToast(message: string, undo: () => void) {
	toast.success(message, { action: { label: 'Undo', onClick: undo }, duration: 6000 });
}

/** Optimistic term edits with an Undo toast that restores the previous values. */
export function useTermSave() {
	const m = useUpdateTerm();
	return (term: { id: string } & Record<string, unknown>, patch: TermUpdate, message = 'Term saved') => {
		const prev = pick(term, Object.keys(patch)) as TermUpdate;
		return m.mutateAsync({ id: term.id, patch }).then(
			() =>
				savedToast(message, () =>
					m.mutate({ id: term.id, patch: prev }, { onSuccess: () => toast('Change undone') }),
				),
			(e) => toast.error(e instanceof Error ? e.message : 'Could not save'),
		);
	};
}

export function useAttributeSave() {
	const m = useUpdateColumnAttribute();
	return (
		attr: { id: string; term_id: string } & Record<string, unknown>,
		patch: { name?: string; description?: string; certified?: boolean; sample_values?: string[] },
		message = 'Attribute saved',
	) => {
		const prev = pick(attr, Object.keys(patch));
		return m.mutateAsync({ termId: attr.term_id, attrId: attr.id, patch }).then(
			() =>
				savedToast(message, () =>
					m.mutate(
						{ termId: attr.term_id, attrId: attr.id, patch: prev as typeof patch },
						{ onSuccess: () => toast('Change undone') },
					),
				),
			(e) => toast.error(e instanceof Error ? e.message : 'Could not save'),
		);
	};
}

export function useMetricSave() {
	const m = usePatchSqlAttribute();
	return (
		metric: { id: string; term_id?: string | null } & Record<string, unknown>,
		patch: { name?: string; description?: string; certified?: boolean; owner_id?: string | null },
		message = 'Metric saved',
	) => {
		const prev = pick(metric, Object.keys(patch));
		return m.mutateAsync({ id: metric.id, termId: metric.term_id, patch }).then(
			() =>
				savedToast(message, () =>
					m.mutate(
						{ id: metric.id, termId: metric.term_id, patch: prev as typeof patch },
						{ onSuccess: () => toast('Change undone') },
					),
				),
			(e) => toast.error(e instanceof Error ? e.message : 'Could not save'),
		);
	};
}

export function useNodeSave() {
	const m = usePatchNode();
	return (
		node: { id: string } & Record<string, unknown>,
		patch: {
			description?: string;
			sample_values?: string[];
			description_certified?: boolean;
			owner_id?: string | null;
		},
		message = 'Saved',
	) => {
		const prev = pick(node, Object.keys(patch));
		return m.mutateAsync({ id: node.id, patch }).then(
			() =>
				savedToast(message, () =>
					m.mutate({ id: node.id, patch: prev as typeof patch }, { onSuccess: () => toast('Change undone') }),
				),
			(e) => toast.error(e instanceof Error ? e.message : 'Could not save'),
		);
	};
}
