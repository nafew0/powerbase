import { Link } from 'react-router-dom';

export default function NotFound() {
    return (
        <main className="min-h-screen grid place-items-center p-6 bg-pb-raised/50">
            <div className="text-center">
                <p className="text-sm font-semibold text-pb-accent-text">404</p>
                <h1 className="mt-2 text-2xl text-pb-text">Page not found</h1>
                <p className="mt-3 text-pb-muted">The page may have moved or no longer exists.</p>
                <Link to="/" className="btn-primary inline-flex mt-6">Go home</Link>
            </div>
        </main>
    );
}
