import { createContext, useContext, useRef, useState, useEffect, type ReactNode } from 'react';
import { api } from '@erp/lib/api';
import { loadWorkflowCollection, workflowRequest } from '@erp/lib/productionWorkflowApi';
import type { JobProductionStage } from '@erp/types';
import { MOCK_MODELS } from '@erp/lib/mockData';
import { useAuth } from './AuthContext';
import type { Model } from '@erp/types';
import { reviseProductModel } from '@erp/lib/productModels';
export interface Machine { id: string; name: string; department: string; departmentId?: string; type: string; active: boolean; processIds?: string[] }
const Context = createContext<{ machines: Machine[]; addMachine: (machine: Omit<Machine, 'id'>) => Promise<void>; models: Model[]; versions: Model[]; saveModel: (model: Model) => Promise<Model>; processes: JobProductionStage[]; updateProcess: (process: JobProductionStage) => Promise<JobProductionStage>; saveProcess: (process: JobProductionStage) => Promise<JobProductionStage>; error: string } | undefined>(undefined);
export function ModelsProvider({ children }: { children: ReactNode }) {
  const [machines, setMachines] = useState<Machine[]>([]);
  const [versions, setVersions] = useState<Model[]>(() => MOCK_MODELS.map(m => ({ ...m, revision: 1 })));
  const current = useRef(versions); const { user } = useAuth();
  const [processes, setProcesses] = useState<JobProductionStage[]>([]), [error, setError] = useState('');
  useEffect(() => {
    let active = true;
    const seed = user?.id.startsWith('demo-') ? MOCK_MODELS.map(m => ({ ...m, revision: 1 })) : []; current.current = seed; setVersions(seed); setProcesses([]); setError('');
    setMachines([]);
    if (user && !user.id.startsWith('demo-')) {
      // Each supported master loads independently; an unavailable machine service
      // must not discard saved models or reusable processes.
      const failed = (resource: string, cause: unknown) => {
        if (active) setError(previous => [previous, `${resource}: ${cause instanceof Error ? cause.message : 'Unable to load.'}`].filter(Boolean).join('\n'));
      };
      void loadWorkflowCollection<Model>('models/').then(models => {
        if (active) { current.current = models; setVersions(models); }
      }).catch(cause => failed('Product models', cause));
      void loadWorkflowCollection<JobProductionStage>('processes/').then(steps => {
        if (active) setProcesses(steps);
      }).catch(cause => failed('Production processes', cause));
      void loadWorkflowCollection<Machine>('machines/').then(savedMachines => {
        if (active) setMachines(savedMachines);
      }).catch(cause => failed('Machines (backend integration pending)', cause));
    }
    return () => { active = false; };
  }, [user?.id]);
  const models = versions.filter(m => !versions.some(n => n.id === m.id && (n.revision ?? 1) > (m.revision ?? 1)));
  const saveModel = async (model: Model) => {
    if (user?.id.startsWith('demo-')) throw new Error('A real backend account is required to save models.');
    if (!user || !['admin', 'production_manager', 'receptionist'].includes(user.role)) throw new Error('Your role cannot draft models.');
    const validated = reviseProductModel(model, current.current);
    const next = user.id.startsWith('demo-') ? validated : await workflowRequest<Model>('models/', model);
    current.current = [...current.current, next]; setVersions(current.current); return next;
  };
  const saveProcess = async (process: JobProductionStage) => {
    if (user?.id.startsWith('demo-')) throw new Error('A real backend account is required to save processes.');
    if (!user || !['admin', 'store_keeper', 'production_manager', 'receptionist'].includes(user.role)) throw new Error('Your role cannot add production processes.');
    const saved = user.id.startsWith('demo-') ? { ...process, id: crypto.randomUUID() } : await workflowRequest<JobProductionStage>('processes/', process);
    setProcesses(previous => [...previous, saved]); return saved;
  };
  const updateProcess = async (process: JobProductionStage) => {
    if (!user || user.id.startsWith('demo-')) throw new Error('Sign in with a Django account to edit processes.');
    const saved = (await api.patch<JobProductionStage>(`/production-workflow/processes/${process.id}/`, process, { timeout: 20000 })).data;
    setProcesses(previous => previous.some(p => p.id === saved.id) ? previous.map(p => p.id === saved.id ? saved : p) : [...previous, saved]);
    return saved;
  };
  const addMachine = async (machine: Omit<Machine, 'id'>) => {
    if (!user || user.id.startsWith('demo-')) throw new Error('Sign in with a Django account to save machines.');
    const saved = await workflowRequest<Machine>('machines/', machine);
    setMachines(rows => [...rows, saved]);
  };
  return <Context.Provider value={{ models, versions, saveModel, processes, saveProcess, updateProcess, error, machines, addMachine }}>{children}</Context.Provider>;
}
export function useModels() { const value = useContext(Context); if (!value) throw new Error('ModelsProvider required'); return value; }
