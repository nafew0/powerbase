// Placeholder shown by every PowerBase screen until its phase replaces it.
// Owned by Opus (Phase 0). Feature phases delete their stub usage, not this file.

interface PhaseStubProps {
    title: string;
    phase: string;
    owner: 'Astra' | 'Opus';
    summary: string;
}

export default function PhaseStub({ title, phase, owner, summary }: PhaseStubProps) {
    return (
        <section className="max-w-2xl mx-auto px-4 py-10">
            <div className="card p-6">
                <p className="text-xs font-semibold uppercase tracking-widest text-surface-500">
                    {phase} · {owner}
                </p>
                <h1 className="mt-2 text-2xl font-semibold text-surface-900 dark:text-surface-50">{title}</h1>
                <p className="mt-3 text-surface-600 dark:text-surface-300">{summary}</p>
                <p className="mt-4 text-sm text-surface-500">Coming in {phase}. See docs/DEV_PLAN.md.</p>
            </div>
        </section>
    );
}
