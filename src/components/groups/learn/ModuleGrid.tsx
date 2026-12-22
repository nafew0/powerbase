import { Plus, BookOpen, Loader2 } from 'lucide-react';
import type { ModuleWithProgress } from '@/types';
import type { GroupRole } from '@/types';
import ModuleCard from './ModuleCard';

interface ModuleGridProps {
    modules: ModuleWithProgress[];
    isLoading: boolean;
    userRole: GroupRole | null;
    onModuleClick: (moduleId: string) => void;
    onAddModule: () => void;
}

export default function ModuleGrid({
    modules,
    isLoading,
    userRole,
    onModuleClick,
    onAddModule,
}: ModuleGridProps) {
    const canManage = userRole && (userRole === 'admin' || userRole === 'moderator');

    if (isLoading) {
        return (
            <div className="flex items-center justify-center py-12">
                <Loader2 className="w-8 h-8 animate-spin text-pb-accent-text" />
            </div>
        );
    }

    return (
        <div className="space-y-6">
            {/* Header */}
            <div className="flex items-center justify-between">
                <div>
                    <h2 className="text-xl font-bold text-pb-text">Modules</h2>
                    <p className="text-sm text-pb-muted mt-0.5">
                        {modules.length} {modules.length === 1 ? 'module' : 'modules'} available
                    </p>
                </div>
                {canManage && (
                    <button
                        onClick={onAddModule}
                        className="btn-primary min-h-11"
                    >
                        <Plus className="w-4 h-4" />
                        Add Module
                    </button>
                )}
            </div>

            {/* Grid */}
            {modules.length === 0 ? (
                <div className="text-center py-12 bg-pb-raised/50 rounded-lg border-2 border-dashed border-pb-border">
                    <BookOpen className="w-12 h-12 mx-auto text-pb-muted mb-3" />
                    <h3 className="text-lg font-medium text-pb-text mb-1">
                        No modules yet
                    </h3>
                    <p className="text-sm text-pb-muted mb-4">
                        {canManage
                            ? 'A module is a chapter. Add one, then put lessons, pictures and files in it.'
                            : 'Lessons will appear here once the teacher adds them.'}
                    </p>
                    {canManage && (
                        <button
                            onClick={onAddModule}
                            className="inline-flex items-center gap-2 px-4 py-2 bg-pb-surface border border-pb-border rounded-lg text-pb-text font-medium hover:bg-pb-raised/50 transition-colors"
                        >
                            <Plus className="w-4 h-4" />
                            Create Your First Module
                        </button>
                    )}
                </div>
            ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-6">
                    {modules.map((module) => (
                        <ModuleCard
                            key={module.id}
                            module={module}
                            onClick={onModuleClick}
                        />
                    ))}
                </div>
            )}
        </div>
    );
}
