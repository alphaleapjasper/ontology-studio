import { createFileRoute } from '@tanstack/react-router';
import { BookA, MessageSquareText, Plus, Trash2 } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useState } from 'react';
import { toast } from 'sonner';
import { z } from 'zod';
import {
	useAcronyms,
	useDeleteAcronym,
	useDeletePrompt,
	usePrompts,
	useSaveAcronym,
	useSavePrompt,
} from '@/api/hooks/admin';
import { usePermission } from '@/api/hooks/session';
import { EmptyState } from '@/components/EmptyState';
import { SearchInput } from '@/components/FacetFilter';
import { Page, PageHeader } from '@/components/PageHeader';
import { InlineEdit } from '@/components/semantic/InlineEdit';
import { Button } from '@/components/ui/button';
import { Card, Skeleton } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/controls';
import { Input, Textarea } from '@/components/ui/input';
import { timeAgo } from '@/lib/format';
import { spring } from '@/lib/motion';

export const Route = createFileRoute('/_app/admin/semantic-input')({
	staticData: { crumb: 'Semantic input' },
	validateSearch: z.object({ tab: z.enum(['acronyms', 'instructions']).optional().catch(undefined) }),
	component: SemanticInputPage,
});

function SemanticInputPage() {
	const { tab = 'acronyms' } = Route.useSearch();
	const navigate = Route.useNavigate();
	return (
		<Page>
			<PageHeader
				icon={<BookA />}
				title="Semantic input"
				description="Teach generation your company's language. Acronyms are expanded when naming terms; instructions are given to the model on every run. Changes apply at the next generation."
			/>
			<Tabs value={tab} onValueChange={(t) => navigate({ search: { tab: t as 'acronyms' }, replace: true })}>
				<TabsList>
					<TabsTrigger value="acronyms">Acronyms</TabsTrigger>
					<TabsTrigger value="instructions">Instructions</TabsTrigger>
				</TabsList>
				<TabsContent value="acronyms" className="pt-4">
					<Acronyms />
				</TabsContent>
				<TabsContent value="instructions" className="pt-4">
					<Instructions />
				</TabsContent>
			</Tabs>
		</Page>
	);
}

function Acronyms() {
	const can = usePermission();
	const edit = can('acronym', 'create');
	const list = useAcronyms();
	const save = useSaveAcronym();
	const del = useDeleteAcronym();
	const [q, setQ] = useState('');
	const [name, setName] = useState('');
	const [desc, setDesc] = useState('');
	const items = (list.data ?? []).filter(
		(a) => !q || `${a.name} ${a.description}`.toLowerCase().includes(q.toLowerCase()),
	);
	const add = () =>
		save.mutate(
			{ name: name.trim(), description: desc.trim() },
			{
				onSuccess: () => {
					setName('');
					setDesc('');
					toast.success(`${name.trim()} added`);
				},
				onError: (e) => toast.error((e as Error).message),
			},
		);
	return (
		<Card className="overflow-hidden">
			<div className="flex flex-wrap items-center gap-2 border-border border-b p-3">
				{edit && (
					<form
						className="flex flex-1 flex-wrap gap-2"
						onSubmit={(e) => {
							e.preventDefault();
							if (name.trim() && desc.trim()) add();
						}}
					>
						<Input
							value={name}
							onChange={(e) => setName(e.target.value.toUpperCase())}
							placeholder="ARR"
							className="h-8 w-28 font-mono"
							aria-label="Acronym"
						/>
						<Input
							value={desc}
							onChange={(e) => setDesc(e.target.value)}
							placeholder="Annual recurring revenue"
							className="h-8 min-w-48 flex-1"
							aria-label="Meaning"
						/>
						<Button size="sm" type="submit" disabled={!name.trim() || !desc.trim()} loading={save.isPending}>
							<Plus /> Add
						</Button>
					</form>
				)}
				<SearchInput value={q} onChange={setQ} placeholder="Filter…" className="h-8 w-48" />
			</div>
			{list.isLoading ? (
				<div className="space-y-2 p-3">
					{[0, 1, 2].map((i) => (
						<Skeleton key={i} className="h-6" />
					))}
				</div>
			) : !items.length ? (
				<EmptyState
					compact
					icon={<BookA />}
					title={q ? 'No matches' : 'No acronyms yet'}
					description={q ? undefined : 'Add the abbreviations your tables use, like CUST or QTY.'}
				/>
			) : (
				<ul className="divide-y divide-border">
					<AnimatePresence initial={false}>
						{items.map((a) => (
							<motion.li
								key={a.id}
								layout
								initial={{ opacity: 0, y: -4 }}
								animate={{ opacity: 1, y: 0 }}
								exit={{ opacity: 0, height: 0 }}
								transition={spring.snappy}
								className="group flex items-center gap-4 px-4 py-2"
							>
								<span className="w-28 shrink-0 font-medium font-mono text-sm">{a.name}</span>
								<InlineEdit
									label="meaning"
									value={a.description}
									disabled={!edit}
									onSave={(description) => save.mutateAsync({ id: a.id, name: a.name, description })}
									textClassName="text-fg-muted text-sm"
									className="flex-1"
								/>
								{edit && (
									<Button
										variant="ghost"
										size="icon-xs"
										aria-label={`Delete ${a.name}`}
										className="opacity-0 focus-visible:opacity-100 group-hover:opacity-100"
										onClick={() => del.mutate(a.id, { onSuccess: () => toast(`${a.name} deleted`) })}
									>
										<Trash2 />
									</Button>
								)}
							</motion.li>
						))}
					</AnimatePresence>
				</ul>
			)}
		</Card>
	);
}

function Instructions() {
	const can = usePermission();
	const edit = can('prompt', 'create');
	const list = usePrompts();
	const save = useSavePrompt();
	const del = useDeletePrompt();
	const [draft, setDraft] = useState('');
	return (
		<div className="space-y-3">
			{edit && (
				<Card className="p-3">
					<Textarea
						rows={3}
						value={draft}
						onChange={(e) => setDraft(e.target.value)}
						placeholder="e.g. Treat tables prefixed with stg_ as staging; never create terms for them."
						aria-label="New instruction"
					/>
					<div className="mt-2 flex items-center justify-between">
						<span className="text-fg-subtle text-xs">Write one rule per instruction. Be specific.</span>
						<Button
							size="sm"
							disabled={!draft.trim()}
							loading={save.isPending}
							onClick={() =>
								save.mutate(
									{ content: draft.trim() },
									{
										onSuccess: () => {
											setDraft('');
											toast.success('Instruction added');
										},
									},
								)
							}
						>
							<Plus /> Add instruction
						</Button>
					</div>
				</Card>
			)}
			{list.isLoading ? (
				<Skeleton className="h-20 rounded-xl" />
			) : !list.data?.length ? (
				<Card className="p-2">
					<EmptyState
						compact
						icon={<MessageSquareText />}
						title="No instructions yet"
						description="Generation uses its defaults."
					/>
				</Card>
			) : (
				<AnimatePresence initial={false}>
					{list.data.map((p, i) => (
						<motion.div
							key={p.id}
							layout
							initial={{ opacity: 0, y: -4 }}
							animate={{ opacity: 1, y: 0 }}
							exit={{ opacity: 0, height: 0 }}
							transition={spring.snappy}
						>
							<Card className="group flex items-start gap-3 p-4">
								<span className="grid size-6 shrink-0 place-items-center rounded-md bg-accent-soft font-semibold text-accent-soft-fg text-xs">
									{i + 1}
								</span>
								<div className="min-w-0 flex-1">
									<InlineEdit
										label="instruction"
										multiline
										value={p.content}
										disabled={!edit}
										onSave={(content) => save.mutateAsync({ id: p.id, content })}
										textClassName="text-sm leading-relaxed"
									/>
									<div className="mt-1 text-fg-subtle text-xs">Updated {timeAgo(p.updated_at)}</div>
								</div>
								{edit && (
									<Button
										variant="ghost"
										size="icon-xs"
										aria-label="Delete instruction"
										className="opacity-0 focus-visible:opacity-100 group-hover:opacity-100"
										onClick={() => del.mutate(p.id, { onSuccess: () => toast('Instruction deleted') })}
									>
										<Trash2 />
									</Button>
								)}
							</Card>
						</motion.div>
					))}
				</AnimatePresence>
			)}
		</div>
	);
}
