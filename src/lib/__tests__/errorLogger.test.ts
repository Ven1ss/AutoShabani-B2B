import { describe, it, expect, vi, beforeEach } from 'vitest';
import { errorLogger } from '../errorLogger';
import { supabase } from '@/integrations/supabase/client';

vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    from: vi.fn(() => ({
      insert: vi.fn(() => Promise.resolve({ data: null, error: null })),
    })),
    auth: {
      getUser: vi.fn(() => Promise.resolve({ data: { user: null } })),
    },
  },
}));

describe('errorLogger', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('logs string errors', async () => {
    await errorLogger.log('Test error');
    
    expect(supabase.from).toHaveBeenCalledWith('error_logs');
  });

  it('logs Error objects', async () => {
    const error = new Error('Test error');
    error.stack = 'Error stack trace';
    
    await errorLogger.log(error);
    
    expect(supabase.from).toHaveBeenCalledWith('error_logs');
  });

  it('logs errors with metadata', async () => {
    await errorLogger.log('Test error', { context: 'test', userId: '123' });
    
    expect(supabase.from).toHaveBeenCalledWith('error_logs');
  });
});
