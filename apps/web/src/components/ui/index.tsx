'use client';
import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';

const buttonVariants = cva('focus-ring inline-flex items-center justify-center gap-2 rounded-xl text-sm font-medium transition-all duration-150 disabled:pointer-events-none disabled:opacity-50', { variants: { variant: { default: 'bg-brand-600 text-white hover:bg-brand-700', outline: 'border bg-transparent hover:bg-slate-100 dark:hover:bg-slate-800', ghost: 'hover:bg-slate-100 dark:hover:bg-slate-800', destructive: 'bg-rose-600 text-white hover:bg-rose-700' }, size: { default: 'h-10 px-4', sm: 'h-8 px-3 text-xs', lg: 'h-11 px-5' } }, defaultVariants: { variant: 'default', size: 'default' } });
export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement>, VariantProps<typeof buttonVariants> { }
export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(({ className, variant, size, ...props }, ref) => <button ref={ref} className={cn(buttonVariants({ variant, size }), className)} {...props} />);
Button.displayName = 'Button';
export const Input = React.forwardRef<HTMLInputElement, React.InputHTMLAttributes<HTMLInputElement>>(({ className, ...props }, ref) => <input ref={ref} className={cn('focus-ring h-10 w-full rounded-xl border bg-transparent px-3 text-sm placeholder:text-slate-400', className)} {...props} />);
Input.displayName = 'Input';
export const Textarea = React.forwardRef<HTMLTextAreaElement, React.TextareaHTMLAttributes<HTMLTextAreaElement>>(({ className, ...props }, ref) => <textarea ref={ref} className={cn('focus-ring min-h-24 w-full rounded-xl border bg-transparent px-3 py-2 text-sm', className)} {...props} />);
Textarea.displayName = 'Textarea';
export const Label = ({ className, ...props }: React.LabelHTMLAttributes<HTMLLabelElement>) => <label className={cn('mb-1.5 block text-sm font-medium', className)} {...props} />;
export const Card = ({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) => <div className={cn('surface', className)} {...props} />;
export const CardHeader = ({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) => <div className={cn('p-5 pb-0', className)} {...props} />;
export const CardContent = ({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) => <div className={cn('p-5', className)} {...props} />;
export const Badge = ({ className, ...props }: React.HTMLAttributes<HTMLSpanElement>) => <span className={cn('inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium', className)} {...props} />;
export const Separator = () => <hr className="border-0 border-t" />;
export const Skeleton = ({ className }: { className?: string }) => <div className={cn('animate-pulse rounded-lg bg-slate-200 dark:bg-slate-700', className)} />;
export const Avatar = ({ name }: { name: string }) => <div className="grid size-9 shrink-0 place-items-center rounded-full bg-brand-50 text-xs font-semibold text-brand-700 dark:bg-brand-950 dark:text-brand-200">{name.split(' ').map(x => x[0]).slice(0, 2).join('')}</div>;
export const Checkbox = (props: React.InputHTMLAttributes<HTMLInputElement>) => <input type="checkbox" className="size-4 rounded border-slate-300 accent-brand-600" {...props} />;
export const Switch = ({ checked, onCheckedChange }: { checked: boolean; onCheckedChange: (value: boolean) => void }) => <button type="button" onClick={() => onCheckedChange(!checked)} className={cn('relative h-6 w-11 rounded-full transition', checked ? 'bg-brand-600' : 'bg-slate-300')}><span className={cn('absolute top-1 size-4 rounded-full bg-white transition', checked ? 'left-6' : 'left-1')} /></button>;
export const Select = React.forwardRef<HTMLSelectElement, React.SelectHTMLAttributes<HTMLSelectElement>>(({ className, ...props }, ref) => <select ref={ref} className={cn('focus-ring h-10 w-full rounded-xl border bg-transparent px-3 text-sm', className)} {...props} />);
Select.displayName = 'Select';
export const Table = ({ className, ...props }: React.TableHTMLAttributes<HTMLTableElement>) => <div className="overflow-x-auto"><table className={cn('w-full text-left text-sm', className)} {...props} /></div>;
export const Dialog = ({ open, children }: { open: boolean; children: React.ReactNode }) => open ? <div className="fixed inset-0 z-50 grid place-items-center bg-slate-950/30 p-4"><div className="surface w-full max-w-lg">{children}</div></div> : null;
export const Sheet = ({ open, children }: { open: boolean; children: React.ReactNode }) => open ? <aside className="fixed inset-y-0 right-0 z-50 w-full max-w-md border-l bg-[rgb(var(--card))] p-6 shadow-2xl">{children}</aside> : null;
export const Dropdown = ({ trigger, children }: { trigger: React.ReactNode; children: React.ReactNode }) => <details className="relative"><summary className="list-none cursor-pointer">{trigger}</summary><div className="absolute right-0 z-10 mt-2 min-w-40 rounded-xl border bg-[rgb(var(--card))] p-2 shadow-card">{children}</div></details>;
export const Tabs = ({ tabs, value, onChange }: { tabs: string[]; value: string; onChange: (value: string) => void }) => <div className="flex gap-1 overflow-auto border-b">{tabs.map(tab => <button key={tab} type="button" onClick={() => onChange(tab)} className={cn('px-3 py-2 text-sm', value === tab && 'border-b-2 border-brand-600 text-brand-700')}>{tab}</button>)}</div>;
export const FormField = ({ children }: { children: React.ReactNode }) => <div className="space-y-1.5">{children}</div>;

