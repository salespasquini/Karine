import type { Dia } from '@/domain/calendario';
import { proximaRevisao } from '@/domain/vida';
import { alterar, type Registro } from './registros';

export type Curso = Registro & { name: string; institution: string | null; starts_on: Dia | null; ends_on: Dia | null };
export type Disciplina = Registro & { course_id: string | null; name: string; teacher: string | null; difficulty: number | null };
export type Prova = Registro & { subject_id: string; title: string; kind: 'exam' | 'assignment'; scheduled_at: string | null; topics: string | null; weight: number | null; grade: number | null };
/** Com `completed_at`, foi estudada; sem, está planejada no cronograma. */
export type Sessao = Registro & { subject_id: string; starts_at: string; duration_minutes: number; topic: string | null; is_review: boolean; difficulty: number | null };
export type Conteudo = Registro & { subject_id: string; title: string; notes: string | null; due_on: Dia | null; review_on: Dia | null; review_count: number };

/** Concluir um conteúdo agenda a primeira revisão; reabrir limpa as revisões. */
export function marcarConteudo(c: Conteudo, hoje: Dia) {
  return alterar<Conteudo>('study_topics', c, c.completed_at ? { completed_at: null, review_on: null, review_count: 0 }
    : { completed_at: new Date().toISOString(), review_on: c.review_on ?? proximaRevisao(0, hoje), review_count: 0 });
}
export const revisar = (c: Conteudo, hoje: Dia) => alterar<Conteudo>('study_topics', c, { review_on: proximaRevisao(c.review_count + 1, hoje), review_count: c.review_count + 1 });
