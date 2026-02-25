import { supabase } from '@/integrations/supabase/client';

export interface ErrorLog {
  error_message: string;
  error_stack?: string;
  component_stack?: string;
  user_agent?: string;
  url?: string;
  user_id?: string;
  metadata?: Record<string, any>;
}

export const errorLogger = {
  async log(error: Error | string, metadata?: Record<string, any>) {
    try {
      const errorMessage = typeof error === 'string' ? error : error.message;
      const errorStack = typeof error === 'string' ? undefined : error.stack;

      // Get current user if available
      const { data: { user } } = await supabase.auth.getUser();

      await supabase.from('error_logs').insert({
        error_message: errorMessage,
        error_stack: errorStack,
        user_agent: typeof window !== 'undefined' ? navigator.userAgent : undefined,
        url: typeof window !== 'undefined' ? window.location.href : undefined,
        user_id: user?.id,
        metadata: metadata || {},
      });
    } catch (e) {
      // Silently fail - don't break the app if logging fails
      console.error('Failed to log error:', e);
    }
  },

  async logAsyncError(error: Error, context?: string) {
    await this.log(error, { context, type: 'async' });
  },

  async logComponentError(error: Error, componentStack?: string) {
    await this.log(error, { componentStack, type: 'component' });
  },
};
