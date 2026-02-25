import { supabase } from '@/integrations/supabase/client';

interface RateLimitConfig {
  maxRequests: number;
  windowMinutes: number;
}

const defaultConfig: RateLimitConfig = {
  maxRequests: 100,
  windowMinutes: 15,
};

const endpointConfigs: Record<string, RateLimitConfig> = {
  '/search': { maxRequests: 50, windowMinutes: 5 },
  '/cart': { maxRequests: 30, windowMinutes: 5 },
  '/orders': { maxRequests: 20, windowMinutes: 10 },
  '/admin': { maxRequests: 200, windowMinutes: 15 },
};

export const rateLimiter = {
  async checkRateLimit(endpoint: string, userId?: string): Promise<boolean> {
    try {
      const config = endpointConfigs[endpoint] || defaultConfig;
      
      // Get current user if not provided
      if (!userId) {
        const { data: { user } } = await supabase.auth.getUser();
        userId = user?.id;
      }

      if (!userId) {
        // Allow unauthenticated requests but with stricter limits
        return true; // For now, we'll handle this client-side
      }

      // Call the rate limit function
      const { data, error } = await supabase.rpc('check_rate_limit', {
        p_user_id: userId,
        p_endpoint: endpoint,
        p_max_requests: config.maxRequests,
        p_window_minutes: config.windowMinutes,
      });

      if (error) {
        console.error('Rate limit check failed:', error);
        return true; // Fail open - allow request if check fails
      }

      return data === true;
    } catch (error) {
      console.error('Rate limit check error:', error);
      return true; // Fail open
    }
  },

  getConfig(endpoint: string): RateLimitConfig {
    return endpointConfigs[endpoint] || defaultConfig;
  },
};
