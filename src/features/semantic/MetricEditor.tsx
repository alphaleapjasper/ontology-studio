import { CircleAlert, CircleCheck, Sparkles, WandSparkles } from 'lucide-react';
import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { ApiError } from '@/api/client';
import {
	suggestDescription,
	useCreateSqlAttribute,
	useReplaceSqlAttribute,
	validateSql,
} from '@/api/hooks/terms';
import { SqlEditor } from '@/components/SqlEditor';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Field, Input, Textarea } from '@/components/ui/input';

export interface MetricDraft {
	id?: string;
	name: string;
	description: string;
	expression: string;
	term_id: string;
}

type Validation = { state: 'idle' | 'checking' | 'valid' } | { state: 'invalid'; message: string };

export function MetricEditor({
	open,
	onOpenChange,
	initial,
	termName,
	onSaved,
}: {
	open: boolean;
	onOpenChange: (o: boolean) => void;
	initial: MetricDraft;
	termName?: string;
	onSaved?: (id?: string) => void;
}) {
	const [draft, setDraft] = useState(initial);
	const [validation, setValidation] = useState<Validation>({ state: 'idle' });
	const [suggesting, setSuggesting] = useState(false);
	const create = useCreateSqlAttribute();
	const replace = useReplaceSqlAttribute();
	const editing = !!initial.id;

	useEffect(() => {
		if (open) {
			setDraft(initial);
			setValidation({ state: 'idle' });
		}
	}, [open]);

	const validate = async () => {
		setValidation({ state: 'checking' });
		try {
			await validateSql(draft.expression, draft.term_id);
			setValidation({ state: 'valid' });
			return true;
		} catch (e) {
			const msg = e instanceof ApiError ? e.message : 'Validation failed';
			setValidation({ state: 'invalid', message: msg });
			return false;
		}
	};

	const save = async () => {
		if (!(await validate())) return;
		try {
			if (editing) {
				await replace.mutateAsync({ id: initial.id!, ...draft });
				toast.success('Metric updated');
				onSaved?.(initial.id);
			} else {
				const res = (await create.mutateAsync(draft)) as { data?: { id?: string } };
				toast.success('Metric created', { description: `${draft.name} is now available to agents.` });
				onSaved?.(res?.data?.id);
			}
			onOpenChange(false);
		} catch (e) {
			toast.error(e instanceof Error ? e.message : 'Could not save the metric');
		}
	};

	const suggest = async () => {
		if (!initial.id) return;
		setSuggesting(true);
		try {
			const s = await suggestDescription(initial.id);
			if (s) setDraft((d) => ({ ...d, description: String(s) }));
			else toast('No suggestion available for this metric yet');
		} finally {
			setSuggesting(false);
		}
	};

	const set = (k: keyof MetricDraft) => (e: { target: { value: string } }) =>
		setDraft((d) => ({ ...d, [k]: e.target.value }));
	const nameError = draft.name.trim() ? undefined : 'Give the metric a name';

	return (
		<Dialog open={open} onOpenChange={onOpenChange}>
			<DialogContent
				size="lg"
				title={editing ? `Edit metric “${initial.name}”` : 'New metric'}
				description={termName ? `A reusable SQL calculation on ${termName}.` : 'A reusable SQL calculation.'}
				footer={
					<>
						<Button variant="ghost" onClick={() => onOpenChange(false)}>
							Cancel
						</Button>
						<Button variant="secondary" onClick={validate} loading={validation.state === 'checking'}>
							Validate
						</Button>
						<Button
							onClick={save}
							disabled={!!nameError || !draft.expression.trim()}
							loading={create.isPending || replace.isPending}
						>
							{editing ? 'Save changes' : 'Create metric'}
						</Button>
					</>
				}
			>
				<div className="grid gap-4 pb-1">
					<Field label="Name" htmlFor="metric-name" error={draft.name ? nameError : undefined}>
						<Input
							id="metric-name"
							value={draft.name}
							onChange={set('name')}
							placeholder="e.g. Gross margin %"
							autoFocus
						/>
					</Field>
					<Field
						label={
							<span className="flex w-full items-center justify-between">
								Description
								{editing && (
									<Button size="xs" variant="ghost" onClick={suggest} loading={suggesting}>
										<WandSparkles /> Suggest
									</Button>
								)}
							</span>
						}
						htmlFor="metric-desc"
						hint="Explain what the number means and when to use it. Agents read this."
					>
						<Textarea id="metric-desc" rows={3} value={draft.description} onChange={set('description')} />
					</Field>
					<Field
						label="SQL expression"
						hint="An aggregate expression over the term's tables, e.g. SUM(invoice_lines.extended_price)."
					>
						<SqlEditor
							value={draft.expression}
							onChange={(v) => {
								setDraft((d) => ({ ...d, expression: v }));
								setValidation({ state: 'idle' });
							}}
							placeholder="SUM(…)"
							ariaLabel="SQL expression"
						/>
					</Field>
					{validation.state === 'valid' && (
						<p className="flex items-center gap-1.5 text-sm text-success">
							<CircleCheck className="size-4" /> The expression is valid.
						</p>
					)}
					{validation.state === 'invalid' && (
						<p
							role="alert"
							className="flex items-start gap-1.5 rounded-lg bg-danger-soft px-3 py-2 text-danger text-sm"
						>
							<CircleAlert className="mt-0.5 size-4 shrink-0" /> {validation.message}
						</p>
					)}
					{!editing && (
						<p className="flex items-center gap-1.5 text-fg-subtle text-xs">
							<Sparkles className="size-3.5" /> Manually created metrics are kept when the ontology is
							regenerated.
						</p>
					)}
				</div>
			</DialogContent>
		</Dialog>
	);
}
