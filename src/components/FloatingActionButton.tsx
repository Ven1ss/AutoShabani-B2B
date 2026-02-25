import { Plus } from 'lucide-react';
import { Button } from '@/components/ui/button';

interface FloatingActionButtonProps {
  onClick: () => void;
  icon?: React.ReactNode;
}

const FloatingActionButton = ({ onClick, icon }: FloatingActionButtonProps) => {
  return (
    <Button
      onClick={onClick}
      className="fixed bottom-20 right-4 lg:bottom-6 z-40 h-14 w-14 rounded-full shadow-elevated p-0"
      size="icon"
    >
      {icon || <Plus className="h-6 w-6" />}
    </Button>
  );
};

export default FloatingActionButton;
