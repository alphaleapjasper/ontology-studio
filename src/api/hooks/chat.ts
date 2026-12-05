import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { request } from '../client';
import { qk } from '../keys';
import type { Conversation } from '../types';

export function useConversations() {
	return useQuery({
		queryKey: qk.conversations,
		queryFn: () => request<Conversation[]>('/api/conversations'),
	});
}
export function useConversation(id: string | null | undefined) {
	return useQuery({
		queryKey: qk.conversation(id ?? ''),
		queryFn: () => request<Conversation & { running?: boolean }>(`/api/conversations/${id}`),
		enabled: !!id,
	});
}
export const createConversation = (title: string) =>
	request<Conversation>('/api/conversations', { method: 'POST', json: { title } });
export function useRenameConversation() {
	const qc = useQueryClient();
	return useMutation({
		mutationFn: ({ id, title }: { id: string; title: string }) =>
			request(`/api/conversations/${id}`, { method: 'PATCH', json: { title } }),
		onSuccess: () => qc.invalidateQueries({ queryKey: qk.conversations }),
	});
}
export function useDeleteConversation() {
	const qc = useQueryClient();
	return useMutation({
		mutationFn: (id: string) => request(`/api/conversations/${id}`, { method: 'DELETE' }),
		onSuccess: () => qc.invalidateQueries({ queryKey: qk.conversations }),
	});
}
export const checkCoverage = (question: string) =>
	request<{
		data: {
			coverage: number;
			candidates: { id: string; label: string; term: string; attribute: string | null }[];
			uncovered_entities?: string[];
		};
	}>('/api/question-entity-coverage', { method: 'POST', json: { question } });
