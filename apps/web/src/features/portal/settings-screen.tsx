'use client';

import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { Permission } from '@eventos-alfa/shared';
import { Button, Card, CardContent, Input, Label, Select, Textarea } from '@/components/ui';
import { EmptyState, PageHeader, PermissionGate, StatusBadge } from '@/components/shared';
import {
  useEmailSettings,
  useMessageTemplates,
  useSaveEmailSettings,
  useSaveMessageTemplate,
} from '@/hooks/use-data';

export function EmailSettingsScreen() {
  const { data: email, isLoading: loadingEmail } = useEmailSettings();
  const { data: templates, isLoading: loadingTpl } = useMessageTemplates();
  const saveEmail = useSaveEmailSettings();
  const saveTpl = useSaveMessageTemplate();
  const [form, setForm] = useState({
    provider: 'smtp',
    fromName: 'Eventos Alfa',
    fromEmail: '',
    smtpHost: '',
    smtpPort: 465,
    smtpSecure: true,
    smtpUser: '',
    smtpPassword: '',
    resendApiKey: '',
  });
  const [selectedId, setSelectedId] = useState<string>('');
  const [tplForm, setTplForm] = useState({ name: '', subject: '', body: '', isActive: true });

  useEffect(() => {
    if (!email) return;
    setForm({
      provider: email.provider ?? 'smtp',
      fromName: email.fromName ?? 'Eventos Alfa',
      fromEmail: email.fromEmail ?? '',
      smtpHost: email.smtpHost ?? '',
      smtpPort: email.smtpPort ?? 465,
      smtpSecure: email.smtpSecure ?? true,
      smtpUser: email.smtpUser ?? '',
      smtpPassword: '',
      resendApiKey: '',
    });
  }, [email]);

  useEffect(() => {
    const list = Array.isArray(templates) ? templates : [];
    if (!list.length) return;
    const current = list.find((t: any) => t.id === selectedId) ?? list[0];
    setSelectedId(current.id);
    setTplForm({
      name: current.name ?? '',
      subject: current.subject ?? '',
      body: current.body ?? '',
      isActive: current.isActive ?? true,
    });
  }, [templates, selectedId]);

  const list = Array.isArray(templates) ? templates : [];

  return (
    <>
      <PageHeader
        title="Correo y mensajes"
        description="Configura SMTP/Resend y edita las plantillas automáticas que reciben los oficiales."
      />
      <PermissionGate permission={Permission.ORG_SETTINGS}>
      <div className="grid gap-6 xl:grid-cols-2">
        <Card>
          <CardContent className="space-y-4">
            <h2 className="font-semibold">Configuración de correo</h2>
            {loadingEmail ? (
              <p className="muted text-sm">Cargando…</p>
            ) : (
              <>
                <div>
                  <Label>Proveedor</Label>
                  <Select
                    value={form.provider}
                    onChange={(e) => setForm((f) => ({ ...f, provider: e.target.value }))}
                  >
                    <option value="smtp">SMTP</option>
                    <option value="resend">Resend</option>
                    <option value="log">Solo log (desarrollo)</option>
                  </Select>
                </div>
                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <Label>Nombre remitente</Label>
                    <Input
                      value={form.fromName}
                      onChange={(e) => setForm((f) => ({ ...f, fromName: e.target.value }))}
                    />
                  </div>
                  <div>
                    <Label>Correo remitente</Label>
                    <Input
                      type="email"
                      value={form.fromEmail}
                      onChange={(e) => setForm((f) => ({ ...f, fromEmail: e.target.value }))}
                    />
                  </div>
                </div>

                {form.provider === 'smtp' && (
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div className="sm:col-span-2">
                      <Label>Host SMTP</Label>
                      <Input
                        placeholder="smtp.tudominio.com"
                        value={form.smtpHost}
                        onChange={(e) => setForm((f) => ({ ...f, smtpHost: e.target.value }))}
                      />
                    </div>
                    <div>
                      <Label>Puerto</Label>
                      <Input
                        type="number"
                        value={form.smtpPort}
                        onChange={(e) =>
                          setForm((f) => ({ ...f, smtpPort: Number(e.target.value) }))
                        }
                      />
                    </div>
                    <div>
                      <Label>TLS/SSL</Label>
                      <Select
                        value={form.smtpSecure ? 'true' : 'false'}
                        onChange={(e) =>
                          setForm((f) => ({ ...f, smtpSecure: e.target.value === 'true' }))
                        }
                      >
                        <option value="true">Sí (recomendado)</option>
                        <option value="false">No</option>
                      </Select>
                    </div>
                    <div>
                      <Label>Usuario SMTP</Label>
                      <Input
                        value={form.smtpUser}
                        onChange={(e) => setForm((f) => ({ ...f, smtpUser: e.target.value }))}
                      />
                    </div>
                    <div>
                      <Label>
                        Contraseña SMTP
                        {email?.smtpPasswordSet ? ' (ya guardada)' : ''}
                      </Label>
                      <Input
                        type="password"
                        placeholder={email?.smtpPasswordSet ? '••••••••' : ''}
                        value={form.smtpPassword}
                        onChange={(e) =>
                          setForm((f) => ({ ...f, smtpPassword: e.target.value }))
                        }
                      />
                    </div>
                  </div>
                )}

                {form.provider === 'resend' && (
                  <div>
                    <Label>
                      API Key Resend
                      {email?.resendApiKeySet ? ' (ya guardada)' : ''}
                    </Label>
                    <Input
                      type="password"
                      placeholder={email?.resendApiKeySet ? '••••••••' : 're_...'}
                      value={form.resendApiKey}
                      onChange={(e) => setForm((f) => ({ ...f, resendApiKey: e.target.value }))}
                    />
                  </div>
                )}

                <Button
                  disabled={saveEmail.isPending}
                  onClick={() =>
                    saveEmail.mutate(
                      {
                        provider: form.provider,
                        fromName: form.fromName,
                        fromEmail: form.fromEmail,
                        smtpHost: form.smtpHost || null,
                        smtpPort: form.smtpPort,
                        smtpSecure: form.smtpSecure,
                        smtpUser: form.smtpUser || null,
                        smtpPassword: form.smtpPassword || null,
                        resendApiKey: form.resendApiKey || null,
                      },
                      {
                        onSuccess: () => toast.success('Configuración de correo guardada'),
                        onError: (e) =>
                          toast.error(e instanceof Error ? e.message : 'No se pudo guardar'),
                      },
                    )
                  }
                >
                  Guardar correo
                </Button>
              </>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardContent className="space-y-4">
            <h2 className="font-semibold">Mensajes predeterminados</h2>
            <p className="text-sm muted">
              Variables: {'{{officerName}}'} {'{{eventName}}'} {'{{eventDate}}'}{' '}
              {'{{eventTime}}'} {'{{placeName}}'} {'{{roleLabel}}'} {'{{orgName}}'}
            </p>
            {loadingTpl ? (
              <p className="muted text-sm">Cargando plantillas…</p>
            ) : !list.length ? (
              <EmptyState title="Sin plantillas" />
            ) : (
              <>
                <div>
                  <Label>Plantilla</Label>
                  <Select
                    value={selectedId}
                    onChange={(e) => setSelectedId(e.target.value)}
                  >
                    {list.map((t: any) => (
                      <option key={t.id} value={t.id}>
                        {t.name} ({t.code})
                      </option>
                    ))}
                  </Select>
                </div>
                <div className="flex items-center gap-2">
                  <StatusBadge status={tplForm.isActive ? 'APPROVED' : 'CANCELLED'} />
                  <label className="flex items-center gap-2 text-sm">
                    <input
                      type="checkbox"
                      checked={tplForm.isActive}
                      onChange={(e) =>
                        setTplForm((f) => ({ ...f, isActive: e.target.checked }))
                      }
                    />
                    Activa
                  </label>
                </div>
                <div>
                  <Label>Nombre</Label>
                  <Input
                    value={tplForm.name}
                    onChange={(e) => setTplForm((f) => ({ ...f, name: e.target.value }))}
                  />
                </div>
                <div>
                  <Label>Asunto</Label>
                  <Input
                    value={tplForm.subject}
                    onChange={(e) => setTplForm((f) => ({ ...f, subject: e.target.value }))}
                  />
                </div>
                <div>
                  <Label>Cuerpo</Label>
                  <Textarea
                    className="min-h-40"
                    value={tplForm.body}
                    onChange={(e) => setTplForm((f) => ({ ...f, body: e.target.value }))}
                  />
                </div>
                <Button
                  disabled={!selectedId || saveTpl.isPending}
                  onClick={() =>
                    saveTpl.mutate(
                      { id: selectedId, ...tplForm },
                      {
                        onSuccess: () => toast.success('Plantilla actualizada'),
                        onError: (e) =>
                          toast.error(e instanceof Error ? e.message : 'No se pudo guardar'),
                      },
                    )
                  }
                >
                  Guardar plantilla
                </Button>
              </>
            )}
          </CardContent>
        </Card>
      </div>
      </PermissionGate>
    </>
  );
}
