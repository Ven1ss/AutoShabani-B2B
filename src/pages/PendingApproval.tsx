import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { useLanguage } from '@/contexts/LanguageContext';
import { AlertCircle } from 'lucide-react';
import Header from '@/components/Header';

const PendingApproval = () => {
  const { user, profile, isApproved, loading } = useAuth();
  const navigate = useNavigate();
  const { t } = useLanguage();

  useEffect(() => {
    if (!loading) {
      if (!user) {
        navigate('/auth');
      } else if (isApproved) {
        navigate('/search');
      }
    }
  }, [user, isApproved, loading, navigate]);

  if (loading) {
    return <div className="min-h-screen flex items-center justify-center">{t('common.loading')}</div>;
  }

  return (
    <div className="min-h-screen bg-secondary">
      <Header />
      <div className="container mx-auto px-4 py-16">
        <div className="max-w-2xl mx-auto">
          <Card className="shadow-elevated">
            <CardHeader>
              <div className="flex items-center gap-3">
                <AlertCircle className="h-8 w-8 text-accent" />
                <CardTitle className="text-2xl">{t('auth.pendingTitle')}</CardTitle>
              </div>
            </CardHeader>
            <CardContent>
              <p className="text-muted-foreground text-lg">{t('auth.pendingMessage')}</p>
              {profile?.comment && (
                <div className="mt-6 p-4 bg-muted rounded-lg">
                  <p className="text-sm font-medium mb-2">{t('auth.yourComment')}</p>
                  <p className="text-sm text-muted-foreground">{profile.comment}</p>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
};

export default PendingApproval;