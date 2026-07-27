import { Suspense } from 'react';
import { AuthForm } from '@/features/auth/auth-form';
export default function Page() { return <main className="grid min-h-screen place-items-center bg-slate-50 p-5 dark:bg-slate-950"><Suspense fallback={<p>Cargando…</p>}><AuthForm mode="register" /></Suspense></main>; }

