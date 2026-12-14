import { isCentralApiConfigured } from '@/lib/apiClient';
import { isSupabaseConfigured } from '@/lib/supabaseClient';
import { MockWorkspaceAdapter } from '@/services/workspace/mockWorkspaceAdapter';
import { SupabaseWorkspaceAdapter } from '@/services/workspace/supabaseWorkspaceAdapter';
import type { WorkspaceDirectoryService } from '@/types/workspace';

export const workspaceService: WorkspaceDirectoryService =
  isCentralApiConfigured() || isSupabaseConfigured()
    ? new SupabaseWorkspaceAdapter()
    : new MockWorkspaceAdapter();
