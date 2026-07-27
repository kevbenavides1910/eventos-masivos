'use client';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { zodResolver } from '@hookform/resolvers/zod';
import { forgotPasswordSchema, loginSchema, registerSchema, resetPasswordSchema, verifyEmailSchema, type LoginInput, type RegisterInput } from '@eventos-alfa/shared';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { Button, Card, CardContent, Input, Label } from '@/components/ui';
import { api, tokenStore } from '@/lib/api/client';
import { toast } from 'sonner';

type Mode = 'login' | 'register' | 'forgot' | 'reset' | 'verify';
const schemas = { login: loginSchema, register: registerSchema, forgot: forgotPasswordSchema, reset: resetPasswordSchema, verify: verifyEmailSchema };
export function AuthForm({ mode }: { mode: Mode }) {
  const router = useRouter(); const params = useSearchParams(); const schema = schemas[mode]; const form = useForm<any>({ resolver: zodResolver(schema as any) as any, defaultValues: mode === 'reset' || mode === 'verify' ? { token: params.get('token') ?? '' } : {} });
  const titles = { login: ['Bienvenido de nuevo', 'Ingresa para gestionar tu operación.'], register: ['Crea tu perfil', 'Únete a la red de Eventos Alfa.'], forgot: ['Recupera tu acceso', 'Te enviaremos un enlace seguro.'], reset: ['Nueva contraseña', 'Elige una contraseña segura.'], verify: ['Verifica tu correo', 'Confirma tu dirección para continuar.'] };
  const [title, subtitle] = titles[mode];
  const onSubmit = form.handleSubmit(async (values) => { try { const endpoint = mode === 'login' ? '/auth/login' : mode === 'register' ? '/auth/register' : mode === 'forgot' ? '/auth/forgot-password' : mode === 'reset' ? '/auth/reset-password' : '/auth/verify-email'; const result = await api<any>(endpoint, { method: 'POST', body: JSON.stringify(values) }); if (mode === 'login' || mode === 'register') {
        if (result.accessToken) tokenStore.set(result.accessToken);
        const roles: string[] = result.user?.roles ?? [];
        const isStaff = roles.some((r) => ['ADMIN', 'RECRUITER', 'SUPERVISOR'].includes(r));
        if (mode === 'register' && !result.accessToken) {
          toast.success('Revisa tu correo para verificar la cuenta.');
          router.push('/login');
        } else {
          router.replace(isStaff ? '/dashboard' : mode === 'register' ? '/officer/profile' : '/officer/events');
        }
      } else {
        toast.success('Solicitud procesada correctamente');
        router.push('/login');
      } } catch (error) { toast.error(error instanceof Error ? error.message : 'Ocurrió un error'); } });
  const fields: Array<[string, string, string]> = mode === 'login' ? [['email', 'Correo electrónico', 'email'], ['password', 'Contraseña', 'password']] : mode === 'register' ? [['fullName', 'Nombre completo', 'text'], ['email', 'Correo electrónico', 'email'], ['phone', 'Teléfono', 'tel'], ['password', 'Contraseña', 'password']] : mode === 'forgot' ? [['email', 'Correo electrónico', 'email']] : mode === 'reset' ? [['password', 'Nueva contraseña', 'password']] : [['token', 'Token de verificación', 'text']];
  return <Card className="w-full max-w-md"><CardContent className="p-7"><p className="text-sm font-medium text-brand-600">Eventos Alfa</p><h1 className="mt-3 text-2xl font-semibold tracking-tight">{title}</h1><p className="mt-1 text-sm muted">{subtitle}</p><form className="mt-7 space-y-4" onSubmit={onSubmit}>{fields.map(([name, label, type]) => <div key={name}><Label htmlFor={name}>{label}</Label><Input id={name} type={type} {...form.register(name)} />{(form.formState.errors as Record<string, { message?: string }>)[name]?.message && <p className="mt-1 text-xs text-rose-600">{(form.formState.errors as Record<string, { message?: string }>)[name]?.message}</p>}</div>)}<Button className="mt-2 w-full" type="submit" disabled={form.formState.isSubmitting}>{form.formState.isSubmitting ? 'Procesando…' : mode === 'login' ? 'Iniciar sesión' : mode === 'register' ? 'Crear cuenta' : mode === 'forgot' ? 'Enviar enlace' : mode === 'reset' ? 'Restablecer contraseña' : 'Verificar correo'}</Button></form>{mode === 'login' && <div className="mt-5 flex justify-between text-sm"><Link className="text-brand-600" href="/forgot-password">¿Olvidaste tu contraseña?</Link><Link className="text-brand-600" href="/register">Crear cuenta</Link></div>}{mode !== 'login' && <Link className="mt-5 block text-center text-sm text-brand-600" href="/login">Volver a iniciar sesión</Link>}</CardContent></Card>;
}


